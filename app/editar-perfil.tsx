import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Avatar } from '@/components/avatar';
import { Boton, Campo, Texto } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { quitarAvatar, subirAvatar } from '@/lib/avatar';
import { avisar } from '@/lib/avisos';
import { mensajeError } from '@/lib/errores';
import { supabase } from '@/lib/supabase';
import { colors, spacing } from '@/lib/theme';

const MAX_NOMBRE = 40;

// Cambiar el nombre que se ve y la foto de perfil. El @usuario no se cambia.
export default function EditarPerfil() {
  const { session } = useAuth();
  const usuario = session?.user.id;
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [username, setUsername] = useState('');
  const [nombre, setNombre] = useState('');
  const [foto, setFoto] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<'foto' | 'nombre' | null>(null);

  useEffect(() => {
    if (!usuario) return;
    supabase
      .from('profiles')
      .select('username, display_name, avatar_url')
      .eq('id', usuario)
      .single()
      .then(({ data, error: fallo }) => {
        if (fallo || !data) setError(mensajeError(fallo ?? 'No se encontró tu perfil.'));
        else {
          setUsername(data.username);
          setNombre(data.display_name ?? '');
          setFoto(data.avatar_url);
        }
        setCargando(false);
      });
  }, [usuario]);

  const nombreMostrado = nombre.trim() || username || '…';

  async function elegirFoto() {
    if (!usuario || ocupado) return;
    try {
      const r = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
      if (r.canceled || !r.assets?.[0]) return;
      setOcupado('foto');
      setFoto(await subirAvatar(usuario, r.assets[0]));
    } catch (e) {
      avisar('No se pudo cambiar la foto', mensajeError(e));
    } finally {
      setOcupado(null);
    }
  }

  async function borrarFoto() {
    if (!usuario || ocupado) return;
    setOcupado('foto');
    try {
      await quitarAvatar(usuario);
      setFoto(null);
    } catch (e) {
      avisar('No se pudo quitar la foto', mensajeError(e));
    } finally {
      setOcupado(null);
    }
  }

  async function guardarNombre() {
    if (!usuario || ocupado) return;
    setOcupado('nombre');
    try {
      const limpio = nombre.trim().slice(0, MAX_NOMBRE);
      const { error: fallo } = await supabase
        .from('profiles')
        .update({ display_name: limpio === '' ? null : limpio })
        .eq('id', usuario);
      if (fallo) throw fallo;
      router.back();
    } catch (e) {
      avisar('No se pudo guardar', mensajeError(e));
      setOcupado(null);
    }
  }

  if (cargando) {
    return (
      <View style={s.centro}>
        <ActivityIndicator color={colors.text} />
      </View>
    );
  }
  if (error) {
    return (
      <View style={s.centro}>
        <Texto apagado>No se pudo cargar tu perfil.</Texto>
        <Texto apagado>{error}</Texto>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled">
        <View style={s.foto}>
          <Avatar nombre={nombreMostrado} url={foto} tamano={112} />
          <View style={s.botonesFoto}>
            <Boton
              titulo={foto ? 'Cambiar foto' : 'Elegir foto'}
              variante="secundario"
              onPress={elegirFoto}
              cargando={ocupado === 'foto'}
              estilo={{ flex: 1 }}
            />
            {foto && <Boton titulo="Quitar" variante="peligro" onPress={borrarFoto} estilo={{ flex: 1 }} />}
          </View>
        </View>

        <Campo
          etiqueta="Nombre"
          value={nombre}
          onChangeText={setNombre}
          maxLength={MAX_NOMBRE}
          placeholder={username}
          autoCapitalize="words"
          returnKeyType="done"
          onSubmitEditing={guardarNombre}
        />
        <Texto apagado>Tu usuario es @{username} y no se puede cambiar. Si dejas el nombre vacío se verá el usuario.</Texto>

        <Boton titulo="Guardar" onPress={guardarNombre} cargando={ocupado === 'nombre'} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, backgroundColor: colors.bg, padding: spacing.xl },
  contenido: { padding: spacing.lg, gap: spacing.lg, width: '100%', maxWidth: 460, alignSelf: 'center' },
  foto: { alignItems: 'center', gap: spacing.md },
  botonesFoto: { flexDirection: 'row', gap: spacing.sm, alignSelf: 'stretch' },
});
