-- =====================================================================
-- ASCENT · Esquema de base de datos (Supabase / PostgreSQL)
-- Cómo usarlo: Supabase > SQL Editor > New query > pegar todo > Run.
-- Se puede ejecutar en un proyecto nuevo de una sola vez.
-- =====================================================================


-- Tipos fijos --------------------------------------------------------
create type tipo_ejercicio as enum ('peso_reps', 'reps', 'tiempo', 'distancia_tiempo');
create type tipo_serie     as enum ('normal', 'calentamiento', 'dropset', 'fallo');
create type unidad_peso    as enum ('kg', 'lb');

-- Función para mantener updated_at al día
create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- =====================================================================
-- 1. USUARIOS
-- =====================================================================
create table profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  username      text not null unique check (username ~ '^[a-z0-9_.]{3,20}$'),
  display_name  text,
  avatar_url    text,
  unidad        unidad_peso not null default 'kg',
  created_at    timestamptz not null default now()
);

-- Crea el perfil automáticamente al registrarse (el username llega desde la app)
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    lower(new.raw_user_meta_data ->> 'username'),
    new.raw_user_meta_data ->> 'username'
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- =====================================================================
-- 2. EJERCICIOS
-- =====================================================================
create table exercises (
  id                    uuid primary key default gen_random_uuid(),
  owner_id              uuid references profiles (id) on delete cascade, -- null = catálogo general
  external_id           text unique,          -- id del dataset de origen (para importar sin duplicar)
  nombre                text not null,
  musculo_principal     text not null,
  musculos_secundarios  text[] not null default '{}',
  equipamiento          text,
  tipo                  tipo_ejercicio not null default 'peso_reps',
  gif_url               text,
  imagen_url            text,                 -- miniatura
  instrucciones         text,                 -- texto libre (ejercicios propios)
  pasos                 text[] not null default '{}', -- instrucciones paso a paso (catálogo)
  parte_cuerpo          text,
  nombre_en             text,                 -- nombre original, para buscar también en inglés
  created_at            timestamptz not null default now()
);
create index on exercises (owner_id);
create index on exercises (musculo_principal);

-- =====================================================================
-- 3. RUTINAS (plantillas)
-- =====================================================================
create table routine_folders (
  id        uuid primary key default gen_random_uuid(),
  owner_id  uuid not null references profiles (id) on delete cascade,
  nombre    text not null,
  orden     int  not null default 0
);
create index on routine_folders (owner_id);

create table routines (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references profiles (id) on delete cascade,
  folder_id   uuid references routine_folders (id) on delete set null,
  nombre      text not null,
  notas       text,
  orden       int  not null default 0,
  -- Días de la semana: 1 = lunes ... 7 = domingo; lista vacía = sin día
  dias_semana smallint[] not null default '{}'
    constraint routines_dias_semana_check check (dias_semana <@ '{1,2,3,4,5,6,7}'::smallint[] and cardinality(dias_semana) <= 7),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index on routines (owner_id);
create index on routines (folder_id);
create trigger routines_updated before update on routines
  for each row execute function set_updated_at();

create table routine_exercises (
  id                 uuid primary key default gen_random_uuid(),
  routine_id         uuid not null references routines (id) on delete cascade,
  exercise_id        uuid not null references exercises (id) on delete restrict,
  orden              int  not null default 0,
  descanso_segundos  int  not null default 90 check (descanso_segundos >= 0),
  notas              text,
  superserie         int  -- mismo número = misma superserie
);
create index on routine_exercises (routine_id);

create table routine_sets (
  id                   uuid primary key default gen_random_uuid(),
  routine_exercise_id  uuid not null references routine_exercises (id) on delete cascade,
  orden                int  not null default 0,
  tipo_serie           tipo_serie not null default 'normal',
  lado                 text check (lado in ('izquierda', 'derecha')), -- solo en las unilaterales; null = los dos
  reps_objetivo        int  check (reps_objetivo >= 0),
  peso_objetivo        numeric(6,2) check (peso_objetivo >= 0)
);
create index on routine_sets (routine_exercise_id);

-- =====================================================================
-- 4. ENTRENOS (lo realizado)
-- =====================================================================
create table workouts (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null references profiles (id) on delete cascade,
  routine_id     uuid references routines (id) on delete set null,
  nombre         text not null,
  inicio         timestamptz not null default now(),
  fin            timestamptz,          -- null = entreno en curso
  notas          text,
  volumen_total  numeric(10,2) not null default 0,
  num_records    int not null default 0,
  check (fin is null or fin >= inicio)
);
create index on workouts (owner_id, inicio desc);

create table workout_exercises (
  id           uuid primary key default gen_random_uuid(),
  workout_id   uuid not null references workouts (id) on delete cascade,
  exercise_id  uuid not null references exercises (id) on delete restrict,
  orden        int  not null default 0,
  notas        text,
  superserie   int
);
create index on workout_exercises (workout_id);
create index on workout_exercises (exercise_id);

create table workout_sets (
  id                   uuid primary key default gen_random_uuid(),
  workout_exercise_id  uuid not null references workout_exercises (id) on delete cascade,
  orden                int  not null default 0,
  tipo_serie           tipo_serie not null default 'normal',
  lado                 text check (lado in ('izquierda', 'derecha')), -- solo en las unilaterales; null = los dos
  peso_kg              numeric(6,2) check (peso_kg >= 0),
  reps                 int check (reps >= 0),
  duracion_s           int check (duracion_s >= 0),
  distancia_m          numeric(8,2) check (distancia_m >= 0),
  rpe                  numeric(3,1) check (rpe between 1 and 10),
  completada           boolean not null default false,
  es_pr                boolean not null default false,  -- récord de peso
  es_rec               boolean not null default false   -- récord de volumen
);
create index on workout_sets (workout_exercise_id);

-- =====================================================================
-- 5. RÉCORDS (mejor marca por ejercicio)
-- =====================================================================
create table personal_records (
  owner_id               uuid not null references profiles (id) on delete cascade,
  exercise_id            uuid not null references exercises (id) on delete cascade,
  mejor_peso             numeric(6,2),
  mejor_peso_set_id      uuid references workout_sets (id) on delete set null,
  mejor_volumen_serie    numeric(10,2),
  mejor_volumen_set_id   uuid references workout_sets (id) on delete set null,
  mejor_1rm_estimado     numeric(6,2),
  updated_at             timestamptz not null default now(),
  primary key (owner_id, exercise_id)
);
create trigger personal_records_updated before update on personal_records
  for each row execute function set_updated_at();

-- =====================================================================
-- 6. PESO CORPORAL Y MEDIDAS (un registro por día; medidas en cm)
-- =====================================================================
create table body_measurements (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null references profiles (id) on delete cascade,
  fecha        date not null default current_date,
  peso_kg      numeric(5,2) check (peso_kg > 0),
  grasa_pct    numeric(4,1) check (grasa_pct between 0 and 100),
  cuello       numeric(5,1),
  hombros      numeric(5,1),
  pecho        numeric(5,1),
  cintura      numeric(5,1),
  cadera       numeric(5,1),
  brazo_izq    numeric(5,1),
  brazo_der    numeric(5,1),
  antebrazo_izq numeric(5,1),
  antebrazo_der numeric(5,1),
  muslo_izq    numeric(5,1),
  muslo_der    numeric(5,1),
  gemelo_izq   numeric(5,1),
  gemelo_der   numeric(5,1),
  notas        text,
  created_at   timestamptz not null default now(),
  unique (owner_id, fecha)
);
create index on body_measurements (owner_id, fecha desc);

-- =====================================================================
-- SEGURIDAD (RLS): cada usuario solo ve y toca lo suyo
-- =====================================================================
alter table profiles           enable row level security;
alter table exercises          enable row level security;
alter table routine_folders    enable row level security;
alter table routines           enable row level security;
alter table routine_exercises  enable row level security;
alter table routine_sets       enable row level security;
alter table workouts           enable row level security;
alter table workout_exercises  enable row level security;
alter table workout_sets       enable row level security;
alter table personal_records   enable row level security;
alter table body_measurements  enable row level security;

-- Perfiles: cualquiera con sesión puede ver perfiles (para buscar amigos más adelante);
-- solo tú editas el tuyo.
create policy "perfiles visibles" on profiles for select to authenticated using (true);
create policy "editar mi perfil"  on profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Ejercicios: catálogo general para todos + los tuyos
create policy "ver ejercicios" on exercises for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()));
create policy "crear mis ejercicios" on exercises for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "editar mis ejercicios" on exercises for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "borrar mis ejercicios" on exercises for delete to authenticated
  using (owner_id = (select auth.uid()));

-- Tablas con owner_id directo
create policy "mis carpetas" on routine_folders for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "mis rutinas" on routines for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "mis entrenos" on workouts for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "mis records" on personal_records for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "mis medidas" on body_measurements for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- Tablas hijas: se comprueba el dueño a través de la tabla padre
create policy "ejercicios de mis rutinas" on routine_exercises for all to authenticated
  using (exists (select 1 from routines r where r.id = routine_id and r.owner_id = (select auth.uid())))
  with check (exists (select 1 from routines r where r.id = routine_id and r.owner_id = (select auth.uid())));

create policy "series de mis rutinas" on routine_sets for all to authenticated
  using (exists (select 1 from routine_exercises re join routines r on r.id = re.routine_id
                 where re.id = routine_exercise_id and r.owner_id = (select auth.uid())))
  with check (exists (select 1 from routine_exercises re join routines r on r.id = re.routine_id
                 where re.id = routine_exercise_id and r.owner_id = (select auth.uid())));

create policy "ejercicios de mis entrenos" on workout_exercises for all to authenticated
  using (exists (select 1 from workouts w where w.id = workout_id and w.owner_id = (select auth.uid())))
  with check (exists (select 1 from workouts w where w.id = workout_id and w.owner_id = (select auth.uid())));

create policy "series de mis entrenos" on workout_sets for all to authenticated
  using (exists (select 1 from workout_exercises we join workouts w on w.id = we.workout_id
                 where we.id = workout_exercise_id and w.owner_id = (select auth.uid())))
  with check (exists (select 1 from workout_exercises we join workouts w on w.id = we.workout_id
                 where we.id = workout_exercise_id and w.owner_id = (select auth.uid())));


-- =====================================================================
-- PERMISOS: el usuario con sesión puede usar las tablas (RLS decide las filas)
-- =====================================================================
grant usage on schema public to authenticated;

grant select, update on public.profiles to authenticated;

grant select, insert, update, delete on
  public.exercises,
  public.routine_folders,
  public.routines,
  public.routine_exercises,
  public.routine_sets,
  public.workouts,
  public.workout_exercises,
  public.workout_sets,
  public.personal_records,
  public.body_measurements
to authenticated;


-- =====================================================================
-- GIFS Y MINIATURAS DEL CATÁLOGO: bucket público "ejercicios" (los sube scripts/importar.py)
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('ejercicios', 'ejercicios', true)
on conflict (id) do nothing;


-- =====================================================================
-- CLASIFICAR EJERCICIOS DE CARDIO (ejecutar una vez, tras importar el catálogo)
-- =====================================================================
update public.exercises set tipo = 'tiempo' where parte_cuerpo = 'cardio' and owner_id is null;


-- =====================================================================
-- FOTOS DE PERFIL (fase 10): bucket público "avatares"
-- Cada usuario solo puede subir, cambiar o borrar la foto de su propia carpeta (<id de usuario>/avatar).
-- Ver la foto es público (la dirección lleva el id, que no se puede adivinar de otra forma que conociéndolo).
-- Se puede ejecutar más de una vez.
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatares', 'avatares', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "ver mi carpeta de avatares"   on storage.objects;
drop policy if exists "subir mi avatar"              on storage.objects;
drop policy if exists "cambiar mi avatar"            on storage.objects;
drop policy if exists "borrar mi avatar"             on storage.objects;

-- Hace falta poder ver tu propio archivo para que "subir sustituyendo" (upsert) funcione.
create policy "ver mi carpeta de avatares" on storage.objects for select to authenticated
  using (bucket_id = 'avatares' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "subir mi avatar" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatares' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "cambiar mi avatar" on storage.objects for update to authenticated
  using (bucket_id = 'avatares' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatares' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "borrar mi avatar" on storage.objects for delete to authenticated
  using (bucket_id = 'avatares' and (storage.foldername(name))[1] = (select auth.uid())::text);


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
