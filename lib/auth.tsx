import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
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
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setCargando(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_evento, nueva) => {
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
