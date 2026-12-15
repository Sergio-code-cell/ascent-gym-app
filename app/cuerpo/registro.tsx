import { router, Stack, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { FormularioCuerpo } from '@/components/formulario-cuerpo';
import { Boton, Texto } from '@/components/ui';
import { avisar, confirmar } from '@/lib/avisos';
import { aISO, borradorVacio, registroABorrador, validarBorrador, type Borrador, type Registro } from '@/lib/cuerpo';
import { borrarRegistro, cargarRegistros, guardarRegistro } from '@/lib/cuerpo-db';
import { colors, spacing } from '@/lib/theme';
import { mensajeError } from '@/lib/errores';

// Crear o editar un registro de peso y medidas. Parámetro: id → el registro a editar.
export default function RegistroCuerpo() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [hoy] = useState(() => aISO(new Date()));
  const [registros, setRegistros] = useState<Registro[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [borrador, setBorrador] = useState<Borrador>(() => borradorVacio(hoy));
  const original = useRef(JSON.stringify(borradorVacio(hoy))); // para saber si hay cambios sin guardar
  const [guardando, setGuardando] = useState(false);
  const [salidaLibre, setSalidaLibre] = useState(false);

  // Se necesitan todos los registros: para saber qué días ya están ocupados y para abrir el que se edita.
  useEffect(() => {
    let vigente = true;
    cargarRegistros()
      .then((lista) => vigente && setRegistros(lista))
      .catch((e) => vigente && setError(mensajeError(e)));
    return () => {
      vigente = false;
    };
  }, []);

  // Al abrir (o al pasar a editar otro registro) se rellena el formulario.
  useEffect(() => {
    if (!registros) return;
    const nuevo = id ? registros.find((r) => r.id === id) : undefined;
    if (id && !nuevo) {
      setError('No se encontró ese registro. Puede que ya lo hayas borrado.');
      return;
    }
    const b = nuevo ? registroABorrador(nuevo) : borradorVacio(hoy);
    original.current = JSON.stringify(b);
    setBorrador(b);
  }, [id, registros, hoy]);

  const ocupada = useMemo(
    () => registros?.find((r) => r.fecha === borrador.fecha && r.id !== id) ?? null,
    [registros, borrador.fecha, id]
  );
  const fechasOcupadas = useMemo(() => new Set((registros ?? []).filter((r) => r.id !== id).map((r) => r.fecha)), [registros, id]);

  const hayCambios = registros !== null && JSON.stringify(borrador) !== original.current;
  const desactivarAviso = usePreventRemove(hayCambios && !salidaLibre, ({ repeat }) => {
    confirmar('Descartar cambios', 'Perderás lo que hayas escrito en este registro.', 'Descartar', () => {
      setSalidaLibre(true);
      repeat();
    });
  });

  async function guardar() {
    if (ocupada) {
      avisar('Ese día ya tiene registro', 'Elige otro día o abre el registro que ya existe.');
      return;
    }
    const v = validarBorrador(borrador, hoy);
    if (!v.ok) {
      avisar('Revisa los datos', v.error);
      return;
    }
    setGuardando(true);
    try {
      await guardarRegistro(v.datos, id);
      setSalidaLibre(true);
      desactivarAviso();
      router.back();
    } catch (e: any) {
      avisar('No se pudo guardar', mensajeError(e));
      setGuardando(false);
    }
  }

  function borrar() {
    if (!id) return;
    confirmar('Borrar registro', 'Se borrará este registro de peso y medidas.', 'Borrar', async () => {
      try {
        await borrarRegistro(id);
        setSalidaLibre(true);
        desactivarAviso();
        router.back();
      } catch (e: any) {
        avisar('No se pudo borrar', mensajeError(e));
      }
    });
  }

  if (!registros) {
    return (
      <View style={s.centrado}>
        <Stack.Screen options={{ title: id ? 'Editar registro' : 'Nuevo registro' }} />
        {error ? (
          <>
            <Texto>No se pudo abrir el registro.</Texto>
            <Texto apagado>{error}</Texto>
            <Boton titulo="Volver" variante="secundario" onPress={() => router.back()} />
          </>
        ) : (
          <ActivityIndicator color={colors.text} />
        )}
      </View>
    );
  }

  // Un id que ya no existe (registros cargados pero sin ese id).
  if (error) {
    return (
      <View style={s.centrado}>
        <Texto>{error}</Texto>
        <Boton titulo="Volver" variante="secundario" onPress={() => router.back()} />
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: id ? 'Editar registro' : 'Nuevo registro' }} />
      <FormularioCuerpo
        borrador={borrador}
        onCambio={setBorrador}
        hoy={hoy}
        ocupada={ocupada}
        fechasOcupadas={fechasOcupadas}
        editando={!!id}
        guardando={guardando}
        onGuardar={guardar}
        onBorrar={borrar}
        onAbrirOtro={(otro) => router.setParams({ id: otro })}
      />
    </>
  );
}

const s = StyleSheet.create({
  centrado: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, padding: spacing.xl, backgroundColor: colors.bg },
});
