-- =====================================================================
-- ASCENT · Endurecimiento de seguridad y rendimiento
-- Cómo usarlo: Supabase > SQL Editor > New query > pegar todo > Run.
-- Se puede ejecutar más de una vez sin problema. No borra ni cambia datos.
-- =====================================================================

-- 1. La función del registro solo la debe ejecutar el propio trigger (al crear una cuenta),
--    no se tiene que poder llamar desde la API pública (/rest/v1/rpc/handle_new_user).
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- 2. Función de fecha con search_path fijo (aviso de seguridad de Supabase).
alter function public.set_updated_at() set search_path = '';

-- 3. Permisos de más. La API solo necesita leer, insertar, modificar y borrar,
--    y RLS decide qué filas; el resto de permisos sobran.
revoke all on all tables in schema public from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;

-- 4. Índices que faltan en claves foráneas (acelera borrar entrenos, rutinas y ejercicios
--    cuando haya muchos datos).
create index if not exists personal_records_exercise_id_idx   on public.personal_records (exercise_id);
create index if not exists personal_records_peso_set_idx      on public.personal_records (mejor_peso_set_id);
create index if not exists personal_records_volumen_set_idx   on public.personal_records (mejor_volumen_set_id);
create index if not exists routine_exercises_exercise_id_idx  on public.routine_exercises (exercise_id);
create index if not exists workouts_routine_id_idx            on public.workouts (routine_id);
