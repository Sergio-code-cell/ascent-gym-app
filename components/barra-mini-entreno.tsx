import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useEntreno } from '@/lib/entreno';
import { colors, radius, spacing } from '@/lib/theme';

function duracion(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const dos = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${dos(m)}:${dos(total % 60)}` : `${dos(m)}:${dos(total % 60)}`;
}

// Aviso del entreno en curso, para verlo desde Inicio o Perfil sin perder lo que llevas.
export function BarraMiniEntreno() {
  const { entreno } = useEntreno();
  const [ahora, setAhora] = useState(Date.now());

  useEffect(() => {
    if (!entreno) return;
    setAhora(Date.now());
    const reloj = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(reloj);
  }, [entreno?.inicio]);

  if (!entreno) return null;

  return (
    <Pressable onPress={() => router.push('/entreno-activo')} style={({ pressed }) => [s.barra, pressed && { opacity: 0.8 }]}>
      <Ionicons name="barbell" size={20} color={colors.bg} />
      <Text style={s.texto}>Entreno en curso · {duracion(ahora - entreno.inicio)}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.bg} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  barra: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  texto: { flex: 1, color: colors.bg, fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
