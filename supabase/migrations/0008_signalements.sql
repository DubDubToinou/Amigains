-- Amigains : une publication ou un commentaire signalé est masqué pour tout le monde sauf son auteur, et un e-mail part à l'équipe.

alter table public.posts add column hidden boolean not null default false;
alter table public.comments add column hidden boolean not null default false;
-- Vide tant que l'e-mail n'est pas parti.
alter table public.reports add column mailed_at timestamptz;

create function public.handle_report() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.target_type = 'post' then
    update public.posts set hidden = true where id = new.target_id;
  elsif new.target_type = 'comment' then
    update public.comments set hidden = true where id = new.target_id;
  end if;
  -- L'appel part après la validation. Une panne d'envoi n'empêche ni le signalement ni le masquage.
  begin
    perform net.http_post(url := 'https://jdlzgymbhjopmoyproti.supabase.co/functions/v1/signalement');
  exception when others then
    raise warning 'handle_report : %', sqlerrm;
  end;
  return null;
end;
$$;
revoke execute on function public.handle_report() from public, anon, authenticated;
create trigger reports_handle after insert on public.reports for each row execute function public.handle_report();

drop policy "voir les publications" on public.posts;
create policy "voir les publications" on public.posts for select to authenticated
  using (author_id = (select auth.uid())
    or (not hidden and not public.is_blocked(author_id) and (audience = 'all' or public.is_friend(author_id))));
-- `auth.uid()` sans `select` : la règle « commenter » relit déjà cette table, une sous-requête ici ferait échouer Postgres.
drop policy "voir les commentaires" on public.comments;
create policy "voir les commentaires" on public.comments for select to authenticated
  using ((not hidden or author_id = auth.uid()) and not public.is_blocked(author_id));

-- Fournie par Supabase, absente d'un Postgres nu.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then create extension if not exists pg_net; end if;
end $$;
