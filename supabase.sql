-- Remplacez SON_EMAIL (3 fois), puis exécutez dans Supabase > SQL Editor
create table public.menu (
  id bigint generated always as identity primary key,
  jour int not null unique check (jour between 1 and 5),
  nom text not null,
  description text,
  image_url text,
  disponible boolean not null default true,
  prix_unique boolean not null default false
);
alter table public.menu enable row level security;
grant select on public.menu to anon, authenticated;
grant insert, update on public.menu to authenticated;
create policy "lecture" on public.menu for select using (true);
create policy "admin" on public.menu for all to authenticated
  using (auth.jwt()->>'email' = 'SON_EMAIL')
  with check (auth.jwt()->>'email' = 'SON_EMAIL');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('plats', 'plats', true, 3145728, array['image/jpeg','image/png','image/webp']);
create policy "admin photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'plats' and auth.jwt()->>'email' = 'SON_EMAIL');
