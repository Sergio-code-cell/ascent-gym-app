import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { View } from 'react-native';
import { AvisoSinConexion } from '@/components/aviso-sin-conexion';
import { AuthProvider, useAuth } from '@/lib/auth';
import { EntrenoProvider } from '@/lib/entreno';
import { colors } from '@/lib/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});
SystemUI.setBackgroundColorAsync(colors.bg).catch(() => {});

// Cabecera de las pantallas que se abren encima de las pestañas.
const cabecera = {
  headerShown: true,
  headerStyle: { backgroundColor: colors.bg },
  headerTintColor: colors.text,
  headerShadowVisible: false,
  headerBackButtonDisplayMode: 'minimal',
} as const;

function Navegacion() {
  const { session, cargando } = useAuth();

  useEffect(() => {
    if (!cargando) SplashScreen.hideAsync().catch(() => {});
  }, [cargando]);

  if (cargando) return null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <AvisoSinConexion />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        {/* Con sesión: la app. Sin sesión: inicio de sesión. */}
        <Stack.Protected guard={!!session}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="entreno-activo" options={{ ...cabecera, title: 'Entreno' }} />
          <Stack.Screen name="entrenos/[id]" options={{ ...cabecera, title: 'Entrenamiento' }} />
          <Stack.Screen name="entrenos/editar" options={{ ...cabecera, title: 'Editar entreno' }} />
          <Stack.Screen name="terminar" options={{ ...cabecera, title: 'Terminar entreno' }} />
          <Stack.Screen name="rutinas/editor" options={{ ...cabecera, title: 'Rutina' }} />
          <Stack.Screen
            name="resumen"
            options={{ ...cabecera, title: 'Resumen', headerBackVisible: false, gestureEnabled: false }}
          />
          <Stack.Screen name="ejercicios/selector" options={{ ...cabecera, title: 'Añadir ejercicios' }} />
          <Stack.Screen name="ejercicios/index" options={{ ...cabecera, title: 'Ejercicios' }} />
          <Stack.Screen name="ejercicios/formulario" options={{ ...cabecera, title: 'Nuevo ejercicio' }} />
          <Stack.Screen name="ejercicios/[id]" options={{ ...cabecera, title: 'Ejercicio' }} />
          <Stack.Screen name="estadisticas/series-por-musculo" options={{ ...cabecera, title: 'Series por músculo' }} />
          <Stack.Screen name="estadisticas/distribucion" options={{ ...cabecera, title: 'Distribución muscular' }} />
          <Stack.Screen name="cuerpo/index" options={{ ...cabecera, title: 'Cuerpo' }} />
          <Stack.Screen name="cuerpo/registro" options={{ ...cabecera, title: 'Registro' }} />
          <Stack.Screen name="amigos/index" options={{ ...cabecera, title: 'Amigos' }} />
          <Stack.Screen name="amigos/[id]" options={{ ...cabecera, title: 'Perfil' }} />
          <Stack.Screen name="amigos/seccion" options={{ ...cabecera, title: 'Amigo' }} />
          <Stack.Screen name="amigos/entreno/[id]" options={{ ...cabecera, title: 'Entrenamiento' }} />
          <Stack.Screen name="ajustes" options={{ ...cabecera, title: 'Ajustes' }} />
          <Stack.Screen name="editar-perfil" options={{ ...cabecera, title: 'Editar perfil' }} />
        </Stack.Protected>
        <Stack.Protected guard={!session}>
          <Stack.Screen name="login" />
        </Stack.Protected>
      </Stack>
    </View>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="light" />
      <EntrenoProvider>
        <Navegacion />
      </EntrenoProvider>
    </AuthProvider>
  );
}
