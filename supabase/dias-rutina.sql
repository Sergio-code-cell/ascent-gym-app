-- =====================================================================
-- ASCENT · Varios días de la semana por rutina
-- Cómo usarlo: Supabase > SQL Editor > New query > pegar todo > Run.
-- Añade la lista dias_semana a la tabla routines y copia en ella el día que ya tuviera cada rutina.
-- No borra nada y se puede ejecutar más de una vez sin problema.
-- 1 = lunes, 2 = martes ... 7 = domingo. Lista vacía = la rutina no tiene día.
--
-- La columna antigua (dia_semana) se queda para que la versión anterior de la app siga funcionando;
-- la app nueva ya no la usa.
-- =====================================================================
do $$
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'routines' and column_name = 'dias_semana') then
    alter table public.routines
      add column dias_semana smallint[] not null default '{}'
      constraint routines_dias_semana_check check (dias_semana <@ '{1,2,3,4,5,6,7}'::smallint[] and cardinality(dias_semana) <= 7);
    if exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = 'routines' and column_name = 'dia_semana') then
      update public.routines set dias_semana = array[dia_semana] where dia_semana is not null;
    end if;
  end if;
end $$;

-- Las rutinas que ve un amigo: igual que en amigos.sql, pero con la lista de días.
-- (lado-serie.sql la vuelve a crear con el lado de cada serie: si repites este archivo, ejecuta después ese.)
create or replace function public.amigo_rutinas(p_amigo uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.puede_ver(p_amigo, 'rutinas') then
    raise exception 'No tienes permiso para ver estas rutinas.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'carpetas', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'nombre', c.nombre, 'orden', c.orden) order by c.orden, c.id)
      from public.routine_folders c where c.owner_id = p_amigo
    ), '[]'::jsonb),
    'rutinas', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'nombre', r.nombre, 'notas', r.notas, 'folder_id', r.folder_id, 'orden', r.orden, 'dias_semana', r.dias_semana,
        'routine_exercises', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', re.id, 'orden', re.orden, 'exercise_id', re.exercise_id, 'descanso_segundos', re.descanso_segundos,
            'notas', re.notas, 'superserie', re.superserie,
            'exercises', jsonb_build_object('nombre', e.nombre, 'imagen_url', e.imagen_url, 'tipo', e.tipo),
            'routine_sets', coalesce((
              select jsonb_agg(jsonb_build_object(
                'orden', rs.orden, 'tipo_serie', rs.tipo_serie, 'reps_objetivo', rs.reps_objetivo, 'peso_objetivo', rs.peso_objetivo
              ) order by rs.orden)
              from public.routine_sets rs where rs.routine_exercise_id = re.id
            ), '[]'::jsonb)
          ) order by re.orden)
          from public.routine_exercises re join public.exercises e on e.id = re.exercise_id
          where re.routine_id = r.id
        ), '[]'::jsonb)
      ) order by r.orden, r.created_at)
      from public.routines r where r.owner_id = p_amigo
    ), '[]'::jsonb)
  );
end $$;

revoke all on function public.amigo_rutinas(uuid) from public, anon;
grant execute on function public.amigo_rutinas(uuid) to authenticated;
