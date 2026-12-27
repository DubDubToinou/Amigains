-- Amigains : avatars et photos de profil. Une table à part de `profiles`, car les droits ne sont pas les mêmes : chacun choisit de montrer le sien
-- à tout le monde ou à ses amis seulement.

create table public.avatars (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  -- Identifiants du catalogue, un par emplacement : { "hair": "court", ... }. L'application ignore ceux qu'elle ne connaît pas.
  look jsonb check (jsonb_typeof(look) = 'object' and pg_column_size(look) < 2000),
  -- Chemin dans l'espace « portraits » : <personne>/<nom>.jpg
  photo text check (photo ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' and split_part(photo, '/', 1) = user_id::text),
  -- Ce qui est montré : l'avatar, ou la photo.
  kind text not null default 'avatar' check (kind in ('avatar', 'photo')),
  is_public boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.avatars enable row level security;
revoke all on public.avatars from anon, authenticated;
grant select, insert, update on public.avatars to authenticated;

create policy "voir un avatar" on public.avatars for select to authenticated
  using (user_id = (select auth.uid())
    or (not public.is_blocked(user_id) and (is_public or public.is_friend(user_id))));
create policy "créer son avatar" on public.avatars for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "changer son avatar" on public.avatars for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('portraits', 'portraits', false, 1048576, array['image/jpeg']);
create policy "envoyer son portrait" on storage.objects for insert to authenticated
  with check (bucket_id = 'portraits' and split_part(name, '/', 1) = (select auth.uid())::text);
-- La sous-requête passe par la RLS de avatars : une photo se voit seulement si elle est montrée, et par qui en a le droit.
create policy "voir un portrait" on storage.objects for select to authenticated
  using (bucket_id = 'portraits' and (split_part(name, '/', 1) = (select auth.uid())::text
    or exists (select 1 from public.avatars a where a.photo = name and a.kind = 'photo')));
create policy "supprimer son portrait" on storage.objects for delete to authenticated
  using (bucket_id = 'portraits' and split_part(name, '/', 1) = (select auth.uid())::text);
