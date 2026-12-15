import { Image } from 'expo-image';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Boton, Campo } from '@/components/ui';
import { supabase, supabaseConfigurado } from '@/lib/supabase';
import { colors, spacing } from '@/lib/theme';
import { mensajeError } from '@/lib/errores';

function aviso(titulo: string, mensaje: string) {
  if (Platform.OS === 'web') window.alert(`${titulo}\n\n${mensaje}`);
  else Alert.alert(titulo, mensaje);
}

export default function Login() {
  const [modo, setModo] = useState<'entrar' | 'registro'>('entrar');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [usuario, setUsuario] = useState('');
  const [cargando, setCargando] = useState(false);

  async function enviar() {
    if (!supabaseConfigurado) {
      aviso('Falta configurar Supabase', 'Rellena el archivo .env con la URL y la clave de tu proyecto.');
      return;
    }
    if (!email || !password || (modo === 'registro' && !usuario)) {
      aviso('Faltan datos', 'Rellena todos los campos.');
      return;
    }
    setCargando(true);
    try {
      if (modo === 'entrar') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else {
        const nombre = usuario.trim().toLowerCase();
        if (!/^[a-z0-9_.]{3,20}$/.test(nombre)) {
          throw new Error('El usuario debe tener de 3 a 20 caracteres: letras, números, punto o guion bajo.');
        }
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { username: nombre } },
        });
        if (error) throw error;
        if (!data.session) {
          aviso('Revisa tu correo', 'Te hemos enviado un enlace para confirmar la cuenta.');
          setModo('entrar');
        }
      }
    } catch (e: any) {
      aviso('No se pudo continuar', traducirError(e?.message ?? String(e)));
    } finally {
      setCargando(false);
    }
  }

  return (
    <SafeAreaView style={s.pantalla}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled">
          <Image source={require('@/assets/logo-horizontal.png')} style={s.logo} contentFit="contain" />
          <Text style={s.lema}>Registra cada serie. Supera cada marca.</Text>

          <View style={s.formulario}>
            {modo === 'registro' && (
              <Campo
                etiqueta="Nombre de usuario"
                value={usuario}
                onChangeText={setUsuario}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="tu_usuario"
              />
            )}
            <Campo
              etiqueta="Correo"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              placeholder="tu@correo.com"
            />
            <Campo
              etiqueta="Contraseña"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'}
              placeholder="Mínimo 6 caracteres"
            />
            <Boton
              titulo={modo === 'entrar' ? 'Iniciar sesión' : 'Crear cuenta'}
              onPress={enviar}
              cargando={cargando}
              estilo={{ marginTop: spacing.sm }}
            />
          </View>

          <Pressable onPress={() => setModo(modo === 'entrar' ? 'registro' : 'entrar')} style={{ padding: spacing.md }}>
            <Text style={s.cambiar}>
              {modo === 'entrar' ? '¿No tienes cuenta? ' : '¿Ya tienes cuenta? '}
              <Text style={{ color: colors.text, fontWeight: '700' }}>
                {modo === 'entrar' ? 'Regístrate' : 'Inicia sesión'}
              </Text>
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function traducirError(m: string) {
  if (m.includes('Invalid login credentials')) return 'Correo o contraseña incorrectos.';
  if (m.includes('User already registered')) return 'Ya existe una cuenta con ese correo.';
  if (m.includes('Password should be')) return 'La contraseña debe tener al menos 6 caracteres.';
  if (m.includes('Email not confirmed')) return 'Confirma tu correo antes de entrar.';
  if (m.includes('profiles_username_key') || m.includes('Database error saving new user'))
    return 'Ese nombre de usuario ya está cogido.';
  return mensajeError(m);
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colors.bg },
  contenido: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.lg,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
  },
  logo: { width: '100%', height: 80 },
  lema: { color: colors.textMuted, textAlign: 'center', fontSize: 15, marginBottom: spacing.lg },
  formulario: { gap: spacing.md },
  cambiar: { color: colors.textMuted, textAlign: 'center', fontSize: 15 },
});
