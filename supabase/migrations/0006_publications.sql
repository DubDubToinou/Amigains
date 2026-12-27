-- Amigains : plusieurs photos par publication, réponses aux commentaires et j'aime sur les commentaires.

-- Vrai si chaque photo est rangée dans le dossier de son auteur, trois au plus (quatre avec `photo`).
create function public.valid_photos(paths text[], author uuid) returns boolean
language sql immutable set search_path = '' as $$
  select cardinality(paths) <= 3 and coalesce(bool_and(
    p ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' and split_part(p, '/', 1) = author::text), true)
  from unnest(paths) p;
$$;
revoke execute on function public.valid_photos(text[], uuid) from public, anon;
grant execute on function public.valid_photos(text[], uuid) to authenticated;

-- La première photo reste dans `photo` : les versions déjà installées continuent de l'afficher.
alter table public.posts
  add column more_photos text[] not null default '{}',
  add constraint posts_more_photos check (array_position(more_photos, null) is null and public.valid_photos(more_photos, author_id)),
  add constraint posts_first_photo check (photo is not null or cardinality(more_photos) = 0);
create index on public.posts (photo);
create index on public.posts using gin (more_photos);

drop policy "voir une photo" on storage.objects;
create policy "voir une photo" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (split_part(name, '/', 1) = (select auth.uid())::text
    or exists (select 1 from public.posts p where p.photo = name or p.more_photos @> array[name])));

-- ------------------------------------------------------------------ Réponses

-- La clé composée garantit qu'une réponse reste sous la même publication que son commentaire.
alter table public.comments
  add constraint comments_id_post unique (id, post_id),
  add column parent_id uuid,
  add constraint comments_parent foreign key (parent_id, post_id) references public.comments (id, post_id) on delete cascade;
create index on public.comments (parent_id);

-- Un seul niveau, et la sous-requête passe par la RLS : impossible de répondre à une personne qui m'a bloqué.
drop policy "commenter" on public.comments;
create policy "commenter" on public.comments for insert to authenticated
  with check (author_id = (select auth.uid())
    and exists (select 1 from public.posts p where p.id = post_id)
    and (parent_id is null or exists (select 1 from public.comments c where c.id = comments.parent_id and c.parent_id is null)));

-- ------------------------------------------------------------------ J'aime sur un commentaire

create table public.comment_likes (
  comment_id uuid not null references public.comments (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);
create index on public.comment_likes (user_id);

alter table public.comment_likes enable row level security;
revoke all on public.comment_likes from anon, authenticated;
grant select, insert, delete on public.comment_likes to authenticated;

create policy "voir les j'aime d'un commentaire" on public.comment_likes for select to authenticated
  using (not public.is_blocked(user_id));
create policy "aimer un commentaire" on public.comment_likes for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.comments c where c.id = comment_id));
create policy "ne plus aimer un commentaire" on public.comment_likes for delete to authenticated
  using (user_id = (select auth.uid()));
