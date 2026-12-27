-- Tests des invitations. Alice invite ; Bob accepte ; Carole a bloqué Alice.
\set ON_ERROR_STOP on
begin;
insert into auth.users (id) values
  ('aaaaaaaa-0000-4000-8000-000000000001'),
  ('bbbbbbbb-0000-4000-8000-000000000002'),
  ('cccccccc-0000-4000-8000-000000000003');
insert into public.blocks (blocker_id, blocked_id) values
  ('cccccccc-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-000000000001');

create function pg_temp.login(id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', id)::text, true) $$;
-- Message de l'erreur, ou NULL si la requête passe.
create function pg_temp.failure(q text) returns text language plpgsql as $$
begin
  execute q;
  return null;
exception when others then
  return sqlerrm;
end $$;
create temp table codes (k text primary key, code text);
grant all on codes to authenticated, anon;

set local role authenticated;
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
insert into codes select 'alice', public.my_invite();
do $$ declare c text := (select code from codes where k = 'alice'); begin
  assert c ~ '^[A-HJ-NP-Z2-9]{8}$', 'forme du code';
  assert public.my_invite() = c, 'code stable';
  assert pg_temp.failure(format('select * from public.accept_invite(%L)', c)) = 'code_personnel', 'son propre code';
  assert pg_temp.failure('select * from public.invites') like 'permission denied%', 'codes illisibles';
  assert pg_temp.failure('select public.new_invite_code()') like 'permission denied%', 'fonction interne';
end $$;

select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
do $$ declare c text := (select code from codes where k = 'alice'); begin
  assert pg_temp.failure($q$select * from public.accept_invite('ZZZZZZZZ')$q$) = 'code_inconnu', 'code inconnu';
  assert not public.is_friend('aaaaaaaa-0000-4000-8000-000000000001'), 'pas encore amis';
  assert (select id from public.accept_invite(c)) = 'aaaaaaaa-0000-4000-8000-000000000001', 'renvoie Alice';
  assert public.is_friend('aaaaaaaa-0000-4000-8000-000000000001'), 'amis dans les deux sens';
  assert (select count(*) from public.accept_invite(c)) = 1, 'accepter deux fois ne casse rien';
end $$;

select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
do $$ begin
  assert pg_temp.failure(format('select * from public.accept_invite(%L)', (select code from codes where k = 'alice'))) = 'code_inconnu', 'blocage respecté';
end $$;

-- Un code remplacé ne marche plus
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
do $$ begin
  assert public.my_invite(true) <> (select code from codes where k = 'alice'), 'nouveau code';
end $$;
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
do $$ begin
  assert pg_temp.failure(format('select * from public.accept_invite(%L)', (select code from codes where k = 'alice'))) = 'code_inconnu', 'ancien code';
end $$;

set local role anon;
select set_config('request.jwt.claims', '', true);
do $$ begin
  assert pg_temp.failure('select public.my_invite()') like 'permission denied%', 'anonyme : code';
  assert pg_temp.failure($q$select * from public.accept_invite('ZZZZZZZZ')$q$) like 'permission denied%', 'anonyme : accepter';
end $$;
rollback;
\echo 'Invitations : tous les tests passent'
