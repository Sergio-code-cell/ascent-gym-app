import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAjustesProgresion } from '@/lib/ajustes';
import { aNumero, useEntreno, type EjercicioEntreno } from '@/lib/entreno';
import type { Subida } from '@/lib/progresion';
import { sugerenciaDeSubida } from '@/lib/progresion-db';
import { colors, radius, spacing } from '@/lib/theme';

const num = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 2 });

// En el entreno: si la última vez llegaste al techo de repeticiones con tu peso más alto, sugiere subir.
// El botón pone ese peso en las series que aún no has hecho (menos calentamientos y dropsets).
export function SugerenciaSubida({ ejercicio }: { ejercicio: EjercicioEntreno }) {
  const ajustes = useAjustesProgresion();
  const { ponerPeso } = useEntreno();
  const [subida, setSubida] = useState<Subida | null>(null);
  const aplica = ejercicio.tipo === 'peso_reps' && ajustes.avisos;

  useEffect(() => {
    if (!aplica) {
      setSubida(null);
      return;
    }
    let vigente = true;
    sugerenciaDeSubida(ejercicio.exercise_id, ajustes, new Date())
      .then((s) => vigente && setSubida(s))
      .catch(() => vigente && setSubida(null)); // es un extra: si falla, no se enseña nada
    return () => {
      vigente = false;
    };
  }, [ejercicio.exercise_id, aplica, ajustes]);

  if (!aplica || !subida) return null;

  const deTrabajo = ejercicio.series.filter((s) => s.tipo === 'normal' || s.tipo === 'fallo');
  const pendientes = deTrabajo.filter((s) => !s.hecha);
  // Si ya has puesto ese peso (o más) en alguna serie, la sugerencia ya no hace falta.
  if (pendientes.length === 0 || deTrabajo.some((s) => aNumero(s.peso) >= subida.pesoSugerido)) return null;

  return (
    <View style={s.caja}>
      <Ionicons name="arrow-up-circle" size={22} color={colors.rec} />
      <View style={{ flex: 1 }}>
        <Text style={s.titulo}>Prueba con {num(subida.pesoSugerido)} kg</Text>
        <Text style={s.texto}>
          La última vez hiciste {subida.series} series con {num(subida.pesoActual)} kg y llegaste a {subida.repsLogradas} reps.
        </Text>
      </View>
      <Pressable
        onPress={() =>
          ponerPeso(
            ejercicio.clave,
            pendientes.map((p) => p.clave),
            String(subida.pesoSugerido).replace('.', ',')
          )
        }
        accessibilityRole="button"
        accessibilityLabel={`Poner ${num(subida.pesoSugerido)} kilos en las series sin hacer`}
        style={s.boton}
      >
        <Text style={s.botonTexto}>Usar</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  caja: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.rec,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  titulo: { color: colors.rec, fontSize: 15, fontWeight: '800' },
  texto: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
  boton: { backgroundColor: colors.rec, borderRadius: radius.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  botonTexto: { color: colors.bg, fontSize: 14, fontWeight: '800' },
});
