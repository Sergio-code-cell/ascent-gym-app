import { ultimaSesionDe } from './anterior';
import { equipamientoDe } from './ejercicios';
import { cargarHistorialEjercicio } from './estadisticas-db';
import { avisosDeEjercicio, recomendarSubida, sePuedeMedir, type AjustesProgresion, type AvisosEjercicio, type Subida } from './progresion';

export type EjercicioParaAvisos = { exercise_id: string; nombre: string; equipamiento: string | null };

export type AvisosConNombre = AvisosEjercicio & { exercise_id: string; nombre: string };

// Para el resumen de un entreno: qué avisos tocan en cada ejercicio (solo los que tienen alguno).
export async function avisosDeEjercicios(
  ejercicios: EjercicioParaAvisos[],
  ajustes: AjustesProgresion,
  hoy: Date
): Promise<AvisosConNombre[]> {
  if (!ajustes.avisos) return [];
  const unicos = [...new Map(ejercicios.filter((e) => sePuedeMedir(e.equipamiento)).map((e) => [e.exercise_id, e])).values()];
  const resultados = await Promise.all(
    unicos.map(async (e) => {
      const sesiones = await cargarHistorialEjercicio(e.exercise_id);
      return { exercise_id: e.exercise_id, nombre: e.nombre, ...avisosDeEjercicio(sesiones, e.equipamiento, ajustes, hoy) };
    })
  );
  return resultados.filter((r) => r.estancamiento || r.subida);
}

// Para el entreno en curso: ¿conviene subir el peso hoy, según la última vez?
export async function sugerenciaDeSubida(exerciseId: string, ajustes: AjustesProgresion, hoy: Date): Promise<Subida | null> {
  if (!ajustes.avisos) return null;
  const [ultima, equipamiento] = await Promise.all([ultimaSesionDe(exerciseId), equipamientoDe(exerciseId)]);
  if (!sePuedeMedir(equipamiento)) return null;
  return recomendarSubida(ultima, equipamiento, ajustes.repsTecho, hoy);
}
