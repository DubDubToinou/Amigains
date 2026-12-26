-- Tests des droits. Chaque « assert » qui échoue arrête le script.
\set ON_ERROR_STOP on
begin;
insert into auth.users (id) values
  ('aaaaaaaa-0000-4000-8000-000000000001'),
  ('bbbbbbbb-0000-4000-8000-000000000002'),
  ('cccccccc-0000-4000-8000-000000000003');

create function pg_temp.login(u text) returns void language sql as
  $$ select set_config('request.jwt.claims', json_build_object('sub', u)::text, true) $$;
-- Renvoie vrai si la commande est refusée.
create function pg_temp.refused(q text) returns boolean language plpgsql as $$
begin
  execute q;
  return false;
exception when insufficient_privilege or check_violation or raise_exception then
  return true;
end $$;

do $$ begin assert (select count(*) from public.profiles) = 3, 'profil créé automatiquement'; end $$;

-- Alice publie, enregistre une séance et crée un défi
set local role authenticated;
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
insert into public.posts (id, body) values ('11111111-0000-4000-8000-000000000001', 'Première séance');
insert into public.workouts (id, local_date, duration_sec, volume_kg, xp, data)
  values (gen_random_uuid(), '2026-12-10', 3600, 5000, 120, '{}'), (gen_random_uuid(), '2027-02-01', 3600, 9000, 90, '{}');
insert into public.challenges (id, title, metric, target, starts_on, ends_on)
  values ('22222222-0000-4000-8000-000000000001', 'Décembre', 'volume', 20000, '2026-12-01', '2026-12-31');
insert into public.challenge_members (challenge_id) values ('22222222-0000-4000-8000-000000000001');
do $$ begin
  assert pg_temp.refused($q$insert into public.posts (body) values ('espèce de connard')$q$), 'filtre des mots';
  assert pg_temp.refused($q$insert into public.posts (body) values ('  ')$q$), 'publication vide';
  assert not pg_temp.refused($q$insert into public.posts (body) values ('Dispute amicale')$q$), 'faux positif du filtre';
  assert pg_temp.refused($q$insert into public.posts (author_id, body) values ('bbbbbbbb-0000-4000-8000-000000000002', 'x')$q$), 'usurpation';
  assert pg_temp.refused($q$select * from public.reports$q$), 'signalements illisibles';
  assert pg_temp.refused($q$select * from public.banned_words$q$), 'mots interdits illisibles';
  assert pg_temp.refused($q$update public.profiles set created_at = now()$q$), 'colonne protégée';
end $$;

-- Bob interagit
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
insert into public.likes (post_id) values ('11111111-0000-4000-8000-000000000001');
insert into public.comments (post_id, body) values ('11111111-0000-4000-8000-000000000001', 'Bravo');
insert into public.follows (followed_id) values ('aaaaaaaa-0000-4000-8000-000000000001');
insert into public.challenge_members (challenge_id) values ('22222222-0000-4000-8000-000000000001');
insert into public.reports (target_type, target_id, reason) values ('post', '11111111-0000-4000-8000-000000000001', 'test');
do $$
declare n int;
begin
  assert (select count(*) from public.workouts) = 0, 'séances privées';
  update public.profiles set display_name = 'Pirate' where id = 'aaaaaaaa-0000-4000-8000-000000000001';
  get diagnostics n = row_count; assert n = 0, 'profil d''un autre';
  delete from public.posts where id = '11111111-0000-4000-8000-000000000001';
  get diagnostics n = row_count; assert n = 0, 'suppression chez un autre';
  assert (select score from public.challenge_leaderboard('22222222-0000-4000-8000-000000000001')
          where user_id = 'aaaaaaaa-0000-4000-8000-000000000001') = 5000, 'classement limité aux dates du défi';
  assert (select count(*) from public.challenge_leaderboard('22222222-0000-4000-8000-000000000001')) = 2, 'participants';
end $$;

-- Classement entre amis : l'abonnement doit être réciproque
do $$ begin
  assert (select count(*) from public.friends_leaderboard('2026-12-07', '2026-12-13')) = 1, 'suivre ne suffit pas';
end $$;
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
insert into public.follows (followed_id) values ('bbbbbbbb-0000-4000-8000-000000000002');
do $$ begin
  assert pg_temp.refused($q$insert into public.workouts (id, local_date, duration_sec, volume_kg, xp, data)
    values (gen_random_uuid(), '2026-12-10', 1, 0, 9999, '{}')$q$), 'XP plafonnée';
end $$;
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
do $$ begin
  assert (select count(*) from public.friends_leaderboard('2026-12-07', '2026-12-13')) = 2, 'amis';
  assert (select xp from public.friends_leaderboard('2026-12-07', '2026-12-13') limit 1) = 120, 'XP de la semaine';
  assert (select xp from public.friends_leaderboard('2026-01-01', '2027-12-31') limit 1) = 210, 'XP sur une période plus longue';
end $$;

-- Alice bloque Bob : ils ne se voient plus, dans les deux sens
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
insert into public.blocks (blocked_id) values ('bbbbbbbb-0000-4000-8000-000000000002');
do $$ begin
  assert (select count(*) from public.comments) = 0, 'commentaire du bloqué masqué';
  assert (select count(*) from public.follows) = 0, 'abonnement rompu';
end $$;
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
do $$ begin
  assert (select count(*) from public.posts) = 0, 'publications masquées';
  assert (select count(*) from public.blocks) = 0, 'le bloqué ne sait pas';
  assert (select count(*) from public.profiles) = 2, 'profil masqué';
  assert pg_temp.refused($q$insert into public.comments (post_id, body) values ('11111111-0000-4000-8000-000000000001', 'x')$q$), 'commenter malgré le blocage';
  assert pg_temp.refused($q$insert into public.follows (followed_id) values ('aaaaaaaa-0000-4000-8000-000000000001')$q$), 'suivre malgré le blocage';
end $$;

-- Un visiteur non connecté ne voit rien
set local role anon;
select set_config('request.jwt.claims', '', true);
do $$ begin
  assert pg_temp.refused('select * from public.profiles'), 'anonyme : profils';
  assert pg_temp.refused('select * from public.posts'), 'anonyme : publications';
  assert pg_temp.refused('select public.delete_account()'), 'anonyme : suppression';
  assert pg_temp.refused($q$select * from public.friends_leaderboard('2026-12-07', '2026-12-13')$q$), 'anonyme : amis';
  assert pg_temp.refused($q$select * from public.challenge_leaderboard('22222222-0000-4000-8000-000000000001')$q$), 'anonyme : classement';
end $$;

-- Alice supprime son compte : tout part avec, le défi reste
set local role authenticated;
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select public.delete_account();
reset role;
do $$ begin
  assert (select count(*) from auth.users) = 2, 'compte supprimé';
  assert (select count(*) from public.posts) = 0, 'publications supprimées';
  assert (select count(*) from public.workouts) = 0, 'séances supprimées';
  assert (select count(*) from public.challenges where creator_id is null) = 1, 'défi conservé';
end $$;
rollback;
\echo 'RLS : tous les tests passent'
