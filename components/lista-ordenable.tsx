import { Image } from 'expo-image';
import { useNavigation } from 'expo-router';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import {
  Animated,
  Keyboard,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { mayuscula } from '@/lib/ejercicios';
import type { EjercicioEntreno } from '@/lib/entreno';
import { ordenAlMover } from '@/lib/orden-ejercicios';
import { colors, radius, spacing } from '@/lib/theme';

// Reordenar ejercicios manteniendo pulsado. Al mantener pulsada la cabecera de un ejercicio, la lista se encoge
// (una fila por ejercicio), la fila elegida sigue al dedo y las demás le hacen sitio. Al soltar queda ahí.
//
// Está hecho solo con lo que trae React Native, sin librerías de gestos. Los ejercicios de verdad siguen montados
// debajo mientras se arrastra: si se quitaran, el móvil dejaría de avisar de los movimientos de ese dedo.

const ALTO = 56; // de cada fila
const PASO = ALTO + spacing.sm; // de una fila a la siguiente
const MARGEN = spacing.md;
const BORDE = 64; // a esta distancia del borde, una lista que no cabe se desplaza sola
const VELOCIDAD = 7; // píxeles por fotograma
const PULSACION = 300; // ms

type Vista = ComponentRef<typeof View>;

type Arrastre = {
  clave: string;
  lista: EjercicioEntreno[]; // como estaba al cogerlo
  dedoInicial: number; // dónde se cogió, desde arriba de la zona
  paginaInicial: number; // lo mismo, en coordenadas de la pantalla
  dedo: number;
  arriba: number; // dónde empieza la lista encogida
  movido: boolean;
  indice: number;
};

type Agarre = {
  registrar: (clave: string, vista: RefObject<Vista | null>) => () => void;
  coger: (clave: string) => void;
  levantar: () => void;
  mover: (clave: string, direccion: -1 | 1) => void;
};
const ContextoAgarre = createContext<Agarre | null>(null);

// Lo que hay que ponerle a la cabecera de un ejercicio para poder cogerlo desde ella.
export function useAgarre(clave: string) {
  const vista = useRef<Vista | null>(null);
  const agarre = useContext(ContextoAgarre);
  useEffect(() => agarre?.registrar(clave, vista), [agarre, clave]);
  if (!agarre) return { ref: vista };
  return {
    ref: vista,
    delayLongPress: PULSACION,
    onLongPress: () => agarre.coger(clave),
    onPressOut: agarre.levantar,
    // Para quien usa el lector de pantalla y no puede arrastrar.
    accessibilityHint: 'Mantén pulsado para moverlo',
    accessibilityActions: [
      { name: 'subir', label: 'Subir' },
      { name: 'bajar', label: 'Bajar' },
    ],
    onAccessibilityAction: (e: { nativeEvent: { actionName: string } }) =>
      agarre.mover(clave, e.nativeEvent.actionName === 'subir' ? -1 : 1),
  };
}

// El ScrollView de una pantalla con ejercicios que se pueden mover.
export function ListaOrdenable({
  ejercicios,
  onOrdenar,
  contentContainerStyle,
  children,
}: {
  ejercicios: EjercicioEntreno[];
  onOrdenar: (claves: string[]) => void;
  contentContainerStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const zona = useRef<Vista | null>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const desplazado = useRef(0);
  const altoZona = useRef(0);
  const cabeceras = useRef(new Map<string, RefObject<Vista | null>>());
  const ultimoToque = useRef(0); // altura en pantalla del último dedo que se posó
  const arrastre = useRef<Arrastre | null>(null);
  const tomado = useRef(false); // el arrastre ya controla el dedo (empieza con el primer movimiento)
  const yDedo = useRef(new Animated.Value(0)).current;
  const yLista = useRef(new Animated.Value(0)).current;
  // Lo que se pinta: null = la lista normal.
  const [vista, setVista] = useState<{ clave: string; orden: EjercicioEntreno[] } | null>(null);
  const ordenando = vista !== null;

  // Deslizar para volver atrás no debe cortar un arrastre.
  const navegacion = useNavigation();
  useEffect(() => {
    if (!ordenando) return;
    navegacion.setOptions({ gestureEnabled: false });
    return () => navegacion.setOptions({ gestureEnabled: true });
  }, [navegacion, ordenando]);

  // Lo último que ha recibido la pantalla, para usarlo desde los gestos.
  const actual = useRef({ ejercicios, onOrdenar });
  useEffect(() => {
    actual.current = { ejercicios, onOrdenar };
  });

  const acciones = useMemo(() => {
    const altoLista = (a: Arrastre) => a.lista.length * PASO - spacing.sm;
    // Hasta dónde se puede desplazar la lista encogida. Si cabe entera, siempre se ve entera.
    function limitarArriba(a: Arrastre, y: number) {
      const abajo = altoZona.current - MARGEN - altoLista(a);
      return Math.max(Math.min(MARGEN, abajo), Math.min(Math.max(MARGEN, abajo), y));
    }

    function pintar() {
      const a = arrastre.current;
      if (!a) return;
      yDedo.setValue(Math.max(0, Math.min(altoZona.current - ALTO, a.dedo - ALTO / 2)));
      yLista.setValue(a.arriba);
      if (!a.movido) return;
      const indice = Math.max(0, Math.min(a.lista.length - 1, Math.floor((a.dedo - a.arriba) / PASO)));
      if (indice === a.indice) return;
      a.indice = indice;
      setVista({ clave: a.clave, orden: ordenAlMover(a.lista, a.clave, indice) });
    }

    // Con el dedo cerca de un borde, una lista que no cabe se va desplazando.
    function desplazar() {
      const a = arrastre.current;
      if (!a) return;
      if (a.movido && altoLista(a) > altoZona.current - 2 * MARGEN) {
        const direccion = a.dedo < BORDE ? 1 : a.dedo > altoZona.current - BORDE ? -1 : 0;
        const nuevo = direccion ? limitarArriba(a, a.arriba + direccion * VELOCIDAD) : a.arriba;
        if (nuevo !== a.arriba) {
          a.arriba = nuevo;
          pintar();
        }
      }
      requestAnimationFrame(desplazar);
    }

    function coger(clave: string) {
      const { ejercicios: lista } = actual.current;
      const cabecera = cabeceras.current.get(clave)?.current;
      const indice = lista.findIndex((e) => e.clave === clave);
      if (arrastre.current || !cabecera || !zona.current || indice < 0 || lista.length < 2) return;
      const paginaInicial = ultimoToque.current;
      zona.current.measure((_x, _y, _ancho, alto, _px, yZona) => {
        cabecera.measure((_x2, _y2, _ancho2, altoCabecera, _px2, yCabecera) => {
          altoZona.current = alto;
          const dedo = yCabecera - yZona + altoCabecera / 2;
          const a: Arrastre = { clave, lista, dedoInicial: dedo, paginaInicial, dedo, arriba: 0, movido: false, indice };
          a.arriba = limitarArriba(a, dedo - ALTO / 2 - indice * PASO);
          arrastre.current = a;
          tomado.current = false;
          Keyboard.dismiss();
          pintar();
          setVista({ clave, orden: lista });
          requestAnimationFrame(desplazar);
        });
      });
    }

    function seguir(e: GestureResponderEvent) {
      const a = arrastre.current;
      if (!a) return;
      const recorrido = e.nativeEvent.pageY - a.paginaInicial;
      if (Math.abs(recorrido) > 6) a.movido = true;
      a.dedo = a.dedoInicial + recorrido;
      pintar();
    }

    // Si el ejercicio ha quedado fuera de lo que se ve, se lleva la pantalla hasta él.
    function llevarHasta(clave: string) {
      const cabecera = cabeceras.current.get(clave)?.current;
      if (!cabecera || !zona.current) return;
      zona.current.measure((_x, _y, _ancho, alto, _px, yZona) => {
        cabecera.measure((_x2, _y2, _ancho2, _alto2, _px2, yCabecera) => {
          const y = yCabecera - yZona;
          if (y < 0 || y > alto - 2 * ALTO) scroll.current?.scrollTo({ y: Math.max(0, desplazado.current + y - spacing.xl), animated: true });
        });
      });
    }

    function terminar(guardar: boolean) {
      const a = arrastre.current;
      if (!a) return;
      arrastre.current = null;
      tomado.current = false;
      const orden = ordenAlMover(a.lista, a.clave, a.indice);
      if (guardar && orden !== a.lista) {
        actual.current.onOrdenar(orden.map((e) => e.clave));
        setTimeout(() => llevarHasta(a.clave), 80); // cuando la lista normal ya está colocada
      }
      setVista(null);
    }

    const agarre: Agarre = {
      registrar(clave, ref) {
        cabeceras.current.set(clave, ref);
        return () => {
          if (cabeceras.current.get(clave) === ref) cabeceras.current.delete(clave);
        };
      },
      coger,
      // Se ha levantado el dedo sin llegar a moverlo. Al empezar a mover también salta (la cabecera pierde el dedo),
      // por eso se espera un momento a ver si el arrastre lo ha tomado.
      levantar: () =>
        setTimeout(() => {
          if (!tomado.current) terminar(false);
        }, 60),
      mover(clave, direccion) {
        const { ejercicios: lista, onOrdenar: ordenar } = actual.current;
        const i = lista.findIndex((e) => e.clave === clave);
        const orden = ordenAlMover(lista, clave, i + direccion);
        if (orden !== lista) ordenar(orden.map((e) => e.clave));
      },
    };

    const gestos = PanResponder.create({
      onStartShouldSetPanResponderCapture: (e) => {
        ultimoToque.current = e.nativeEvent.pageY;
        return false;
      },
      onMoveShouldSetPanResponderCapture: () => arrastre.current !== null,
      onPanResponderGrant: (e) => {
        tomado.current = true;
        seguir(e);
      },
      onPanResponderMove: seguir,
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: () => terminar(true),
      onPanResponderTerminate: () => terminar(false),
    });

    return { agarre, gestos };
  }, [yDedo, yLista]);

  // En el navegador del móvil hay que impedir que la página se desplace (o abra su menú) mientras se arrastra.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const nodo = zona.current as unknown as HTMLElement | null;
    const frenar = (e: Event) => {
      if (arrastre.current && e.cancelable) e.preventDefault();
    };
    nodo?.addEventListener('touchmove', frenar, { passive: false });
    nodo?.addEventListener('contextmenu', frenar);
    return () => {
      nodo?.removeEventListener('touchmove', frenar);
      nodo?.removeEventListener('contextmenu', frenar);
    };
  }, []);

  return (
    <View
      ref={zona}
      style={s.zona}
      onLayout={(e) => {
        altoZona.current = e.nativeEvent.layout.height;
      }}
      {...acciones.gestos.panHandlers}
    >
      <ScrollView
        ref={scroll}
        scrollEnabled={!ordenando}
        onScroll={(e) => {
          desplazado.current = e.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={16}
        contentContainerStyle={contentContainerStyle}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <ContextoAgarre.Provider value={acciones.agarre}>{children}</ContextoAgarre.Provider>
      </ScrollView>

      {vista && (
        <View style={s.capa} pointerEvents="none" accessibilityViewIsModal>
          <Animated.View style={[s.lista, { transform: [{ translateY: yLista }] }]}>
            {vista.orden.map((e, i) => (
              <Fila key={e.clave} puesto={i}>
                {e.clave === vista.clave ? <View style={s.hueco} /> : <Ficha ejercicio={e} todos={vista.orden} />}
              </Fila>
            ))}
          </Animated.View>
          <Animated.View style={[s.enMano, { transform: [{ translateY: yDedo }] }]}>
            {vista.orden
              .filter((e) => e.clave === vista.clave)
              .map((e) => (
                <Ficha key={e.clave} ejercicio={e} todos={vista.orden} cogida />
              ))}
          </Animated.View>
        </View>
      )}
    </View>
  );
}

// Un sitio de la lista encogida: se desliza cuando cambia de puesto.
function Fila({ puesto, children }: { puesto: number; children: ReactNode }) {
  const y = useRef(new Animated.Value(puesto * PASO)).current;
  useEffect(() => {
    Animated.timing(y, { toValue: puesto * PASO, duration: 130, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [puesto, y]);
  return <Animated.View style={[s.fila, { transform: [{ translateY: y }] }]}>{children}</Animated.View>;
}

function Ficha({ ejercicio, todos, cogida = false }: { ejercicio: EjercicioEntreno; todos: EjercicioEntreno[]; cogida?: boolean }) {
  // La letra de cada superserie se da por orden de aparición, como en la lista normal.
  const grupos = [...new Set(todos.map((e) => e.superserie).filter((g): g is number => !!g))];
  const letra = ejercicio.superserie ? String.fromCharCode(65 + grupos.indexOf(ejercicio.superserie)) : null;
  return (
    <View style={[s.ficha, !!letra && s.fichaSuperserie, cogida && s.fichaCogida]}>
      <Image source={ejercicio.imagen_url} style={s.miniatura} contentFit="cover" cachePolicy="memory-disk" />
      <Text style={s.nombre} numberOfLines={1}>
        {mayuscula(ejercicio.nombre)}
      </Text>
      {letra && <Text style={s.superserie}>Superserie {letra}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  zona: { flex: 1, overflow: 'hidden' },
  capa: { ...StyleSheet.absoluteFill, backgroundColor: colors.bg },
  lista: { position: 'absolute', top: 0, left: MARGEN, right: MARGEN },
  fila: { position: 'absolute', top: 0, left: 0, right: 0, height: ALTO },
  enMano: { position: 'absolute', top: 0, left: MARGEN, right: MARGEN, height: ALTO },
  hueco: { flex: 1, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border },
  ficha: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  fichaSuperserie: { borderLeftWidth: 4, borderLeftColor: colors.accent },
  fichaCogida: { backgroundColor: colors.surfaceAlt, borderColor: colors.silver, boxShadow: '0 6px 16px rgba(0,0,0,0.5)' },
  miniatura: { width: 36, height: 36, borderRadius: radius.pill, backgroundColor: '#FFFFFF' },
  nombre: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '800' },
  superserie: { color: colors.accent, fontSize: 12, fontWeight: '700' },
});
