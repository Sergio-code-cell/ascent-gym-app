-- =====================================================================
-- ASCENT · Día de la semana de una rutina
-- Cómo usarlo: Supabase > SQL Editor > New query > pegar todo > Run.
-- Solo añade una columna vacía a la tabla routines: no cambia ni borra datos
-- y se puede ejecutar más de una vez sin problema.
-- 1 = lunes, 2 = martes ... 7 = domingo. Vacío = la rutina no tiene día.
-- =====================================================================
alter table public.routines
  add column if not exists dia_semana smallint check (dia_semana between 1 and 7);
