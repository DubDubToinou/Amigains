-- SportCompanion : comptes, sauvegarde des séances et communauté.
-- Toutes les tables sont protégées par RLS ; rien n'est lisible sans être connecté.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null check (char_length(display_name) between 1 and 40),
  bio text not null default '' check (char_length(bio) <= 200),
  instagram text check (instagram ~ '^[A-Za-z0-9_.]{1,30}$'),
  created_at timestamptz not null default now()
);

create table public.workouts (
  id uuid primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  local_date date not null,
  duration_sec integer not null check (duration_sec >= 0),
  volume_kg numeric not null check (volume_kg >= 0),
  xp integer not null default 0 check (xp between 0 and 500),
  data jsonb not null check (pg_column_size(data) < 200000),
  created_at timestamptz not null default now()
);
create index on public.workouts (user_id, local_date);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null default '' check (char_length(body) <= 1000),
  -- Résumé de la séance partagée : { title, durationSec, volumeKg, sets, exercises: [{ name, best }] }
  workout jsonb check (pg_column_size(workout) < 20000),
  created_at timestamptz not null default now(),
  check (char_length(btrim(body)) > 0 or workout is not null)
);
create index on public.posts (created_at desc);
create index on public.posts (author_id, created_at desc);

create table public.likes (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index on public.comments (post_id, created_at);

create table public.follows (
  follower_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  followed_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);
create index on public.follows (followed_id);

create table public.blocks (
  blocker_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index on public.blocks (blocked_id);

create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid default auth.uid() references public.profiles (id) on delete set null,
  title text not null check (char_length(btrim(title)) between 3 and 60),
  metric text not null check (metric in ('sessions', 'volume', 'minutes')),
  target numeric not null check (target > 0),
  starts_on date not null,
  ends_on date not null,
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on and ends_on - starts_on <= 366)
);

create table public.challenge_members (
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (challenge_id, user_id)
);

-- Signalements : à consulter dans le tableau de bord Supabase, jamais depuis l'application.
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'comment', 'profile', 'challenge')),
  target_id uuid not null,
  reason text not null check (char_length(reason) between 1 and 300),
  handled boolean not null default false,
  created_at timestamptz not null default now(),
  unique (reporter_id, target_type, target_id)
);

-- Mots refusés à la publication. À compléter depuis le tableau de bord.
create table public.banned_words (word text primary key check (word = lower(word)));
insert into public.banned_words (word) values
  ('connard'), ('connasse'), ('salope'), ('pute'), ('encule'), ('enculé'), ('pd'), ('pédé'),
  ('négro'), ('bougnoule'), ('youpin'), ('nazi'), ('fdp'), ('ntm'), ('nigger'), ('faggot'), ('kys');

-- ------------------------------------------------------------------ Fonctions

-- Vrai si l'un des deux a bloqué l'autre.
create function public.is_blocked(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = (select auth.uid()) and blocked_id = other)
       or (blocker_id = other and blocked_id = (select auth.uid()))
  );
$$;

create function public.reject_banned_words() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  content text;
begin
  content := case tg_table_name
    when 'profiles' then concat_ws(' ', to_jsonb(new) ->> 'display_name', to_jsonb(new) ->> 'bio',
                                   replace(to_jsonb(new) ->> 'username', '_', ' '))
    when 'challenges' then to_jsonb(new) ->> 'title'
    when 'posts' then concat_ws(' ', to_jsonb(new) ->> 'body', to_jsonb(new) -> 'workout' ->> 'title')
    else to_jsonb(new) ->> 'body'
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

create trigger profiles_words before insert or update on public.profiles
  for each row execute function public.reject_banned_words();
create trigger posts_words before insert on public.posts
  for each row execute function public.reject_banned_words();
create trigger comments_words before insert on public.comments
  for each row execute function public.reject_banned_words();
create trigger challenges_words before insert on public.challenges
  for each row execute function public.reject_banned_words();

-- Un profil est créé pour chaque nouveau compte. Le nom venu du réseau social n'est pas repris :
-- la personne choisit elle-même ce qu'elle affiche.
create function public.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, username, display_name)
  values (new.id, 'athlete_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12), 'Athlète');
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.create_profile();

-- Le blocage rompt les abonnements dans les deux sens.
create function public.unfollow_on_block() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.follows
  where (follower_id = new.blocker_id and followed_id = new.blocked_id)
     or (follower_id = new.blocked_id and followed_id = new.blocker_id);
  return new;
end;
$$;
create trigger blocks_unfollow after insert on public.blocks
  for each row execute function public.unfollow_on_block();

-- Classement d'un défi. Ne renvoie que des totaux : le détail des séances reste privé.
create function public.challenge_leaderboard(challenge uuid)
returns table (user_id uuid, username text, display_name text, score numeric)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username, p.display_name,
    coalesce(case c.metric
      when 'sessions' then count(w.id)::numeric
      when 'volume' then sum(w.volume_kg)
      else floor(sum(w.duration_sec) / 60.0)
    end, 0) as score
  from public.challenges c
  join public.challenge_members m on m.challenge_id = c.id
  join public.profiles p on p.id = m.user_id
  left join public.workouts w
    on w.user_id = m.user_id and w.local_date between c.starts_on and c.ends_on
  where c.id = challenge
    and (select auth.uid()) is not null
    and not public.is_blocked(m.user_id)
  group by p.id, c.metric
  order by score desc, p.username
  limit 100;
$$;

-- Classement XP entre amis. Deux personnes sont amies quand elles se suivent mutuellement.
create function public.friends_leaderboard(from_date date, to_date date)
returns table (user_id uuid, username text, display_name text, xp bigint, sessions bigint)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username, p.display_name, coalesce(sum(w.xp), 0)::bigint as xp, count(w.id) as sessions
  from public.profiles p
  left join public.workouts w on w.user_id = p.id and w.local_date between from_date and to_date
  where p.id = (select auth.uid())
    or (exists (select 1 from public.follows f
                where f.follower_id = (select auth.uid()) and f.followed_id = p.id)
        and exists (select 1 from public.follows f
                    where f.follower_id = p.id and f.followed_id = (select auth.uid())))
  group by p.id
  order by xp desc, p.username
  limit 100;
$$;

-- Suppression du compte depuis l'application, exigée par l'App Store et Google Play.
create function public.delete_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = (select auth.uid());
$$;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.is_blocked(uuid), public.challenge_leaderboard(uuid),
  public.friends_leaderboard(date, date),
  public.delete_account() to authenticated;

-- ------------------------------------------------------------------ Droits

alter table public.profiles enable row level security;
alter table public.workouts enable row level security;
alter table public.posts enable row level security;
alter table public.likes enable row level security;
alter table public.comments enable row level security;
alter table public.follows enable row level security;
alter table public.blocks enable row level security;
alter table public.challenges enable row level security;
alter table public.challenge_members enable row level security;
alter table public.reports enable row level security;
alter table public.banned_words enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant select on public.profiles, public.posts, public.likes, public.comments, public.follows,
  public.blocks, public.challenges, public.challenge_members, public.workouts to authenticated;
grant update (username, display_name, bio, instagram) on public.profiles to authenticated;
grant insert, update, delete on public.workouts to authenticated;
grant insert, delete on public.posts, public.likes, public.comments, public.follows, public.blocks,
  public.challenges, public.challenge_members to authenticated;
grant insert on public.reports to authenticated;

create policy "voir les profils" on public.profiles for select to authenticated
  using (not public.is_blocked(id));
create policy "modifier son profil" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "ses séances" on public.workouts for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "voir les publications" on public.posts for select to authenticated
  using (not public.is_blocked(author_id));
create policy "publier" on public.posts for insert to authenticated
  with check (author_id = (select auth.uid()));
create policy "supprimer sa publication" on public.posts for delete to authenticated
  using (author_id = (select auth.uid()));

create policy "voir les j'aime" on public.likes for select to authenticated
  using (not public.is_blocked(user_id));
-- La sous-requête passe par la RLS de posts : impossible d'aimer ce qu'on ne peut pas voir.
create policy "aimer" on public.likes for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.posts p where p.id = post_id));
create policy "ne plus aimer" on public.likes for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "voir les commentaires" on public.comments for select to authenticated
  using (not public.is_blocked(author_id));
create policy "commenter" on public.comments for insert to authenticated
  with check (author_id = (select auth.uid()) and exists (select 1 from public.posts p where p.id = post_id));
create policy "supprimer un commentaire" on public.comments for delete to authenticated
  using (author_id = (select auth.uid())
    or exists (select 1 from public.posts p where p.id = post_id and p.author_id = (select auth.uid())));

create policy "voir les abonnements" on public.follows for select to authenticated using (true);
create policy "s'abonner" on public.follows for insert to authenticated
  with check (follower_id = (select auth.uid()) and not public.is_blocked(followed_id));
create policy "se désabonner" on public.follows for delete to authenticated
  using (follower_id = (select auth.uid()));

create policy "ses blocages" on public.blocks for select to authenticated
  using (blocker_id = (select auth.uid()));
create policy "bloquer" on public.blocks for insert to authenticated
  with check (blocker_id = (select auth.uid()));
create policy "débloquer" on public.blocks for delete to authenticated
  using (blocker_id = (select auth.uid()));

create policy "voir les défis" on public.challenges for select to authenticated
  using (creator_id is null or not public.is_blocked(creator_id));
create policy "créer un défi" on public.challenges for insert to authenticated
  with check (creator_id = (select auth.uid()));
create policy "supprimer son défi" on public.challenges for delete to authenticated
  using (creator_id = (select auth.uid()));

create policy "voir les participants" on public.challenge_members for select to authenticated
  using (not public.is_blocked(user_id));
create policy "rejoindre" on public.challenge_members for insert to authenticated
  with check (user_id = (select auth.uid())
    and exists (select 1 from public.challenges c where c.id = challenge_id));
create policy "quitter" on public.challenge_members for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "signaler" on public.reports for insert to authenticated
  with check (reporter_id = (select auth.uid()));
