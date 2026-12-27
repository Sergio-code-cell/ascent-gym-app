import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DibujoMusculo } from '@/components/dibujo-musculo';
import { mayuscula, useMusculosDe } from '@/lib/ejercicios';
import type { EjercicioEntreno } from '@/lib/entreno';
import { colors, radius, spacing } from '@/lib/theme';
import { desglosarTonelaje, type TonelajeGrupo } from '@/lib/tonelaje';

// El dibujo de cada grupo: el músculo que manda el recorte y los demás que se resaltan con él.
const DIBUJOS: Record<TonelajeGrupo['grupo'], { musculo: string; tambien?: string[] }> = {
  Pecho: { musculo: 'pectorales' },
  Espalda: { musculo: 'dorsales', tambien: ['espalda alta', 'trapecio', 'columna'] },
  Hombros: { musculo: 'deltoides' },
  Brazos: { musculo: 'bíceps', tambien: ['tríceps', 'antebrazos'] },
  Core: { musculo: 'abdominales', tambien: ['oblicuos'] },
  Piernas: { musculo: 'cuádriceps', tambien: ['aductores'] },
  Otros: { musculo: '' },
};

const kg = (n: number) => `${n.toLocaleString('es-ES')} kg`;
const plural = (n: number, uno: string, varios: string) => `${n.toLocaleString('es-ES')} ${n === 1 ? uno : varios}`;

// El dato "Tonelaje" de la cabecera del entreno. Al pulsarlo se abre el desglose.
export function Tonelaje({ total, ejercicios, ancho }: { total: number; ejercicios: EjercicioEntreno[]; ancho: number }) {
  const [abierto, setAbierto] = useState(false);
  // Se piden ya, y no al abrir: en el gimnasio puede no haber cobertura en ese momento.
  const musculos = useMusculosDe(ejercicios.map((e) => e.exercise_id));

  return (
    <>
      <Pressable
        onPress={() => setAbierto(true)}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`Tonelaje: ${kg(total)}. Ver el desglose`}
        style={({ pressed }) => [{ flex: ancho }, pressed && { opacity: 0.6 }]}
      >
        <View style={s.etiquetaFila}>
          <Text style={s.etiqueta}>Tonelaje</Text>
          <Ionicons name="chevron-down" size={12} color={colors.textMuted} />
        </View>
        <Text style={s.valor} numberOfLines={1}>
          {kg(total)}
        </Text>
      </Pressable>
      <Modal visible={abierto} transparent animationType="slide" onRequestClose={() => setAbierto(false)}>
        <Pressable style={s.fondo} onPress={() => setAbierto(false)} accessibilityLabel="Cerrar el desglose" />
        <Desglose total={total} ejercicios={ejercicios} {...musculos} />
      </Modal>
    </>
  );
}

function Desglose({
  total,
  ejercicios,
  musculos,
  cargando,
  error,
  reintentar,
}: { total: number; ejercicios: EjercicioEntreno[] } & ReturnType<typeof useMusculosDe>) {
  const margenes = useSafeAreaInsets();
  const [abiertos, setAbiertos] = useState<string[]>([]);
  const grupos = desglosarTonelaje(ejercicios, musculos);

  return (
    <View style={s.hoja}>
      <View style={s.cabecera}>
        <Text style={s.titulo}>Tonelaje</Text>
        <Text style={s.titulo}>{kg(total)}</Text>
      </View>
      <ScrollView contentContainerStyle={[s.contenido, { paddingBottom: margenes.bottom + spacing.lg }]}>
        {total === 0 ? (
          <Text style={s.nota}>Marca una serie con peso y aquí verás cuántos kilos llevas movidos con cada grupo muscular.</Text>
        ) : cargando ? (
          <ActivityIndicator color={colors.text} style={{ paddingVertical: spacing.xl }} />
        ) : (
          <>
            {error && (
              <Pressable onPress={reintentar} accessibilityRole="button" style={s.aviso}>
                <Text style={s.nota}>No se han podido cargar los grupos musculares. {error}</Text>
                <Text style={s.reintentar}>Reintentar</Text>
              </Pressable>
            )}
            {grupos.map((g) => {
              // Con un solo grupo no hay nada que elegir: sale ya abierto.
              const abierto = grupos.length === 1 || abiertos.includes(g.grupo);
              const parte = Math.round((g.kg / total) * 100);
              return (
                <View key={g.grupo} style={s.grupo}>
                  <Pressable
                    onPress={() => setAbiertos((a) => (a.includes(g.grupo) ? a.filter((x) => x !== g.grupo) : [...a, g.grupo]))}
                    disabled={grupos.length === 1}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: abierto }}
                    accessibilityLabel={`${g.grupo}: ${kg(g.kg)}, ${parte} %`}
                    style={({ pressed }) => [s.grupoFila, pressed && { opacity: 0.6 }]}
                  >
                    <DibujoMusculo {...DIBUJOS[g.grupo]} alto={42} />
                    <View style={{ flex: 1, gap: spacing.xs }}>
                      <View style={s.linea}>
                        <Text style={s.grupoNombre}>{g.grupo}</Text>
                        <Text style={s.grupoKg}>{kg(g.kg)}</Text>
                      </View>
                      <View style={s.linea}>
                        <View style={s.barra}>
                          <View style={[s.relleno, { width: `${(g.kg / total) * 100}%` }]} />
                        </View>
                        <Text style={s.parte}>{parte} %</Text>
                      </View>
                    </View>
                    {grupos.length > 1 && (
                      <Ionicons name={abierto ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
                    )}
                  </Pressable>
                  {abierto &&
                    g.ejercicios.map((e) => (
                      <View key={e.exercise_id} style={s.ejercicio}>
                        <View style={{ flex: 1 }}>
                          <Text style={s.ejercicioNombre}>{mayuscula(e.nombre)}</Text>
                          <Text style={s.detalle}>
                            {plural(e.series, 'serie', 'series')} · {plural(e.reps, 'rep', 'reps')}
                          </Text>
                        </View>
                        <Text style={s.ejercicioKg}>{kg(e.kg)}</Text>
                      </View>
                    ))}
                </View>
              );
            })}
            <Text style={s.nota}>
              Series × repeticiones × peso de las series marcadas. Cada ejercicio cuenta entero en su músculo principal.
            </Text>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  etiquetaFila: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  etiqueta: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  valor: { color: colors.text, fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] },
  fondo: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.6)' },
  hoja: {
    position: 'absolute',
    bottom: 0,
    alignSelf: 'center',
    width: '100%',
    maxWidth: 640,
    maxHeight: '80%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingTop: spacing.lg,
  },
  cabecera: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  titulo: { color: colors.text, fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'] },
  contenido: { paddingHorizontal: spacing.md, gap: spacing.sm },
  grupo: { borderRadius: radius.md, backgroundColor: colors.surfaceAlt, overflow: 'hidden' },
  grupoFila: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  linea: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  grupoNombre: { color: colors.text, fontSize: 16, fontWeight: '800' },
  grupoKg: { color: colors.text, fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  barra: { flex: 1, height: 6, borderRadius: radius.pill, backgroundColor: colors.border, overflow: 'hidden' },
  relleno: { height: 6, borderRadius: radius.pill, backgroundColor: colors.accent },
  parte: { minWidth: 40, color: colors.textMuted, fontSize: 12, fontWeight: '700', textAlign: 'right' },
  ejercicio: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  ejercicioNombre: { color: colors.text, fontSize: 14, fontWeight: '600' },
  detalle: { color: colors.textMuted, fontSize: 12 },
  ejercicioKg: { color: colors.text, fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  nota: { color: colors.textMuted, fontSize: 13, paddingHorizontal: spacing.xs, paddingVertical: spacing.xs },
  aviso: { gap: spacing.xs },
  reintentar: { color: colors.accent, fontSize: 14, fontWeight: '700', paddingHorizontal: spacing.xs },
});
