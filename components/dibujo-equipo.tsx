import { memo } from 'react';
import Svg, { Path } from 'react-native-svg';
import { colors } from '@/lib/theme';

// Un dibujo sencillo para cada equipamiento del catálogo, en un cuadro de 64 × 64.
// Cada trazo dice cómo se pinta: relleno o línea (con su grosor), y en plateado, azul (lo importante) o gris (de fondo).
type Color = 'plata' | 'azul' | 'gris' | 'fondo';
type Trazo = { d: string; color: Color; linea?: number };

const r = (d: string, color: Color = 'plata'): Trazo => ({ d, color });
const l = (d: string, color: Color = 'plata', linea = 4): Trazo => ({ d, color, linea });
const circulo = (x: number, y: number, radio: number) =>
  `M${x - radio} ${y}a${radio} ${radio} 0 1 0 ${2 * radio} 0a${radio} ${radio} 0 1 0 ${-2 * radio} 0z`;
const caja = (x: number, y: number, ancho: number, alto: number, e = 2) =>
  `M${x + e} ${y}h${ancho - 2 * e}a${e} ${e} 0 0 1 ${e} ${e}v${alto - 2 * e}a${e} ${e} 0 0 1 ${-e} ${e}h${2 * e - ancho}a${e} ${e} 0 0 1 ${-e} ${-e}v${2 * e - alto}a${e} ${e} 0 0 1 ${e} ${-e}z`;

const MANCUERNA = [
  r(caja(20, 28.5, 24, 7)),
  r(caja(4, 24, 6, 16, 2.5)),
  r(caja(54, 24, 6, 16, 2.5)),
  r(caja(11, 17, 10, 30, 3), 'azul'),
  r(caja(43, 17, 10, 30, 3), 'azul'),
];

const DIBUJOS: Record<string, Trazo[]> = {
  mancuerna: MANCUERNA,
  barra: [
    r(caja(1, 30, 62, 4)),
    r(caja(7, 23, 5, 18), 'gris'),
    r(caja(52, 23, 5, 18), 'gris'),
    r(caja(13, 15, 7, 34), 'azul'),
    r(caja(44, 15, 7, 34), 'azul'),
  ],
  'barra olímpica': [
    r(caja(1, 30, 62, 4)),
    r(caja(5, 11, 6, 42), 'azul'),
    r(caja(12, 11, 6, 42), 'azul'),
    r(caja(46, 11, 6, 42), 'azul'),
    r(caja(53, 11, 6, 42), 'azul'),
    r(caja(19, 26, 4, 12, 1.5)),
    r(caja(41, 26, 4, 12, 1.5)),
  ],
  'barra Z': [l('M3 32h13l7-7 6 12h6l6-12 7 7h13'), r(caja(8, 17, 7, 30), 'azul'), r(caja(49, 17, 7, 30), 'azul')],
  'barra hexagonal': [
    l('M2 32h12l9-16h18l9 16-9 16H23l-9-16M50 32h12'),
    l('M25 27v10M39 27v10', 'gris', 5),
    r(caja(4, 19, 7, 26), 'azul'),
    r(caja(53, 19, 7, 26), 'azul'),
  ],
  'pesa rusa': [l('M22 30C16 8 48 8 42 30', 'plata', 6), r('M32 24c12 0 19 9 19 18 0 6-3 11-7 14H20c-4-3-7-8-7-14 0-9 7-18 19-18z', 'azul')],
  polea: [
    l('M10 58V8h34'),
    l('M4 58h22'),
    r(caja(14, 32, 14, 5, 1.5), 'gris'),
    r(caja(14, 39, 14, 5, 1.5), 'gris'),
    r(caja(14, 46, 14, 5, 1.5), 'gris'),
    l(`${circulo(46, 13, 5)}`),
    l('M51 14v18', 'gris', 3),
    l('M51 32l-9 13h18z', 'azul'),
  ],
  'máquina de palanca': [
    l('M6 58h48M22 58V44'),
    l('M14 16l5 26h15', 'gris', 7),
    l('M50 58V12'),
    l('M50 14L36 28v8', 'azul', 5),
    r(circulo(50, 13, 8), 'azul'),
    r(circulo(50, 13, 2.5), 'fondo'),
  ],
  'máquina Smith': [
    l('M15 58V6h34v52M7 58h16M41 58h16', 'plata'),
    l('M15 44h4M15 18h4M49 44h-4M49 18h-4', 'gris', 3),
    l('M2 31h60', 'azul', 4),
    r(caja(4, 19, 6, 24), 'azul'),
    r(caja(54, 19, 6, 24), 'azul'),
  ],
  'máquina de trineo': [
    l('M4 58h56M54 58V14'),
    l('M12 54L56 14', 'plata'),
    l('M8 34l8 14', 'gris', 7),
    l('M27 22l17 20', 'azul', 6),
    r(circulo(44, 25, 9), 'azul'),
    r(circulo(44, 25, 3), 'fondo'),
  ],
  'peso corporal': [
    r(circulo(32, 11, 7), 'azul'),
    l('M12 14l10 13h20l10-13', 'plata', 6),
    r('M22 24h20l-3 20H25z'),
    l('M28 43l-5 15M36 43l5 15', 'plata', 6),
  ],
  'con lastre': [
    l('M6 10c10 12 42 12 52 0', 'plata', 6),
    l('M18 19l14 14 14-14', 'gris', 3),
    l(circulo(32, 44, 10), 'azul', 9),
  ],
  'banda elástica': [l('M13 51A11 27 45 0 1 51 13A11 27 45 0 1 13 51z', 'azul', 6)],
  'banda de resistencia': [
    l('M14 24c0 42 36 42 36 0', 'azul', 5),
    l('M14 24L7 9h14zM50 24L43 9h14z'),
  ],
  'pelota de estabilidad': [
    r(circulo(32, 32, 25), 'azul'),
    l('M9 24c12 9 34 9 46 0M9 41c12 8 34 8 46 0', 'fondo', 2.5),
    l('M22 13c3-2 6-3 9-3', 'plata', 3),
  ],
  cuerda: [
    r(circulo(32, 9, 6), 'gris'),
    l('M32 19v17M32 36l-6 13M32 36l6 13M32 22l-15 8M32 22l15 8', 'gris', 5),
    l('M12 31C-4 69 68 69 52 31', 'plata', 3),
    l('M13 32l5-10M51 32l-5-10', 'azul', 6),
  ],
  escaladora: [
    r('M6 58V48h12V38h12V28h12V18h16v40z', 'gris'),
    l('M6 48h12V38h12V28h12V18h16'),
    l('M10 28L40 5h14', 'azul'),
  ],
  elíptica: [
    l('M4 58h56'),
    l(circulo(46, 44, 10)),
    l('M22 58L30 8', 'plata'),
    l('M46 44L12 48', 'azul', 5),
    l('M36 50L42 14l-6-5', 'azul', 4),
    r(circulo(46, 44, 3), 'gris'),
  ],
  'rueda abdominal': [r(caja(2, 28, 60, 8, 4)), l(circulo(32, 32, 17), 'azul', 8), r(circulo(32, 32, 6))],
};

const COLORES: Record<Color, string> = { plata: colors.silver, azul: colors.accent, gris: '#5B5B68', fondo: colors.surfaceAlt };

export const DibujoEquipo = memo(function DibujoEquipo({ equipo, alto }: { equipo: string; alto: number }) {
  return (
    <Svg width={alto} height={alto} viewBox="0 0 64 64">
      {(DIBUJOS[equipo] ?? MANCUERNA).map((t, i) =>
        t.linea ? (
          <Path key={i} d={t.d} fill="none" stroke={COLORES[t.color]} strokeWidth={t.linea} strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <Path key={i} d={t.d} fill={COLORES[t.color]} />
        )
      )}
    </Svg>
  );
});
