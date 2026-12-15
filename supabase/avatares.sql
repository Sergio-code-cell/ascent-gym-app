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
