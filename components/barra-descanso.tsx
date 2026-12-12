import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { minutos, useEntreno, type Descanso } from '@/lib/entreno';
import { colors, radius, spacing } from '@/lib/theme';

function Accion({ texto, onPress }: { texto: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.boton, pressed && { opacity: 0.6 }]}>
      <Text style={s.botonTexto}>{texto}</Text>
    </Pressable>
  );
}

export function BarraDescanso({ descanso }: { descanso: Descanso }) {
  const { ajustarDescanso, saltarDescanso } = useEntreno();
  const margenes = useSafeAreaInsets();
  const [ahora, setAhora] = useState(Date.now());

  useEffect(() => {
    setAhora(Date.now());
    const reloj = setInterval(() => setAhora(Date.now()), 250);
    return () => clearInterval(reloj);
  }, [descanso.fin]);

  const quedan = Math.max(0, Math.ceil((descanso.fin - ahora) / 1000));
  const parte = Math.min(1, quedan / descanso.total);

  return (
    <View style={[s.barra, { paddingBottom: margenes.bottom + spacing.sm }]}>
      <View style={s.progreso}>
        <View style={[s.relleno, { width: `${parte * 100}%` }]} />
      </View>
      <View style={s.fila}>
        <Accion texto="−15 s" onPress={() => ajustarDescanso(-15)} />
        <Text style={s.cuenta}>{minutos(quedan)}</Text>
        <Accion texto="+15 s" onPress={() => ajustarDescanso(15)} />
        <Accion texto="Saltar" onPress={saltarDescanso} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  barra: { backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  progreso: { height: 4, backgroundColor: colors.surfaceAlt },
  relleno: { height: 4, backgroundColor: colors.accent },
  fila: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  cuenta: { flex: 1, textAlign: 'center', color: colors.text, fontSize: 30, fontWeight: '800', fontVariant: ['tabular-nums'] },
  boton: {
    height: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonTexto: { color: colors.text, fontWeight: '700' },
});
