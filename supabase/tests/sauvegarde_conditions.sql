-- Tests de la sauvegarde du compte et des conditions. Alice écrit, Bob ne voit rien.
\set ON_ERROR_STOP on
begin;
insert into auth.users (id) values
  ('aaaaaaaa-0000-4000-8000-000000000001'),
  ('bbbbbbbb-0000-4000-8000-000000000002');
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
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
insert into public.backups (version, data) values (1, '{"purchases": []}');
insert into public.terms_acceptances (version) values ('2026-12-29');
insert into public.terms_acceptances (version) values ('2026-12-29') on conflict (user_id, version) do nothing;
do $$
declare n int;
begin
  update public.backups set version = 2, data = '{"purchases": [1]}' where version = 1;
  get diagnostics n = row_count; assert n = 1, 'sauvegarde modifiée';
  update public.backups set version = 2, data = '{}' where version = 1;
  get diagnostics n = row_count; assert n = 0, 'un téléphone en retard n''écrase rien';
  insert into public.backups (version, data) values (1, '{}') on conflict (user_id) do nothing;
  get diagnostics n = row_count; assert n = 0, 'premier envoi en double sans effet';
  assert pg_temp.refused($q$update public.backups set data = '[]'$q$), 'forme vérifiée';
  assert pg_temp.refused($q$update public.backups set data = jsonb_build_object('x', repeat('a', 2000001))$q$), 'taille limitée';
  assert pg_temp.refused($q$delete from public.backups$q$), 'pas de suppression directe';
  assert (select accepted_at from public.terms_acceptances) = now(), 'heure du serveur';
  assert pg_temp.refused($q$insert into public.terms_acceptances (version, accepted_at) values ('2027-01-01', '2020-01-01')$q$), 'heure non choisie';
  assert pg_temp.refused($q$insert into public.terms_acceptances (version) values ('hier')$q$), 'version vérifiée';
  assert pg_temp.refused($q$update public.terms_acceptances set version = '2027-01-01'$q$), 'accord non modifiable';
  assert pg_temp.refused($q$delete from public.terms_acceptances$q$), 'accord non effaçable';
end $$;

select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
do $$
declare n int;
begin
  assert (select count(*) from public.backups) = 0, 'sauvegarde privée';
  assert (select count(*) from public.terms_acceptances) = 0, 'accord privé';
  update public.backups set version = 9; get diagnostics n = row_count; assert n = 0, 'sauvegarde d''une autre';
  assert pg_temp.refused($q$insert into public.backups (user_id, version, data) values ('aaaaaaaa-0000-4000-8000-000000000001', 1, '{}')$q$), 'usurpation';
end $$;
reset role;

delete from auth.users where id = 'aaaaaaaa-0000-4000-8000-000000000001';
do $$ begin
  assert (select count(*) from public.backups) + (select count(*) from public.terms_acceptances) = 0, 'effacées avec le compte';
end $$;
set local role anon;
do $$ begin
  assert pg_temp.refused('select * from public.backups') and pg_temp.refused('select * from public.terms_acceptances'), 'illisibles sans compte';
end $$;
rollback;
