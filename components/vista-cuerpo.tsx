import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Filtro } from '@/components/filtro';
import { GraficaLinea } from '@/components/grafica-linea';
import { Boton, Tarjeta, Texto } from '@/components/ui';
import {
  CAMPOS,
  RANGOS_CUERPO,
  cambioTexto,
  campoDe,
  contarMedidas,
  fechaCorta,
  fechaLarga,
  puntosEnRango,
  puntosMetrica,
  rangoCuerpo,
  resumenMetrica,
  ultimosValores,
  valorTexto,
  type CampoCuerpo,
  type ClaveCampo,
  type Registro,
} from '@/lib/cuerpo';
import type { OpcionRango } from '@/lib/estadisticas';
import { colors, radius, spacing } from '@/lib/theme';

const POR_PAGINA = 30;
const nombreMetrica = (c: CampoCuerpo) => `${c.etiqueta} (${c.unidad})`;
const minuscula = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

// Lo que se ve en la pantalla Cuerpo: recibe los registros ya cargados. (Así se puede probar sin conexión.)
export function VistaCuerpo({
  registros,
  error,
  hoy,
  onReintentar,
  onNuevo,
  onAbrir,
  nombreAmigo,
}: {
  registros: Registro[] | null; // null = cargando
  error: string | null;
  hoy: Date;
  onReintentar: () => void;
  // Sin onNuevo ni onAbrir la pantalla es de solo lectura: así se ve el cuerpo de un amigo ("nombreAmigo").
  onNuevo?: () => void;
  onAbrir?: (id: string) => void;
  nombreAmigo?: string;
}) {
  const [metrica, setMetrica] = useState<ClaveCampo>('peso_kg');
  const [opcion, setOpcion] = useState<OpcionRango>('3m');
  const [mostrados, setMostrados] = useState(POR_PAGINA);

  const campo = campoDe(metrica);

  const calculado = useMemo(() => {
    if (!registros) return null;
    const todos = puntosMetrica(registros, metrica);
    const puntos = puntosEnRango(todos, rangoCuerpo(opcion, hoy, todos));
    return {
      hayDatos: todos.length > 0,
      puntos,
      resumen: resumenMetrica(puntos),
      ultimos: ultimosValores(registros),
      ordenados: [...registros].sort((a, b) => (a.fecha < b.fecha ? 1 : -1)),
    };
  }, [registros, metrica, opcion, hoy]);

  if (error) {
    return (
      <View style={s.centrado}>
        <Texto>{nombreAmigo ? 'No se pudieron cargar los registros.' : 'No se pudieron cargar tus registros.'}</Texto>
        <Texto apagado>{error}</Texto>
        <Boton titulo="Reintentar" variante="secundario" onPress={onReintentar} />
      </View>
    );
  }
  if (!registros || !calculado) {
    return (
      <View style={s.centrado}>
        <ActivityIndicator color={colors.text} />
      </View>
    );
  }

  if (registros.length === 0) {
    return (
      <View style={s.centrado}>
        <Ionicons name="body-outline" size={48} color={colors.textMuted} />
        <Text style={s.vacioTitulo}>{nombreAmigo ? 'Aún no hay registros' : 'Aún no tienes registros'}</Text>
        <Text style={s.vacioTexto}>
          {nombreAmigo
            ? `${nombreAmigo} todavía no ha apuntado su peso ni sus medidas.`
            : 'Apunta tu peso y tus medidas para ver cómo cambian con el tiempo.'}
        </Text>
        {onNuevo && <Boton titulo="Añadir primer registro" onPress={onNuevo} estilo={{ alignSelf: 'stretch' }} />}
      </View>
    );
  }

  const { puntos, resumen, ultimos, ordenados, hayDatos } = calculado;
  const medidasActuales = CAMPOS.filter((c) => ultimos[c.clave]);

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={s.contenido}>
      {onNuevo && <Boton titulo="Añadir registro" onPress={onNuevo} />}

      <Tarjeta>
        <Text style={s.titulo}>Evolución</Text>
        <View style={s.filtros}>
          <View style={{ flex: 1 }}>
            <Filtro
              titulo="Medida"
              neutro
              textoNinguno={null}
              opciones={CAMPOS.map(nombreMetrica)}
              valor={nombreMetrica(campo)}
              onCambio={(texto) => {
                const nuevo = CAMPOS.find((c) => nombreMetrica(c) === texto);
                if (nuevo) setMetrica(nuevo.clave);
              }}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Filtro
              titulo="Rango"
              neutro
              textoNinguno={null}
              opciones={RANGOS_CUERPO.map((r) => r.texto)}
              valor={RANGOS_CUERPO.find((r) => r.valor === opcion)!.texto}
              onCambio={(texto) => {
                const nuevo = RANGOS_CUERPO.find((r) => r.texto === texto);
                if (nuevo) setOpcion(nuevo.valor);
              }}
            />
          </View>
        </View>

        {resumen ? (
          <>
            <View style={s.resumen}>
              <Dato etiqueta="Actual" valor={valorTexto(resumen.actual, campo)} />
              <Dato etiqueta="Cambio" valor={puntos.length > 1 ? cambioTexto(resumen.cambio, campo) : '—'} />
              <Dato etiqueta="Mínimo" valor={valorTexto(resumen.minimo, campo)} />
              <Dato etiqueta="Máximo" valor={valorTexto(resumen.maximo, campo)} />
            </View>
            {/* key: al cambiar de medida o de rango se borra el punto que estaba elegido */}
            <GraficaLinea key={`${metrica}:${opcion}`} puntos={puntos} unidad={campo.unidad} nombrePunto={['registro', 'registros']} />
          </>
        ) : (
          <View style={s.vacio}>
            <Texto apagado>
              {hayDatos
                ? `No hay datos de ${minuscula(campo.etiqueta)} en este rango.`
                : nombreAmigo
                  ? `Todavía no hay datos de ${minuscula(campo.etiqueta)}.`
                  : `Todavía no has apuntado ${minuscula(campo.etiqueta)}.`}
            </Texto>
          </View>
        )}
      </Tarjeta>

      <Tarjeta>
        <Text style={s.titulo}>Medidas actuales</Text>
        <Text style={s.nota}>{nombreAmigo ? 'Lo último que ha apuntado de cada medida.' : 'Lo último que has apuntado de cada medida.'} Toca una para ver su gráfica.</Text>
        {medidasActuales.map((c) => (
          <Pressable
            key={c.clave}
            onPress={() => setMetrica(c.clave)}
            accessibilityRole="button"
            accessibilityLabel={`Ver gráfica de ${c.etiqueta}`}
            style={[s.fila, c.clave === metrica && s.filaElegida]}
          >
            <View style={{ flex: 1 }}>
              <Text style={s.filaTitulo}>{c.etiqueta}</Text>
              <Text style={s.nota}>{fechaCorta(ultimos[c.clave]!.fecha)}</Text>
            </View>
            <Text style={s.filaValor}>{valorTexto(ultimos[c.clave]!.valor, c)}</Text>
          </Pressable>
        ))}
      </Tarjeta>

      <Tarjeta>
        <Text style={s.titulo}>Registros</Text>
        {ordenados.slice(0, mostrados).map((r) => {
          const medidas = contarMedidas(r);
          return (
            <Pressable key={r.id} onPress={onAbrir ? () => onAbrir(r.id) : undefined} disabled={!onAbrir} accessibilityRole={onAbrir ? 'button' : undefined} style={s.fila}>
              <View style={{ flex: 1 }}>
                <Text style={s.filaTitulo}>{fechaLarga(r.fecha)}</Text>
                <Text style={s.nota}>{medidas === 0 ? 'Solo peso' : medidas === 1 ? '1 medida' : `${medidas} medidas`}</Text>
              </View>
              <Text style={s.filaValor}>{r.peso_kg != null ? valorTexto(r.peso_kg, campoDe('peso_kg')) : 'Sin peso'}</Text>
              {onAbrir && <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />}
            </Pressable>
          );
        })}
        {ordenados.length > mostrados && (
          <Boton titulo={`Mostrar más (${ordenados.length - mostrados})`} variante="secundario" onPress={() => setMostrados(mostrados + POR_PAGINA)} />
        )}
      </Tarjeta>
    </ScrollView>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View style={s.dato}>
      <Text style={s.nota}>{etiqueta}</Text>
      <Text style={s.datoValor} numberOfLines={1}>
        {valor}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  contenido: { padding: spacing.lg, paddingBottom: spacing.xxl * 2, gap: spacing.lg, width: '100%', maxWidth: 640, alignSelf: 'center' },
  centrado: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, padding: spacing.xl, backgroundColor: colors.bg },
  vacioTitulo: { color: colors.text, fontSize: 20, fontWeight: '800' },
  vacioTexto: { color: colors.textMuted, fontSize: 15, textAlign: 'center' },
  titulo: { color: colors.text, fontSize: 17, fontWeight: '800' },
  filtros: { flexDirection: 'row', gap: spacing.sm },
  resumen: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  dato: { width: '48.5%', flexGrow: 1, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: spacing.md, gap: 2 },
  datoValor: { color: colors.text, fontSize: 16, fontWeight: '800' },
  vacio: { paddingVertical: spacing.xl, alignItems: 'center' },
  nota: { color: colors.textMuted, fontSize: 13 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, paddingHorizontal: spacing.sm, borderRadius: radius.md },
  filaElegida: { backgroundColor: colors.surfaceAlt },
  filaTitulo: { color: colors.text, fontSize: 15, fontWeight: '600' },
  filaValor: { color: colors.text, fontSize: 15, fontWeight: '700' },
});
