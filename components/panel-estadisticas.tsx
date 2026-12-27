import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { GraficaBarras, type BarraDato } from '@/components/grafica-barras';
import { Segmentos } from '@/components/segmentos';
import { Boton, Tarjeta, Texto } from '@/components/ui';
import { mayuscula } from '@/lib/ejercicios';
import {
  FRENTE_A,
  cubos,
  duracionTexto,
  enRango,
  etiquetaRango,
  numeroTexto,
  periodoComparable,
  porMusculo,
  rangoPeriodo,
  textoMetrica,
  totales,
  totalesPorCubo,
  valorMetrica,
  variacion,
  type EntrenoEst,
  type Metrica,
  type Periodo,
} from '@/lib/estadisticas';
import { cargarEntrenosEst } from '@/lib/estadisticas-db';
import { colors, radius, spacing } from '@/lib/theme';
import { mensajeError } from '@/lib/errores';

const PERIODOS: { valor: Periodo; texto: string }[] = [
  { valor: 'semana', texto: 'Semana' },
  { valor: 'mes', texto: 'Mes' },
  { valor: 'anio', texto: 'Año' },
];

const METRICAS: { valor: Metrica; texto: string; descripcion: string }[] = [
  { valor: 'volumen', texto: 'Tonelaje', descripcion: 'Tonelaje (kg)' },
  { valor: 'series', texto: 'Series', descripcion: 'Series' },
  { valor: 'tiempo', texto: 'Tiempo', descripcion: 'Tiempo (min)' },
  { valor: 'entrenos', texto: 'Entrenos', descripcion: 'Entrenos' },
];

export type DatosPeriodo = { clave: string; actual: EntrenoEst[]; anterior: EntrenoEst[] };

function Cifra({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View style={s.cifra}>
      <Text style={s.cifraEtiqueta}>{etiqueta}</Text>
      <Text style={s.cifraValor} numberOfLines={1} adjustsFontSizeToFit>
        {valor}
      </Text>
    </View>
  );
}

// Lo que se ve: recibe los entrenos ya cargados. (Así se puede probar sin conexión.)
export function VistaEstadisticas({
  periodo,
  onPeriodo,
  desplazamiento,
  onDesplazamiento,
  datos,
  error,
  onReintentar,
  hoy = new Date(),
}: {
  periodo: Periodo;
  onPeriodo: (p: Periodo) => void;
  desplazamiento: number;
  onDesplazamiento: (d: number) => void;
  datos: DatosPeriodo | null; // null = cargando
  error: string | null;
  onReintentar: () => void;
  hoy?: Date;
}) {
  const [metrica, setMetrica] = useState<Metrica>('volumen');
  const [metricaMusculo, setMetricaMusculo] = useState<'series' | 'volumen'>('series');

  const rango = useMemo(() => rangoPeriodo(periodo, hoy, desplazamiento), [periodo, desplazamiento, hoy.toDateString()]);
  // Si el periodo no ha terminado, se compara con el mismo tramo del anterior (no con el anterior entero).
  const parcial = desplazamiento === 0 && rango.hasta.getTime() > hoy.getTime();
  const calculado = useMemo(() => {
    if (!datos) return null;
    const previo = rangoPeriodo(periodo, hoy, desplazamiento - 1);
    const comparable = periodoComparable(periodo, hoy, rango, previo);
    return {
      tot: totales(datos.actual),
      previo: totales(enRango(datos.anterior, comparable)),
      porCubo: totalesPorCubo(datos.actual, periodo, rango),
      musculos: porMusculo(datos.actual),
    };
  }, [datos, periodo, rango]);

  const lista = useMemo(() => cubos(periodo, rango), [periodo, rango]);
  const info = METRICAS.find((m) => m.valor === metrica)!;

  const barras: BarraDato[] = calculado
    ? lista.map((c, i) => {
        const v = valorMetrica(calculado.porCubo[i], metrica);
        return {
          etiqueta: c.etiqueta,
          titulo: c.titulo,
          valor: metrica === 'tiempo' ? Math.round(v / 60) : v,
          texto: textoMetrica(v, metrica),
        };
      })
    : [];

  // La barra del día, mes o semana de hoy, si se está mirando el periodo actual.
  const actual = desplazamiento === 0 ? (periodo === 'anio' ? hoy.getMonth() : periodo === 'mes' ? hoy.getDate() - 1 : (hoy.getDay() + 6) % 7) : undefined;

  const cambioVolumen = calculado ? variacion(calculado.tot.volumen, calculado.previo.volumen) : null;

  const musculos = calculado
    ? [...calculado.musculos]
        .filter((m) => (metricaMusculo === 'volumen' ? m.volumen > 0 : m.series > 0))
        .sort((a, b) => (metricaMusculo === 'volumen' ? b.volumen - a.volumen : 0))
    : [];
  const maxMusculo = Math.max(1, ...musculos.map((m) => (metricaMusculo === 'volumen' ? m.volumen : m.series)));

  return (
    <View style={{ gap: spacing.lg }}>
      <Segmentos
        opciones={PERIODOS}
        valor={periodo}
        onCambio={(p) => {
          onPeriodo(p);
          onDesplazamiento(0);
        }}
      />

      <View style={s.navegador}>
        <Pressable onPress={() => onDesplazamiento(desplazamiento - 1)} hitSlop={12} accessibilityLabel="Periodo anterior" style={s.flecha}>
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={s.rango}>{etiquetaRango(periodo, rango)}</Text>
        <Pressable
          onPress={() => onDesplazamiento(Math.min(0, desplazamiento + 1))}
          disabled={desplazamiento >= 0}
          hitSlop={12}
          accessibilityLabel="Periodo siguiente"
          style={[s.flecha, desplazamiento >= 0 && { opacity: 0.3 }]}
        >
          <Ionicons name="chevron-forward" size={22} color={colors.text} />
        </Pressable>
      </View>

      {error ? (
        <Tarjeta>
          <Texto>No se pudieron cargar las estadísticas.</Texto>
          <Texto apagado>{error}</Texto>
          <Boton titulo="Reintentar" variante="secundario" onPress={onReintentar} />
        </Tarjeta>
      ) : !calculado ? (
        <View style={s.cargando}>
          <ActivityIndicator color={colors.text} />
        </View>
      ) : calculado.tot.entrenos === 0 ? (
        <Tarjeta estilo={s.vacio}>
          <Ionicons name="bar-chart-outline" size={28} color={colors.textMuted} />
          <Texto apagado>No hay entrenos en este periodo.</Texto>
        </Tarjeta>
      ) : (
        <>
          <Tarjeta>
            <View style={s.cifras}>
              <Cifra etiqueta="Entrenos" valor={String(calculado.tot.entrenos)} />
              <Cifra etiqueta="Tiempo" valor={duracionTexto(calculado.tot.segundos)} />
              <Cifra etiqueta="Tonelaje" valor={`${numeroTexto(calculado.tot.volumen)} kg`} />
              <Cifra etiqueta="Series" valor={String(calculado.tot.series)} />
              <Cifra etiqueta="Récords" valor={String(calculado.tot.records)} />
            </View>
            {cambioVolumen !== null && (
              <Text style={[s.cambio, { color: cambioVolumen > 0 ? colors.rec : colors.textMuted }]}>
                {cambioVolumen === 0
                  ? `Tonelaje sin cambios frente ${FRENTE_A[periodo][parcial ? 'parcial' : 'completo']}`
                  : `${cambioVolumen > 0 ? '▲' : '▼'} ${Math.abs(cambioVolumen)} % ${cambioVolumen > 0 ? 'más' : 'menos'} de tonelaje frente ${FRENTE_A[periodo][parcial ? 'parcial' : 'completo']}`}
              </Text>
            )}
          </Tarjeta>

          <Tarjeta>
            <Segmentos opciones={METRICAS} valor={metrica} onCambio={setMetrica} />
            <GraficaBarras datos={barras} descripcion={info.descripcion} resaltar={actual} />
          </Tarjeta>

          <Tarjeta>
            <Text style={s.seccion}>Por músculo</Text>
            <Segmentos
              opciones={[
                { valor: 'series', texto: 'Series' },
                { valor: 'volumen', texto: 'Tonelaje' },
              ]}
              valor={metricaMusculo}
              onCambio={setMetricaMusculo}
            />
            {musculos.length === 0 ? (
              <Texto apagado>Sin datos de este tipo en el periodo.</Texto>
            ) : (
              musculos.map((m) => {
                const valor = metricaMusculo === 'volumen' ? m.volumen : m.series;
                return (
                  <View key={m.musculo} style={s.musculo}>
                    <View style={s.musculoTitulo}>
                      <Text style={s.musculoNombre} numberOfLines={1}>
                        {mayuscula(m.musculo)}
                      </Text>
                      <Text style={s.musculoValor}>
                        {metricaMusculo === 'volumen' ? `${numeroTexto(valor)} kg` : `${numeroTexto(valor)} ${valor === 1 ? 'serie' : 'series'}`}
                      </Text>
                    </View>
                    <View style={s.pista}>
                      <View style={[s.relleno, { width: `${Math.max(2, (valor / maxMusculo) * 100)}%` }]} />
                    </View>
                  </View>
                );
              })
            )}
            <Text style={s.nota}>Cada serie cuenta entera para el músculo principal y la mitad para los secundarios. Los calentamientos no cuentan.</Text>
          </Tarjeta>
        </>
      )}
    </View>
  );
}

// Las estadísticas del perfil: carga los entrenos del periodo elegido y del anterior (para comparar).
export function PanelEstadisticas({ amigo }: { amigo?: string }) {
  const [periodo, setPeriodo] = useState<Periodo>('semana');
  const [desplazamiento, setDesplazamiento] = useState(0);
  const [datos, setDatos] = useState<DatosPeriodo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const peticion = useRef(0);
  const clave = `${periodo}:${desplazamiento}`;

  const cargar = useCallback(async () => {
    const numero = ++peticion.current;
    setError(null);
    try {
      const ahora = new Date();
      const rango = rangoPeriodo(periodo, ahora, desplazamiento);
      const previo = rangoPeriodo(periodo, ahora, desplazamiento - 1);
      const todos = await cargarEntrenosEst(previo.desde, rango.hasta, amigo);
      if (numero !== peticion.current) return; // ya se pidió otro periodo
      setDatos({ clave: `${periodo}:${desplazamiento}`, actual: enRango(todos, rango), anterior: enRango(todos, previo) });
    } catch (e: any) {
      if (numero === peticion.current) setError(mensajeError(e));
    }
  }, [periodo, desplazamiento, amigo]);

  // Se actualiza cada vez que se vuelve a esta pestaña.
  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar])
  );

  return (
    <VistaEstadisticas
      periodo={periodo}
      onPeriodo={setPeriodo}
      desplazamiento={desplazamiento}
      onDesplazamiento={setDesplazamiento}
      datos={datos && datos.clave === clave ? datos : null}
      error={error}
      onReintentar={cargar}
    />
  );
}

const s = StyleSheet.create({
  navegador: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  flecha: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  rango: { color: colors.text, fontSize: 17, fontWeight: '800' },
  cargando: { height: 120, alignItems: 'center', justifyContent: 'center' },
  vacio: { alignItems: 'center', paddingVertical: spacing.xl },
  cifras: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.md },
  cifra: { width: '33.33%', paddingRight: spacing.sm },
  cifraEtiqueta: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  cifraValor: { color: colors.text, fontSize: 17, fontWeight: '800' },
  cambio: { fontSize: 13, fontWeight: '700', marginTop: spacing.xs },
  seccion: { color: colors.text, fontSize: 17, fontWeight: '800' },
  musculo: { gap: 4 },
  musculoTitulo: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  musculoNombre: { flex: 1, color: colors.text, fontSize: 14, fontWeight: '600' },
  musculoValor: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  pista: { height: 8, borderRadius: radius.pill, backgroundColor: colors.surfaceAlt, overflow: 'hidden' },
  relleno: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.accent },
  nota: { color: colors.textMuted, fontSize: 12, marginTop: spacing.xs },
});
