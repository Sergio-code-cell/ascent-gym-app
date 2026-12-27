import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PanelEstadisticas } from '@/components/panel-estadisticas';
import { TarjetaEntreno } from '@/components/tarjeta-entreno';
import { Boton, Tarjeta, Texto } from '@/components/ui';
import { VistaCuerpo } from '@/components/vista-cuerpo';
import {
  cuerpoDeAmigo,
  entrenosDeAmigo,
  recordsDeAmigo,
  rutinasDeAmigo,
  sinPermiso,
  type RecordAmigo,
} from '@/lib/amigos';
import type { Categoria } from '@/lib/amigos-util';
import { textoDias } from '@/lib/dias-rutina';
import { mayuscula } from '@/lib/ejercicios';
import { mensajeError } from '@/lib/errores';
import { resumenEjercicios, type RutinaDB } from '@/lib/rutinas-conv';
import type { Carpeta } from '@/lib/rutinas';
import { colors, radius, spacing } from '@/lib/theme';

const TITULOS: Record<Categoria, string> = {
  entrenos: 'Entrenos',
  estadisticas: 'Estadísticas',
  records: 'Récords',
  rutinas: 'Rutinas',
  cuerpo: 'Peso y medidas',
};

const PAGINA = 20;

type Estado<T> = { datos: T | null; error: string | null; privado: boolean; recargar: () => void };

// Carga algo de un amigo cada vez que se entra en la pantalla. "privado" = ya no te deja verlo.
function useDeAmigo<T>(cargar: () => Promise<T>, dependencias: unknown[]): Estado<T> {
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [privado, setPrivado] = useState(false);
  const [intento, setIntento] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let vigente = true;
      cargar()
        .then((d) => {
          if (!vigente) return;
          setDatos(d);
          setError(null);
          setPrivado(false);
        })
        .catch((e) => {
          if (!vigente) return;
          if (sinPermiso(e)) setPrivado(true);
          else setError(mensajeError(e));
        });
      return () => {
        vigente = false;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [...dependencias, intento])
  );

  return { datos, error, privado, recargar: () => setIntento((n) => n + 1) };
}

function Privado({ nombre }: { nombre: string }) {
  return (
    <View style={s.centrado}>
      <Ionicons name="lock-closed-outline" size={40} color={colors.textMuted} />
      <Texto apagado>{nombre} ya no comparte esto con sus amigos.</Texto>
    </View>
  );
}

// Pantalla de carga / error / privado. Devuelve null cuando ya hay datos que mostrar.
function Estados<T>({ estado, nombre, mensajeFallo }: { estado: Estado<T>; nombre: string; mensajeFallo: string }) {
  if (estado.privado) return <Privado nombre={nombre} />;
  if (estado.datos) return null;
  return (
    <View style={s.centrado}>
      {estado.error ? (
        <>
          <Texto>{mensajeFallo}</Texto>
          <Texto apagado>{estado.error}</Texto>
          <Boton titulo="Reintentar" variante="secundario" onPress={estado.recargar} estilo={{ alignSelf: 'stretch' }} />
        </>
      ) : (
        <ActivityIndicator color={colors.text} />
      )}
    </View>
  );
}

function SeccionEntrenos({ id, nombre }: { id: string; nombre: string }) {
  const [limite, setLimite] = useState(PAGINA);
  const estado = useDeAmigo(() => entrenosDeAmigo(id, limite), [id, limite]);
  const pantalla = Estados({ estado, nombre, mensajeFallo: 'No se pudieron cargar los entrenos.' });
  if (pantalla) return pantalla;
  const entrenos = estado.datos!;
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={s.contenido}>
      {entrenos.length === 0 ? (
        <Tarjeta estilo={s.vacio}>
          <Ionicons name="barbell-outline" size={28} color={colors.textMuted} />
          <Texto apagado>{nombre} todavía no ha terminado ningún entreno.</Texto>
        </Tarjeta>
      ) : (
        entrenos.map((e) => <TarjetaEntreno key={e.id} entreno={e} ajeno />)
      )}
      {/* Solo hay más si la última página llegó llena. */}
      {entrenos.length >= limite && limite < 100 && (
        <Boton titulo="Mostrar más" variante="secundario" onPress={() => setLimite(limite + PAGINA)} />
      )}
    </ScrollView>
  );
}

const kg = (n: number) => `${(Math.round(n * 10) / 10).toLocaleString('es-ES')} kg`;

function SeccionRecords({ id, nombre }: { id: string; nombre: string }) {
  const estado = useDeAmigo(() => recordsDeAmigo(id), [id]);
  const pantalla = Estados({ estado, nombre, mensajeFallo: 'No se pudieron cargar los récords.' });
  if (pantalla) return pantalla;
  const records = estado.datos!.filter((r: RecordAmigo) => r.mejor_peso != null || r.mejor_1rm_estimado != null || r.mejor_volumen_serie != null);
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={s.contenido}>
      {records.length === 0 ? (
        <Tarjeta estilo={s.vacio}>
          <Ionicons name="trophy-outline" size={28} color={colors.textMuted} />
          <Texto apagado>{nombre} todavía no tiene récords.</Texto>
        </Tarjeta>
      ) : (
        records.map((r) => (
          <Tarjeta key={r.exercise_id}>
            <View style={s.ejercicio}>
              <Image source={r.imagen_url} style={s.miniatura} contentFit="cover" cachePolicy="memory-disk" />
              <Text style={s.ejercicioNombre} numberOfLines={2}>
                {mayuscula(r.nombre)}
              </Text>
            </View>
            <View style={s.marcas}>
              {r.mejor_peso != null && <Marca etiqueta="Mejor peso" valor={kg(r.mejor_peso)} color={colors.pr} />}
              {r.mejor_volumen_serie != null && <Marca etiqueta="Mejor serie" valor={kg(r.mejor_volumen_serie)} color={colors.rec} />}
              {r.mejor_1rm_estimado != null && <Marca etiqueta="1RM estimado" valor={kg(r.mejor_1rm_estimado)} />}
            </View>
          </Tarjeta>
        ))
      )}
      <Text style={s.nota}>Mejor serie = el mayor peso × repeticiones de una sola serie.</Text>
    </ScrollView>
  );
}

function Marca({ etiqueta, valor, color }: { etiqueta: string; valor: string; color?: string }) {
  return (
    <View style={s.marca}>
      <Text style={s.marcaEtiqueta}>{etiqueta}</Text>
      <Text style={[s.marcaValor, color ? { color } : null]} numberOfLines={1} adjustsFontSizeToFit>
        {valor}
      </Text>
    </View>
  );
}

function TarjetaRutina({ rutina }: { rutina: RutinaDB }) {
  const ejercicios = resumenEjercicios(rutina);
  const dias = textoDias(rutina.dias_semana);
  return (
    <Tarjeta>
      <Text style={s.rutinaNombre}>{rutina.nombre}</Text>
      {dias && (
        <View style={s.chipDia}>
          <Text style={s.chipDiaTexto}>{dias}</Text>
        </View>
      )}
      {rutina.notas && <Texto apagado>{rutina.notas}</Texto>}
      {ejercicios.length === 0 ? (
        <Texto apagado>Sin ejercicios.</Texto>
      ) : (
        ejercicios.map((e) => (
          <Text key={e.id} style={s.linea} numberOfLines={1}>
            {e.series} × {mayuscula(e.nombre)}
          </Text>
        ))
      )}
    </Tarjeta>
  );
}

function SeccionRutinas({ id, nombre }: { id: string; nombre: string }) {
  const estado = useDeAmigo(() => rutinasDeAmigo(id), [id]);
  const pantalla = Estados({ estado, nombre, mensajeFallo: 'No se pudieron cargar las rutinas.' });
  if (pantalla) return pantalla;
  const { carpetas, rutinas } = estado.datos!;
  const grupos: { clave: string; titulo: string | null; rutinas: RutinaDB[] }[] = [
    { clave: 'sin', titulo: carpetas.length > 0 ? 'Sin carpeta' : null, rutinas: rutinas.filter((r) => !r.folder_id) },
    ...carpetas.map((c: Carpeta) => ({ clave: c.id, titulo: c.nombre, rutinas: rutinas.filter((r) => r.folder_id === c.id) })),
  ].filter((g) => g.rutinas.length > 0);
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={s.contenido}>
      {grupos.length === 0 ? (
        <Tarjeta estilo={s.vacio}>
          <Ionicons name="list-outline" size={28} color={colors.textMuted} />
          <Texto apagado>{nombre} todavía no tiene rutinas.</Texto>
        </Tarjeta>
      ) : (
        grupos.map((g) => (
          <View key={g.clave} style={{ gap: spacing.md }}>
            {g.titulo && <Text style={s.carpeta}>{g.titulo}</Text>}
            {g.rutinas.map((r) => (
              <TarjetaRutina key={r.id} rutina={r} />
            ))}
          </View>
        ))
      )}
    </ScrollView>
  );
}

function SeccionCuerpo({ id, nombre }: { id: string; nombre: string }) {
  const estado = useDeAmigo(() => cuerpoDeAmigo(id), [id]);
  const [hoy] = useState(() => new Date());
  if (estado.privado) return <Privado nombre={nombre} />;
  return (
    <VistaCuerpo registros={estado.datos} error={estado.error} hoy={hoy} onReintentar={estado.recargar} nombreAmigo={nombre} />
  );
}

// Una sección del perfil de un amigo: entrenos, estadísticas, récords, rutinas o peso y medidas.
export default function SeccionDeAmigo() {
  const { id, seccion, nombre } = useLocalSearchParams<{ id: string; seccion: Categoria; nombre: string }>();
  const quien = nombre || 'Esta persona';

  return (
    <>
      <Stack.Screen options={{ title: TITULOS[seccion] ?? 'Amigo' }} />
      {seccion === 'entrenos' && <SeccionEntrenos id={id} nombre={quien} />}
      {seccion === 'estadisticas' && (
        <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={s.contenido}>
          <PanelEstadisticas amigo={id} />
        </ScrollView>
      )}
      {seccion === 'records' && <SeccionRecords id={id} nombre={quien} />}
      {seccion === 'rutinas' && <SeccionRutinas id={id} nombre={quien} />}
      {seccion === 'cuerpo' && <SeccionCuerpo id={id} nombre={quien} />}
    </>
  );
}

const s = StyleSheet.create({
  contenido: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md, width: '100%', maxWidth: 640, alignSelf: 'center' },
  centrado: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, padding: spacing.xl, backgroundColor: colors.bg },
  vacio: { alignItems: 'center', paddingVertical: spacing.xl },
  ejercicio: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  miniatura: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: '#FFFFFF' },
  ejercicioNombre: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '800' },
  marcas: { flexDirection: 'row', gap: spacing.sm },
  marca: { flex: 1, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: spacing.md, gap: 2 },
  marcaEtiqueta: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  marcaValor: { color: colors.text, fontSize: 16, fontWeight: '800' },
  nota: { color: colors.textMuted, fontSize: 12 },
  carpeta: { color: colors.text, fontSize: 18, fontWeight: '800', marginTop: spacing.sm },
  rutinaNombre: { color: colors.text, fontSize: 17, fontWeight: '800' },
  chipDia: { alignSelf: 'flex-start', backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 2 },
  chipDiaTexto: { color: colors.text, fontSize: 13, fontWeight: '700' },
  linea: { color: colors.text, fontSize: 15 },
});
