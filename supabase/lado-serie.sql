-- =====================================================================
-- ASCENT · Series unilaterales (izquierda / derecha)
-- Cómo usarlo: Supabase > SQL Editor > New query > pegar todo > Run.
-- Añade la columna "lado" a las series de los entrenos y de las rutinas. Las que ya hay se quedan sin lado
-- (hechas con los dos). No borra ni cambia datos y se puede ejecutar más de una vez.
-- =====================================================================
alter table public.workout_sets add column if not exists lado text check (lado in ('izquierda', 'derecha'));
alter table public.routine_sets add column if not exists lado text check (lado in ('izquierda', 'derecha'));

-- Lo que ve un amigo de tus entrenos y rutinas: igual que en amigos.sql, ahora con el lado.
create or replace function public.entreno_json(w public.workouts) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'id', w.id, 'nombre', w.nombre, 'notas', w.notas, 'inicio', w.inicio, 'fin', w.fin,
    'volumen_total', w.volumen_total, 'num_records', w.num_records,
    'workout_exercises', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', we.id, 'orden', we.orden, 'exercise_id', we.exercise_id, 'notas', we.notas, 'superserie', we.superserie,
        'exercises', jsonb_build_object('nombre', e.nombre, 'imagen_url', e.imagen_url, 'tipo', e.tipo, 'equipamiento', e.equipamiento),
        'workout_sets', coalesce((
          select jsonb_agg(jsonb_build_object(
            'orden', s.orden, 'peso_kg', s.peso_kg, 'reps', s.reps, 'duracion_s', s.duracion_s,
            'distancia_m', s.distancia_m, 'tipo_serie', s.tipo_serie, 'lado', s.lado, 'es_pr', s.es_pr, 'es_rec', s.es_rec
          ) order by s.orden)
          from public.workout_sets s where s.workout_exercise_id = we.id
        ), '[]'::jsonb)
      ) order by we.orden)
      from public.workout_exercises we join public.exercises e on e.id = we.exercise_id
      where we.workout_id = w.id
    ), '[]'::jsonb)
  )
$$;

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
                'orden', rs.orden, 'tipo_serie', rs.tipo_serie, 'lado', rs.lado, 'reps_objetivo', rs.reps_objetivo, 'peso_objetivo', rs.peso_objetivo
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

-- Los permisos de siempre: entreno_json solo la usan las otras funciones.
revoke all on function public.entreno_json(public.workouts) from public, anon, authenticated;
revoke all on function public.amigo_rutinas(uuid) from public, anon;
grant execute on function public.amigo_rutinas(uuid) to authenticated;
