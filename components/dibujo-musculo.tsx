import { memo } from 'react';
import Svg, { Path } from 'react-native-svg';
import { ESPALDA, FRENTE, type Trozo } from '@/lib/mapa-cuerpo';
import { colors } from '@/lib/theme';

// Qué parte del cuerpo se enseña para cada músculo del catálogo: de frente o de espaldas, el ancho del recorte y a qué
// altura empieza. Siempre va centrado en el cuerpo y con forma de 4:3.
type Recorte = { cara: 'frente' | 'espalda'; ancho: number; arriba: number };
const RECORTES: Record<string, Recorte> = {
  pectorales: { cara: 'frente', ancho: 380, arriba: 242 },
  'serrato anterior': { cara: 'frente', ancho: 330, arriba: 335 },
  deltoides: { cara: 'frente', ancho: 430, arriba: 215 },
  bíceps: { cara: 'frente', ancho: 450, arriba: 285 },
  antebrazos: { cara: 'frente', ancho: 560, arriba: 390 },
  abdominales: { cara: 'frente', ancho: 420, arriba: 415 },
  oblicuos: { cara: 'frente', ancho: 380, arriba: 425 },
  cuádriceps: { cara: 'frente', ancho: 420, arriba: 650 },
  aductores: { cara: 'frente', ancho: 380, arriba: 630 },
  'elevador de la escápula': { cara: 'espalda', ancho: 340, arriba: 140 },
  trapecio: { cara: 'espalda', ancho: 380, arriba: 245 },
  'espalda alta': { cara: 'espalda', ancho: 380, arriba: 235 },
  dorsales: { cara: 'espalda', ancho: 420, arriba: 330 },
  columna: { cara: 'espalda', ancho: 380, arriba: 425 },
  tríceps: { cara: 'espalda', ancho: 450, arriba: 285 },
  glúteos: { cara: 'espalda', ancho: 380, arriba: 570 },
  abductores: { cara: 'espalda', ancho: 340, arriba: 520 },
  isquiotibiales: { cara: 'espalda', ancho: 420, arriba: 715 },
  gemelos: { cara: 'espalda', ancho: 440, arriba: 965 },
  'sistema cardiovascular': { cara: 'frente', ancho: 380, arriba: 242 },
};
// Para un músculo sin dibujo propio: el cuerpo entero, sin resaltar nada.
const ENTERO: Recorte = { cara: 'frente', ancho: 1840, arriba: 40 };

const CARAS: Record<Recorte['cara'], { trozos: readonly Trozo[]; centro: number }> = {
  frente: { trozos: FRENTE, centro: 364 },
  espalda: { trozos: ESPALDA, centro: 1084 },
};

const MUSCULO = '#42424D';
const RESTO = '#2E2E36';
const CORAZON = 'M378 430c-34-24-58-46-58-74 0-20 15-34 32-34 11 0 21 6 26 15 5-9 15-15 26-15 17 0 32 14 32 34 0 28-24 50-58 74z';

// El cuerpo con un músculo del catálogo resaltado. "tambien" resalta otros más dentro del mismo recorte.
export const DibujoMusculo = memo(function DibujoMusculo({
  musculo,
  tambien = [],
  alto,
}: {
  musculo: string;
  tambien?: string[];
  alto: number;
}) {
  const { cara, ancho, arriba } = RECORTES[musculo] ?? ENTERO;
  const { trozos, centro } = CARAS[cara];
  const izquierda = centro - ancho / 2;
  const altura = ancho * 0.75;
  // Solo se dibuja lo que cae dentro del recorte.
  const visibles = trozos.filter(
    ([, x0, y0, x1, y1]) => x1 > izquierda && x0 < izquierda + ancho && y1 > arriba && y0 < arriba + altura
  );
  return (
    <Svg width={(alto * 4) / 3} height={alto} viewBox={`${izquierda} ${arriba} ${ancho} ${altura}`}>
      {visibles.map(([zona, , , , , trazo], i) => (
        <Path key={i} d={trazo} fill={!zona ? RESTO : zona === musculo || tambien.includes(zona) ? colors.accent : MUSCULO} />
      ))}
      {musculo === 'sistema cardiovascular' && <Path d={CORAZON} fill={colors.accent} stroke={colors.surfaceAlt} strokeWidth={8} />}
    </Svg>
  );
});
