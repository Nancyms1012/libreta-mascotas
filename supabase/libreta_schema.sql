-- Libreta de Mascotas: esquema de la nube (Supabase)
-- Cómo usarlo: Supabase > SQL Editor > New query > pegá todo este archivo > Run.
-- Es seguro correrlo varias veces (es idempotente).
-- Solo crea objetos propios: la tabla lm_libreta y el bucket "libreta-mascotas".
-- No toca ninguna tabla de otros proyectos que compartan esta base (por ejemplo Noctis).

-- 1) Tabla: una fila por usuario con todo el JSON de la libreta
create table if not exists public.lm_libreta (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  datos jsonb not null default '{"mascotas":[]}'::jsonb,
  actualizado_en timestamptz not null default now()
);

-- 2) Trigger: la hora de actualización la pone el servidor (evita desfases de reloj del celular)
create or replace function public.lm_libreta_tocar() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.actualizado_en = now();
  return new;
end $$;

drop trigger if exists lm_libreta_tocar on public.lm_libreta;
create trigger lm_libreta_tocar before insert or update on public.lm_libreta
  for each row execute function public.lm_libreta_tocar();

-- 3) Seguridad por fila: cada usuario solo ve y modifica su propia fila
alter table public.lm_libreta enable row level security;
revoke all on public.lm_libreta from anon;
grant select, insert, update, delete on public.lm_libreta to authenticated;

drop policy if exists lm_libreta_select on public.lm_libreta;
create policy lm_libreta_select on public.lm_libreta for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists lm_libreta_insert on public.lm_libreta;
create policy lm_libreta_insert on public.lm_libreta for insert to authenticated
  with check (user_id = (select auth.uid()));
drop policy if exists lm_libreta_update on public.lm_libreta;
create policy lm_libreta_update on public.lm_libreta for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists lm_libreta_delete on public.lm_libreta;
create policy lm_libreta_delete on public.lm_libreta for delete to authenticated
  using (user_id = (select auth.uid()));

-- 4) Bucket privado para las fotos (máx. 10 MB por archivo, solo imágenes)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('libreta-mascotas', 'libreta-mascotas', false, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 10485760,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

-- 5) Políticas de Storage: cada usuario solo accede a su carpeta <user_id>/
drop policy if exists lm_fotos_select on storage.objects;
create policy lm_fotos_select on storage.objects for select to authenticated
  using (bucket_id = 'libreta-mascotas' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists lm_fotos_insert on storage.objects;
create policy lm_fotos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'libreta-mascotas' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists lm_fotos_update on storage.objects;
create policy lm_fotos_update on storage.objects for update to authenticated
  using (bucket_id = 'libreta-mascotas' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'libreta-mascotas' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists lm_fotos_delete on storage.objects;
create policy lm_fotos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'libreta-mascotas' and (storage.foldername(name))[1] = (select auth.uid())::text);
