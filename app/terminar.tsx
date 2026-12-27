import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { Boton, Campo, Tarjeta, Texto } from '@/components/ui';
import { avisar } from '@/lib/avisos';
import { resumen, useEntreno } from '@/lib/entreno';
import { ejerciciosHechos, guardarEntreno } from '@/lib/guardar-entreno';
import { colors, spacing } from '@/lib/theme';
import { mensajeError } from '@/lib/errores';

function nombrePorDefecto(inicio: number) {
  const hora = new Date(inicio).getHours();
  if (hora >= 6 && hora < 14) return 'Entreno de mañana';
  if (hora >= 14 && hora < 21) return 'Entreno de tarde';
  return 'Entreno de noche';
}

export default function Terminar() {
  const { entreno, descartar } = useEntreno();
  const [nombre, setNombre] = useState(() => (entreno ? entreno.rutina?.nombre ?? nombrePorDefecto(entreno.inicio) : ''));
  const [notas, setNotas] = useState('');
  const [guardando, setGuardando] = useState(false);

  if (!entreno) return null;

  const { series, reps, tonelaje } = resumen(entreno);
  const sinMarcar = entreno.ejercicios.reduce((n, e) => n + e.series.length, 0) - series;
  const ejercicios = ejerciciosHechos(entreno).length;

  async function guardar() {
    if (!entreno) return;
    setGuardando(true);
    try {
      const id = await guardarEntreno(entreno, nombre.trim() || entreno.rutina?.nombre || nombrePorDefecto(entreno.inicio), notas.trim());
      router.dismissAll();
      router.push({ pathname: '/resumen', params: { id } }); // pantalla de resumen con los récords
      descartar(); // ya está en la nube: se quita del móvil
    } catch (e: any) {
      avisar('No se pudo guardar', `${mensajeError(e)}\n\nTu entreno sigue en el móvil.`);
      setGuardando(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.pantalla}>
      <ScrollView contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled">
        <Tarjeta>
          <Texto>
            Ejercicios: {ejercicios} · Series: {series}
          </Texto>
          <Texto>
            Volumen: {reps.toLocaleString('es-ES')} reps · Tonelaje: {tonelaje.toLocaleString('es-ES')} kg
          </Texto>
          {sinMarcar > 0 && <Texto apagado>Series sin marcar que no se guardarán: {sinMarcar}</Texto>}
        </Tarjeta>
        <Campo etiqueta="Nombre" value={nombre} onChangeText={setNombre} maxLength={60} />
        <Campo etiqueta="Notas (opcional)" value={notas} onChangeText={setNotas} multiline style={s.notas} />
        <Boton titulo="Guardar entreno" onPress={guardar} cargando={guardando} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colors.bg },
  contenido: { padding: spacing.lg, gap: spacing.lg, width: '100%', maxWidth: 640, alignSelf: 'center' },
  notas: { height: 100, paddingTop: spacing.md, textAlignVertical: 'top' },
});
