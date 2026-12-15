import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Boton } from '@/components/ui';
import { LETRAS_DIAS, compararMeses, mesDe, nombreMes, semanasDelMes, sumarMeses, type Mes } from '@/lib/calendario';
import { deISO, fechaRelativa } from '@/lib/cuerpo';
import { colors, radius, spacing } from '@/lib/theme';

// Un botón con la fecha elegida que abre un calendario. Fechas como "2026-12-15".
// No deja elegir días posteriores a "max" (normalmente hoy). "marcadas" son días que ya tienen algo y se ven con un punto.
export function SelectorFecha({
  valor,
  onCambio,
  max,
  marcadas,
}: {
  valor: string;
  onCambio: (fecha: string) => void;
  max: string;
  marcadas?: ReadonlySet<string>;
}) {
  const [abierto, setAbierto] = useState(false);
  const [mes, setMes] = useState<Mes>(() => mesDe(deISO(valor)));
  const mesMax = mesDe(deISO(max));

  function abrir() {
    setMes(mesDe(deISO(valor))); // se abre en el mes de la fecha elegida
    setAbierto(true);
  }

  function elegir(fecha: string) {
    onCambio(fecha);
    setAbierto(false);
  }

  return (
    <>
      <Pressable onPress={abrir} accessibilityRole="button" accessibilityLabel="Elegir fecha" style={s.boton}>
        <Ionicons name="calendar-outline" size={20} color={colors.textMuted} />
        <Text style={s.botonTexto} numberOfLines={1}>
          {fechaRelativa(valor, max)}
        </Text>
        <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
      </Pressable>

      <Modal visible={abierto} transparent animationType="fade" onRequestClose={() => setAbierto(false)}>
        <Pressable style={s.fondo} onPress={() => setAbierto(false)}>
          <Pressable style={s.tarjeta} onPress={() => {}}>
            <View style={s.cabecera}>
              <Pressable onPress={() => setMes(sumarMeses(mes, -1))} hitSlop={12} accessibilityLabel="Mes anterior" style={s.flecha}>
                <Ionicons name="chevron-back" size={22} color={colors.text} />
              </Pressable>
              <Text style={s.mes}>{nombreMes(mes)}</Text>
              <Pressable
                onPress={() => setMes(sumarMeses(mes, 1))}
                disabled={compararMeses(mes, mesMax) >= 0}
                hitSlop={12}
                accessibilityLabel="Mes siguiente"
                style={[s.flecha, compararMeses(mes, mesMax) >= 0 && { opacity: 0.3 }]}
              >
                <Ionicons name="chevron-forward" size={22} color={colors.text} />
              </Pressable>
            </View>

            <View style={s.semana}>
              {LETRAS_DIAS.map((l) => (
                <Text key={l} style={s.letra}>
                  {l}
                </Text>
              ))}
            </View>

            {semanasDelMes(mes).map((semana, i) => (
              <View key={i} style={s.semana}>
                {semana.map((dia, j) => {
                  if (!dia) return <View key={j} style={s.celda} />;
                  const futuro = dia > max;
                  const elegido = dia === valor;
                  return (
                    <Pressable
                      key={j}
                      onPress={() => elegir(dia)}
                      disabled={futuro}
                      accessibilityLabel={dia}
                      accessibilityState={{ selected: elegido, disabled: futuro }}
                      style={[s.celda, s.dia, dia === max && s.hoy, elegido && s.elegido]}
                    >
                      <Text style={[s.diaTexto, futuro && { color: colors.border }, elegido && { color: colors.bg }]}>
                        {Number(dia.slice(8))}
                      </Text>
                      {marcadas?.has(dia) && <View style={[s.punto, elegido && { backgroundColor: colors.bg }]} />}
                    </Pressable>
                  );
                })}
              </View>
            ))}

            <View style={s.pie}>
              <Boton titulo="Hoy" variante="secundario" estilo={{ flex: 1 }} onPress={() => elegir(max)} />
              <Boton titulo="Cerrar" variante="secundario" estilo={{ flex: 1 }} onPress={() => setAbierto(false)} />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  boton: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  botonTexto: { flex: 1, color: colors.text, fontSize: 16 },
  fondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  tarjeta: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.xs,
  },
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs },
  flecha: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  mes: { color: colors.text, fontSize: 17, fontWeight: '800' },
  semana: { flexDirection: 'row' },
  letra: { flex: 1, textAlign: 'center', color: colors.textMuted, fontSize: 12, fontWeight: '700', paddingVertical: spacing.xs },
  celda: { flex: 1, aspectRatio: 1, maxHeight: 44 },
  dia: { alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: 'transparent' },
  hoy: { borderColor: colors.accent },
  elegido: { backgroundColor: colors.silver, borderColor: colors.silver },
  diaTexto: { color: colors.text, fontSize: 15, fontWeight: '600' },
  punto: { position: 'absolute', bottom: 5, width: 4, height: 4, borderRadius: 2, backgroundColor: colors.accent },
  pie: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
});
