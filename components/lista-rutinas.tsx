import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Boton, Campo, Tarjeta, Texto } from '@/components/ui';
import { avisar, confirmar } from '@/lib/avisos';
import { diaDeLaSemana, ordenarParaInicio, textoDias } from '@/lib/dias-rutina';
import { mayuscula } from '@/lib/ejercicios';
import { useEntreno } from '@/lib/entreno';
import { resumenEjercicios, rutinaAEjercicios, type RutinaDB } from '@/lib/rutinas-conv';
import {
  borrarCarpeta,
  borrarRutina,
  crearCarpeta,
  duplicarRutina,
  guardarOrden,
  listarRutinas,
  mover,
  moverRutinaACarpeta,
  renombrarCarpeta,
  type Carpeta,
} from '@/lib/rutinas';
import { colors, radius, spacing } from '@/lib/theme';
import { mensajeError } from '@/lib/errores';

type Opcion = { texto: string; accion: () => void; peligro?: boolean };
type Panel =
  | { tipo: 'menu'; titulo: string; opciones: Opcion[] }
  | { tipo: 'nombre'; titulo: string; inicial: string; aceptar: (nombre: string) => void };

const MAX_EJERCICIOS_VISIBLES = 5;
const MAX_LINEAS_CARRUSEL = 4; // en el carrusel de Inicio las tarjetas son más compactas

function FormularioNombre({
  titulo,
  inicial,
  aceptar,
  cerrar,
}: {
  titulo: string;
  inicial: string;
  aceptar: (nombre: string) => void;
  cerrar: () => void;
}) {
  const [nombre, setNombre] = useState(inicial);
  return (
    <View style={{ gap: spacing.md }}>
      <Text style={s.hojaTitulo}>{titulo}</Text>
      <Campo etiqueta="Nombre" value={nombre} onChangeText={setNombre} maxLength={40} autoFocus />
      <Boton
        titulo="Guardar"
        onPress={() => {
          const limpio = nombre.trim();
          if (limpio) aceptar(limpio);
        }}
      />
      <Boton titulo="Cancelar" variante="secundario" onPress={cerrar} />
    </View>
  );
}

// Tus carpetas y rutinas. Se usa en dos pantallas:
//   modo "gestion" (Entrenamiento): crear rutinas y carpetas, ordenar, duplicar... Las tarjetas van una debajo de otra.
//   modo "inicio" (Inicio): solo para empezar una rutina. No se crea nada, las tarjetas de cada carpeta se
//   deslizan en horizontal y la rutina asignada al día de hoy sale la primera de su carpeta.
// En modo "inicio" se da por hecho que la pantalla tiene un margen de spacing.lg a cada lado.
export function ListaRutinas({ modo = 'gestion' }: { modo?: 'inicio' | 'gestion' }) {
  const enInicio = modo === 'inicio';
  const diaHoy = diaDeLaSemana(new Date());
  const { width: anchoPantalla } = useWindowDimensions();
  const anchoTarjeta = Math.min(300, Math.round(anchoPantalla * 0.78)); // se ve un trozo de la siguiente
  const { entreno, cargado, empezarDesde } = useEntreno();
  const [datos, setDatos] = useState<{ carpetas: Carpeta[]; rutinas: RutinaDB[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cerradas, setCerradas] = useState<string[]>([]);
  const [panel, setPanel] = useState<Panel | null>(null);

  const cargar = useCallback(async () => {
    try {
      setDatos(await listarRutinas());
      setError(null);
    } catch (e: any) {
      setError(mensajeError(e));
    }
  }, []);

  // Se actualiza cada vez que se vuelve a esta pantalla (por ejemplo, tras editar una rutina).
  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar])
  );

  // Hace un cambio en la base de datos, vuelve a cargar la lista y avisa si falla.
  async function ejecutar(accion: () => Promise<unknown>, fallo: string) {
    try {
      await accion();
      await cargar();
    } catch (e: any) {
      avisar(fallo, mensajeError(e));
    }
  }

  // Cierra el panel y, un momento después, hace lo elegido (así no choca con la animación de cierre).
  function elegir(opcion: Opcion) {
    setPanel(null);
    setTimeout(opcion.accion, 150);
  }

  if (!datos) {
    return error ? (
      <Tarjeta>
        <Texto>No se pudieron cargar tus rutinas.</Texto>
        <Texto apagado>{error}</Texto>
        <Boton titulo="Reintentar" variante="secundario" onPress={cargar} />
      </Tarjeta>
    ) : (
      <ActivityIndicator color={colors.text} />
    );
  }

  const { carpetas, rutinas } = datos;
  const rutinasDe = (carpeta: string | null) => rutinas.filter((r) => r.folder_id === carpeta);

  function empezar(r: RutinaDB) {
    if (!cargado) return;
    const iniciar = () => {
      empezarDesde(rutinaAEjercicios(r), { id: r.id, nombre: r.nombre });
      router.push('/entreno-activo');
    };
    if (entreno) {
      confirmar(
        'Ya tienes un entreno en curso',
        'Si empiezas esta rutina se descartará el entreno que llevas.',
        'Descartar y empezar',
        iniciar
      );
    } else {
      iniciar();
    }
  }

  function reordenarRutinas(hermanas: RutinaDB[], i: number, direccion: -1 | 1) {
    const nueva = mover(hermanas, i, direccion);
    if (nueva) ejecutar(() => guardarOrden('routines', nueva.map((r) => r.id)), 'No se pudo cambiar el orden');
  }

  function abrirMenuRutina(r: RutinaDB) {
    const hermanas = rutinasDe(r.folder_id);
    const i = hermanas.findIndex((x) => x.id === r.id);
    const destinos = [{ id: null as string | null, nombre: 'Sin carpeta' }, ...carpetas].filter(
      (c) => c.id !== r.folder_id
    );
    const opciones: Opcion[] = [{ texto: 'Editar', accion: () => router.push({ pathname: '/rutinas/editor', params: { id: r.id } }) }];
    // En Inicio no se crean rutinas (ni copias), y el orden se cambia en Entrenamiento (aquí la de hoy sale antes).
    if (!enInicio) {
      opciones.push({
        texto: 'Duplicar',
        accion: () => ejecutar(() => duplicarRutina(r, rutinaAEjercicios(r)), 'No se pudo duplicar la rutina'),
      });
    }
    if (destinos.length > 0) {
      opciones.push({
        texto: 'Mover a otra carpeta',
        accion: () =>
          setPanel({
            tipo: 'menu',
            titulo: 'Mover a…',
            opciones: destinos.map((c) => ({
              texto: c.nombre,
              accion: () => ejecutar(() => moverRutinaACarpeta(r.id, c.id), 'No se pudo mover la rutina'),
            })),
          }),
      });
    }
    if (!enInicio && i > 0) opciones.push({ texto: 'Subir', accion: () => reordenarRutinas(hermanas, i, -1) });
    if (!enInicio && i >= 0 && i < hermanas.length - 1) opciones.push({ texto: 'Bajar', accion: () => reordenarRutinas(hermanas, i, 1) });
    opciones.push({
      texto: 'Borrar',
      peligro: true,
      accion: () =>
        confirmar(
          'Borrar rutina',
          `Se borrará «${r.nombre}». Los entrenos que ya hiciste con ella se conservan.`,
          'Borrar',
          () => ejecutar(() => borrarRutina(r.id), 'No se pudo borrar la rutina')
        ),
    });
    setPanel({ tipo: 'menu', titulo: r.nombre, opciones });
  }

  function abrirMenuCarpeta(c: Carpeta, i: number) {
    const reordenar = (direccion: -1 | 1) => {
      const nueva = mover(carpetas, i, direccion);
      if (nueva) ejecutar(() => guardarOrden('routine_folders', nueva.map((x) => x.id)), 'No se pudo cambiar el orden');
    };
    const opciones: Opcion[] = [];
    if (!enInicio) {
      opciones.push({ texto: 'Nueva rutina aquí', accion: () => router.push({ pathname: '/rutinas/editor', params: { carpeta: c.id } }) });
    }
    opciones.push(
      {
        texto: 'Renombrar',
        accion: () =>
          setPanel({
            tipo: 'nombre',
            titulo: 'Renombrar carpeta',
            inicial: c.nombre,
            aceptar: (nombre) => {
              setPanel(null);
              ejecutar(() => renombrarCarpeta(c.id, nombre), 'No se pudo renombrar la carpeta');
            },
          }),
      }
    );
    if (i > 0) opciones.push({ texto: 'Subir', accion: () => reordenar(-1) });
    if (i < carpetas.length - 1) opciones.push({ texto: 'Bajar', accion: () => reordenar(1) });
    opciones.push({
      texto: 'Borrar carpeta',
      peligro: true,
      accion: () =>
        confirmar(
          'Borrar carpeta',
          `Se borrará la carpeta «${c.nombre}». Sus rutinas no se borran: pasarán a "Sin carpeta".`,
          'Borrar',
          () => ejecutar(() => borrarCarpeta(c.id), 'No se pudo borrar la carpeta')
        ),
    });
    setPanel({ tipo: 'menu', titulo: c.nombre, opciones });
  }

  function nuevaCarpeta() {
    setPanel({
      tipo: 'nombre',
      titulo: 'Nueva carpeta',
      inicial: '',
      aceptar: (nombre) => {
        setPanel(null);
        ejecutar(() => crearCarpeta(nombre), 'No se pudo crear la carpeta');
      },
    });
  }

  // Es una función (no un componente) para que las tarjetas no se vuelvan a crear en cada cambio.
  // "ancho" solo se pasa en el carrusel de Inicio.
  function tarjetaRutina(r: RutinaDB, ancho?: number) {
    const ejercicios = resumenEjercicios(r);
    const maxLineas = ancho ? MAX_LINEAS_CARRUSEL : MAX_EJERCICIOS_VISIBLES;
    const resto = ejercicios.length - maxLineas;
    const dias = textoDias(r.dias_semana);
    const esHoy = r.dias_semana.includes(diaHoy);
    return (
      <Tarjeta key={r.id} estilo={ancho ? { width: ancho } : undefined}>
        <View style={s.cuerpoRutina}>
          <View style={s.cabeceraRutina}>
            <Text style={s.nombreRutina} numberOfLines={2}>
              {r.nombre}
            </Text>
            <Pressable onPress={() => abrirMenuRutina(r)} hitSlop={10} accessibilityLabel={`Opciones de ${r.nombre}`}>
              <Ionicons name="ellipsis-horizontal" size={22} color={colors.textMuted} />
            </Pressable>
          </View>
          {dias && (
            <View style={[s.chipDia, esHoy && s.chipDiaHoy]}>
              <Text style={[s.chipDiaTexto, esHoy && { color: colors.bg }]}>{esHoy ? `Hoy · ${dias}` : dias}</Text>
            </View>
          )}
          {ejercicios.slice(0, maxLineas).map((e) => (
            <Text key={e.id} style={s.linea} numberOfLines={1}>
              {e.series} × {mayuscula(e.nombre)}
            </Text>
          ))}
          {resto > 0 && <Texto apagado>{resto === 1 ? 'Y 1 ejercicio más' : `Y ${resto} ejercicios más`}</Texto>}
        </View>
        <Boton titulo="Empezar rutina" onPress={() => empezar(r)} />
      </Tarjeta>
    );
  }

  // Las rutinas de una carpeta: en Inicio, en una fila que se desliza (la de hoy primero); en Entrenamiento, una debajo de otra.
  function listaDeTarjetas(lista: RutinaDB[]) {
    if (!enInicio) return lista.map((r) => tarjetaRutina(r));
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={s.carruselFuera}
        contentContainerStyle={s.carrusel}
        snapToInterval={anchoTarjeta + spacing.md}
        snapToAlignment="start"
        decelerationRate="fast"
      >
        {ordenarParaInicio(lista, diaHoy).map((r) => tarjetaRutina(r, anchoTarjeta))}
      </ScrollView>
    );
  }

  const sinCarpeta = rutinasDe(null);
  const hayAlgo = carpetas.length > 0 || rutinas.length > 0;

  return (
    <View style={{ gap: spacing.md }}>
      {!enInicio && (
        <View style={s.botones}>
          <Boton
            titulo="Nueva rutina"
            variante="secundario"
            estilo={s.botonMitad}
            onPress={() => router.push({ pathname: '/rutinas/editor' })}
          />
          <Boton titulo="Nueva carpeta" variante="secundario" estilo={s.botonMitad} onPress={nuevaCarpeta} />
        </View>
      )}

      {!hayAlgo && (
        <Tarjeta estilo={s.vacio}>
          <Ionicons name="folder-open-outline" size={28} color={colors.textMuted} />
          <Texto apagado>
            {enInicio ? 'Aún no tienes rutinas. Créalas en la pestaña Entrenamiento.' : 'Aún no tienes carpetas ni rutinas.'}
          </Texto>
        </Tarjeta>
      )}

      {carpetas.map((c, i) => {
        const abierta = !cerradas.includes(c.id);
        const suyas = rutinasDe(c.id);
        return (
          <View key={c.id} style={{ gap: spacing.sm }}>
            <View style={s.carpeta}>
              <Pressable
                onPress={() => setCerradas(abierta ? [...cerradas, c.id] : cerradas.filter((x) => x !== c.id))}
                style={s.carpetaTitulo}
                accessibilityLabel={`${abierta ? 'Cerrar' : 'Abrir'} carpeta ${c.nombre}`}
              >
                <Ionicons name={abierta ? 'chevron-down' : 'chevron-forward'} size={20} color={colors.textMuted} />
                <Text style={s.nombreCarpeta} numberOfLines={1}>
                  {c.nombre}
                </Text>
                <Text style={s.contador}>{suyas.length}</Text>
              </Pressable>
              <Pressable onPress={() => abrirMenuCarpeta(c, i)} hitSlop={10} accessibilityLabel={`Opciones de ${c.nombre}`}>
                <Ionicons name="ellipsis-horizontal" size={22} color={colors.textMuted} />
              </Pressable>
            </View>
            {abierta && suyas.length === 0 && <Texto apagado>Carpeta vacía.</Texto>}
            {abierta && suyas.length > 0 && listaDeTarjetas(suyas)}
          </View>
        );
      })}

      {sinCarpeta.length > 0 && (
        <View style={{ gap: spacing.sm }}>
          {carpetas.length > 0 && <Text style={s.nombreCarpeta}>Sin carpeta</Text>}
          {listaDeTarjetas(sinCarpeta)}
        </View>
      )}

      <Modal visible={panel !== null} transparent animationType="none" onRequestClose={() => setPanel(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <Pressable style={s.fondo} onPress={() => setPanel(null)}>
            <Pressable style={s.hoja} onPress={() => {}}>
              {panel?.tipo === 'menu' && (
                <>
                  <Text style={s.hojaTitulo} numberOfLines={1}>
                    {panel.titulo}
                  </Text>
                  {panel.opciones.map((o) => (
                    <Pressable key={o.texto} onPress={() => elegir(o)} style={({ pressed }) => [s.opcion, pressed && { opacity: 0.6 }]}>
                      <Text style={[s.opcionTexto, o.peligro && { color: colors.danger }]}>{o.texto}</Text>
                    </Pressable>
                  ))}
                </>
              )}
              {panel?.tipo === 'nombre' && (
                <FormularioNombre
                  titulo={panel.titulo}
                  inicial={panel.inicial}
                  aceptar={panel.aceptar}
                  cerrar={() => setPanel(null)}
                />
              )}
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  botones: { flexDirection: 'row', gap: spacing.sm },
  botonMitad: { flex: 1 },
  vacio: { alignItems: 'center', paddingVertical: spacing.xl },
  carpeta: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  carpetaTitulo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs },
  nombreCarpeta: { flexShrink: 1, color: colors.text, fontSize: 17, fontWeight: '800' },
  contador: { color: colors.textMuted, fontSize: 14, fontWeight: '700' },
  cuerpoRutina: { flexGrow: 1, gap: spacing.sm }, // en el carrusel todas las tarjetas miden lo mismo y el botón queda abajo
  carruselFuera: { marginHorizontal: -spacing.lg }, // el carrusel llega hasta los bordes de la pantalla
  carrusel: { paddingHorizontal: spacing.lg, gap: spacing.md },
  chipDia: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipDiaHoy: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipDiaTexto: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  cabeceraRutina: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  nombreRutina: { flex: 1, color: colors.text, fontSize: 17, fontWeight: '800' },
  linea: { color: colors.textMuted, fontSize: 14 },
  fondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  hoja: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.xs,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  hojaTitulo: { color: colors.textMuted, fontSize: 14, fontWeight: '700', marginBottom: spacing.sm },
  opcion: { paddingVertical: spacing.md },
  opcionTexto: { color: colors.text, fontSize: 17, fontWeight: '600' },
});
