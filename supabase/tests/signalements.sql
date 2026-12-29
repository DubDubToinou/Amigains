-- Tests du masquage après un signalement. Alice publie, Bob signale, Carole regarde.
\set ON_ERROR_STOP on
begin;
insert into auth.users (id) values
  ('aaaaaaaa-0000-4000-8000-000000000001'), ('bbbbbbbb-0000-4000-8000-000000000002'), ('cccccccc-0000-4000-8000-000000000003');
create function pg_temp.login(u text) returns void language sql as
  $$ select set_config('request.jwt.claims', json_build_object('sub', u)::text, true) $$;

set local role authenticated;
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
insert into storage.objects (bucket_id, name) values ('photos', 'aaaaaaaa-0000-4000-8000-000000000001/11111111-0000-4000-8000-000000000001.jpg');
insert into public.posts (id, photo) values ('10000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001/11111111-0000-4000-8000-000000000001.jpg');
insert into public.posts (id, body) values ('10000000-0000-4000-8000-000000000002', 'Sans souci');
insert into public.comments (id, post_id, body) values ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 'Salut');

select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
insert into public.reports (target_type, target_id, reason) values
  ('post', '10000000-0000-4000-8000-000000000001', 'Nudité ou contenu sexuel'), ('comment', '20000000-0000-4000-8000-000000000001', 'Spam');

select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
do $$ begin
  assert (select count(*) from public.posts) = 1, 'publication signalée masquée pour tous';
  assert (select count(*) from storage.objects) = 0, 'sa photo aussi';
  assert (select count(*) from public.comments) = 0, 'commentaire signalé masqué pour tous';
end $$;
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
do $$ begin
  assert (select hidden from public.posts where photo is not null), 'l''auteur la voit, marquée masquée';
  begin
    update public.posts set hidden = false;
    assert false, 'l''auteur ne peut pas la remettre';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Ce que fait la fonction serveur pour écrire l'e-mail.
reset role;
set local role service_role;
do $$ declare n int; begin
  update public.reports set mailed_at = now() where mailed_at is null;
  get diagnostics n = row_count;
  assert n = 2, 'deux signalements à envoyer';
  assert (select count(*) from public.posts p join public.profiles a on a.id = p.author_id where p.hidden) = 1, 'publication et auteur lisibles';
  assert (select count(*) from public.comments where hidden) = 1, 'commentaire lisible';
end $$;

-- L'équipe la remet en ligne depuis Supabase.
reset role;
update public.posts set hidden = false;
set local role authenticated;
select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
do $$ begin assert (select count(*) from public.posts) = 2, 'remise en ligne'; end $$;
rollback;
\echo 'Signalements : tous les tests passent'
