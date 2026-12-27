// Cómo queda la lista de ejercicios al mover uno. Lógica pura, sin pantallas ni base de datos.

type Elemento = { clave: string; superserie?: number | null };

// Mueve el ejercicio "clave" al puesto "destino" (0 = el primero) y devuelve la lista nueva.
// Los ejercicios de una superserie van siempre juntos:
//   - dentro de su superserie, se cambia el orden entre ellos;
//   - si se lleva más allá, se mueve la superserie entera;
//   - si cae en mitad de otra superserie, se pone antes o después de ella, lo que esté más cerca.
export function ordenAlMover<T extends Elemento>(lista: T[], clave: string, destino: number): T[] {
  const i = lista.findIndex((e) => e.clave === clave);
  const t = Math.max(0, Math.min(destino, lista.length - 1));
  if (i < 0 || t === i) return lista;

  // De dónde a dónde va su superserie (si no tiene, solo él).
  const grupo = lista[i].superserie;
  let desde = i;
  let hasta = i;
  if (grupo) {
    while (lista[desde - 1]?.superserie === grupo) desde--;
    while (lista[hasta + 1]?.superserie === grupo) hasta++;
  }
  if (t >= desde && t <= hasta) {
    const copia = [...lista];
    copia.splice(t, 0, ...copia.splice(i, 1));
    return copia;
  }

  const bloque = lista.slice(desde, hasta + 1);
  const resto = [...lista.slice(0, desde), ...lista.slice(hasta + 1)];
  const bajando = t > i;
  let puesto = bajando ? t - bloque.length + 1 : t;

  const vecino = resto[puesto]?.superserie;
  if (vecino && resto[puesto - 1]?.superserie === vecino) {
    let inicio = puesto;
    let fin = puesto;
    while (resto[inicio - 1]?.superserie === vecino) inicio--;
    while (resto[fin]?.superserie === vecino) fin++;
    const alInicio = puesto - inicio;
    const alFin = fin - puesto;
    puesto = alInicio < alFin || (alInicio === alFin && !bajando) ? inicio : fin;
  }
  return [...resto.slice(0, puesto), ...bloque, ...resto.slice(puesto)];
}
