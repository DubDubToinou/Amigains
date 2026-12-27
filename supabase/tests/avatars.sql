-- Tests des avatars. Alice montre le sien, puis le réserve à ses amis. Bob est son ami, Carole non.
\set ON_ERROR_STOP on
begin;
insert into auth.users (id) values
  ('aaaaaaaa-0000-4000-8000-000000000001'),
  ('bbbbbbbb-0000-4000-8000-000000000002'),
  ('cccccccc-0000-4000-8000-000000000003');
create function pg_temp.login(id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', id)::text, true) $$;
create function pg_temp.refused(q text) returns boolean language plpgsql as $$
begin
  execute q;
  return false;
exception when insufficient_privilege or check_violation then
  return true;
end $$;

set local role authenticated;
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
insert into public.follows (followed_id) values ('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
insert into public.follows (followed_id) values ('bbbbbbbb-0000-4000-8000-000000000002');
insert into public.avatars (look) values ('{"hair": "court"}');
insert into public.avatars (user_id, look, is_public) values ('aaaaaaaa-0000-4000-8000-000000000001', '{"hair": "afro"}', true)
  on conflict (user_id) do update set user_id = excluded.user_id, look = excluded.look, is_public = excluded.is_public;
do $$ begin
  assert (select look ->> 'hair' from public.avatars) = 'afro', 'avatar modifié';
  assert pg_temp.refused($q$update public.avatars set look = '[]'$q$), 'forme vérifiée';
  assert pg_temp.refused($q$update public.avatars set look = jsonb_build_object('x', (select string_agg(md5(n::text), '') from generate_series(1, 200) n))$q$), 'taille limitée';
end $$;

select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
do $$
declare n int;
begin
  assert (select count(*) from public.avatars) = 1, 'avatar public visible par tous';
  assert pg_temp.refused($q$insert into public.avatars (user_id, look) values ('bbbbbbbb-0000-4000-8000-000000000002', '{}')$q$), 'usurpation';
  update public.avatars set look = '{}' where user_id = 'aaaaaaaa-0000-4000-8000-000000000001';
  get diagnostics n = row_count; assert n = 0, 'avatar d''un autre';
end $$;

select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
update public.avatars set is_public = false where user_id = 'aaaaaaaa-0000-4000-8000-000000000001';
select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
do $$ begin assert (select count(*) from public.avatars) = 0, 'réservé aux amis'; end $$;
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
do $$ begin assert (select count(*) from public.avatars) = 1, 'un ami le voit'; end $$;

select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
update public.avatars set is_public = true where user_id = 'aaaaaaaa-0000-4000-8000-000000000001';
insert into public.blocks (blocked_id) values ('cccccccc-0000-4000-8000-000000000003');
select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
do $$ begin assert (select count(*) from public.avatars) = 0, 'invisible après un blocage'; end $$;

-- Photo de profil : visible seulement quand elle est montrée, avec les mêmes droits que l'avatar
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
insert into storage.objects (bucket_id, name) values ('portraits', 'aaaaaaaa-0000-4000-8000-000000000001/11111111-0000-4000-8000-000000000001.jpg');
update public.avatars set photo = 'aaaaaaaa-0000-4000-8000-000000000001/11111111-0000-4000-8000-000000000001.jpg'
  where user_id = 'aaaaaaaa-0000-4000-8000-000000000001';
do $$ begin
  assert pg_temp.refused($q$update public.avatars set photo = 'bbbbbbbb-0000-4000-8000-000000000002/11111111-0000-4000-8000-000000000001.jpg'$q$), 'photo d''un autre';
  assert pg_temp.refused($q$insert into storage.objects (bucket_id, name) values ('portraits', 'bbbbbbbb-0000-4000-8000-000000000002/x.jpg')$q$), 'dossier d''un autre';
end $$;
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
do $$ begin assert (select count(*) from storage.objects) = 0, 'photo cachée tant que l''avatar est montré'; end $$;
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
update public.avatars set kind = 'photo', is_public = false where user_id = 'aaaaaaaa-0000-4000-8000-000000000001';
delete from public.blocks;
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
do $$ begin assert (select count(*) from storage.objects) = 1, 'un ami voit la photo'; end $$;
select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
do $$ begin assert (select count(*) from storage.objects) = 0, 'photo réservée aux amis'; end $$;
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
update public.avatars set is_public = true where user_id = 'aaaaaaaa-0000-4000-8000-000000000001';
select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
do $$ begin assert (select count(*) from storage.objects) = 1, 'photo ouverte à tous'; end $$;
reset role;
set local role anon;
do $$ begin assert pg_temp.refused('select * from public.avatars'), 'illisible sans compte'; end $$;
rollback;
