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
  instrucciones         text,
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
  dia_semana  smallint check (dia_semana between 1 and 7), -- 1 = lunes ... 7 = domingo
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
