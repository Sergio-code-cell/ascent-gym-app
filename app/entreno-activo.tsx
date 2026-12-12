import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BarraDescanso } from '@/components/barra-descanso';
import { BloqueEjercicio } from '@/components/bloque-ejercicio';
import { Boton, Texto } from '@/components/ui';
import { avisar, confirmar } from '@/lib/avisos';
import { resumen, useEntreno } from '@/lib/entreno';
import { colors, spacing } from '@/lib/theme';

function duracion(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const dos = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${dos(m)}:${dos(total % 60)}` : `${dos(m)}:${dos(total % 60)}`;
}

function Cronometro({ inicio }: { inicio: number }) {
  const [ahora, setAhora] = useState(Date.now());
  useEffect(() => {
    const reloj = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(reloj);
  }, []);
  return <Text style={[s.valor, { color: colors.accent }]}>{duracion(ahora - inicio)}</Text>;
}

function Dato({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={s.etiqueta}>{etiqueta}</Text>
      {children}
    </View>
  );
}

export default function EntrenoEnCurso() {
  const { entreno, cargado, descartar } = useEntreno();

  if (!entreno) {
    return (
      <View style={s.vacio}>
        {cargado ? <Texto apagado>No hay ningún entreno en curso.</Texto> : <ActivityIndicator color={colors.text} />}
      </View>
    );
  }

  const { series, volumen } = resumen(entreno);

  function terminar() {
    if (series === 0) {
      avisar('Nada que guardar', 'Marca al menos una serie, o descarta el entreno.');
      return;
    }
    router.push('/terminar');
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.pantalla}>
      <View style={s.marcador}>
        <Dato etiqueta="Duración">
          <Cronometro inicio={entreno.inicio} />
        </Dato>
        <Dato etiqueta="Volumen">
          <Text style={s.valor}>{volumen.toLocaleString('es-ES')} kg</Text>
        </Dato>
        <Dato etiqueta="Series">
          <Text style={s.valor}>{series}</Text>
        </Dato>
      </View>

      <ScrollView contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        {entreno.ejercicios.length === 0 && <Texto apagado>Añade un ejercicio para empezar.</Texto>}
        {entreno.ejercicios.map((e) => (
          <BloqueEjercicio key={e.clave} ejercicio={e} />
        ))}
        <Boton titulo="Añadir ejercicios" variante="secundario" onPress={() => router.push('/ejercicios/selector')} />
        <Boton titulo="Terminar entreno" onPress={terminar} />
        <Boton
          titulo="Descartar entreno"
          variante="peligro"
          onPress={() =>
            confirmar('Descartar entreno', 'Se perderá todo lo anotado.', 'Descartar', () => {
              descartar();
              router.back();
            })
          }
        />
      </ScrollView>

      {entreno.descanso && <BarraDescanso descanso={entreno.descanso} />}
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colors.bg, width: '100%', maxWidth: 640, alignSelf: 'center' },
  vacio: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  marcador: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  etiqueta: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  valor: { color: colors.text, fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'] },
  contenido: { padding: spacing.md, paddingBottom: spacing.xxl * 2, gap: spacing.md },
});
