import { useMemo } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Filtro } from '@/components/filtro';
import { GraficaRadar } from '@/components/grafica-radar';
import { TarjetaCifra } from '@/components/tarjeta-cifra';
import { Boton, Tarjeta, Texto } from '@/components/ui';
import {
  OPCIONES_RANGO,
  diferencia,
  distribucionPorGrupo,
  duracionTexto,
  etiquetaTramo,
  numeroTexto,
  totales,
  volumenCorto,
  type OpcionRango,
} from '@/lib/estadisticas';
import type { DatosRango } from '@/lib/estadisticas-rango';
import { GRUPOS } from '@/lib/musculos';
import { colors, spacing } from '@/lib/theme';

const textoRango = (o: OpcionRango) => OPCIONES_RANGO.find((x) => x.valor === o)!.texto;

// Lo que se ve: recibe los datos ya cargados. (Así se puede probar sin conexión.)
export function VistaDistribucion({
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
  const calculado = useMemo(() => {
    if (!datos) return null;
    const grupos = distribucionPorGrupo(datos.actual);
    const gruposAntes = distribucionPorGrupo(datos.anterior);
    const hayAntes = datos.anteriorRango !== null;
    return {
      grupos,
      gruposAntes,
      // Si el tramo anterior estaba vacío se dibuja solo el actual (un contorno plano en el centro no dice nada).
      anterior: hayAntes && GRUPOS.some((g) => gruposAntes[g] > 0) ? GRUPOS.map((g) => gruposAntes[g]) : null,
      tot: totales(datos.actual),
      antes: hayAntes ? totales(datos.anterior) : null,
    };
  }, [datos]);

  const sinSeries = calculado ? GRUPOS.every((g) => calculado.grupos[g] === 0) : false;

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={s.contenido}>
      <Tarjeta>
        <Text style={s.titulo}>Distribución de los músculos</Text>
        <Filtro
          titulo="Rango"
          neutro
          textoNinguno={null}
          opciones={OPCIONES_RANGO.map((o) => o.texto)}
          valor={textoRango(opcion)}
          onCambio={(texto) => {
            const nuevo = OPCIONES_RANGO.find((o) => o.texto === texto);
            if (nuevo) onOpcion(nuevo.valor);
          }}
        />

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
        ) : sinSeries ? (
          <View style={s.vacio}>
            <Texto apagado>No hay series de fuerza en este rango.</Texto>
          </View>
        ) : (
          <GraficaRadar ejes={GRUPOS} actual={GRUPOS.map((g) => calculado.grupos[g])} anterior={calculado.anterior} />
        )}
      </Tarjeta>

      {datos && calculado && (
        <>
          <View style={s.cifras}>
            <TarjetaCifra
              etiqueta="Entrenamientos"
              valor={String(calculado.tot.entrenos)}
              cambio={calculado.antes && diferencia(calculado.tot, calculado.antes, 'entrenos')}
            />
            <TarjetaCifra
              etiqueta="Duración"
              valor={duracionTexto(calculado.tot.segundos)}
              cambio={calculado.antes && diferencia(calculado.tot, calculado.antes, 'tiempo')}
            />
            <TarjetaCifra
              etiqueta="Tonelaje"
              valor={volumenCorto(calculado.tot.volumen)}
              cambio={calculado.antes && diferencia(calculado.tot, calculado.antes, 'volumen')}
            />
            <TarjetaCifra
              etiqueta="Series"
              valor={numeroTexto(calculado.tot.series)}
              cambio={calculado.antes && diferencia(calculado.tot, calculado.antes, 'series')}
            />
          </View>
          <Text style={s.nota}>
            {datos.anteriorRango
              ? `Las flechas comparan con el tramo anterior (${etiquetaTramo(datos.anteriorRango)}).`
              : 'Con "Todo" no hay un tramo anterior con el que comparar.'}
          </Text>

          {!sinSeries && (
            <Tarjeta>
              <Text style={s.titulo}>Series por grupo</Text>
              {GRUPOS.map((g) => (
                <View key={g} style={s.fila}>
                  <Text style={s.grupo}>{g}</Text>
                  <Text style={s.valor}>{numeroTexto(calculado.grupos[g])}</Text>
                </View>
              ))}
              <Text style={s.nota}>
                Cada serie cuenta entera para el músculo principal y la mitad para los secundarios. El cardio y los calentamientos no cuentan.
              </Text>
            </Tarjeta>
          )}
        </>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  contenido: { padding: spacing.lg, gap: spacing.lg, width: '100%', maxWidth: 640, alignSelf: 'center' },
  titulo: { color: colors.text, fontSize: 17, fontWeight: '800' },
  cargando: { height: 240, alignItems: 'center', justifyContent: 'center' },
  vacio: { alignItems: 'center', paddingVertical: spacing.xl },
  cifras: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  fila: { flexDirection: 'row', justifyContent: 'space-between' },
  grupo: { color: colors.text, fontSize: 15, fontWeight: '600' },
  valor: { color: colors.textMuted, fontSize: 15, fontWeight: '700' },
  nota: { color: colors.textMuted, fontSize: 12 },
});
