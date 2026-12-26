import { StyleSheet, Text, TextInput, View } from 'react-native';
import { SelectorFecha } from '@/components/selector-fecha';
import { aISO } from '@/lib/cuerpo';
import type { Horario } from '@/lib/horario-entreno';
import { colors, radius, spacing } from '@/lib/theme';

function Numero({ valor, onCambio, etiqueta }: { valor: string; onCambio: (v: string) => void; etiqueta: string }) {
  return (
    <TextInput
      value={valor}
      onChangeText={(t) => onCambio(t.replace(/\D/g, ''))}
      keyboardType="number-pad"
      maxLength={2}
      selectTextOnFocus
      placeholder="0"
      placeholderTextColor={colors.textMuted}
      accessibilityLabel={etiqueta}
      style={s.numero}
    />
  );
}

// Fecha, hora de inicio y duración de un entreno guardado.
export function CampoHorario({ valor, onCambio }: { valor: Horario; onCambio: (cambios: Partial<Horario>) => void }) {
  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ gap: spacing.xs }}>
        <Text style={s.etiqueta}>Fecha</Text>
        <SelectorFecha valor={valor.fecha} max={aISO(new Date())} onCambio={(fecha) => onCambio({ fecha })} />
      </View>
      <View style={s.fila}>
        <View style={s.mitad}>
          <Text style={s.etiqueta}>Hora de inicio</Text>
          <View style={s.pareja}>
            <Numero valor={valor.hora} onCambio={(hora) => onCambio({ hora })} etiqueta="Hora de inicio, horas" />
            <Text style={s.unidad}>:</Text>
            <Numero valor={valor.minuto} onCambio={(minuto) => onCambio({ minuto })} etiqueta="Hora de inicio, minutos" />
          </View>
        </View>
        <View style={s.mitad}>
          <Text style={s.etiqueta}>Duración</Text>
          <View style={s.pareja}>
            <Numero valor={valor.durHoras} onCambio={(durHoras) => onCambio({ durHoras })} etiqueta="Duración, horas" />
            <Text style={s.unidad}>h</Text>
            <Numero valor={valor.durMinutos} onCambio={(durMinutos) => onCambio({ durMinutos })} etiqueta="Duración, minutos" />
            <Text style={s.unidad}>min</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  etiqueta: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  fila: { flexDirection: 'row', gap: spacing.lg },
  mitad: { flex: 1, gap: spacing.xs },
  pareja: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  numero: {
    flex: 1,
    minWidth: 0,
    height: 50,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
  },
  unidad: { color: colors.textMuted, fontSize: 15, fontWeight: '700' },
});
