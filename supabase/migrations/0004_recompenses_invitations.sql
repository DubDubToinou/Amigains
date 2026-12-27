-- Amigains : jetons gagnés quand un nouvel inscrit invité termine sa première séance.
-- Le serveur dit seulement qui a invité qui et si la séance est faite ; les montants sont dans l'application.

-- Une personne n'est invitée qu'une fois, d'où la clé sur `guest_id`.
create table public.invite_uses (
  guest_id uuid primary key references public.profiles (id) on delete cascade,
  host_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (guest_id <> host_id)
);
create index on public.invite_uses (host_id, created_at);
alter table public.invite_uses enable row level security;
revoke all on public.invite_uses from anon, authenticated;

-- Même fonction qu'en 0003, qui retient en plus l'invitation d'un compte de moins de 14 jours.
create or replace function public.accept_invite(invite text)
returns table (id uuid, username text, display_name text)
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  host uuid;
begin
  if me is null then raise exception 'connexion' using errcode = '42501'; end if;
  select i.user_id into host from public.invites i where i.code = invite;
  if host = me then raise exception 'code_personnel' using errcode = 'P0001'; end if;
  -- Un blocage donne la même réponse qu'un code inconnu, pour ne pas le révéler.
  if host is null or public.is_blocked(host) then raise exception 'code_inconnu' using errcode = 'P0001'; end if;
  -- Deux nouveaux ne peuvent pas s'inviter l'un l'autre pour gagner deux fois.
  insert into public.invite_uses (guest_id, host_id)
  select me, host
  where exists (select 1 from public.profiles p where p.id = me and p.created_at > now() - interval '14 days')
    and not exists (select 1 from public.invite_uses u where u.guest_id = host and u.host_id = me)
  on conflict do nothing;
  insert into public.follows (follower_id, followed_id) values (me, host), (host, me) on conflict do nothing;
  return query select p.id, p.username, p.display_name from public.profiles p where p.id = host;
end;
$$;

-- Mes invités (les dix premiers) et la personne qui m'a invité. `earned` : l'invité a terminé une séance qui compte.
create function public.invite_rewards()
returns table (id uuid, username text, display_name text, invited_me boolean, earned boolean)
language sql stable security definer set search_path = '' as $$
  with mine as (
    (select u.guest_id, u.guest_id as other, false as invited_me, u.created_at
     from public.invite_uses u where u.host_id = (select auth.uid()) order by u.created_at, u.guest_id limit 10)
    union all
    select u.guest_id, u.host_id, true, u.created_at from public.invite_uses u where u.guest_id = (select auth.uid())
  )
  select p.id, p.username, p.display_name, m.invited_me,
    exists (select 1 from public.workouts w where w.user_id = m.guest_id and w.xp > 0)
  from mine m join public.profiles p on p.id = m.other
  where not public.is_blocked(p.id)
  order by m.invited_me desc, m.created_at;
$$;

revoke execute on function public.invite_rewards() from public, anon, authenticated;
grant execute on function public.invite_rewards() to authenticated;
