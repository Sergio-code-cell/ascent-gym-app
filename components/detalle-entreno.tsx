import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CifrasEntreno } from '@/components/cifras-entreno';
import { Medalla } from '@/components/medalla';
import { ResumenMedallas } from '@/components/tarjeta-entreno';
import { Tarjeta, Texto, Titulo } from '@/components/ui';
import { mayuscula } from '@/lib/ejercicios';
import { fecha, textoSerie, type EntrenoGuardado } from '@/lib/historial';
import { colors, radius, spacing } from '@/lib/theme';

const LETRA_TIPO: Record<string, string> = { calentamiento: 'W', dropset: 'D', fallo: 'F' };
const COLOR_TIPO: Record<string, string> = { calentamiento: colors.pr, dropset: colors.dropset, fallo: colors.danger };

function letraGrupo(grupos: number[], grupo: number) {
  return String.fromCharCode(65 + grupos.indexOf(grupo));
}

// Un entreno entero: cifras, récords, notas y cada ejercicio con sus series.
// Se usa en tu entreno y en el de un amigo. En el de un amigo ("soloLectura") los ejercicios no se abren,
// porque su historial y sus ejercicios propios no son tuyos.
export function DetalleEntreno({ entreno, soloLectura = false }: { entreno: EntrenoGuardado; soloLectura?: boolean }) {
  const grupos = [...new Set(entreno.workout_exercises.map((e) => e.superserie).filter((g): g is number => !!g))];
  return (
    <>
      <View style={{ gap: spacing.xs }}>
        <Titulo>{entreno.nombre}</Titulo>
        <Texto apagado>{fecha(entreno.inicio)}</Texto>
      </View>
      <CifrasEntreno entreno={entreno} />
      <ResumenMedallas entreno={entreno} />
      {entreno.notas && <Texto>{entreno.notas}</Texto>}

      {entreno.workout_exercises.map((e) => {
        const cabecera = (
          <>
            <Image source={e.exercises?.imagen_url} style={s.miniatura} contentFit="cover" cachePolicy="memory-disk" />
            <Text style={s.nombre}>{mayuscula(e.exercises?.nombre ?? 'Ejercicio')}</Text>
          </>
        );
        return (
          <Tarjeta key={e.id}>
            {e.superserie != null && <Texto apagado>Superserie {letraGrupo(grupos, e.superserie)}</Texto>}
            {soloLectura ? (
              <View style={s.ejercicio}>{cabecera}</View>
            ) : (
              <Pressable
                onPress={() => router.push({ pathname: '/ejercicios/[id]', params: { id: e.exercise_id } })}
                style={s.ejercicio}
              >
                {cabecera}
              </Pressable>
            )}
            {e.notas && <Texto apagado>{e.notas}</Texto>}
            {e.workout_sets.map((serie, i) => (
              <View key={serie.orden} style={s.serie}>
                <Text style={[s.numero, serie.tipo_serie !== 'normal' && { color: COLOR_TIPO[serie.tipo_serie] }]}>
                  {serie.tipo_serie !== 'normal' ? LETRA_TIPO[serie.tipo_serie] : i + 1}
                </Text>
                <Text style={s.marca}>{textoSerie(serie)}</Text>
                {serie.es_pr && <Medalla tipo="pr" />}
                {serie.es_rec && <Medalla tipo="rec" />}
              </View>
            ))}
          </Tarjeta>
        );
      })}
    </>
  );
}

const s = StyleSheet.create({
  ejercicio: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  miniatura: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: '#FFFFFF' },
  nombre: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '800' },
  serie: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  numero: { width: 24, textAlign: 'center', color: colors.textMuted, fontWeight: '800' },
  marca: { color: colors.text, fontSize: 15 },
});
