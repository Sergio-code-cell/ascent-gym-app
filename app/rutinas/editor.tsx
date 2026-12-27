import { router, Stack, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { BloqueEjercicio } from '@/components/bloque-ejercicio';
import { Boton, Campo, Texto } from '@/components/ui';
import { avisar, confirmar } from '@/lib/avisos';
import { abrirBorrador, accionesBorrador, cambiarDatosBorrador, leerBorrador, useBorrador, type Borrador } from '@/lib/borrador-rutina';
import { alternarDia, DIAS_SEMANA } from '@/lib/dias-rutina';
import { EntrenoContext, type Contexto } from '@/lib/entreno';
import { obtenerEntreno } from '@/lib/historial';
import { guardadoAEjercicios, rutinaAEjercicios } from '@/lib/rutinas-conv';
import { guardarRutina, listarCarpetas, obtenerRutina, type Carpeta } from '@/lib/rutinas';
import { colors, radius, spacing } from '@/lib/theme';
import { mensajeError } from '@/lib/errores';

// Letras A, B, C... para distinguir cada superserie.
function letraGrupo(grupos: number[], grupo: number) {
  return String.fromCharCode(65 + grupos.indexOf(grupo));
}

const nada = () => {};

// Una "foto" del contenido, para saber si hay cambios sin guardar.
const foto = (b: Borrador) => JSON.stringify([b.nombre, b.notas, b.carpeta, b.dias, b.entreno.ejercicios]);

// Crear o editar una rutina. Parámetros:
//   id            → editar esa rutina
//   desdeEntreno  → rutina nueva con los ejercicios de ese entreno ya guardado
//   carpeta       → rutina nueva dentro de esa carpeta
export default function EditorRutina() {
  const { id, carpeta, desdeEntreno } = useLocalSearchParams<{ id?: string; carpeta?: string; desdeEntreno?: string }>();
  const borrador = useBorrador();
  const [listo, setListo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [carpetas, setCarpetas] = useState<Carpeta[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [salidaLibre, setSalidaLibre] = useState(false);
  const original = useRef<string | null>(null);
  const [seleccionando, setSeleccionando] = useState(false);
  const [elegidos, setElegidos] = useState<string[]>([]);

  // Al abrir se prepara el borrador. No se repite al volver del selector de ejercicios.
  useEffect(() => {
    let vigente = true;
    (async () => {
      try {
        const lista = await listarCarpetas();
        if (id) {
          const r = await obtenerRutina(id);
          if (vigente)
            abrirBorrador({
              id: r.id,
              nombre: r.nombre,
              notas: r.notas ?? '',
              carpeta: r.folder_id,
              dias: r.dias_semana,
              ejercicios: rutinaAEjercicios(r),
            });
        } else if (desdeEntreno) {
          const e = await obtenerEntreno(desdeEntreno);
          if (vigente) abrirBorrador({ nombre: e.nombre, ejercicios: guardadoAEjercicios(e) });
        } else if (vigente) {
          abrirBorrador({ carpeta: carpeta ?? null });
        }
        if (vigente) {
          original.current = foto(leerBorrador());
          setCarpetas(lista);
          setListo(true);
        }
      } catch (e: any) {
        if (vigente) setError(mensajeError(e));
      }
    })();
    return () => {
      vigente = false;
    };
  }, [id, carpeta, desdeEntreno]);

  // Si se sale con cambios sin guardar (botón atrás o deslizar), se pregunta antes.
  const hayCambios = listo && original.current !== foto(borrador);
  const desactivarAviso = usePreventRemove(hayCambios && !salidaLibre, ({ repeat }) => {
    confirmar('Descartar cambios', id ? 'Perderás lo que hayas cambiado en esta rutina.' : 'La rutina no se ha guardado.', 'Descartar', () => {
      setSalidaLibre(true);
      repeat();
    });
  });

  if (!listo) {
    return (
      <View style={s.centrado}>
        {error ? (
          <>
            <Texto>No se pudo abrir la rutina.</Texto>
            <Texto apagado>{error}</Texto>
            <Boton titulo="Volver" variante="secundario" onPress={() => router.back()} />
          </>
        ) : (
          <ActivityIndicator color={colors.text} />
        )}
      </View>
    );
  }

  // Los bloques de ejercicio usan useEntreno(); aquí les damos el borrador en lugar del entreno en curso.
  const contexto: Contexto = {
    ...accionesBorrador,
    entreno: borrador.entreno,
    cargado: true,
    destino: 'rutina',
    empezar: nada,
    empezarDesde: nada,
    descartar: nada,
  };
  const ejercicios = borrador.entreno.ejercicios;
  const grupos = [...new Set(ejercicios.map((e) => e.superserie).filter((g): g is number => !!g))];

  async function guardar() {
    const nombre = borrador.nombre.trim();
    if (!nombre) {
      avisar('Falta el nombre', 'Ponle un nombre a la rutina.');
      return;
    }
    if (ejercicios.length === 0) {
      avisar('Sin ejercicios', 'Añade al menos un ejercicio a la rutina.');
      return;
    }
    setGuardando(true);
    try {
      await guardarRutina({
        id: borrador.id,
        nombre,
        notas: borrador.notas,
        carpeta: borrador.carpeta,
        dias: borrador.dias,
        ejercicios,
      });
      setSalidaLibre(true);
      desactivarAviso();
      router.back();
    } catch (e: any) {
      avisar('No se pudo guardar', mensajeError(e));
      setGuardando(false);
    }
  }

  function alternarEleccion(clave: string) {
    setElegidos((actuales) => (actuales.includes(clave) ? actuales.filter((c) => c !== clave) : [...actuales, clave]));
  }

  return (
    <EntrenoContext.Provider value={contexto}>
      <Stack.Screen options={{ title: borrador.id ? 'Editar rutina' : 'Nueva rutina' }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.pantalla}>
        <ScrollView contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          <Campo
            etiqueta="Nombre"
            value={borrador.nombre}
            onChangeText={(nombre) => cambiarDatosBorrador({ nombre })}
            placeholder="Por ejemplo: Push A"
            maxLength={60}
          />
          <Campo
            etiqueta="Notas (opcional)"
            value={borrador.notas}
            onChangeText={(notas) => cambiarDatosBorrador({ notas })}
            multiline
            style={s.notas}
          />

          {carpetas.length > 0 && (
            <View style={{ gap: spacing.xs }}>
              <Text style={s.etiqueta}>Carpeta</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
                {[{ id: null as string | null, nombre: 'Sin carpeta' }, ...carpetas].map((c) => (
                  <Pressable
                    key={c.id ?? 'ninguna'}
                    onPress={() => cambiarDatosBorrador({ carpeta: c.id })}
                    style={[s.chip, borrador.carpeta === c.id && s.chipActivo]}
                  >
                    <Text style={[s.chipTexto, borrador.carpeta === c.id && { color: colors.bg }]}>{c.nombre}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          )}

          <View style={{ gap: spacing.xs }}>
            <Text style={s.etiqueta}>Días de la semana (opcional)</Text>
            <View style={s.chipsDias}>
              {[{ valor: null as number | null, corto: 'Ninguno' }, ...DIAS_SEMANA].map((d) => {
                // "Ninguno" quita todos; cada día se pone o se quita por separado.
                const activo = d.valor === null ? borrador.dias.length === 0 : borrador.dias.includes(d.valor);
                return (
                  <Pressable
                    key={d.valor ?? 'ninguno'}
                    onPress={() => cambiarDatosBorrador({ dias: d.valor === null ? [] : alternarDia(borrador.dias, d.valor) })}
                    accessibilityRole="button"
                    accessibilityState={{ selected: activo }}
                    style={[s.chip, activo && s.chipActivo]}
                  >
                    <Text style={[s.chipTexto, activo && { color: colors.bg }]}>{d.corto}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={s.ayuda}>Puedes elegir varios. En Inicio, la rutina de hoy sale la primera de su carpeta.</Text>
          </View>

          {ejercicios.length === 0 && <Texto apagado>Añade los ejercicios de la rutina.</Texto>}
          {ejercicios.map((e, i) => (
            <BloqueEjercicio
              key={e.clave}
              ejercicio={e}
              etiquetaSuperserie={e.superserie != null ? `Superserie ${letraGrupo(grupos, e.superserie)}` : undefined}
              esPrimeroDeSuperserie={e.superserie != null && ejercicios[i - 1]?.superserie !== e.superserie}
              seleccionando={seleccionando}
              seleccionado={elegidos.includes(e.clave)}
              onAlternarSeleccion={() => alternarEleccion(e.clave)}
              puedeSubir={!seleccionando && i > 0}
              puedeBajar={!seleccionando && i < ejercicios.length - 1}
            />
          ))}

          {seleccionando ? (
            <>
              <Texto apagado>Elige 2 o más ejercicios para unirlos en superserie.</Texto>
              <Boton
                titulo={elegidos.length >= 2 ? `Unir en superserie (${elegidos.length})` : 'Elige al menos 2'}
                onPress={() => {
                  accionesBorrador.agruparSuperserie(elegidos);
                  setSeleccionando(false);
                  setElegidos([]);
                }}
                estilo={elegidos.length < 2 ? { opacity: 0.5 } : undefined}
              />
              <Boton
                titulo="Cancelar"
                variante="secundario"
                onPress={() => {
                  setSeleccionando(false);
                  setElegidos([]);
                }}
              />
            </>
          ) : (
            <>
              <Boton
                titulo="Añadir ejercicios"
                variante="secundario"
                onPress={() => router.push({ pathname: '/ejercicios/selector', params: { destino: 'rutina' } })}
              />
              {ejercicios.length >= 2 && (
                <Boton titulo="Crear superserie" variante="secundario" onPress={() => setSeleccionando(true)} />
              )}
              <Boton titulo="Guardar rutina" onPress={guardar} cargando={guardando} />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </EntrenoContext.Provider>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colors.bg, width: '100%', maxWidth: 640, alignSelf: 'center' },
  centrado: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    padding: spacing.xl,
    backgroundColor: colors.bg,
  },
  contenido: { padding: spacing.md, paddingBottom: spacing.xxl * 2, gap: spacing.md },
  notas: { height: 80, paddingTop: spacing.md, textAlignVertical: 'top' },
  etiqueta: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  chips: { gap: spacing.sm },
  chipsDias: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  ayuda: { color: colors.textMuted, fontSize: 13 },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActivo: { backgroundColor: colors.silver, borderColor: colors.silver },
  chipTexto: { color: colors.text, fontSize: 14, fontWeight: '700' },
});
