import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAgarre } from '@/components/lista-ordenable';
import { MenuSerie } from '@/components/menu-serie';
import { SugerenciaSubida } from '@/components/sugerencia-subida';
import { anteriorDe } from '@/lib/anterior';
import { useAjustesGenerales } from '@/lib/ajustes';
import { avisar, confirmar } from '@/lib/avisos';
import { mayuscula } from '@/lib/ejercicios';
import type { TipoEjercicio } from '@/lib/ejercicios';
import type { SerieGuardada } from '@/lib/historial';
import type { MedallaSerie } from '@/lib/records-vivo';
import {
  aNumero,
  esCorporal,
  faltaAlgo,
  minutos,
  useEntreno,
  type EjercicioEntreno,
  type Serie,
} from '@/lib/entreno';
import { colors, radius, spacing } from '@/lib/theme';
import { LADO_CORTO, serieAnterior, tipoSerie } from '@/lib/tipos-serie';

// Resumen corto de una serie anterior, para la columna "Anterior" (sin unidades, no hay sitio).
function textoCorto(serie?: SerieGuardada) {
  if (!serie) return '—';
  if (serie.distancia_m != null) return `${serie.distancia_m}m`;
  if (serie.peso_kg != null && serie.reps != null) return `${serie.peso_kg}×${serie.reps}`;
  if (serie.reps != null) return `${serie.reps}`;
  if (serie.duracion_s != null) return `${serie.duracion_s}s`;
  return '—';
}

const textoMedalla = (m: MedallaSerie) => (m.es_pr && m.es_rec ? 'peso y tonelaje' : m.es_pr ? 'peso' : 'tonelaje');

function FilaSerie({
  ejercicio,
  tipo,
  serie,
  numero,
  descanso,
  anterior,
  conPeso,
  medalla,
}: {
  ejercicio: string;
  tipo: TipoEjercicio;
  serie: Serie;
  numero: number;
  descanso: number;
  anterior?: SerieGuardada;
  conPeso: boolean; // enseñar el campo de peso (los de peso corporal no lo llevan salvo con lastre)
  medalla?: MedallaSerie; // si la serie marcada es récord
}) {
  const { cambiarSerie, quitarSerie, empezarDescanso, destino } = useEntreno();
  const sinCheck = destino !== 'entreno'; // editando una rutina o un entreno guardado: sin "Anterior" ni check
  const { letra, color, nombre } = tipoSerie(serie.tipo);
  const [menuAbierto, setMenuAbierto] = useState(false);

  function marcar() {
    if (!serie.hecha && faltaAlgo(tipo, serie)) {
      avisar('Faltan datos', 'Rellena los datos de la serie antes de marcarla.');
      return;
    }
    cambiarSerie(ejercicio, serie.clave, { hecha: !serie.hecha });
    if (!serie.hecha) empezarDescanso(descanso);
  }

  function borrar() {
    const quitar = () => quitarSerie(ejercicio, serie.clave);
    // Una serie ya marcada en el entreno no se borra sin preguntar. Se espera a que el menú se cierre.
    if (serie.hecha && !sinCheck) setTimeout(() => confirmar(`Borrar serie ${numero}`, 'Ya la habías marcado como hecha.', 'Borrar', quitar), 350);
    else quitar();
  }

  return (
    <View style={[s.fila, serie.hecha && !sinCheck && s.filaHecha, !!medalla && s.filaRecord]}>
      <Pressable
        onPress={() => setMenuAbierto(true)}
        accessibilityRole="button"
        accessibilityLabel={`Opciones de la serie ${numero}: ${nombre}${serie.lado ? `, ${serie.lado}` : ''}`}
        style={({ pressed }) => [s.numero, s.numeroBoton, pressed && { opacity: 0.6 }]}
      >
        <Text style={[s.numeroTexto, { color }]}>{letra ?? numero}</Text>
        {serie.lado && <Text style={s.lado}>{LADO_CORTO[serie.lado]}</Text>}
      </Pressable>
      {menuAbierto && (
        <MenuSerie
          serie={serie}
          numero={numero}
          onCambio={(cambios) => cambiarSerie(ejercicio, serie.clave, cambios)}
          onBorrar={borrar}
          onCerrar={() => setMenuAbierto(false)}
        />
      )}
      {!sinCheck && (
        <Text style={s.anterior} numberOfLines={1}>
          {textoCorto(anterior)}
        </Text>
      )}
      {conPeso && (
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
      )}
      {tipo === 'distancia_tiempo' && (
        <TextInput
          value={serie.distancia}
          onChangeText={(distancia) => cambiarSerie(ejercicio, serie.clave, { distancia })}
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor={colors.textMuted}
          selectTextOnFocus
          maxLength={6}
          accessibilityLabel={`Distancia de la serie ${numero}, en metros`}
          style={s.campo}
        />
      )}
      {(tipo === 'peso_reps' || tipo === 'reps') && (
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
      )}
      {(tipo === 'tiempo' || tipo === 'distancia_tiempo') && (
        <TextInput
          value={serie.duracion}
          onChangeText={(duracion) => cambiarSerie(ejercicio, serie.clave, { duracion: duracion.replace(/\D/g, '') })}
          keyboardType="number-pad"
          placeholder="Segundos"
          placeholderTextColor={colors.textMuted}
          selectTextOnFocus
          maxLength={5}
          accessibilityLabel={`Duración de la serie ${numero}, en segundos`}
          style={s.campo}
        />
      )}
      {!sinCheck && (
        <Pressable
          onPress={marcar}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: serie.hecha }}
          accessibilityLabel={`Marcar serie ${numero}${medalla ? `, récord de ${textoMedalla(medalla)}` : ''}`}
          style={s.check}
        >
          {medalla ? (
            <>
              <Ionicons name="trophy" size={20} color={colors.pr} />
              <Text style={s.checkRecord}>{medalla.es_pr && medalla.es_rec ? 'PR+REC' : medalla.es_pr ? 'PR' : 'REC'}</Text>
            </>
          ) : (
            <Ionicons
              name={serie.hecha ? 'checkmark-circle' : 'checkmark-circle-outline'}
              size={30}
              color={serie.hecha ? colors.rec : colors.textMuted}
            />
          )}
        </Pressable>
      )}
    </View>
  );
}

type Props = {
  ejercicio: EjercicioEntreno;
  etiquetaSuperserie?: string;
  esPrimeroDeSuperserie?: boolean;
  seleccionando?: boolean;
  seleccionado?: boolean;
  onAlternarSeleccion?: () => void;
  medallas?: ReadonlyMap<string, MedallaSerie>; // series que son récord, por clave (solo en el entreno en curso)
};

export function BloqueEjercicio({
  ejercicio,
  etiquetaSuperserie,
  esPrimeroDeSuperserie,
  seleccionando,
  seleccionado,
  onAlternarSeleccion,
  medallas,
}: Props) {
  const { anadirSerie, quitarEjercicio, cambiarDescanso, cambiarNotas, quitarDeSuperserie, destino } = useEntreno();
  const agarre = useAgarre(ejercicio.clave); // manteniendo pulsada la cabecera se mueve el ejercicio
  const sinCheck = destino !== 'entreno'; // editando una rutina o un entreno guardado: sin "Anterior" ni series hechas
  const conDescanso = destino !== 'edicion'; // un entreno guardado no guarda el descanso de cada ejercicio
  const { descanso: descansoDefecto } = useAjustesGenerales();
  const descanso = ejercicio.descanso ?? descansoDefecto;
  const [anterior, setAnterior] = useState<SerieGuardada[]>([]);

  useEffect(() => {
    if (sinCheck) return;
    let activo = true;
    anteriorDe(ejercicio.exercise_id).then((series) => {
      if (activo) setAnterior(series);
    });
    return () => {
      activo = false;
    };
  }, [ejercicio.exercise_id, sinCheck]);
  const [notasAbiertas, setNotasAbiertas] = useState(!!ejercicio.notas);

  // En los de peso corporal el peso no se pide: la columna solo sale si se añade lastre (o si ya lo tiene).
  const corporal = ejercicio.tipo === 'peso_reps' && esCorporal(ejercicio.equipamiento);
  const [lastreAbierto, setLastreAbierto] = useState(false);
  useEffect(() => setLastreAbierto(false), [ejercicio.exercise_id]);
  const conPeso =
    ejercicio.tipo === 'peso_reps' && (!corporal || lastreAbierto || ejercicio.series.some((x) => aNumero(x.peso) > 0));

  return (
    <View style={[s.bloque, !!ejercicio.superserie && s.bloqueEnSuperserie, !!esPrimeroDeSuperserie && s.primeroDeGrupo]}>
      {etiquetaSuperserie && (
        <View style={s.cintaSuperserie}>
          <Text style={s.cintaTexto}>{etiquetaSuperserie}</Text>
          {!seleccionando && (
            <Pressable onPress={() => quitarDeSuperserie(ejercicio.clave)} hitSlop={8}>
              <Text style={s.cintaQuitar}>Separar</Text>
            </Pressable>
          )}
        </View>
      )}

      <View style={s.cabecera}>
        {seleccionando ? (
          <Pressable onPress={onAlternarSeleccion} style={s.titulo}>
            <Ionicons
              name={seleccionado ? 'checkmark-circle' : 'ellipse-outline'}
              size={24}
              color={seleccionado ? colors.accent : colors.textMuted}
            />
            <Text style={s.nombre} numberOfLines={2}>
              {mayuscula(ejercicio.nombre)}
            </Text>
          </Pressable>
        ) : (
          <>
            <Pressable
              {...agarre}
              onPress={() => router.push({ pathname: '/ejercicios/[id]', params: { id: ejercicio.exercise_id } })}
              style={s.titulo}
            >
              <Image source={ejercicio.imagen_url} style={[s.miniatura, s.sinToque]} contentFit="cover" cachePolicy="memory-disk" />
              <Text style={[s.nombre, s.sinSeleccion]} numberOfLines={2}>
                {mayuscula(ejercicio.nombre)}
              </Text>
            </Pressable>
            <View style={s.acciones}>
              <Pressable onPress={() => setNotasAbiertas(!notasAbiertas)} hitSlop={8} accessibilityLabel="Notas del ejercicio">
                <Ionicons
                  name={notasAbiertas ? 'document-text' : 'document-text-outline'}
                  size={20}
                  color={ejercicio.notas ? colors.accent : colors.textMuted}
                />
              </Pressable>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/ejercicios/selector',
                    params: sinCheck ? { sustituir: ejercicio.clave, destino } : { sustituir: ejercicio.clave },
                  })
                }
                hitSlop={8}
                accessibilityLabel="Sustituir ejercicio"
              >
                <Ionicons name="swap-horizontal-outline" size={20} color={colors.textMuted} />
              </Pressable>
              <Pressable
                onPress={() =>
                  confirmar('Quitar ejercicio', 'Se borrarán sus series.', 'Quitar', () => quitarEjercicio(ejercicio.clave))
                }
                hitSlop={8}
                accessibilityLabel="Quitar ejercicio"
              >
                <Ionicons name="trash-outline" size={20} color={colors.textMuted} />
              </Pressable>
            </View>
          </>
        )}
      </View>

      {seleccionando ? null : (
        <>
          {notasAbiertas && (
            <TextInput
              value={ejercicio.notas ?? ''}
              onChangeText={(notas) => cambiarNotas(ejercicio.clave, notas)}
              placeholder="Nota para este ejercicio"
              placeholderTextColor={colors.textMuted}
              style={s.notas}
              multiline
            />
          )}

          {conDescanso && (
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
          )}

          {!sinCheck && <SugerenciaSubida ejercicio={ejercicio} />}

          <View style={s.fila}>
            <Text style={[s.columna, s.numero]}>Serie</Text>
            {!sinCheck && <Text style={[s.columna, s.anterior]}>Anterior</Text>}
            {conPeso && <Text style={[s.columna, s.encabezado]}>{corporal ? 'Lastre (kg)' : 'Kg'}</Text>}
            {ejercicio.tipo === 'distancia_tiempo' && <Text style={[s.columna, s.encabezado]}>Metros</Text>}
            {(ejercicio.tipo === 'peso_reps' || ejercicio.tipo === 'reps') && (
              <Text style={[s.columna, s.encabezado]}>Reps</Text>
            )}
            {(ejercicio.tipo === 'tiempo' || ejercicio.tipo === 'distancia_tiempo') && (
              <Text style={[s.columna, s.encabezado]}>Segundos</Text>
            )}
            {!sinCheck && <View style={s.check} />}
          </View>

          {ejercicio.series.map((serie, i) => (
            <FilaSerie
              key={serie.clave}
              ejercicio={ejercicio.clave}
              tipo={ejercicio.tipo}
              serie={serie}
              numero={i + 1}
              descanso={descanso}
              anterior={serieAnterior(ejercicio.series, i, anterior)}
              conPeso={conPeso}
              medalla={medallas?.get(serie.clave)}
            />
          ))}

          <View style={s.pie}>
            <Pressable onPress={() => anadirSerie(ejercicio.clave)} style={s.anadir}>
              <Text style={s.anadirTexto}>+ Añadir serie</Text>
            </Pressable>
            {corporal && !conPeso && (
              <Pressable onPress={() => setLastreAbierto(true)} accessibilityLabel="Añadir lastre a este ejercicio" style={s.anadir}>
                <Text style={[s.anadirTexto, s.lastreTexto]}>+ Lastre</Text>
              </Pressable>
            )}
          </View>
        </>
      )}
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
  bloqueEnSuperserie: { borderColor: colors.accent, marginTop: -spacing.sm, borderTopLeftRadius: 0, borderTopRightRadius: 0 },
  primeroDeGrupo: { marginTop: 0 },
  cintaSuperserie: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.accent,
    marginHorizontal: -spacing.md,
    marginTop: -spacing.md,
    marginBottom: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
  cintaTexto: { color: colors.bg, fontSize: 12, fontWeight: '800' },
  cintaQuitar: { color: colors.bg, fontSize: 12, fontWeight: '700', textDecorationLine: 'underline' },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.sm },
  titulo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  sinSeleccion: { userSelect: 'none' }, // en el navegador, mantener pulsado seleccionaría el texto
  sinToque: { pointerEvents: 'none' }, // ...o abriría el menú de la imagen
  acciones: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  miniatura: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: '#FFFFFF' },
  nombre: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '800' },
  notas: {
    color: colors.text,
    fontSize: 14,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.sm,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    minHeight: 40,
  },
  fila: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 2, borderRadius: radius.sm },
  filaHecha: { backgroundColor: 'rgba(61,220,151,0.14)' },
  filaRecord: { backgroundColor: 'rgba(245,184,61,0.2)' },
  columna: { color: colors.textMuted, fontSize: 12, fontWeight: '700', textAlign: 'center' },
  encabezado: { flex: 1 },
  numero: { width: 44, alignItems: 'center', justifyContent: 'center' },
  anterior: { width: 56, color: colors.textMuted, fontSize: 13, textAlign: 'center' },
  numeroBoton: { height: 40 },
  numeroTexto: { color: colors.text, fontSize: 15, fontWeight: '800' },
  lado: { color: colors.accent, fontSize: 11, fontWeight: '800' },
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
  checkRecord: { color: colors.pr, fontSize: 10, fontWeight: '800' },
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
  pie: { flexDirection: 'row' },
  anadir: { flex: 1, alignItems: 'center', paddingVertical: spacing.md },
  lastreTexto: { color: colors.textMuted },
  anadirTexto: { color: colors.accent, fontSize: 15, fontWeight: '700' },
});
