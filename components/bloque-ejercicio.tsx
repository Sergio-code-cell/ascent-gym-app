import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { avisar, confirmar } from '@/lib/avisos';
import { mayuscula } from '@/lib/ejercicios';
import { aNumero, DESCANSO_POR_DEFECTO, minutos, useEntreno, type EjercicioEntreno, type Serie } from '@/lib/entreno';
import { colors, radius, spacing } from '@/lib/theme';

function FilaSerie({
  ejercicio,
  serie,
  numero,
  descanso,
}: {
  ejercicio: string;
  serie: Serie;
  numero: number;
  descanso: number;
}) {
  const { cambiarSerie, quitarSerie, empezarDescanso } = useEntreno();

  function marcar() {
    if (!serie.hecha && !aNumero(serie.reps)) {
      avisar('Faltan las repeticiones', 'Escribe cuántas has hecho antes de marcar la serie.');
      return;
    }
    cambiarSerie(ejercicio, serie.clave, { hecha: !serie.hecha });
    if (!serie.hecha) empezarDescanso(descanso);
  }

  return (
    <View style={[s.fila, serie.hecha && s.filaHecha]}>
      <Pressable
        onPress={() => confirmar(`Borrar serie ${numero}`, '', 'Borrar', () => quitarSerie(ejercicio, serie.clave))}
        accessibilityLabel={`Serie ${numero}, tocar para borrar`}
        style={s.numero}
      >
        <Text style={s.numeroTexto}>{numero}</Text>
      </Pressable>
      <TextInput
        value={serie.peso}
        onChangeText={(peso) => cambiarSerie(ejercicio, serie.clave, { peso })}
        keyboardType="decimal-pad"
        placeholder="0"
        placeholderTextColor={colors.textMuted}
        selectTextOnFocus
        maxLength={6}
        accessibilityLabel={`Peso de la serie ${numero}`}
        style={s.campo}
      />
      <TextInput
        value={serie.reps}
        onChangeText={(reps) => cambiarSerie(ejercicio, serie.clave, { reps: reps.replace(/\D/g, '') })}
        keyboardType="number-pad"
        placeholder="0"
        placeholderTextColor={colors.textMuted}
        selectTextOnFocus
        maxLength={4}
        accessibilityLabel={`Repeticiones de la serie ${numero}`}
        style={s.campo}
      />
      <Pressable onPress={marcar} accessibilityLabel={`Marcar serie ${numero}`} style={s.check}>
        <Ionicons
          name={serie.hecha ? 'checkmark-circle' : 'checkmark-circle-outline'}
          size={30}
          color={serie.hecha ? colors.rec : colors.textMuted}
        />
      </Pressable>
    </View>
  );
}

export function BloqueEjercicio({ ejercicio }: { ejercicio: EjercicioEntreno }) {
  const { anadirSerie, quitarEjercicio, cambiarDescanso } = useEntreno();
  const descanso = ejercicio.descanso ?? DESCANSO_POR_DEFECTO;

  return (
    <View style={s.bloque}>
      <View style={s.cabecera}>
        <Pressable
          onPress={() => router.push({ pathname: '/ejercicios/[id]', params: { id: ejercicio.exercise_id } })}
          style={s.titulo}
        >
          <Image source={ejercicio.imagen_url} style={s.miniatura} contentFit="cover" cachePolicy="memory-disk" />
          <Text style={s.nombre} numberOfLines={2}>
            {mayuscula(ejercicio.nombre)}
          </Text>
        </Pressable>
        <Pressable
          onPress={() =>
            confirmar('Quitar ejercicio', 'Se borrarán sus series.', 'Quitar', () => quitarEjercicio(ejercicio.clave))
          }
          hitSlop={12}
          accessibilityLabel="Quitar ejercicio"
        >
          <Ionicons name="trash-outline" size={20} color={colors.textMuted} />
        </Pressable>
      </View>

      <View style={s.descanso}>
        <Ionicons name="timer-outline" size={18} color={colors.textMuted} />
        <Text style={s.descansoTexto}>Descanso</Text>
        <Pressable
          onPress={() => cambiarDescanso(ejercicio.clave, Math.max(0, descanso - 15))}
          accessibilityLabel="Menos descanso"
          style={s.paso}
        >
          <Ionicons name="remove" size={18} color={colors.text} />
        </Pressable>
        <Text style={s.tiempo}>{descanso ? minutos(descanso) : 'No'}</Text>
        <Pressable
          onPress={() => cambiarDescanso(ejercicio.clave, Math.min(600, descanso + 15))}
          accessibilityLabel="Más descanso"
          style={s.paso}
        >
          <Ionicons name="add" size={18} color={colors.text} />
        </Pressable>
      </View>

      <View style={s.fila}>
        <Text style={[s.columna, s.numero]}>Serie</Text>
        <Text style={[s.columna, s.encabezado]}>Kg</Text>
        <Text style={[s.columna, s.encabezado]}>Reps</Text>
        <View style={s.check} />
      </View>

      {ejercicio.series.map((serie, i) => (
        <FilaSerie key={serie.clave} ejercicio={ejercicio.clave} serie={serie} numero={i + 1} descanso={descanso} />
      ))}

      <Pressable onPress={() => anadirSerie(ejercicio.clave)} style={s.anadir}>
        <Text style={s.anadirTexto}>+ Añadir serie</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  bloque: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.xs,
  },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.sm },
  titulo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  miniatura: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: '#FFFFFF' },
  nombre: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '800' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 2, borderRadius: radius.sm },
  filaHecha: { backgroundColor: 'rgba(61,220,151,0.14)' },
  columna: { color: colors.textMuted, fontSize: 12, fontWeight: '700', textAlign: 'center' },
  encabezado: { flex: 1 },
  numero: { width: 44, alignItems: 'center', justifyContent: 'center' },
  numeroTexto: { color: colors.text, fontSize: 15, fontWeight: '800' },
  campo: {
    flex: 1,
    minWidth: 0,
    height: 40,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    color: colors.text,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
  },
  check: { width: 44, height: 40, alignItems: 'center', justifyContent: 'center' },
  descanso: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  descansoTexto: { flex: 1, color: colors.textMuted, fontSize: 14 },
  paso: {
    width: 36,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tiempo: { minWidth: 40, textAlign: 'center', color: colors.text, fontWeight: '700', fontVariant: ['tabular-nums'] },
  anadir: { alignItems: 'center', paddingVertical: spacing.md },
  anadirTexto: { color: colors.accent, fontSize: 15, fontWeight: '700' },
});
