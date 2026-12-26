import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { AjustesPrivacidad } from '@/components/ajustes-privacidad';
import { AjustesProgresion } from '@/components/ajustes-progresion';
import { AjustesSpotify } from '@/components/ajustes-spotify';
import { Segmentos } from '@/components/segmentos';
import { Tarjeta } from '@/components/ui';
import { cambiarAjustesGenerales, useAjustesGenerales } from '@/lib/ajustes';
import { OPCIONES_DESCANSO, textoDescanso } from '@/lib/ajustes-generales';
import { colors, spacing } from '@/lib/theme';

// Ajustes de la app. Se guardan en este móvil.
export default function Ajustes() {
  const ajustes = useAjustesGenerales();

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={s.contenido}>
      <Tarjeta>
        <Text style={s.titulo}>Entreno</Text>
        <Text style={s.etiqueta}>Descanso por defecto</Text>
        <Segmentos
          opciones={OPCIONES_DESCANSO.map((n) => ({ valor: String(n), texto: textoDescanso(n) }))}
          valor={String(ajustes.descanso)}
          onCambio={(v) => cambiarAjustesGenerales({ descanso: Number(v) })}
        />
        <Text style={s.nota}>
          Se pone a los ejercicios nuevos. Los que ya tienen un descanso propio (en una rutina o en el entreno) no cambian.
        </Text>
        <View style={s.fila}>
          <View style={{ flex: 1 }}>
            <Text style={s.etiqueta}>Sonido al acabar el descanso</Text>
            <Text style={s.nota}>Un pitido corto que se mezcla con tu música. Respeta el modo silencio del móvil.</Text>
          </View>
          <Switch
            value={ajustes.sonido}
            onValueChange={(sonido) => cambiarAjustesGenerales({ sonido })}
            accessibilityLabel="Sonido al acabar el descanso"
            trackColor={{ false: colors.surfaceAlt, true: colors.accent }}
          />
        </View>
        <View style={s.fila}>
          <View style={{ flex: 1 }}>
            <Text style={s.etiqueta}>Vibrar al acabar el descanso</Text>
          </View>
          <Switch
            value={ajustes.vibrar}
            onValueChange={(vibrar) => cambiarAjustesGenerales({ vibrar })}
            accessibilityLabel="Vibrar al acabar el descanso"
            trackColor={{ false: colors.surfaceAlt, true: colors.accent }}
          />
        </View>
        <Text style={s.nota}>El sonido y la vibración solo funcionan con la app abierta.</Text>
      </Tarjeta>

      <Tarjeta>
        <Text style={s.titulo}>Récords</Text>
        <Text style={s.etiqueta}>Cuándo avisar de un PR o un REC</Text>
        <Segmentos
          opciones={[
            { valor: 'guardar', texto: 'Al guardar' },
            { valor: 'marcar', texto: 'Al marcar la serie' },
          ]}
          valor={ajustes.recordsAlMarcar ? 'marcar' : 'guardar'}
          onCambio={(v) => cambiarAjustesGenerales({ recordsAlMarcar: v === 'marcar' })}
        />
        <Text style={s.nota}>
          {ajustes.recordsAlMarcar
            ? 'Durante el entreno, la serie que sea récord se marca en amarillo. También sale en el resumen final.'
            : 'Los récords solo salen en el resumen, cuando guardas el entreno.'}
        </Text>
      </Tarjeta>

      <AjustesPrivacidad />
      <AjustesProgresion />
      <AjustesSpotify />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  contenido: { padding: spacing.lg, gap: spacing.lg, width: '100%', maxWidth: 640, alignSelf: 'center' },
  titulo: { color: colors.text, fontSize: 17, fontWeight: '800' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.xs },
  etiqueta: { color: colors.text, fontSize: 15, fontWeight: '700' },
  nota: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
});
