// Un contador que sube cada vez que cambian tus entrenos guardados (al guardar, editar o borrar uno).
// Inicio lo mira al volver a la pestaña: si no ha cambiado, no vuelve a descargar la lista.
let version = 0;

export const versionHistorial = () => version;

export function marcarCambioHistorial() {
  version++;
}
