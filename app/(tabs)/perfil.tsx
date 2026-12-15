import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AjustesProgresion } from '@/components/ajustes-progresion';
import { AjustesSpotify } from '@/components/ajustes-spotify';
import { BarraMiniEntreno } from '@/components/barra-mini-entreno';
import { PanelEstadisticas } from '@/components/panel-estadisticas';
import { TarjetaCuerpo } from '@/components/tarjeta-cuerpo';
import { Boton, Texto } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { colors, radius, spacing } from '@/lib/theme';

type Perfil = { username: string; display_name: string | null };

export default function PerfilPantalla() {
  const { session } = useAuth();
  const router = useRouter();
  const [perfil, setPerfil] = useState<Perfil | null>(null);

  useEffect(() => {
    if (!session) return;
    supabase
      .from('profiles')
      .select('username, display_name')
      .eq('id', session.user.id)
      .single()
      .then(({ data }) => setPerfil(data));
  }, [session]);

  const nombre = perfil?.display_name || perfil?.username || '…';

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={s.contenido}>
      <BarraMiniEntreno />
      <View style={s.cabecera}>
        <View style={s.avatar}>
          <Text style={s.inicial}>{nombre.charAt(0).toUpperCase()}</Text>
        </View>
        <View>
          <Text style={s.nombre}>{nombre}</Text>
          {perfil && <Texto apagado>@{perfil.username}</Texto>}
        </View>
      </View>

      <TarjetaCuerpo />

      <PanelEstadisticas />

      <View style={s.masEstadisticas}>
        <Text style={s.seccion}>Más estadísticas</Text>
        <Pressable onPress={() => router.push('/estadisticas/series-por-musculo')} style={s.enlace} accessibilityRole="button">
          <Ionicons name="trending-up-outline" size={22} color={colors.accent} />
          <View style={{ flex: 1 }}>
            <Text style={s.enlaceTitulo}>Series por músculo</Text>
            <Text style={s.enlaceTexto}>Cuántas series haces de cada músculo a lo largo del tiempo</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
        </Pressable>
        <Pressable onPress={() => router.push('/estadisticas/distribucion')} style={s.enlace} accessibilityRole="button">
          <Ionicons name="pie-chart-outline" size={22} color={colors.accent} />
          <View style={{ flex: 1 }}>
            <Text style={s.enlaceTitulo}>Distribución muscular</Text>
            <Text style={s.enlaceTexto}>Cómo reparte tu trabajo entre espalda, pecho, piernas…</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
        </Pressable>
      </View>

      <AjustesProgresion />
      <AjustesSpotify />

      <Boton titulo="Cerrar sesión" variante="peligro" onPress={() => supabase.auth.signOut()} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  contenido: { padding: spacing.lg, gap: spacing.lg, width: '100%', maxWidth: 640, alignSelf: 'center' },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 2,
    borderColor: colors.silverDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  masEstadisticas: { gap: spacing.sm },
  seccion: { color: colors.text, fontSize: 17, fontWeight: '800' },
  enlace: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  enlaceTitulo: { color: colors.text, fontSize: 16, fontWeight: '700' },
  enlaceTexto: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
  inicial: { color: colors.text, fontSize: 30, fontWeight: '800' },
  nombre: { color: colors.text, fontSize: 22, fontWeight: '800' },
});
