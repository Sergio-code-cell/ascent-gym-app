import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/components/avatar';
import { CifrasEntreno } from '@/components/cifras-entreno';
import { Medalla } from '@/components/medalla';
import { Tarjeta, Texto } from '@/components/ui';
import { haceCuanto, nombreDe, type PerfilBasico } from '@/lib/amigos-util';
import { mayuscula } from '@/lib/ejercicios';
import { contarMedallas, mejorSerie } from '@/lib/entreno-resumen';
import { fecha, textoSerie, type EntrenoGuardado } from '@/lib/historial';
import { colors, radius, spacing } from '@/lib/theme';

const MAX_EJERCICIOS = 3;

// Cuántos récords de cada tipo tiene un entreno: "PR 2  REC 1".
export function ResumenMedallas({ entreno }: { entreno: EntrenoGuardado }) {
  const { pr, rec } = contarMedallas(entreno);
  if (pr === 0 && rec === 0) return null;
  return (
    <View style={s.medallas}>
      {pr > 0 && (
        <View style={s.medallaConCifra}>
          <Medalla tipo="pr" />
          <Text style={s.cifra}>{pr}</Text>
        </View>
      )}
      {rec > 0 && (
        <View style={s.medallaConCifra}>
          <Medalla tipo="rec" />
          <Text style={s.cifra}>{rec}</Text>
        </View>
      )}
    </View>
  );
}

// Un entreno del feed de Inicio: nombre, fecha, cifras, récords y los primeros ejercicios con su mejor serie.
// Con "de" es el entreno de un amigo: arriba se ve quién es. Con "de" o con "ajeno" se abre la versión de solo lectura.
export function TarjetaEntreno({ entreno, de, ajeno = false }: { entreno: EntrenoGuardado; de?: PerfilBasico; ajeno?: boolean }) {
  const ejercicios = entreno.workout_exercises;
  const resto = ejercicios.length - MAX_EJERCICIOS;
  return (
    <Pressable
      onPress={() =>
        router.push(de || ajeno ? { pathname: '/amigos/entreno/[id]', params: { id: entreno.id } } : { pathname: '/entrenos/[id]', params: { id: entreno.id } })
      }
      style={({ pressed }) => pressed && { opacity: 0.7 }}
    >
      <Tarjeta>
        {de && (
          <View style={s.autor}>
            <Avatar nombre={nombreDe(de)} url={de.avatar_url} tamano={32} />
            <Text style={s.autorNombre} numberOfLines={1}>
              {nombreDe(de)}
            </Text>
            <Text style={s.autorFecha}>{haceCuanto(entreno.inicio)}</Text>
          </View>
        )}
        <View style={s.titulo}>
          <Text style={s.nombre} numberOfLines={1}>
            {entreno.nombre}
          </Text>
          <ResumenMedallas entreno={entreno} />
        </View>
        {!de && <Texto apagado>{fecha(entreno.inicio)}</Texto>}
        <CifrasEntreno entreno={entreno} />

        <View style={s.cabeceraLista}>
          <Text style={s.etiqueta}>Ejercicio</Text>
          <Text style={s.etiqueta}>Mejor serie</Text>
        </View>
        {ejercicios.slice(0, MAX_EJERCICIOS).map((e) => {
          const mejor = mejorSerie(e);
          return (
            <View key={e.id} style={s.ejercicio}>
              <Image source={e.exercises?.imagen_url} style={s.miniatura} contentFit="cover" cachePolicy="memory-disk" />
              <Text style={s.ejercicioTexto} numberOfLines={1}>
                {e.workout_sets.length} × {mayuscula(e.exercises?.nombre ?? 'Ejercicio')}
              </Text>
              {mejor && (
                <Text style={s.mejor} numberOfLines={1}>
                  {textoSerie(mejor)}
                </Text>
              )}
            </View>
          );
        })}
        {resto > 0 && <Texto apagado>{resto === 1 ? 'Y 1 ejercicio más' : `Y ${resto} ejercicios más`}</Texto>}
      </Tarjeta>
    </Pressable>
  );
}

const s = StyleSheet.create({
  autor: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  autorNombre: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '700' },
  autorFecha: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  titulo: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  nombre: { flex: 1, color: colors.text, fontSize: 17, fontWeight: '800' },
  medallas: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  medallaConCifra: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  cifra: { color: colors.text, fontSize: 13, fontWeight: '800' },
  cabeceraLista: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.xs },
  etiqueta: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  ejercicio: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  miniatura: { width: 36, height: 36, borderRadius: radius.pill, backgroundColor: '#FFFFFF' },
  ejercicioTexto: { flex: 1, color: colors.text, fontSize: 15 },
  mejor: { maxWidth: '45%', color: colors.textMuted, fontSize: 14, fontWeight: '600' },
});
