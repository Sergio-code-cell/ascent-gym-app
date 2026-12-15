import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Filtro } from '@/components/filtro';
import { GraficaMultilinea } from '@/components/grafica-multilinea';
import { Boton, Tarjeta, Texto } from '@/components/ui';
import { mayuscula } from '@/lib/ejercicios';
import {
  GRANULARIDADES,
  OPCIONES_RANGO,
  etiquetaTramo,
  granularidadesPara,
  numeroTexto,
  seriesPorMusculoEnTiempo,
  type Granularidad,
  type OpcionRango,
} from '@/lib/estadisticas';
import type { DatosRango } from '@/lib/estadisticas-rango';
import { PALETA } from '@/lib/musculos';
import { colors, radius, spacing } from '@/lib/theme';

const MUSCULOS_INICIALES = 6; // los que salen marcados al abrir la pantalla

const textoRango = (o: OpcionRango) => OPCIONES_RANGO.find((x) => x.valor === o)!.texto;
const textoGran = (g: Granularidad) => GRANULARIDADES.find((x) => x.valor === g)!.texto;

// La granularidad elegida solo vale si encaja con el rango (7 días no se puede ver por meses).
function granularidadValida(opcion: OpcionRango, gran: Granularidad) {
  const permitidas = granularidadesPara(opcion);
  return permitidas.includes(gran) ? gran : permitidas.includes('semana') ? 'semana' : permitidas[0];
}

// Lo que se ve: recibe los datos ya cargados. (Así se puede probar sin conexión.)
export function VistaSeriesPorMusculo({
  opcion,
  onOpcion,
  datos,
  error,
  onReintentar,
}: {
  opcion: OpcionRango;
  onOpcion: (o: OpcionRango) => void;
  datos: DatosRango | null; // null = cargando
  error: string | null;
  onReintentar: () => void;
}) {
  const [granElegida, setGranElegida] = useState<Granularidad>('semana');
  const [marcados, setMarcados] = useState<string[] | null>(null); // null = los de arriba por defecto
  const gran = granularidadValida(opcion, granElegida);

  const calculado = useMemo(() => {
    if (!datos) return null;
    const { puntos, musculos } = seriesPorMusculoEnTiempo(datos.actual, gran, datos.rango);
    return { puntos, musculos };
  }, [datos, gran]);

  const musculos = calculado?.musculos ?? [];
  const activos = new Set(marcados ?? musculos.slice(0, MUSCULOS_INICIALES).map((m) => m.musculo));
  const color = (indice: number) => PALETA[indice % PALETA.length]; // el color depende del puesto en la lista, no de si está marcado

  function alternar(musculo: string) {
    const nuevo = new Set(activos);
    if (!nuevo.delete(musculo)) nuevo.add(musculo);
    setMarcados([...nuevo]);
  }

  const lineas = musculos
    .map((m, i) => ({ clave: m.musculo, color: color(i), valores: m.valores }))
    .filter((l) => activos.has(l.clave));

  const titulos = (calculado?.puntos ?? []).map((p) =>
    gran === 'semana' ? `Semana del ${p.etiqueta}` : gran === 'mes' ? mayuscula(p.etiqueta) : p.etiqueta
  );

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={s.contenido}>
      <Tarjeta>
        <Text style={s.titulo}>Recuento de series por músculo</Text>
        <View style={s.desplegables}>
          <Filtro
            titulo="Rango"
            neutro
            textoNinguno={null}
            opciones={OPCIONES_RANGO.map((o) => o.texto)}
            valor={textoRango(opcion)}
            onCambio={(texto) => {
              const nuevo = OPCIONES_RANGO.find((o) => o.texto === texto);
              if (!nuevo) return;
              onOpcion(nuevo.valor);
              setMarcados(null); // al cambiar de rango cambian los músculos más trabajados
            }}
          />
          <Filtro
            titulo="Agrupar por"
            neutro
            textoNinguno={null}
            opciones={granularidadesPara(opcion).map(textoGran)}
            valor={textoGran(gran)}
            onCambio={(texto) => {
              const nueva = GRANULARIDADES.find((g) => g.texto === texto);
              if (nueva) setGranElegida(nueva.valor);
            }}
          />
        </View>

        {error ? (
          <View style={{ gap: spacing.md }}>
            <Texto>No se pudieron cargar las estadísticas.</Texto>
            <Texto apagado>{error}</Texto>
            <Boton titulo="Reintentar" variante="secundario" onPress={onReintentar} />
          </View>
        ) : !datos || !calculado ? (
          <View style={s.cargando}>
            <ActivityIndicator color={colors.text} />
          </View>
        ) : musculos.length === 0 ? (
          <View style={s.vacio}>
            <Ionicons name="analytics-outline" size={28} color={colors.textMuted} />
            <Texto apagado>No hay series en este rango.</Texto>
          </View>
        ) : (
          <GraficaMultilinea
            key={`${opcion}:${gran}`} // al cambiar de rango o agrupación se quita el punto elegido
            etiquetas={calculado.puntos.map((p) => p.etiqueta)}
            tituloPunto={titulos}
            lineas={lineas}
          />
        )}
      </Tarjeta>

      {datos && calculado && musculos.length > 0 && (
        <Tarjeta>
          <View style={s.cabeceraLista}>
            <Text style={s.cabeceraTexto}>Músculo</Text>
            <Text style={s.cabeceraTexto}>Series: {etiquetaTramo(datos.rango)}</Text>
          </View>
          {musculos.map((m, i) => {
            const marcado = activos.has(m.musculo);
            return (
              <Pressable
                key={m.musculo}
                onPress={() => alternar(m.musculo)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: marcado }}
                style={s.fila}
              >
                <View style={[s.casilla, { borderColor: color(i) }, marcado && { backgroundColor: color(i) }]}>
                  {marcado && <Ionicons name="checkmark" size={16} color={colors.bg} />}
                </View>
                <Text style={s.nombre} numberOfLines={1}>
                  {mayuscula(m.musculo)}
                </Text>
                <Text style={s.total}>{numeroTexto(m.total)}</Text>
              </Pressable>
            );
          })}
          <Text style={s.nota}>
            Cada serie cuenta entera para el músculo principal y la mitad para los secundarios, por eso salen decimales. Los calentamientos no
            cuentan.
          </Text>
        </Tarjeta>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  contenido: { padding: spacing.lg, gap: spacing.lg, width: '100%', maxWidth: 640, alignSelf: 'center' },
  titulo: { color: colors.text, fontSize: 17, fontWeight: '800' },
  desplegables: { flexDirection: 'row', gap: spacing.sm },
  cargando: { height: 220, alignItems: 'center', justifyContent: 'center' },
  vacio: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl },
  cabeceraLista: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  cabeceraTexto: { color: colors.textMuted, fontSize: 13, fontWeight: '700' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 36 },
  casilla: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  nombre: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '600' },
  total: { color: colors.text, fontSize: 16, fontWeight: '700' },
  nota: { color: colors.textMuted, fontSize: 12, marginTop: spacing.xs },
});
