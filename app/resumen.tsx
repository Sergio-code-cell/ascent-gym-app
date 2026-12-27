import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CifrasEntreno } from '@/components/cifras-entreno';
import { Medalla } from '@/components/medalla';
import { ProgresionResumen } from '@/components/progresion-resumen';
import { Boton, Tarjeta, Texto, Titulo } from '@/components/ui';
import { mayuscula } from '@/lib/ejercicios';
import { fecha, obtenerEntreno, textoSerieConLado, type EntrenoGuardado } from '@/lib/historial';
import { cuentaParaRecords, unRmEstimado } from '@/lib/records';
import { colors, spacing } from '@/lib/theme';
import { esCorporal } from '@/lib/util-entreno';
import { mensajeError } from '@/lib/errores';

const kg = (n: number) => `${n.toLocaleString('es-ES')} kg`;

// Lo mejor que se puede levantar una vez, según las series de este entreno.
function mejorRm(e: EntrenoGuardado['workout_exercises'][number]) {
  let mejor = 0;
  for (const s of e.workout_sets) {
    const peso = Number(s.peso_kg ?? 0);
    const reps = Number(s.reps ?? 0);
    if (!cuentaParaRecords({ peso, reps, tipo: s.tipo_serie })) continue;
    mejor = Math.max(mejor, unRmEstimado(peso, reps) ?? 0);
  }
  return mejor;
}

// Pantalla que aparece justo después de guardar un entreno.
export default function Resumen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [entreno, setEntreno] = useState<EntrenoGuardado | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    obtenerEntreno(id)
      .then(setEntreno)
      .catch((e) => setError(mensajeError(e)));
  }, [id]);

  const salir = () => router.dismissAll();

  if (!entreno) {
    return (
      <View style={s.centrado}>
        {error ? (
          <>
            <Texto>Tu entreno se ha guardado, pero no se ha podido cargar el resumen.</Texto>
            <Texto apagado>{error}</Texto>
            <Boton titulo="Listo" onPress={salir} />
          </>
        ) : (
          <ActivityIndicator color={colors.text} />
        )}
      </View>
    );
  }

  const conRecords = entreno.workout_exercises.filter((e) => e.workout_sets.some((x) => x.es_pr || x.es_rec));
  // En los de peso corporal el peso apuntado es solo el lastre: con eso el 1RM no diría nada.
  const conRm = entreno.workout_exercises
    .filter((e) => !esCorporal(e.exercises?.equipamiento))
    .map((e) => ({ e, rm: mejorRm(e) }))
    .filter((x) => x.rm > 0);
  // Solo los ejercicios de peso y repeticiones tienen avisos de progresión.
  const paraAvisos = entreno.workout_exercises
    .filter((e) => e.exercises?.tipo === 'peso_reps')
    .map((e) => ({ exercise_id: e.exercise_id, nombre: e.exercises?.nombre ?? 'Ejercicio', equipamiento: e.exercises?.equipamiento ?? null }));

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={s.contenido}>
      <View style={{ gap: spacing.xs }}>
        <Titulo>¡Entreno guardado!</Titulo>
        <Texto apagado>
          {entreno.nombre} · {fecha(entreno.inicio)}
        </Texto>
      </View>

      <Tarjeta>
        <CifrasEntreno entreno={entreno} />
      </Tarjeta>

      <Tarjeta>
        <Text style={s.cabecera}>Récords</Text>
        {conRecords.length === 0 ? (
          <Texto apagado>Hoy no has batido ningún récord. ¡A por el siguiente entreno!</Texto>
        ) : (
          <>
            <Texto>
              {entreno.num_records === 1 ? '1 récord nuevo' : `${entreno.num_records} récords nuevos`}
            </Texto>
            {conRecords.map((e) => (
              <View key={e.id} style={s.bloque}>
                <Text style={s.nombre}>{mayuscula(e.exercises?.nombre ?? 'Ejercicio')}</Text>
                {e.workout_sets
                  .filter((x) => x.es_pr || x.es_rec)
                  .map((x) => (
                    <View key={x.orden} style={s.fila}>
                      <View style={s.medallas}>
                        {x.es_pr && <Medalla tipo="pr" />}
                        {x.es_rec && <Medalla tipo="rec" />}
                      </View>
                      <Text style={s.marca}>{textoSerieConLado(x)}</Text>
                    </View>
                  ))}
              </View>
            ))}
            <Texto apagado>PR = más peso que nunca · REC = más tonelaje (peso × reps) en una serie.</Texto>
          </>
        )}
      </Tarjeta>

      {conRm.length > 0 && (
        <Tarjeta>
          <Text style={s.cabecera}>1RM estimado</Text>
          {conRm.map(({ e, rm }) => (
            <View key={e.id} style={s.fila}>
              <Text style={[s.marca, { flex: 1 }]} numberOfLines={1}>
                {mayuscula(e.exercises?.nombre ?? 'Ejercicio')}
              </Text>
              <Text style={s.valorRm}>{kg(rm)}</Text>
            </View>
          ))}
          <Texto apagado>Lo máximo que podrías levantar una sola vez, calculado con tus mejores series.</Texto>
        </Tarjeta>
      )}

      <ProgresionResumen ejercicios={paraAvisos} />

      <Boton titulo="Listo" onPress={salir} />
      <Boton
        titulo="Guardar como rutina"
        variante="secundario"
        onPress={() => router.push({ pathname: '/rutinas/editor', params: { desdeEntreno: entreno.id } })}
      />
      <Boton
        titulo="Ver entreno"
        variante="secundario"
        onPress={() => router.replace({ pathname: '/entrenos/[id]', params: { id: entreno.id } })}
      />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  contenido: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  centrado: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    padding: spacing.xl,
    backgroundColor: colors.bg,
  },
  cabecera: { color: colors.text, fontSize: 17, fontWeight: '800' },
  bloque: { gap: spacing.xs, marginTop: spacing.sm },
  nombre: { color: colors.text, fontSize: 15, fontWeight: '700' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  medallas: { flexDirection: 'row', gap: spacing.xs, minWidth: 80 },
  marca: { color: colors.text, fontSize: 15 },
  valorRm: { color: colors.text, fontSize: 15, fontWeight: '800' },
});
