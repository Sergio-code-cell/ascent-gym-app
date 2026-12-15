import { StyleSheet, Switch, Text, View } from 'react-native';
import { Segmentos } from '@/components/segmentos';
import { Tarjeta, Texto } from '@/components/ui';
import { cambiarAjustesProgresion, useAjustesProgresion } from '@/lib/ajustes';
import { OPCIONES_REPS_TECHO } from '@/lib/progresion';
import { colors, spacing } from '@/lib/theme';

// En el Perfil: activar o desactivar los avisos de progresión y elegir a cuántas repeticiones toca subir peso.
export function AjustesProgresion() {
  const ajustes = useAjustesProgresion();

  return (
    <Tarjeta>
      <Text style={s.titulo}>Progresión</Text>
      <View style={s.fila}>
        <View style={{ flex: 1 }}>
          <Text style={s.etiqueta}>Avisos de progresión</Text>
          <Text style={s.nota}>Te avisa cuando te estancas en un ejercicio y cuándo toca subir peso.</Text>
        </View>
        <Switch
          value={ajustes.avisos}
          onValueChange={(avisos) => cambiarAjustesProgresion({ avisos })}
          accessibilityLabel="Avisos de progresión"
          trackColor={{ false: colors.surfaceAlt, true: colors.accent }}
        />
      </View>
      {ajustes.avisos && (
        <View style={{ gap: spacing.sm }}>
          <Text style={s.etiqueta}>Subir peso a partir de</Text>
          <Segmentos
            opciones={OPCIONES_REPS_TECHO.map((n) => ({ valor: String(n), texto: `${n} reps` }))}
            valor={String(ajustes.repsTecho)}
            onCambio={(v) => cambiarAjustesProgresion({ repsTecho: Number(v) })}
          />
          <Texto apagado>Cuando en todas las series con tu peso más alto llegues a estas repeticiones, te sugiero subir.</Texto>
        </View>
      )}
    </Tarjeta>
  );
}

const s = StyleSheet.create({
  titulo: { color: colors.text, fontSize: 17, fontWeight: '800' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  etiqueta: { color: colors.text, fontSize: 15, fontWeight: '700' },
  nota: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
});
