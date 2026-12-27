import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { BarraDescanso } from '@/components/barra-descanso';
import { BloqueEjercicio } from '@/components/bloque-ejercicio';
import { Tonelaje } from '@/components/desglose-tonelaje';
import { ListaOrdenable } from '@/components/lista-ordenable';
import { Boton, Texto } from '@/components/ui';
import { WidgetSpotify } from '@/components/widget-spotify';
import { avisar, confirmar } from '@/lib/avisos';
import { useAjustesGenerales } from '@/lib/ajustes';
import { resumen, useEntreno } from '@/lib/entreno';
import { useMedallasEnVivo } from '@/lib/usar-medallas-vivo';
import { colors, margenCabecera, radius, spacing } from '@/lib/theme';

function duracion(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const dos = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${dos(m)}:${dos(total % 60)}` : `${dos(m)}:${dos(total % 60)}`;
}

function Cronometro({ inicio }: { inicio: number }) {
  const [ahora, setAhora] = useState(Date.now());
  useEffect(() => {
    const reloj = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(reloj);
  }, []);
  return <Text style={[s.valor, { color: colors.accent }]}>{duracion(ahora - inicio)}</Text>;
}

// "ancho" reparte la fila: los kilos necesitan más sitio que las series.
function Dato({ etiqueta, ancho, children }: { etiqueta: string; ancho: number; children: React.ReactNode }) {
  return (
    <View style={{ flex: ancho }}>
      <Text style={s.etiqueta}>{etiqueta}</Text>
      {children}
    </View>
  );
}

// Letras A, B, C... para distinguir cada superserie.
function letraGrupo(grupos: number[], grupo: number) {
  return String.fromCharCode(65 + grupos.indexOf(grupo));
}

export default function EntrenoEnCurso() {
  const { entreno, cargado, descartar, agruparSuperserie, ordenarEjercicios } = useEntreno();
  const [seleccionando, setSeleccionando] = useState(false);
  const [elegidos, setElegidos] = useState<string[]>([]);
  const { recordsAlMarcar } = useAjustesGenerales();
  const medallas = useMedallasEnVivo(entreno?.ejercicios, recordsAlMarcar);

  if (!entreno) {
    return (
      <View style={s.vacio}>
        {cargado ? <Texto apagado>No hay ningún entreno en curso.</Texto> : <ActivityIndicator color={colors.text} />}
      </View>
    );
  }

  const { series, volumen } = resumen(entreno);
  const grupos = [...new Set(entreno.ejercicios.map((e) => e.superserie).filter((g): g is number => !!g))];

  function terminar() {
    if (series === 0) {
      avisar('Nada que guardar', 'Marca al menos una serie, o descarta el entreno.');
      return;
    }
    router.push('/terminar');
  }

  function alternarEleccion(clave: string) {
    setElegidos((actuales) => (actuales.includes(clave) ? actuales.filter((c) => c !== clave) : [...actuales, clave]));
  }

  function confirmarSuperserie() {
    agruparSuperserie(elegidos);
    setSeleccionando(false);
    setElegidos([]);
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.pantalla}>
      <Stack.Screen
        options={{
          // Si el entreno viene de una rutina, el título es su nombre.
          title: entreno.rutina?.nombre ?? 'Entreno',
          headerRight: () =>
            seleccionando ? null : (
              <Pressable onPress={terminar} accessibilityLabel="Terminar entreno" style={s.terminar}>
                <Text style={s.terminarTexto}>Terminar</Text>
              </Pressable>
            ),
        }}
      />
      <View style={s.marcador}>
        <Dato etiqueta="Duración" ancho={0.9}>
          <Cronometro inicio={entreno.inicio} />
        </Dato>
        {/* Son el mismo número (series × reps × peso) y salen los dos a propósito: el volumen como siempre,
            y el tonelaje con su desglose al pulsarlo. */}
        <Dato etiqueta="Volumen" ancho={1.3}>
          <Text style={s.valor} numberOfLines={1}>
            {volumen.toLocaleString('es-ES')} kg
          </Text>
        </Dato>
        <Tonelaje total={volumen} ejercicios={entreno.ejercicios} ancho={1.3} />
        <Dato etiqueta="Series" ancho={0.55}>
          <Text style={s.valor}>{series}</Text>
        </Dato>
      </View>

      <WidgetSpotify />

      <ListaOrdenable ejercicios={entreno.ejercicios} onOrdenar={ordenarEjercicios} contentContainerStyle={s.contenido}>
        {entreno.ejercicios.length === 0 && <Texto apagado>Añade un ejercicio para empezar.</Texto>}
        {entreno.ejercicios.map((e, i) => {
          const esPrimero = e.superserie != null && entreno.ejercicios[i - 1]?.superserie !== e.superserie;
          return (
            <BloqueEjercicio
              key={e.clave}
              ejercicio={e}
              etiquetaSuperserie={e.superserie != null ? `Superserie ${letraGrupo(grupos, e.superserie)}` : undefined}
              esPrimeroDeSuperserie={esPrimero}
              seleccionando={seleccionando}
              seleccionado={elegidos.includes(e.clave)}
              onAlternarSeleccion={() => alternarEleccion(e.clave)}
              medallas={medallas}
            />
          );
        })}

        {seleccionando ? (
          <>
            <Texto apagado>Elige 2 o más ejercicios para unirlos en superserie.</Texto>
            <Boton
              titulo={elegidos.length >= 2 ? `Unir en superserie (${elegidos.length})` : 'Elige al menos 2'}
              onPress={confirmarSuperserie}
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
            <Boton titulo="Añadir ejercicios" variante="secundario" onPress={() => router.push('/ejercicios/selector')} />
            {entreno.ejercicios.length >= 2 && (
              <Boton titulo="Crear superserie" variante="secundario" onPress={() => setSeleccionando(true)} />
            )}
            <Boton
              titulo="Descartar entreno"
              variante="peligro"
              onPress={() =>
                confirmar('Descartar entreno', 'Se perderá todo lo anotado.', 'Descartar', () => {
                  descartar();
                  router.back();
                })
              }
            />
          </>
        )}
      </ListaOrdenable>

      {entreno.descanso && <BarraDescanso descanso={entreno.descanso} />}
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colors.bg, width: '100%', maxWidth: 640, alignSelf: 'center' },
  vacio: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  marcador: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  terminar: {
    marginRight: margenCabecera,
    backgroundColor: colors.silver,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  terminarTexto: { color: colors.bg, fontSize: 15, fontWeight: '800' },
  etiqueta: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  valor: { color: colors.text, fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  contenido: { padding: spacing.md, paddingBottom: spacing.xxl * 2, gap: spacing.md },
});
