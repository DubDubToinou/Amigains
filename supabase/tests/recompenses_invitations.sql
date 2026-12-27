-- Tests des récompenses. Alice est une ancienne ; Bob et Carole viennent de s'inscrire.
\set ON_ERROR_STOP on
begin;
insert into auth.users (id) values
  ('aaaaaaaa-0000-4000-8000-000000000001'),
  ('bbbbbbbb-0000-4000-8000-000000000002'),
  ('cccccccc-0000-4000-8000-000000000003');
update public.profiles set created_at = now() - interval '1 year' where id = 'aaaaaaaa-0000-4000-8000-000000000001';
create function pg_temp.login(id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', id)::text, true) $$;
create function pg_temp.failure(q text) returns text language plpgsql as $$
begin
  execute q;
  return null;
exception when others then
  return sqlerrm;
end $$;
create temp table codes (k text primary key, code text);
grant all on codes to authenticated;

set local role authenticated;
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
insert into codes select 'alice', public.my_invite();
select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
insert into codes select 'carole', public.my_invite();

select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
insert into codes select 'bob', public.my_invite();
do $$ begin
  perform public.accept_invite((select code from codes where k = 'alice'));
  perform public.accept_invite((select code from codes where k = 'carole'));
  assert (select count(*) from public.invite_rewards()) = 1, 'invité une seule fois';
  assert (select id = 'aaaaaaaa-0000-4000-8000-000000000001' and invited_me and not earned from public.invite_rewards()), 'première invitation gardée, rien avant la séance';
  assert pg_temp.failure('select * from public.invite_uses') like 'permission denied%', 'table illisible';
end $$;
insert into public.workouts (id, local_date, duration_sec, volume_kg, xp, data) values (gen_random_uuid(), current_date, 60, 0, 0, '{}');
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
do $$ begin
  assert (select not invited_me and not earned from public.invite_rewards()), 'une séance vide ne compte pas';
  -- Alice a un ancien compte : entrer un code la rend amie, sans récompense.
  perform public.accept_invite((select code from codes where k = 'carole'));
  assert public.is_friend('cccccccc-0000-4000-8000-000000000003'), 'amie quand même';
  assert (select count(*) from public.invite_rewards()) = 1, 'ancien compte sans récompense';
end $$;
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
insert into public.workouts (id, local_date, duration_sec, volume_kg, xp, data) values (gen_random_uuid(), current_date, 3600, 900, 80, '{}');
do $$ begin assert (select earned from public.invite_rewards()), 'Bob a gagné'; end $$;
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
do $$ begin assert (select earned from public.invite_rewards()), 'Alice a gagné'; end $$;

-- Invitation croisée entre deux nouveaux
reset role;
delete from public.invite_uses;
set local role authenticated;
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select public.accept_invite((select code from codes where k = 'carole'));
select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
select public.accept_invite((select code from codes where k = 'bob'));
do $$ begin assert (select count(*) from public.invite_rewards()) = 1, 'pas de double gain'; end $$;

-- Dix invités récompensés au plus
reset role;
insert into auth.users (id) select ('dddddddd-0000-4000-8000-0000000000' || n)::uuid from generate_series(10, 21) n;
insert into public.invite_uses (guest_id, host_id)
  select ('dddddddd-0000-4000-8000-0000000000' || n)::uuid, 'aaaaaaaa-0000-4000-8000-000000000001' from generate_series(10, 21) n;
set local role authenticated;
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
do $$ begin assert (select count(*) from public.invite_rewards()) = 10, 'plafond'; end $$;
set local role anon;
select set_config('request.jwt.claims', '', true);
do $$ begin assert pg_temp.failure('select * from public.invite_rewards()') like 'permission denied%', 'anonyme'; end $$;
rollback;
\echo 'Récompenses des invitations : tous les tests passent'
