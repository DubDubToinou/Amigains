-- Tests des photos multiples, des réponses et des j'aime. Alice et Bob sont amis ; Carole ne connaît personne.
\set ON_ERROR_STOP on
begin;
insert into auth.users (id) values
  ('aaaaaaaa-0000-4000-8000-000000000001'),
  ('bbbbbbbb-0000-4000-8000-000000000002'),
  ('cccccccc-0000-4000-8000-000000000003');
insert into public.follows (follower_id, followed_id) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001');
create function pg_temp.login(u text) returns void language sql as
  $$ select set_config('request.jwt.claims', json_build_object('sub', u)::text, true) $$;
create function pg_temp.refused(q text) returns boolean language plpgsql as $$
begin
  execute q;
  return false;
exception when insufficient_privilege or check_violation or foreign_key_violation then
  return true;
end $$;
-- Chemin de la photo n d'une personne.
create function pg_temp.pic(u text, n int) returns text language sql as
  $$ select u || '/' || lpad(n::text, 8, '0') || '-0000-4000-8000-000000000001.jpg' $$;

set local role authenticated;
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
insert into storage.objects (bucket_id, name)
  select 'photos', pg_temp.pic('aaaaaaaa-0000-4000-8000-000000000001', n) from generate_series(1, 3) n;
insert into public.posts (id, audience, photo, more_photos) values ('11111111-0000-4000-8000-000000000001', 'friends',
  pg_temp.pic('aaaaaaaa-0000-4000-8000-000000000001', 1), array[pg_temp.pic('aaaaaaaa-0000-4000-8000-000000000001', 2)]);
insert into public.posts (id, body) values ('11111111-0000-4000-8000-000000000002', 'Pour tous');
do $$
declare a text := 'aaaaaaaa-0000-4000-8000-000000000001'; b text := 'bbbbbbbb-0000-4000-8000-000000000002';
begin
  assert pg_temp.refused(format('insert into public.posts (photo, more_photos) values (%L, array[%L])', pg_temp.pic(a, 1), pg_temp.pic(b, 1))), 'photo d''un autre';
  assert pg_temp.refused(format('insert into public.posts (body, more_photos) values (%L, array[%L])', 'x', pg_temp.pic(a, 1))), 'première photo manquante';
  assert pg_temp.refused(format('insert into public.posts (photo, more_photos) values (%L, array[null]::text[])', pg_temp.pic(a, 1))), 'photo vide';
  assert pg_temp.refused(format('insert into public.posts (photo, more_photos) values (%1$L, array[%1$L, %1$L, %1$L, %1$L])', pg_temp.pic(a, 1))), 'cinq photos';
end $$;

select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
do $$ begin assert (select count(*) from storage.objects) = 0, 'inconnu : photos cachées'; end $$;

select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
do $$ begin assert (select count(*) from storage.objects) = 2, 'ami : les deux photos publiées, pas la troisième'; end $$;
insert into public.comments (id, post_id, body) values ('22222222-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000001', 'Bravo');
insert into public.comments (id, post_id, parent_id, body) values
  ('22222222-0000-4000-8000-000000000002', '11111111-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000001', 'Encore bravo');
do $$ begin
  assert pg_temp.refused($q$insert into public.comments (post_id, parent_id, body) values
    ('11111111-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000002', 'x')$q$), 'réponse à une réponse';
  assert pg_temp.refused($q$insert into public.comments (post_id, parent_id, body) values
    ('11111111-0000-4000-8000-000000000002', '22222222-0000-4000-8000-000000000001', 'x')$q$), 'réponse sous une autre publication';
end $$;

select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
insert into public.comment_likes (comment_id) values ('22222222-0000-4000-8000-000000000001');
do $$ begin
  assert pg_temp.refused($q$insert into public.comment_likes (comment_id, user_id) values
    ('22222222-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000002')$q$), 'aimer à la place d''un autre';
end $$;
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
do $$ declare n int; begin
  assert (select count(*) from public.comment_likes) = 1, 'j''aime visible';
  delete from public.comment_likes;
  get diagnostics n = row_count; assert n = 0, 'retirer le j''aime d''un autre';
end $$;

-- Un commentaire se publie d'abord sous une publication ouverte à tous, puis Bob bloque Carole
insert into public.comments (id, post_id, body) values ('22222222-0000-4000-8000-000000000003', '11111111-0000-4000-8000-000000000002', 'Salut');
insert into public.blocks (blocked_id) values ('cccccccc-0000-4000-8000-000000000003');
select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
do $$ begin
  assert pg_temp.refused($q$insert into public.comment_likes (comment_id) values ('22222222-0000-4000-8000-000000000003')$q$), 'aimer malgré le blocage';
  assert pg_temp.refused($q$insert into public.comments (post_id, parent_id, body) values
    ('11111111-0000-4000-8000-000000000002', '22222222-0000-4000-8000-000000000003', 'x')$q$), 'répondre malgré le blocage';
  assert not pg_temp.refused($q$insert into public.comments (post_id, body) values ('11111111-0000-4000-8000-000000000002', 'x')$q$), 'commenter reste possible';
end $$;

-- Alice modère sa publication : la réponse part avec le commentaire
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
delete from public.comments where id = '22222222-0000-4000-8000-000000000001';
do $$ begin
  assert (select count(*) from public.comments where post_id = '11111111-0000-4000-8000-000000000001') = 0, 'réponse supprimée';
  assert (select count(*) from public.comment_likes) = 0, 'j''aime supprimé';
end $$;

set local role anon;
do $$ begin assert pg_temp.refused('select * from public.comment_likes'), 'illisible sans compte'; end $$;
rollback;
\echo 'Publications : tous les tests passent'
