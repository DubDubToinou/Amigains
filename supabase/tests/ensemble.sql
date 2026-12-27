-- Tests des fonctions à plusieurs. Alice et Bob sont amis ; Carole ne connaît personne.
\set ON_ERROR_STOP on
begin;
insert into auth.users (id) values
  ('aaaaaaaa-0000-4000-8000-000000000001'),
  ('bbbbbbbb-0000-4000-8000-000000000002'),
  ('cccccccc-0000-4000-8000-000000000003');
insert into public.follows (follower_id, followed_id) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001');

create function pg_temp.login(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', case who
    when 'alice' then 'aaaaaaaa-0000-4000-8000-000000000001' when 'bob' then 'bbbbbbbb-0000-4000-8000-000000000002'
    else 'cccccccc-0000-4000-8000-000000000003' end)::text, true) $$;
create function pg_temp.refused(q text) returns boolean language plpgsql as $$
begin
  execute q;
  return false;
exception when insufficient_privilege or check_violation or raise_exception or unique_violation then
  return true;
end $$;
create function pg_temp.lift(kg numeric, reps int) returns jsonb language sql as $$
  select jsonb_build_object('exercises', jsonb_build_array(jsonb_build_object('exerciseId', '25', 'sets',
    jsonb_build_array(jsonb_build_object('kind', 'work', 'done', true, 'kg', kg, 'reps', reps),
      jsonb_build_object('kind', 'warmup', 'done', true, 'kg', 500, 'reps', 1), jsonb_build_object('kind', 'work', 'done', true, 'kg', 'x', 'reps', null)))))
$$;
create temp table ids (k text primary key, id uuid);
grant all on ids to authenticated;

set local role authenticated;

-- Publications réservées aux amis, et leur photo
select pg_temp.login('alice');
insert into public.posts (body, audience, photo) values
  ('', 'friends', 'aaaaaaaa-0000-4000-8000-000000000001/11111111-0000-4000-8000-000000000001.jpg');
insert into storage.objects (bucket_id, name) values
  ('photos', 'aaaaaaaa-0000-4000-8000-000000000001/11111111-0000-4000-8000-000000000001.jpg'),
  ('photos', 'aaaaaaaa-0000-4000-8000-000000000001/22222222-0000-4000-8000-000000000001.jpg');
do $$ begin
  assert pg_temp.refused($q$insert into public.posts (body, photo) values ('x', 'bbbbbbbb-0000-4000-8000-000000000002/11111111-0000-4000-8000-000000000001.jpg')$q$), 'photo d''un autre';
  assert pg_temp.refused($q$insert into storage.objects (bucket_id, name) values ('photos', 'bbbbbbbb-0000-4000-8000-000000000002/x.jpg')$q$), 'dossier d''un autre';
end $$;
select pg_temp.login('bob');
do $$ begin
  assert (select count(*) from public.posts) = 1, 'ami : publication visible';
  assert (select count(*) from storage.objects) = 1, 'ami : seule la photo publiée est visible';
end $$;
select pg_temp.login('carole');
do $$ begin
  assert (select count(*) from public.posts) = 0, 'inconnu : publication cachée';
  assert (select count(*) from storage.objects) = 0, 'inconnu : photo cachée';
end $$;

-- Cordée
select pg_temp.login('alice');
insert into ids select 'rope', public.create_rope('Lundi', '100 kg au couché');
do $$ declare r uuid := (select id from ids where k = 'rope'); begin
  perform public.invite_to_rope(r, 'bbbbbbbb-0000-4000-8000-000000000002');
  assert pg_temp.refused(format('select public.invite_to_rope(%L, %L)', r, 'cccccccc-0000-4000-8000-000000000003')), 'inviter un inconnu';
  assert pg_temp.refused($q$select public.create_rope('Deux', '')$q$), 'une seule cordée';
  assert pg_temp.refused(format('insert into public.rope_members (rope_id, user_id) values (%L, %L)', r, 'cccccccc-0000-4000-8000-000000000003')), 'ajout direct';
end $$;
select pg_temp.login('bob');
do $$ declare r uuid := (select id from ids where k = 'rope'); n int; begin
  assert pg_temp.refused(format('select public.join_rope(%L, %L)', r, 'sale connard')), 'mot refusé';
  perform public.join_rope(r, 'Perdre 4 kg');
  update public.rope_members set progress = 46 where user_id = 'bbbbbbbb-0000-4000-8000-000000000002';
  update public.rope_members set progress = 99 where user_id = 'aaaaaaaa-0000-4000-8000-000000000001';
  get diagnostics n = row_count; assert n = 0, 'avancée d''un autre';
  assert pg_temp.refused('update public.rope_members set joined = false'), 'colonne protégée';
  assert (select count(*) from public.rope_members) = 2, 'membres visibles';
  insert into public.cheers (to_id, message) values ('aaaaaaaa-0000-4000-8000-000000000001', 'allez');
  assert pg_temp.refused($q$insert into public.cheers (to_id, message) values ('aaaaaaaa-0000-4000-8000-000000000001', 'texte libre')$q$), 'message libre';
  assert pg_temp.refused($q$insert into public.cheers (to_id, message) values ('cccccccc-0000-4000-8000-000000000003', 'allez')$q$), 'encourager un inconnu';
end $$;
select pg_temp.login('carole');
do $$ declare r uuid := (select id from ids where k = 'rope'); begin
  assert (select count(*) from public.rope_members) + (select count(*) from public.ropes) = 0, 'cordée privée';
  assert pg_temp.refused(format('select public.join_rope(%L, %L)', r, 'x')), 'entrer sans invitation';
end $$;

-- Duel : l'opposant accepte, seuls des pourcentages sortent
select pg_temp.login('alice');
insert into public.workouts (id, local_date, duration_sec, volume_kg, data) values
  (gen_random_uuid(), current_date - 10, 60, 0, pg_temp.lift(100, 1)), (gen_random_uuid(), current_date, 60, 0, pg_temp.lift(106, 1));
insert into public.duels (opponent_id, exercise_id, days) values ('bbbbbbbb-0000-4000-8000-000000000002', '25', 7);
insert into ids select 'duel', id from public.duels;
do $$ declare d uuid := (select id from ids where k = 'duel'); begin
  assert pg_temp.refused($q$insert into public.duels (opponent_id, exercise_id, days) values ('cccccccc-0000-4000-8000-000000000003', '25', 7)$q$), 'défier un inconnu';
  assert pg_temp.refused(format('select public.answer_duel(%L, true)', d)), 'accepter à la place de l''autre';
  assert pg_temp.refused($q$update public.duels set status = 'active'$q$), 'statut protégé';
  assert (select count(*) from public.duel_scores(d)) = 0, 'rien avant l''accord';
  assert pg_temp.refused($q$select public.best_strength('bbbbbbbb-0000-4000-8000-000000000002', '25', '2020-01-01', '2030-01-01')$q$), 'charges privées';
end $$;
select pg_temp.login('bob');
insert into public.workouts (id, local_date, duration_sec, volume_kg, data) values
  (gen_random_uuid(), current_date - 5, 60, 0, pg_temp.lift(40, 1)), (gen_random_uuid(), current_date, 60, 0, pg_temp.lift(43, 1));
do $$ declare d uuid := (select id from ids where k = 'duel'); begin
  perform public.answer_duel(d, true);
  assert (select percent from public.duel_scores(d) where user_id = 'bbbbbbbb-0000-4000-8000-000000000002') = 7.5, 'progrès de Bob';
  assert (select percent from public.duel_scores(d) where user_id = 'aaaaaaaa-0000-4000-8000-000000000001') = 6, 'progrès d''Alice';
end $$;
select pg_temp.login('carole');
do $$ begin
  assert (select count(*) from public.duels) = 0, 'duel privé';
  assert (select count(*) from public.duel_scores((select id from ids where k = 'duel'))) = 0, 'scores privés';
end $$;

-- Séance à deux
select pg_temp.login('alice');
insert into public.live_sessions (guest_id) values ('bbbbbbbb-0000-4000-8000-000000000002');
insert into ids select 'live', id from public.live_sessions;
do $$ declare l uuid := (select id from ids where k = 'live'); begin
  assert public.live_sync(l, '25', '80 kg × 7', 2, 4) ->> 'status' = 'invited', 'en attente';
  assert pg_temp.refused(format('select public.live_rest(%L, 90)', l)), 'pas de repos partagé avant l''arrivée';
end $$;
select pg_temp.login('bob');
do $$ declare l uuid := (select id from ids where k = 'live'); j jsonb; begin
  j := public.live_sync(l, '43', '', 0, 3, 'bravo');
  assert j ->> 'status' = 'open' and jsonb_array_length(j -> 'states') = 2, 'ouverte à deux';
  perform public.live_rest(l, 90);
  assert (public.live_sync(l, '43', '60 kg × 5', 1, 3) ->> 'rest_ends_at')::timestamptz > now(), 'repos partagé';
  assert public.live_sync(l, '43', '', 1, 3) -> 'states' @> '[{"message": "bravo"}]', 'message gardé';
  assert pg_temp.refused(format('select public.live_sync(%L, %L, %L, 0, 3)', l, '43', '<script>')), 'texte libre refusé';
end $$;
select pg_temp.login('carole');
do $$ declare l uuid := (select id from ids where k = 'live'); begin
  assert pg_temp.refused(format('select public.live_sync(%L, %L, %L, 0, 3)', l, '43', '')), 'séance d''autrui';
end $$;
select pg_temp.login('bob');
update public.live_sessions set status = 'ended';
do $$ begin
  assert public.live_sync((select id from ids where k = 'live'), '43', '', 1, 3) ->> 'status' = 'ended', 'terminée';
  assert pg_temp.refused($q$update public.live_sessions set status = 'open'$q$), 'pas de réouverture';
end $$;

-- Relais
select pg_temp.login('alice');
insert into ids select 'relay', public.create_relay('Force', 8, '[{"exerciseId":"25","sets":3,"reps":5,"restSec":120}]');
do $$ declare r uuid := (select id from ids where k = 'relay'); begin
  assert pg_temp.refused(format('select public.pass_relay(%L, %L, 1, %L)', r, 'cccccccc-0000-4000-8000-000000000003', 'x')), 'passer à un inconnu';
  perform public.pass_relay(r, 'bbbbbbbb-0000-4000-8000-000000000002', 5, 'La semaine 5 est dure');
end $$;
select pg_temp.login('bob');
do $$ declare r uuid := (select id from ids where k = 'relay'); begin
  perform public.answer_relay(r, true);
  assert (select body is null and week = 5 from public.relay_advice(r)), 'conseil fermé avant la semaine 5';
  assert pg_temp.refused('select * from public.relay_tips'), 'conseils illisibles en direct';
end $$;
reset role;
update public.relay_legs set started_on = current_date - 28 where runner_id = 'bbbbbbbb-0000-4000-8000-000000000002';
set local role authenticated;
do $$ begin
  assert (select body from public.relay_advice((select id from ids where k = 'relay'))) = 'La semaine 5 est dure', 'conseil ouvert en semaine 5';
end $$;

-- Salle : il faut en être pour voir
insert into public.gyms (name, city) values ('Fonte et Cie', 'Lyon');
insert into ids select 'gym', id from public.gyms;
do $$ begin
  assert pg_temp.refused($q$insert into public.gyms (name, city) values ('fonte et cie ', 'LYON')$q$), 'salle en double';
end $$;
insert into public.gym_members (gym_id) select id from ids where k = 'gym';
insert into public.gym_requests (gym_id, note) select id, 'Développé couché, dans 10 minutes' from ids where k = 'gym';
select pg_temp.login('carole');
do $$ declare g uuid := (select id from ids where k = 'gym'); begin
  assert (select count(*) from public.gym_members) = 0, 'membres cachés de l''extérieur';
  assert (select count(*) from public.gym_requests) = 0, 'demandes cachées de l''extérieur';
  assert pg_temp.refused(format('insert into public.gym_requests (gym_id, note) values (%L, %L)', g, 'x')), 'demander ailleurs';
  insert into public.gym_members (gym_id) values (g);
  assert (select count(*) from public.gym_members) = 2, 'membres visibles une fois dedans';
  perform public.help_request((select id from public.gym_requests));
  assert (select helper_id from public.gym_requests) = 'cccccccc-0000-4000-8000-000000000003', 'aide acceptée';
  assert pg_temp.refused($q$update public.gym_requests set helper_id = null$q$), 'demande protégée';
end $$;

-- Cercle : dix personnes au plus, jamais avec quelqu'un de bloqué
insert into ids select 'circle', public.join_circle('force');
insert into public.circle_messages (circle_id, kind, week, body)
  select id, 'answer', date_trunc('week', now())::date, 'Le réveil' from ids where k = 'circle';
do $$ begin
  assert pg_temp.refused($q$insert into public.circle_messages (circle_id, kind, week, body)
    select id, 'answer', date_trunc('week', now())::date, 'Encore' from ids where k = 'circle'$q$), 'une réponse par semaine';
end $$;
select pg_temp.login('alice');
do $$ begin
  assert (select count(*) from public.circle_messages) = 0, 'cercle fermé aux autres';
  assert public.join_circle('force') = (select id from ids where k = 'circle'), 'on complète un cercle existant';
  assert (select count(*) from public.circle_messages) = 1, 'messages visibles dedans';
  delete from public.circle_members where user_id = 'aaaaaaaa-0000-4000-8000-000000000001';
  insert into public.blocks (blocked_id) values ('cccccccc-0000-4000-8000-000000000003');
  assert public.join_circle('force') <> (select id from ids where k = 'circle'), 'pas de cercle avec une personne bloquée';
end $$;

-- Un blocage coupe tout
insert into public.blocks (blocked_id) values ('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.login('bob');
do $$ begin
  assert (select count(*) from public.duels) + (select count(*) from public.live_sessions) + (select count(*) from public.cheers where to_id = 'bbbbbbbb-0000-4000-8000-000000000002') = 0, 'duel et séance masqués';
  assert (select count(*) from public.rope_members) = 1, 'membre bloqué masqué';
  assert (select count(*) from public.relay_advice((select id from ids where k = 'relay'))) = 0, 'conseil du bloqué masqué';
end $$;

-- Un visiteur non connecté ne peut rien appeler
set local role anon;
select set_config('request.jwt.claims', '', true);
do $$ begin
  assert pg_temp.refused($q$select public.join_circle('force')$q$), 'anonyme : cercle';
  assert pg_temp.refused($q$select * from public.gyms$q$), 'anonyme : salles';
  assert pg_temp.refused($q$select public.create_rope('x', '')$q$), 'anonyme : cordée';
end $$;

-- Départs : la cordée vide disparaît, la suppression du compte emporte tout
set local role authenticated;
select pg_temp.login('bob');
delete from public.rope_members where user_id = 'bbbbbbbb-0000-4000-8000-000000000002';
select pg_temp.login('alice');
select public.delete_account();
reset role;
do $$ begin
  assert (select count(*) from public.ropes) = 0, 'cordée fermée';
  assert (select count(*) from public.duels) + (select count(*) from public.live_sessions) = 0, 'duels supprimés';
  assert (select count(*) from public.relay_tips) = 0, 'conseils supprimés';
end $$;
rollback;
\echo 'À plusieurs : tous les tests passent'
