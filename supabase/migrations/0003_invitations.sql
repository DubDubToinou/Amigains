-- Amigains : inviter un ami avec un code personnel.
-- Donner son code vaut accord : la personne qui le saisit devient amie dans les deux sens.

create table public.invites (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  created_at timestamptz not null default now()
);
-- Aucun accès direct : la liste des codes permettrait de devenir l'ami de n'importe qui.
alter table public.invites enable row level security;
revoke all on public.invites from anon, authenticated;

-- Huit signes parmi 32, sans I, O, 0 ni 1 qui se confondent. Les octets 6 à 9 d'un UUID ne sont pas tous aléatoires.
create function public.new_invite_code() returns text
language sql volatile set search_path = '' as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', (get_byte(u.b, i) & 31) + 1, 1), '')
  from (select decode(replace(gen_random_uuid()::text, '-', ''), 'hex') as b) u,
    unnest(array[0, 1, 2, 3, 4, 5, 10, 11]) as i;
$$;

-- Mon code, créé à la première demande. `renew` le remplace : l'ancien ne marche plus.
create function public.my_invite(renew boolean default false) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  mine text;
begin
  if me is null then raise exception 'connexion' using errcode = '42501'; end if;
  insert into public.invites as i (user_id, code) values (me, public.new_invite_code())
  on conflict (user_id) do update
    set code = case when renew then excluded.code else i.code end,
        created_at = case when renew then now() else i.created_at end
  returning i.code into mine;
  return mine;
end;
$$;

-- Accepte l'invitation et renvoie la personne qui a invité.
create function public.accept_invite(invite text)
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
  insert into public.follows (follower_id, followed_id) values (me, host), (host, me) on conflict do nothing;
  return query select p.id, p.username, p.display_name from public.profiles p where p.id = host;
end;
$$;

revoke execute on function public.new_invite_code(), public.my_invite(boolean), public.accept_invite(text)
  from public, anon, authenticated;
grant execute on function public.my_invite(boolean), public.accept_invite(text) to authenticated;
