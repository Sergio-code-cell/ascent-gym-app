import { router, Stack, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { BloqueEjercicio } from '@/components/bloque-ejercicio';
import { CampoHorario } from '@/components/campo-horario';
import { Boton, Campo, Texto } from '@/components/ui';
import { avisar, confirmar } from '@/lib/avisos';
import { abrirEdicion, accionesEdicion, cambiarDatosEdicion, cambiarHorarioEdicion, useBorradorEdicion } from '@/lib/borrador-edicion';
import { guardadoAEdicion } from '@/lib/edicion-conv';
import { actualizarEntreno } from '@/lib/editar-entreno';
import { EntrenoContext, type Contexto, type EjercicioEntreno } from '@/lib/entreno';
import { obtenerEntreno } from '@/lib/historial';
import { horarioDe, leerHorario, type Horario, type Tramo } from '@/lib/horario-entreno';
import { colors, margenCabecera, radius, spacing } from '@/lib/theme';
import { mensajeError } from '@/lib/errores';

// Letras A, B, C... para distinguir cada superserie.
function letraGrupo(grupos: number[], grupo: number) {
  return String.fromCharCode(65 + grupos.indexOf(grupo));
}

const nada = () => {};

// Una "foto" del contenido editable, para saber si hay cambios sin guardar.
const foto = (nombre: string, notas: string, horario: Horario, ejercicios: EjercicioEntreno[]) =>
  JSON.stringify([nombre, notas, horario, ejercicios]);

// Editar un entreno ya guardado: nombre, notas, fecha, duración, ejercicios y series.
// Parámetro: id → el entreno a editar.
export default function EditarEntreno() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const borrador = useBorradorEdicion();
  const [listo, setListo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [salidaLibre, setSalidaLibre] = useState(false);
  const [seleccionando, setSeleccionando] = useState(false);
  const [elegidos, setElegidos] = useState<string[]>([]);
  const original = useRef<string | null>(null);
  const tramo = useRef<Tramo | null>(null); // inicio y fin tal como están guardados

  // Al abrir se prepara el borrador. No se repite al volver del selector de ejercicios.
  useEffect(() => {
    let vigente = true;
    obtenerEntreno(id)
      .then((e) => {
        if (!vigente) return;
        const datos = {
          id: e.id,
          nombre: e.nombre,
          notas: e.notas ?? '',
          horario: horarioDe(e.inicio, e.fin),
          inicio: Date.parse(e.inicio),
          ejercicios: guardadoAEdicion(e),
        };
        tramo.current = { inicio: e.inicio, fin: e.fin ?? e.inicio };
        original.current = foto(datos.nombre, datos.notas, datos.horario, datos.ejercicios);
        abrirEdicion(datos);
        setListo(true);
      })
      .catch((e) => {
        if (vigente) setError(mensajeError(e));
      });
    return () => {
      vigente = false;
    };
  }, [id]);

  const ejercicios = borrador.entreno.ejercicios;
  const hayCambios = listo && original.current !== foto(borrador.nombre, borrador.notas, borrador.horario, ejercicios);

  // Si se sale con cambios sin guardar (botón atrás o deslizar), se pregunta antes.
  const desactivarAviso = usePreventRemove(hayCambios && !salidaLibre, ({ repeat }) => {
    confirmar('Descartar cambios', 'Perderás lo que hayas cambiado en este entreno.', 'Descartar', () => {
      setSalidaLibre(true);
      repeat();
    });
  });

  if (!listo) {
    return (
      <View style={s.centrado}>
        {error ? (
          <>
            <Texto>No se pudo abrir el entreno.</Texto>
            <Texto apagado>{error}</Texto>
            <Boton titulo="Volver" variante="secundario" onPress={() => router.back()} />
          </>
        ) : (
          <ActivityIndicator color={colors.text} />
        )}
      </View>
    );
  }

  // Los bloques de ejercicio usan useEntreno(); aquí les damos el borrador en lugar del entreno en curso.
  const contexto: Contexto = {
    ...accionesEdicion,
    entreno: borrador.entreno,
    cargado: true,
    destino: 'edicion',
    empezar: nada,
    empezarDesde: nada,
    descartar: nada,
  };
  const grupos = [...new Set(ejercicios.map((e) => e.superserie).filter((g): g is number => !!g))];

  async function guardar() {
    const nombre = borrador.nombre.trim();
    if (!nombre) {
      avisar('Falta el nombre', 'Ponle un nombre al entreno.');
      return;
    }
    if (!tramo.current) return;
    const cuando = leerHorario(borrador.horario, tramo.current, new Date());
    if ('error' in cuando) {
      avisar('Revisa la fecha', cuando.error);
      return;
    }
    setGuardando(true);
    try {
      const recordsAlDia = await actualizarEntreno(id, { nombre, notas: borrador.notas.trim(), ejercicios, ...cuando });
      setSalidaLibre(true);
      desactivarAviso();
      router.back();
      if (!recordsAlDia) {
        avisar(
          'Cambios guardados',
          'No se pudieron actualizar los récords (PR y REC). Abre este entreno, pulsa Editar y Guardar para reintentarlo.'
        );
      }
    } catch (e: any) {
      avisar('No se pudo guardar', mensajeError(e));
      setGuardando(false);
    }
  }

  function alternarEleccion(clave: string) {
    setElegidos((actuales) => (actuales.includes(clave) ? actuales.filter((c) => c !== clave) : [...actuales, clave]));
  }

  return (
    <EntrenoContext.Provider value={contexto}>
      <Stack.Screen
        options={{
          title: 'Editar entreno',
          headerRight: () =>
            seleccionando ? null : (
              <Pressable onPress={guardar} disabled={guardando} accessibilityLabel="Guardar cambios" style={s.guardar}>
                <Text style={s.guardarTexto}>{guardando ? 'Guardando…' : 'Guardar'}</Text>
              </Pressable>
            ),
        }}
      />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.pantalla}>
        <ScrollView contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          <Campo
            etiqueta="Nombre"
            value={borrador.nombre}
            onChangeText={(nombre) => cambiarDatosEdicion({ nombre })}
            maxLength={60}
          />
          <Campo
            etiqueta="Notas (opcional)"
            value={borrador.notas}
            onChangeText={(notas) => cambiarDatosEdicion({ notas })}
            multiline
            style={s.notas}
          />
          <CampoHorario valor={borrador.horario} onCambio={cambiarHorarioEdicion} />

          {ejercicios.length === 0 && <Texto apagado>Añade algún ejercicio, o borra el entreno desde su pantalla.</Texto>}
          {ejercicios.map((e, i) => (
            <BloqueEjercicio
              key={e.clave}
              ejercicio={e}
              etiquetaSuperserie={e.superserie != null ? `Superserie ${letraGrupo(grupos, e.superserie)}` : undefined}
              esPrimeroDeSuperserie={e.superserie != null && ejercicios[i - 1]?.superserie !== e.superserie}
              seleccionando={seleccionando}
              seleccionado={elegidos.includes(e.clave)}
              onAlternarSeleccion={() => alternarEleccion(e.clave)}
              puedeSubir={!seleccionando && i > 0}
              puedeBajar={!seleccionando && i < ejercicios.length - 1}
            />
          ))}

          {seleccionando ? (
            <>
              <Texto apagado>Elige 2 o más ejercicios para unirlos en superserie.</Texto>
              <Boton
                titulo={elegidos.length >= 2 ? `Unir en superserie (${elegidos.length})` : 'Elige al menos 2'}
                onPress={() => {
                  accionesEdicion.agruparSuperserie(elegidos);
                  setSeleccionando(false);
                  setElegidos([]);
                }}
                estilo={elegidos.length < 2 ? { opacity: 0.5 } : undefined}
              />
              <Boton
                titulo="Cancelar"
                variante="secundario"
                onPress={() => {
                  setSeleccionando(false);
                  setElegidos([]);
                }}
              />
            </>
          ) : (
            <>
              <Boton
                titulo="Añadir ejercicios"
                variante="secundario"
                onPress={() => router.push({ pathname: '/ejercicios/selector', params: { destino: 'edicion' } })}
              />
              {ejercicios.length >= 2 && (
                <Boton titulo="Crear superserie" variante="secundario" onPress={() => setSeleccionando(true)} />
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </EntrenoContext.Provider>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colors.bg, width: '100%', maxWidth: 640, alignSelf: 'center' },
  centrado: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    padding: spacing.xl,
    backgroundColor: colors.bg,
  },
  contenido: { padding: spacing.md, paddingBottom: spacing.xxl * 2, gap: spacing.md },
  notas: { height: 80, paddingTop: spacing.md, textAlignVertical: 'top' },
  guardar: {
    marginRight: margenCabecera,
    backgroundColor: colors.silver,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  guardarTexto: { color: colors.bg, fontSize: 15, fontWeight: '800' },
});
