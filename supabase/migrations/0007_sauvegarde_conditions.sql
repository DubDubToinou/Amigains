-- Amigains : sauvegarde du compte et acceptation des conditions d'utilisation.

-- ------------------------------------------------------------------ Sauvegarde

-- Achats en jetons, bonus, programmes, objectifs et réglages d'entraînement, en un seul bloc écrit par l'application.
-- `version` avance d'un à chaque envoi : un téléphone en retard ne peut pas écraser ce qu'un autre vient d'écrire.
create table public.backups (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  version integer not null check (version > 0),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) < 2000000),
  updated_at timestamptz not null default now()
);

alter table public.backups enable row level security;
revoke all on public.backups from anon, authenticated;
grant select, insert, update on public.backups to authenticated;

create policy "lire sa sauvegarde" on public.backups for select to authenticated
  using (user_id = (select auth.uid()));
create policy "créer sa sauvegarde" on public.backups for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "changer sa sauvegarde" on public.backups for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ------------------------------------------------------------------ Conditions d'utilisation

-- Trace de l'accord : quelle version, et quand. L'heure vient du serveur, et une ligne ne se modifie pas.
create table public.terms_acceptances (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  version text not null check (version ~ '^\d{4}-\d{2}-\d{2}$'),
  accepted_at timestamptz not null default now(),
  primary key (user_id, version)
);

alter table public.terms_acceptances enable row level security;
revoke all on public.terms_acceptances from anon, authenticated;
grant select, insert (version) on public.terms_acceptances to authenticated;

create policy "voir son accord" on public.terms_acceptances for select to authenticated
  using (user_id = (select auth.uid()));
create policy "donner son accord" on public.terms_acceptances for insert to authenticated
  with check (user_id = (select auth.uid()));
