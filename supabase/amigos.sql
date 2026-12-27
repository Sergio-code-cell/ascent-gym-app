-- =====================================================================
-- AMIGOS Y PRIVACIDAD (fase 11)
--
-- Idea de seguridad: las tablas de entrenos, récords, cuerpo y rutinas siguen siendo SOLO del dueño
-- (no se toca su RLS). Lo que ve un amigo sale únicamente de las funciones "amigo_*" de abajo, que
-- comprueban primero que sois amigos (solicitud aceptada) y que el dueño ha dejado esa categoría en
-- "amigos". Así las consultas propias de la app nunca se mezclan con datos ajenos.
--
-- Se puede ejecutar más de una vez.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. AMISTADES
-- ---------------------------------------------------------------------
create table if not exists public.friendships (
  id               uuid primary key default gen_random_uuid(),
  solicitante_id   uuid not null references public.profiles (id) on delete cascade,
  destinatario_id  uuid not null references public.profiles (id) on delete cascade,
  estado           text not null default 'pendiente' check (estado in ('pendiente', 'aceptada')),
  creada_en        timestamptz not null default now(),
  respondida_en    timestamptz,
  check (solicitante_id <> destinatario_id)
);

-- Una sola amistad por pareja, da igual quién la pidiera primero.
create unique index if not exists friendships_pareja_unica
  on public.friendships (least(solicitante_id, destinatario_id), greatest(solicitante_id, destinatario_id));
create index if not exists friendships_destinatario on public.friendships (destinatario_id, estado);
create index if not exists friendships_solicitante  on public.friendships (solicitante_id, estado);

alter table public.friendships enable row level security;

drop policy if exists "ver mis amistades"   on public.friendships;
drop policy if exists "enviar solicitud"    on public.friendships;
drop policy if exists "aceptar solicitud"   on public.friendships;
drop policy if exists "borrar mi amistad"   on public.friendships;

create policy "ver mis amistades" on public.friendships for select to authenticated
  using (solicitante_id = (select auth.uid()) or destinatario_id = (select auth.uid()));
-- Solo se puede pedir amistad en nombre propio y siempre empieza pendiente.
create policy "enviar solicitud" on public.friendships for insert to authenticated
  with check (solicitante_id = (select auth.uid()) and estado = 'pendiente');
-- Solo quien recibe la solicitud puede aceptarla.
create policy "aceptar solicitud" on public.friendships for update to authenticated
  using (destinatario_id = (select auth.uid()) and estado = 'pendiente')
  with check (destinatario_id = (select auth.uid()) and estado = 'aceptada');
-- Cualquiera de los dos puede cancelar la solicitud, rechazarla o dejar de ser amigo.
create policy "borrar mi amistad" on public.friendships for delete to authenticated
  using (solicitante_id = (select auth.uid()) or destinatario_id = (select auth.uid()));

revoke all on public.friendships from anon, authenticated;
grant select, delete on public.friendships to authenticated;
grant insert (solicitante_id, destinatario_id) on public.friendships to authenticated;
grant update (estado) on public.friendships to authenticated;

create or replace function public.friendships_respondida() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if new.estado = 'aceptada' and old.estado <> 'aceptada' then new.respondida_en := now(); end if;
  return new;
end $$;

drop trigger if exists friendships_respondida on public.friendships;
create trigger friendships_respondida before update on public.friendships
  for each row execute function public.friendships_respondida();

-- ---------------------------------------------------------------------
-- 2. PRIVACIDAD: qué categorías ven tus amigos ('amigos') y cuáles no ('privado')
-- ---------------------------------------------------------------------
create table if not exists public.ajustes_privacidad (
  user_id      uuid primary key references public.profiles (id) on delete cascade,
  entrenos     text not null default 'amigos'  check (entrenos     in ('amigos', 'privado')),
  records      text not null default 'amigos'  check (records      in ('amigos', 'privado')),
  estadisticas text not null default 'amigos'  check (estadisticas in ('amigos', 'privado')),
  cuerpo       text not null default 'privado' check (cuerpo       in ('amigos', 'privado')),
  rutinas      text not null default 'amigos'  check (rutinas      in ('amigos', 'privado')),
  updated_at   timestamptz not null default now()
);

alter table public.ajustes_privacidad enable row level security;

drop policy if exists "ver mi privacidad"    on public.ajustes_privacidad;
drop policy if exists "crear mi privacidad"  on public.ajustes_privacidad;
drop policy if exists "cambiar mi privacidad" on public.ajustes_privacidad;

create policy "ver mi privacidad" on public.ajustes_privacidad for select to authenticated
  using (user_id = (select auth.uid()));
create policy "crear mi privacidad" on public.ajustes_privacidad for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "cambiar mi privacidad" on public.ajustes_privacidad for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.ajustes_privacidad from anon, authenticated;
grant select, insert, update on public.ajustes_privacidad to authenticated;

drop trigger if exists ajustes_privacidad_updated on public.ajustes_privacidad;
create trigger ajustes_privacidad_updated before update on public.ajustes_privacidad
  for each row execute function public.set_updated_at();

-- Cada perfil nuevo nace con su fila de privacidad (valores por defecto).
create or replace function public.crear_privacidad() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.ajustes_privacidad (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;
revoke all on function public.crear_privacidad() from public, anon, authenticated;

drop trigger if exists profiles_crear_privacidad on public.profiles;
create trigger profiles_crear_privacidad after insert on public.profiles
  for each row execute function public.crear_privacidad();

-- Los perfiles que ya existían.
insert into public.ajustes_privacidad (user_id) select id from public.profiles on conflict do nothing;

-- ---------------------------------------------------------------------
-- 3. COMPROBACIONES (solo las usan las funciones de abajo; no se pueden llamar desde la app)
-- ---------------------------------------------------------------------
create or replace function public.es_amigo(p_otro uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select auth.uid()) is not null and p_otro is not null and exists (
    select 1 from public.friendships f
    where f.estado = 'aceptada'
      and ((f.solicitante_id = (select auth.uid()) and f.destinatario_id = p_otro)
        or (f.destinatario_id = (select auth.uid()) and f.solicitante_id = p_otro))
  ), false)
$$;

-- ¿Puedo ver esta categoría de este usuario? Sí si es mío, o si somos amigos y la ha dejado en 'amigos'.
create or replace function public.puede_ver(p_dueno uuid, p_categoria text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select case
    when p_dueno is null or (select auth.uid()) is null then false
    when p_dueno = (select auth.uid()) then true
    when not public.es_amigo(p_dueno) then false
    else coalesce((
      select (case p_categoria
                when 'entrenos'     then a.entrenos
                when 'records'      then a.records
                when 'estadisticas' then a.estadisticas
                when 'cuerpo'       then a.cuerpo
                when 'rutinas'      then a.rutinas
              end) = 'amigos'
      from public.ajustes_privacidad a where a.user_id = p_dueno
    ), false)
  end
$$;

revoke all on function public.es_amigo(uuid) from public, anon, authenticated;
revoke all on function public.puede_ver(uuid, text) from public, anon, authenticated;

-- Un entreno con la misma forma que devuelve la app al leer los suyos (para reutilizar las pantallas).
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
revoke all on function public.entreno_json(public.workouts) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. LO QUE VE UN AMIGO (funciones que llama la app)
-- ---------------------------------------------------------------------

-- Perfil de otra persona: datos básicos, cómo estáis (amigos / enviada / recibida / ninguna) y qué puedes ver.
create or replace function public.amigo_perfil(p_amigo uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare yo uuid := (select auth.uid());
begin
  if yo is null then raise exception 'No has iniciado sesión.' using errcode = '42501'; end if;
  return (
    select jsonb_build_object(
      'id', p.id, 'username', p.username, 'display_name', p.display_name, 'avatar_url', p.avatar_url,
      'amistad', coalesce((
        select case when f.estado = 'aceptada' then 'amigos'
                    when f.solicitante_id = yo then 'enviada'
                    else 'recibida' end
        from public.friendships f
        where (f.solicitante_id = yo and f.destinatario_id = p.id) or (f.destinatario_id = yo and f.solicitante_id = p.id)
      ), 'ninguna'),
      'permisos', jsonb_build_object(
        'entrenos', public.puede_ver(p.id, 'entrenos'),
        'records', public.puede_ver(p.id, 'records'),
        'estadisticas', public.puede_ver(p.id, 'estadisticas'),
        'cuerpo', public.puede_ver(p.id, 'cuerpo'),
        'rutinas', public.puede_ver(p.id, 'rutinas')
      ),
      'total_entrenos', case when public.puede_ver(p.id, 'entrenos')
        then (select count(*) from public.workouts w where w.owner_id = p.id and w.fin is not null) end
    )
    from public.profiles p where p.id = p_amigo
  );
end $$;

create or replace function public.amigo_entrenos(p_amigo uuid, p_limite int default 20) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.puede_ver(p_amigo, 'entrenos') then
    raise exception 'No tienes permiso para ver estos entrenos.' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(public.entreno_json(w) order by w.inicio desc)
    from (
      select * from public.workouts
      where owner_id = p_amigo and fin is not null
      order by inicio desc
      limit least(greatest(coalesce(p_limite, 20), 1), 100)
    ) w
  ), '[]'::jsonb);
end $$;

create or replace function public.amigo_entreno(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare w public.workouts;
begin
  select * into w from public.workouts where id = p_id and fin is not null;
  if not found or not public.puede_ver(w.owner_id, 'entrenos') then
    raise exception 'No tienes permiso para ver este entreno.' using errcode = '42501';
  end if;
  return public.entreno_json(w) || jsonb_build_object('usuario', (
    select jsonb_build_object('id', p.id, 'username', p.username, 'display_name', p.display_name, 'avatar_url', p.avatar_url)
    from public.profiles p where p.id = w.owner_id
  ));
end $$;

-- Los últimos entrenos de todos tus amigos que te dejan verlos.
create or replace function public.feed_amigos(p_limite int default 20, p_antes timestamptz default null) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare yo uuid := (select auth.uid());
begin
  if yo is null then raise exception 'No has iniciado sesión.' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(x.j order by x.inicio desc)
    from (
      select w.inicio,
             public.entreno_json(w) || jsonb_build_object('usuario', jsonb_build_object(
               'id', p.id, 'username', p.username, 'display_name', p.display_name, 'avatar_url', p.avatar_url)) as j
      from public.workouts w
      join public.profiles p on p.id = w.owner_id
      where w.fin is not null
        and (p_antes is null or w.inicio < p_antes)
        and w.owner_id in (
          select case when f.solicitante_id = yo then f.destinatario_id else f.solicitante_id end
          from public.friendships f
          where f.estado = 'aceptada' and (f.solicitante_id = yo or f.destinatario_id = yo)
        )
        and public.puede_ver(w.owner_id, 'entrenos')
      order by w.inicio desc
      limit least(greatest(coalesce(p_limite, 20), 1), 100)
    ) x
  ), '[]'::jsonb);
end $$;

-- Datos para las estadísticas de un amigo: misma forma que lee la app de los entrenos propios.
create or replace function public.amigo_estadisticas(p_amigo uuid, p_desde timestamptz, p_hasta timestamptz) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.puede_ver(p_amigo, 'estadisticas') then
    raise exception 'No tienes permiso para ver estas estadísticas.' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', w.id, 'inicio', w.inicio, 'fin', w.fin, 'num_records', w.num_records,
      'workout_exercises', coalesce((
        select jsonb_agg(jsonb_build_object(
          'exercises', jsonb_build_object(
            'musculo_principal', e.musculo_principal, 'musculos_secundarios', e.musculos_secundarios, 'tipo', e.tipo),
          'workout_sets', coalesce((
            select jsonb_agg(jsonb_build_object(
              'peso_kg', s.peso_kg, 'reps', s.reps, 'tipo_serie', s.tipo_serie, 'completada', s.completada))
            from public.workout_sets s where s.workout_exercise_id = we.id
          ), '[]'::jsonb)))
        from public.workout_exercises we join public.exercises e on e.id = we.exercise_id
        where we.workout_id = w.id
      ), '[]'::jsonb)
    ) order by w.inicio)
    from (
      select * from public.workouts
      where owner_id = p_amigo and fin is not null
        and (p_desde is null or inicio >= p_desde)
        and (p_hasta is null or inicio < p_hasta)
      order by inicio
      limit 5000
    ) w
  ), '[]'::jsonb);
end $$;

create or replace function public.amigo_primer_entreno(p_amigo uuid) returns timestamptz
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.puede_ver(p_amigo, 'estadisticas') then
    raise exception 'No tienes permiso para ver estas estadísticas.' using errcode = '42501';
  end if;
  return (select min(inicio) from public.workouts where owner_id = p_amigo and fin is not null);
end $$;

create or replace function public.amigo_records(p_amigo uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.puede_ver(p_amigo, 'records') then
    raise exception 'No tienes permiso para ver estos récords.' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'exercise_id', r.exercise_id, 'nombre', e.nombre, 'imagen_url', e.imagen_url, 'tipo', e.tipo,
      'mejor_peso', r.mejor_peso, 'mejor_volumen_serie', r.mejor_volumen_serie,
      'mejor_1rm_estimado', r.mejor_1rm_estimado, 'updated_at', r.updated_at
    ) order by r.mejor_1rm_estimado desc nulls last, e.nombre)
    from public.personal_records r join public.exercises e on e.id = r.exercise_id
    where r.owner_id = p_amigo
  ), '[]'::jsonb);
end $$;

create or replace function public.amigo_cuerpo(p_amigo uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.puede_ver(p_amigo, 'cuerpo') then
    raise exception 'No tienes permiso para ver estas medidas.' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(b) - 'owner_id' - 'created_at' order by b.fecha desc)
    from (select * from public.body_measurements where owner_id = p_amigo order by fecha desc limit 1000) b
  ), '[]'::jsonb);
end $$;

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

-- Solo usuarios con sesión pueden llamar a estas funciones.
do $$
declare f text;
begin
  foreach f in array array[
    'amigo_perfil(uuid)', 'amigo_entrenos(uuid, int)', 'amigo_entreno(uuid)', 'feed_amigos(int, timestamptz)',
    'amigo_estadisticas(uuid, timestamptz, timestamptz)', 'amigo_primer_entreno(uuid)',
    'amigo_records(uuid)', 'amigo_cuerpo(uuid)', 'amigo_rutinas(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
