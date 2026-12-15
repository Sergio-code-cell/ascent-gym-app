import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { invalidarAnterior } from './anterior';
import { supabase } from './supabase';

type AuthState = {
  session: Session | null;
  cargando: boolean;
};

const AuthContext = createContext<AuthState>({ session: null, cargando: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    // La caché de "Anterior" es de cada cuenta: al cambiar de usuario se vacía.
    let usuario: string | null | undefined;
    const recordar = (nueva: Session | null) => {
      const id = nueva?.user.id ?? null;
      if (usuario !== undefined && usuario !== id) invalidarAnterior();
      usuario = id;
    };

    supabase.auth
      .getSession()
      .then(({ data }) => {
        recordar(data.session);
        setSession(data.session);
      })
      .catch(() => setSession(null))
      .finally(() => setCargando(false));

    const { data: sub } = supabase.auth.onAuthStateChange((_evento, nueva) => {
      recordar(nueva);
      setSession(nueva);
    });

    // En el móvil, refrescar el token solo mientras la app está en primer plano.
    const appState =
      Platform.OS !== 'web'
        ? AppState.addEventListener('change', (estado) => {
            if (estado === 'active') supabase.auth.startAutoRefresh();
            else supabase.auth.stopAutoRefresh();
          })
        : null;

    return () => {
      sub.subscription.unsubscribe();
      appState?.remove();
    };
  }, []);

  return <AuthContext.Provider value={{ session, cargando }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
