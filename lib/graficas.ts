// Cálculos de las gráficas (escalas y posiciones). Lógica pura, sin pantallas.

export type Escala = { min: number; max: number; marcas: number[] };

// Una escala con números redondos (0, 20, 40... o 60, 65, 70...) que abarca de "min" a "max".
export function escalaBonita(min: number, max: number, divisiones = 4): Escala {
  if (max < min) [min, max] = [max, min];
  if (max === min) {
    const margen = max === 0 ? 1 : Math.abs(max) * 0.1;
    min -= margen;
    max += margen;
  }
  const bruto = (max - min) / divisiones;
  const magnitud = 10 ** Math.floor(Math.log10(bruto));
  const normal = bruto / magnitud;
  const paso = (normal <= 1 ? 1 : normal <= 2 ? 2 : normal <= 2.5 ? 2.5 : normal <= 5 ? 5 : 10) * magnitud;

  const abajo = Math.floor(min / paso + 1e-9) * paso;
  const arriba = Math.ceil(max / paso - 1e-9) * paso;
  const marcas: number[] = [];
  for (let v = abajo; v <= arriba + paso / 1000; v += paso) marcas.push(Math.round(v * 1e6) / 1e6);
  return { min: marcas[0], max: marcas[marcas.length - 1], marcas };
}

export type Margenes = { izquierda: number; derecha: number; arriba: number; abajo: number };

// Dónde cae cada punto dentro de un lienzo de ancho × alto píxeles. El eje x es proporcional al tiempo.
export function colocarPuntos(
  puntos: { x: number; y: number }[],
  ancho: number,
  alto: number,
  margenes: Margenes,
  escala: Escala
) {
  const util = { ancho: Math.max(1, ancho - margenes.izquierda - margenes.derecha), alto: Math.max(1, alto - margenes.arriba - margenes.abajo) };
  const xs = puntos.map((p) => p.x);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const rangoY = escala.max - escala.min || 1;
  return puntos.map((p) => ({
    px: margenes.izquierda + (maxX === minX ? util.ancho / 2 : ((p.x - minX) / (maxX - minX)) * util.ancho),
    py: margenes.arriba + util.alto - ((p.y - escala.min) / rangoY) * util.alto,
  }));
}

// Altura de una barra (0 a 1) respecto al máximo de la escala.
export const alturaRelativa = (valor: number, maximo: number) => (maximo > 0 ? Math.max(0, Math.min(1, valor / maximo)) : 0);
