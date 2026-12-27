-- Amigains : cordées, duels, séances à deux, relais, salles, cercles et photos partagées.
-- Même règle que 0001 : tout passe par RLS, et ce qui touche aux séances d'un autre ne sort
-- que sous forme de résultat calculé ici, jamais en détail.

-- ------------------------------------------------------------------ Amis

create function public.is_friend(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.follows where follower_id = (select auth.uid()) and followed_id = other)
     and exists (select 1 from public.follows where follower_id = other and followed_id = (select auth.uid()));
$$;

-- ------------------------------------------------------------------ Publications : photo, public visé, or

alter table public.posts
  add column audience text not null default 'all' check (audience in ('all', 'friends')),
  -- Chemin dans l'espace « photos » : <auteur>/<nom>.jpg
  add column photo text check (photo ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' and split_part(photo, '/', 1) = author_id::text);
alter table public.posts drop constraint posts_check;
alter table public.posts add constraint posts_content
  check (char_length(btrim(body)) > 0 or workout is not null or photo is not null);
alter table public.comments add column gold boolean not null default false;

drop policy "voir les publications" on public.posts;
create policy "voir les publications" on public.posts for select to authenticated
  using (author_id = (select auth.uid())
    or (not public.is_blocked(author_id) and (audience = 'all' or public.is_friend(author_id))));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('photos', 'photos', false, 5242880, array['image/jpeg']);
create policy "envoyer sa photo" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and split_part(name, '/', 1) = (select auth.uid())::text);
-- La sous-requête passe par la RLS de posts : une photo se voit seulement avec sa publication.
create policy "voir une photo" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (split_part(name, '/', 1) = (select auth.uid())::text
    or exists (select 1 from public.posts p where p.photo = name)));
create policy "supprimer sa photo" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and split_part(name, '/', 1) = (select auth.uid())::text);

-- ------------------------------------------------------------------ Tables

create table public.ropes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 40),
  created_at timestamptz not null default now()
);
create table public.rope_members (
  rope_id uuid not null references public.ropes (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  invited_by uuid references public.profiles (id) on delete set null,
  joined boolean not null default false,
  goal text not null default '' check (char_length(goal) <= 60),
  progress smallint not null default 0 check (progress between 0 and 100),
  updated_at timestamptz not null default now(),
  primary key (rope_id, user_id)
);
-- Une seule cordée à la fois.
create unique index rope_members_one on public.rope_members (user_id) where joined;

create table public.cheers (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  to_id uuid not null references public.profiles (id) on delete cascade,
  message text not null check (message in ('allez', 'bravo', 'ensemble', 'encore')),
  created_at timestamptz not null default now(),
  check (from_id <> to_id)
);
create index on public.cheers (to_id, created_at desc);

create table public.duels (
  id uuid primary key default gen_random_uuid(),
  challenger_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  opponent_id uuid not null references public.profiles (id) on delete cascade,
  exercise_id text not null check (exercise_id ~ '^[0-9]{1,6}$'),
  days smallint not null check (days in (7, 14, 28)),
  status text not null default 'pending' check (status in ('pending', 'active', 'declined')),
  starts_on date,
  created_at timestamptz not null default now(),
  check (challenger_id <> opponent_id),
  check ((status = 'active') = (starts_on is not null))
);
create index on public.duels (challenger_id);
create index on public.duels (opponent_id);

create table public.live_sessions (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  guest_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'invited' check (status in ('invited', 'open', 'ended')),
  rest_ends_at timestamptz,
  rest_sec smallint,
  created_at timestamptz not null default now(),
  check (host_id <> guest_id)
);
create index on public.live_sessions (guest_id, created_at desc);
create index on public.live_sessions (host_id, created_at desc);
create table public.live_states (
  session_id uuid not null references public.live_sessions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  exercise_id text not null default '' check (exercise_id ~ '^[0-9]{0,6}$'),
  last_set text not null default '' check (last_set ~ '^[0-9 ,.:×kgrepsmin]{0,30}$'),
  sets_done smallint not null default 0 check (sets_done between 0 and 200),
  sets_total smallint not null default 0 check (sets_total between 0 and 200),
  message text check (message in ('allez', 'bravo', 'ensemble', 'encore')),
  message_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (session_id, user_id)
);

create table public.relays (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 3 and 60),
  weeks smallint not null check (weeks between 1 and 12),
  -- [{ exerciseId, sets, reps, restSec }]
  program jsonb not null check (jsonb_typeof(program) = 'array' and jsonb_array_length(program) between 1 and 15
    and pg_column_size(program) < 5000),
  created_at timestamptz not null default now()
);
create table public.relay_legs (
  id uuid primary key default gen_random_uuid(),
  relay_id uuid not null references public.relays (id) on delete cascade,
  runner_id uuid not null references public.profiles (id) on delete cascade,
  passed_by uuid references public.profiles (id) on delete set null,
  status text not null default 'offered' check (status in ('offered', 'running', 'done', 'declined')),
  started_on date,
  created_at timestamptz not null default now(),
  unique (relay_id, runner_id)
);
create index on public.relay_legs (runner_id);
create table public.relay_tips (
  id uuid primary key default gen_random_uuid(),
  relay_id uuid not null references public.relays (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  week smallint not null check (week between 1 and 12),
  body text not null check (char_length(btrim(body)) between 1 and 200),
  created_at timestamptz not null default now(),
  unique (relay_id, author_id, week)
);

create table public.gyms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 60),
  city text not null check (char_length(btrim(city)) between 2 and 60),
  created_at timestamptz not null default now()
);
create unique index gyms_unique on public.gyms (lower(btrim(name)), lower(btrim(city)));
create table public.gym_members (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  gym_id uuid not null references public.gyms (id) on delete cascade,
  joined_at timestamptz not null default now()
);
create index on public.gym_members (gym_id);
create table public.gym_requests (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  note text not null check (char_length(btrim(note)) between 1 and 140),
  helper_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '2 hours'
);
create index on public.gym_requests (gym_id, expires_at);

create table public.circles (
  id uuid primary key default gen_random_uuid(),
  theme text not null check (theme in ('muscle', 'force', 'poids', 'forme')),
  created_at timestamptz not null default now()
);
create table public.circle_members (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  circle_id uuid not null references public.circles (id) on delete cascade,
  joined_at timestamptz not null default now()
);
create index on public.circle_members (circle_id);
create table public.circle_messages (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('answer', 'win')),
  -- Lundi de la semaine de la question.
  week date not null check (extract(isodow from week) = 1),
  body text not null check (char_length(btrim(body)) between 1 and 300),
  created_at timestamptz not null default now()
);
create index on public.circle_messages (circle_id, week);
create unique index circle_one_answer on public.circle_messages (author_id, circle_id, week) where kind = 'answer';

alter table public.reports drop constraint reports_target_type_check;
alter table public.reports add constraint reports_target_type_check check (target_type in
  ('post', 'comment', 'profile', 'challenge', 'rope', 'relay_tip', 'gym', 'gym_request', 'circle_message'));

-- ------------------------------------------------------------------ Mots refusés

create or replace function public.reject_banned_words() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  j jsonb := to_jsonb(new);
  content text;
begin
  content := case tg_table_name
    when 'profiles' then concat_ws(' ', j ->> 'display_name', j ->> 'bio', replace(j ->> 'username', '_', ' '))
    when 'challenges' then j ->> 'title'
    when 'posts' then concat_ws(' ', j ->> 'body', j -> 'workout' ->> 'title')
    -- Une seule branche pour les tables de cette migration : tous leurs champs libres.
    else concat_ws(' ', j ->> 'body', j ->> 'name', j ->> 'goal', j ->> 'title', j ->> 'city', j ->> 'note')
  end;
  if exists (
    select 1 from public.banned_words
    where word = any (regexp_split_to_array(lower(content), '[^[:alnum:]]+'))
  ) then
    raise exception 'contenu_refuse' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger ropes_words before insert on public.ropes for each row execute function public.reject_banned_words();
create trigger rope_members_words before insert or update of goal on public.rope_members
  for each row execute function public.reject_banned_words();
create trigger relays_words before insert on public.relays for each row execute function public.reject_banned_words();
create trigger relay_tips_words before insert on public.relay_tips for each row execute function public.reject_banned_words();
create trigger gyms_words before insert on public.gyms for each row execute function public.reject_banned_words();
create trigger gym_requests_words before insert on public.gym_requests for each row execute function public.reject_banned_words();
create trigger circle_messages_words before insert on public.circle_messages
  for each row execute function public.reject_banned_words();

-- ------------------------------------------------------------------ Appartenance
-- Fonctions à part pour que les politiques ne se relisent pas elles-mêmes.

create function public.in_rope(rope uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.rope_members where rope_id = rope and user_id = (select auth.uid()));
$$;
create function public.my_gym() returns uuid
language sql stable security definer set search_path = '' as $$
  select gym_id from public.gym_members where user_id = (select auth.uid());
$$;
create function public.my_circle() returns uuid
language sql stable security definer set search_path = '' as $$
  select circle_id from public.circle_members where user_id = (select auth.uid());
$$;
create function public.in_relay(relay uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.relay_legs where relay_id = relay and runner_id = (select auth.uid()));
$$;
-- Vrai si la personne partage ma cordée.
create function public.same_rope(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.rope_members a join public.rope_members b using (rope_id)
    where a.user_id = (select auth.uid()) and b.user_id = other and a.joined and b.joined);
$$;

-- ------------------------------------------------------------------ Cordées : cinq personnes au plus

create function public.invite_to_rope(rope uuid, friend uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.ropes where id = rope for update; -- Deux invitations en même temps ne dépassent pas cinq.
  if not exists (select 1 from public.rope_members
      where rope_id = rope and user_id = (select auth.uid()) and joined)
    or not public.is_friend(friend) or public.is_blocked(friend) then
    raise exception 'interdit' using errcode = '42501';
  end if;
  if (select count(*) from public.rope_members where rope_id = rope) >= 5 then
    raise exception 'complet' using errcode = 'P0001';
  end if;
  insert into public.rope_members (rope_id, user_id, invited_by) values (rope, friend, (select auth.uid()))
    on conflict do nothing;
end;
$$;
create function public.create_rope(name text, goal text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  rope uuid;
begin
  insert into public.ropes (name) values (create_rope.name) returning id into rope;
  insert into public.rope_members (rope_id, user_id, joined, goal) values (rope, (select auth.uid()), true, create_rope.goal);
  return rope;
end;
$$;
create function public.join_rope(rope uuid, goal text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.rope_members m set joined = true, goal = join_rope.goal, updated_at = now()
  where m.rope_id = rope and m.user_id = (select auth.uid());
  if not found then raise exception 'interdit' using errcode = '42501'; end if;
end;
$$;
-- La dernière personne à partir ferme la cordée.
create function public.close_empty_rope() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.ropes r where r.id = old.rope_id
    and not exists (select 1 from public.rope_members m where m.rope_id = r.id and m.joined);
  return null;
end;
$$;
create trigger rope_members_close after delete on public.rope_members
  for each row execute function public.close_empty_rope();

-- ------------------------------------------------------------------ Duels : progrès en %, jamais les kilos

-- Meilleure charge maximale estimée (Epley, comme dans l'application) sur une période.
create function public.best_strength(person uuid, exercise text, from_date date, to_date date) returns numeric
language sql stable security definer set search_path = '' as $$
  select max(case when reps = 1 then kg else kg * (1 + reps / 30) end) from (
    select (s ->> 'kg')::numeric as kg, (s ->> 'reps')::numeric as reps
    from public.workouts w,
      jsonb_path_query(w.data,
        '$.exercises[*] ? (@.exerciseId == $id).sets[*] ? (@.done == true && @.kind == "work" && @.kg.type() == "number" && @.reps.type() == "number" && @.kg > 0 && @.reps > 0 && @.reps <= 12)',
        jsonb_build_object('id', exercise), true) s
    where w.user_id = person and w.local_date between from_date and to_date
  ) x;
$$;
-- Le départ est le meilleur des 90 jours précédents, sinon la première séance du duel.
create function public.duel_scores(duel uuid)
returns table (user_id uuid, percent numeric, ready boolean)
language sql stable security definer set search_path = '' as $$
  select u.id,
    coalesce(round(least(500, greatest(0, (now_best / nullif(coalesce(before_best, first_best), 0) - 1) * 100)), 1), 0),
    now_best is not null
  from public.duels d
  cross join lateral unnest(array[d.challenger_id, d.opponent_id]) as u (id)
  cross join lateral (select
    public.best_strength(u.id, d.exercise_id, d.starts_on - 90, d.starts_on - 1) as before_best,
    public.best_strength(u.id, d.exercise_id, d.starts_on, d.starts_on + d.days - 1) as now_best,
    (select public.best_strength(u.id, d.exercise_id, w.local_date, w.local_date) from public.workouts w
      where w.user_id = u.id and w.local_date between d.starts_on and d.starts_on + d.days - 1
        and public.best_strength(u.id, d.exercise_id, w.local_date, w.local_date) is not null
      order by w.local_date limit 1) as first_best) b
  where d.id = duel and d.status = 'active' and (select auth.uid()) in (d.challenger_id, d.opponent_id);
$$;
create function public.answer_duel(duel uuid, accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.duels set status = case when accept then 'active' else 'declined' end,
    starts_on = case when accept then current_date end
  where id = duel and opponent_id = (select auth.uid()) and status = 'pending' and not public.is_blocked(challenger_id);
  if not found then raise exception 'interdit' using errcode = '42501'; end if;
end;
$$;

-- ------------------------------------------------------------------ Séance à deux

-- Envoie mon avancée et renvoie celle de l'autre, avec l'heure du serveur pour caler les repos.
create function public.live_sync(
  session uuid, exercise text, last_set text, sets_done int, sets_total int, message text default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  s public.live_sessions;
  me uuid := (select auth.uid());
begin
  select * into s from public.live_sessions l
  where l.id = session and me in (l.host_id, l.guest_id)
    and not public.is_blocked(case when me = l.host_id then l.guest_id else l.host_id end);
  if s.id is null then raise exception 'interdit' using errcode = '42501'; end if;
  if s.status = 'invited' and me = s.guest_id then
    update public.live_sessions l set status = 'open' where l.id = session returning * into s;
  end if;
  if s.created_at < now() - interval '6 hours' then s.status := 'ended'; end if;
  if s.status <> 'ended' then
    insert into public.live_states as st (session_id, user_id, exercise_id, last_set, sets_done, sets_total, message, message_at)
    values (session, me, exercise, live_sync.last_set, live_sync.sets_done, live_sync.sets_total,
      live_sync.message, case when live_sync.message is null then null else now() end)
    on conflict (session_id, user_id) do update set exercise_id = excluded.exercise_id, last_set = excluded.last_set,
      sets_done = excluded.sets_done, sets_total = excluded.sets_total, updated_at = now(),
      message = coalesce(excluded.message, st.message), message_at = coalesce(excluded.message_at, st.message_at);
  end if;
  return jsonb_build_object('now', now(), 'status', s.status, 'rest_ends_at', s.rest_ends_at, 'rest_sec', s.rest_sec,
    'states', coalesce((select jsonb_agg(to_jsonb(st)) from public.live_states st where st.session_id = session), '[]'));
end;
$$;
create function public.live_rest(session uuid, seconds int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.live_sessions set
    rest_sec = nullif(least(600, greatest(0, seconds)), 0),
    rest_ends_at = case when seconds > 0 then now() + make_interval(secs => least(600, seconds)) end
  where id = session and (select auth.uid()) in (host_id, guest_id) and status = 'open';
  if not found then raise exception 'interdit' using errcode = '42501'; end if;
end;
$$;

-- ------------------------------------------------------------------ Relais

create function public.create_relay(title text, weeks int, program jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  relay uuid;
begin
  insert into public.relays (title, weeks, program)
    values (create_relay.title, create_relay.weeks, create_relay.program) returning id into relay;
  insert into public.relay_legs (relay_id, runner_id, status, started_on)
    values (relay, (select auth.uid()), 'running', current_date);
  return relay;
end;
$$;
create function public.answer_relay(relay uuid, accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.relay_legs set status = case when accept then 'running' else 'declined' end,
    started_on = case when accept then current_date end
  where relay_id = relay and runner_id = (select auth.uid()) and status = 'offered';
  if not found then raise exception 'interdit' using errcode = '42501'; end if;
end;
$$;
-- Laisse un conseil et transmet à un ami qui ne l'a pas encore eu.
create function public.pass_relay(relay uuid, friend uuid, week int, body text) returns void
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not public.is_friend(friend) or public.is_blocked(friend)
    or not exists (select 1 from public.relay_legs l join public.relays r on r.id = l.relay_id
      where l.relay_id = relay and l.runner_id = (select auth.uid()) and l.status in ('running', 'done')
        and pass_relay.week <= r.weeks) then
    raise exception 'interdit' using errcode = '42501';
  end if;
  insert into public.relay_tips (relay_id, author_id, week, body)
    values (relay, (select auth.uid()), pass_relay.week, pass_relay.body)
    on conflict (relay_id, author_id, week) do update set body = excluded.body;
  insert into public.relay_legs (relay_id, runner_id, passed_by) values (relay, friend, (select auth.uid()));
  update public.relay_legs set status = 'done' where relay_id = relay and runner_id = (select auth.uid());
end;
$$;
-- Les conseils s'ouvrent semaine après semaine : avant, on sait seulement qu'ils existent.
create function public.relay_advice(relay uuid)
returns table (id uuid, week smallint, author_id uuid, author text, body text)
language sql stable security definer set search_path = '' as $$
  select t.id, t.week, t.author_id, p.display_name,
    case when t.author_id = l.runner_id or l.status = 'done'
      or (l.status = 'running' and t.week <= (current_date - l.started_on) / 7 + 1) then t.body end
  from public.relay_legs l
  join public.relay_tips t on t.relay_id = l.relay_id
  join public.profiles p on p.id = t.author_id
  where l.relay_id = relay and l.runner_id = (select auth.uid()) and not public.is_blocked(t.author_id)
  order by t.week, t.created_at
  limit 100;
$$;

-- ------------------------------------------------------------------ Salle et cercle

create function public.help_request(request uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.gym_requests set helper_id = (select auth.uid())
  where id = request and gym_id = public.my_gym() and helper_id is null and expires_at > now()
    and author_id <> (select auth.uid()) and not public.is_blocked(author_id);
  if not found then raise exception 'interdit' using errcode = '42501'; end if;
end;
$$;
-- Place la personne dans un cercle de moins de dix où elle n'a de blocage avec personne.
create function public.join_circle(theme text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  found_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('cercle:' || theme));
  delete from public.circle_members where user_id = (select auth.uid());
  select c.id into found_id from public.circles c
  where c.theme = join_circle.theme
    and (select count(*) from public.circle_members m where m.circle_id = c.id) < 10
    and not exists (select 1 from public.circle_members m where m.circle_id = c.id and public.is_blocked(m.user_id))
  order by (select count(*) from public.circle_members m where m.circle_id = c.id) desc, c.created_at
  limit 1;
  if found_id is null then insert into public.circles (theme) values (join_circle.theme) returning id into found_id; end if;
  insert into public.circle_members (user_id, circle_id) values ((select auth.uid()), found_id);
  return found_id;
end;
$$;

revoke execute on function public.is_friend(uuid), public.in_rope(uuid), public.my_gym(), public.my_circle(),
  public.in_relay(uuid), public.same_rope(uuid), public.invite_to_rope(uuid, uuid), public.create_rope(text, text),
  public.join_rope(uuid, text), public.close_empty_rope(), public.best_strength(uuid, text, date, date),
  public.duel_scores(uuid), public.answer_duel(uuid, boolean), public.live_sync(uuid, text, text, int, int, text),
  public.live_rest(uuid, int), public.create_relay(text, int, jsonb), public.answer_relay(uuid, boolean),
  public.pass_relay(uuid, uuid, int, text), public.relay_advice(uuid), public.help_request(uuid),
  public.join_circle(text) from public, anon, authenticated;
-- `best_strength` reste interne : elle donnerait les charges de n'importe qui.
grant execute on function public.is_friend(uuid), public.in_rope(uuid), public.my_gym(), public.my_circle(),
  public.in_relay(uuid), public.same_rope(uuid), public.invite_to_rope(uuid, uuid), public.create_rope(text, text),
  public.join_rope(uuid, text), public.duel_scores(uuid), public.answer_duel(uuid, boolean),
  public.live_sync(uuid, text, text, int, int, text), public.live_rest(uuid, int),
  public.create_relay(text, int, jsonb), public.answer_relay(uuid, boolean), public.pass_relay(uuid, uuid, int, text),
  public.relay_advice(uuid), public.help_request(uuid), public.join_circle(text) to authenticated;

-- ------------------------------------------------------------------ Droits

alter table public.ropes enable row level security;
alter table public.rope_members enable row level security;
alter table public.cheers enable row level security;
alter table public.duels enable row level security;
alter table public.live_sessions enable row level security;
alter table public.live_states enable row level security;
alter table public.relays enable row level security;
alter table public.relay_legs enable row level security;
alter table public.relay_tips enable row level security;
alter table public.gyms enable row level security;
alter table public.gym_members enable row level security;
alter table public.gym_requests enable row level security;
alter table public.circles enable row level security;
alter table public.circle_members enable row level security;
alter table public.circle_messages enable row level security;

revoke all on public.ropes, public.rope_members, public.cheers, public.duels, public.live_sessions, public.live_states,
  public.relays, public.relay_legs, public.relay_tips, public.gyms, public.gym_members, public.gym_requests,
  public.circles, public.circle_members, public.circle_messages from anon, authenticated;
grant select on public.ropes, public.rope_members, public.cheers, public.duels, public.live_sessions,
  public.relays, public.relay_legs, public.gyms, public.gym_members, public.gym_requests,
  public.circles, public.circle_members, public.circle_messages to authenticated;
grant update (goal, progress, updated_at) on public.rope_members to authenticated;
grant delete on public.rope_members, public.duels, public.relay_legs, public.gym_members, public.gym_requests,
  public.circle_members, public.circle_messages to authenticated;
grant insert (to_id, message) on public.cheers to authenticated;
grant insert (opponent_id, exercise_id, days) on public.duels to authenticated;
grant insert (guest_id) on public.live_sessions to authenticated;
grant update (status) on public.live_sessions to authenticated;
grant insert (name, city) on public.gyms to authenticated;
grant insert (gym_id), update (gym_id) on public.gym_members to authenticated;
grant insert (gym_id, note) on public.gym_requests to authenticated;
grant insert (circle_id, kind, week, body) on public.circle_messages to authenticated;

create policy "voir sa cordée" on public.ropes for select to authenticated using (public.in_rope(id));
create policy "voir les membres" on public.rope_members for select to authenticated
  using (user_id = (select auth.uid()) or (public.in_rope(rope_id) and not public.is_blocked(user_id)));
create policy "son avancée" on public.rope_members for update to authenticated
  using (user_id = (select auth.uid()) and joined) with check (user_id = (select auth.uid()));
create policy "quitter la cordée" on public.rope_members for delete to authenticated using (user_id = (select auth.uid()));

create policy "ses encouragements" on public.cheers for select to authenticated
  using ((to_id = (select auth.uid()) and not public.is_blocked(from_id)) or from_id = (select auth.uid()));
create policy "encourager" on public.cheers for insert to authenticated
  with check (from_id = (select auth.uid()) and not public.is_blocked(to_id)
    and (public.is_friend(to_id) or public.same_rope(to_id)));

create policy "ses duels" on public.duels for select to authenticated
  using ((select auth.uid()) in (challenger_id, opponent_id)
    and not public.is_blocked(case when challenger_id = (select auth.uid()) then opponent_id else challenger_id end));
create policy "défier un ami" on public.duels for insert to authenticated
  with check (challenger_id = (select auth.uid()) and status = 'pending' and public.is_friend(opponent_id));
create policy "retirer un duel" on public.duels for delete to authenticated
  using ((select auth.uid()) in (challenger_id, opponent_id));

create policy "ses séances à deux" on public.live_sessions for select to authenticated
  using ((select auth.uid()) in (host_id, guest_id)
    and not public.is_blocked(case when host_id = (select auth.uid()) then guest_id else host_id end));
create policy "inviter un ami" on public.live_sessions for insert to authenticated
  with check (host_id = (select auth.uid()) and status = 'invited' and public.is_friend(guest_id));
create policy "terminer" on public.live_sessions for update to authenticated
  using ((select auth.uid()) in (host_id, guest_id)) with check (status = 'ended');

create policy "ses relais" on public.relays for select to authenticated using (public.in_relay(id));
create policy "la chaîne" on public.relay_legs for select to authenticated
  using (runner_id = (select auth.uid()) or (public.in_relay(relay_id) and not public.is_blocked(runner_id)));
create policy "abandonner" on public.relay_legs for delete to authenticated using (runner_id = (select auth.uid()));

create policy "chercher une salle" on public.gyms for select to authenticated using (true);
create policy "ajouter une salle" on public.gyms for insert to authenticated with check (true);
-- On ne voit les membres que de sa propre salle : se montrer est la condition pour voir.
create policy "membres de sa salle" on public.gym_members for select to authenticated
  using (user_id = (select auth.uid()) or (gym_id = (select public.my_gym()) and not public.is_blocked(user_id)));
create policy "rejoindre une salle" on public.gym_members for insert to authenticated with check (user_id = (select auth.uid()));
create policy "changer de salle" on public.gym_members for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "quitter sa salle" on public.gym_members for delete to authenticated using (user_id = (select auth.uid()));
create policy "demandes de sa salle" on public.gym_requests for select to authenticated
  using (author_id = (select auth.uid())
    or (gym_id = (select public.my_gym()) and expires_at > now() and not public.is_blocked(author_id)));
create policy "demander" on public.gym_requests for insert to authenticated
  with check (author_id = (select auth.uid()) and gym_id = (select public.my_gym()));
create policy "retirer sa demande" on public.gym_requests for delete to authenticated using (author_id = (select auth.uid()));

create policy "son cercle" on public.circles for select to authenticated using (id = (select public.my_circle()));
create policy "membres du cercle" on public.circle_members for select to authenticated
  using (user_id = (select auth.uid()) or (circle_id = (select public.my_circle()) and not public.is_blocked(user_id)));
create policy "quitter le cercle" on public.circle_members for delete to authenticated using (user_id = (select auth.uid()));
create policy "messages du cercle" on public.circle_messages for select to authenticated
  using (circle_id = (select public.my_circle()) and not public.is_blocked(author_id));
create policy "écrire au cercle" on public.circle_messages for insert to authenticated
  with check (author_id = (select auth.uid()) and circle_id = (select public.my_circle()));
create policy "effacer son message" on public.circle_messages for delete to authenticated
  using (author_id = (select auth.uid()));
