-- Amigains : avatars. Une table à part de `profiles`, car les droits ne sont pas les mêmes : chacun choisit de montrer le sien
-- à tout le monde ou à ses amis seulement.

create table public.avatars (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  -- Identifiants du catalogue, un par emplacement : { "hair": "court", ... }. L'application ignore ceux qu'elle ne connaît pas.
  look jsonb not null check (jsonb_typeof(look) = 'object' and pg_column_size(look) < 2000),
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
