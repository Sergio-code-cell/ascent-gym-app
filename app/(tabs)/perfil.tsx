import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { BarraMiniEntreno } from '@/components/barra-mini-entreno';
import { Boton, Tarjeta, Texto } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { colors, radius, spacing } from '@/lib/theme';

type Perfil = { username: string; display_name: string | null };

export default function PerfilPantalla() {
  const { session } = useAuth();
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

      <Tarjeta>
        <Texto>Estadísticas</Texto>
        <Texto apagado>Entrenos, volumen y récords aparecerán aquí.</Texto>
      </Tarjeta>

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
  inicial: { color: colors.text, fontSize: 30, fontWeight: '800' },
  nombre: { color: colors.text, fontSize: 22, fontWeight: '800' },
});
