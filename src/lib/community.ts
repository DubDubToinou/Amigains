import { tr } from '@/i18n';

import type { RecordItem } from './workout';
import { newId } from './id';
import { db } from './supabase';

export type Person = { id: string; username: string; display_name: string };
export type Profile = Person & { bio: string; instagram: string | null; created_at: string };

export type SharedWorkout = {
  title: string; durationSec: number; volumeKg: number; sets: number;
  exercises: { name: string; sets: number; best: string }[];
  records?: RecordItem[];
};

export type Post = {
  id: string; body: string; workout: SharedWorkout | null; created_at: string; audience: 'all' | 'friends';
  /** Chemins des photos en ligne : la première, puis les suivantes. */
  photo: string | null; more_photos: string[];
  /** Photos affichables. L'adresse est temporaire, valable une heure. */
  photos: { path: string; url: string }[];
  author: Person; likes: number; comments: number; liked: boolean;
  /** Masquée après un signalement : seul son auteur la reçoit encore. */
  hidden: boolean;
};
export type Comment = {
  id: string; parent_id: string | null; body: string; gold: boolean; created_at: string; author: Person; likes: number; liked: boolean;
  hidden: boolean;
};

export type Metric = 'sessions' | 'volume' | 'minutes';
export type Challenge = {
  id: string; creator_id: string | null; title: string; metric: Metric; target: number;
  starts_on: string; ends_on: string; members: number; joined: boolean;
};
export type Rank = { user_id: string; username: string; display_name: string; score: number };
export type FriendRank = { user_id: string; username: string; display_name: string; xp: number; sessions: number };

const PERSON = 'id, username, display_name';

/** Vrai tant que la personne porte le nom d'utilisateur donné à la création du compte (voir `create_profile`). */
export const hasDefaultName = (p: Person) => /^athlete_[0-9a-f]{12}$/.test(p.username);

/** Met un nom saisi librement au format accepté : « @Zoé Martin » devient « zoe_martin ». */
export const cleanUsername = (text: string) =>
  text.trim().replace(/^@/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\s.-]+/g, '_');

export function ok<T>(r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error) throw r.error;
  return r.data as NonNullable<T>;
}

/** Message lisible pour une erreur du serveur ou du réseau. */
export function errorText(e: unknown): string {
  const { message = '', code = '' } = (e ?? {}) as { message?: string; code?: string };
  if (message.includes('contenu_refuse')) return tr('Ce texte contient un mot refusé. Modifie-le puis réessaie.');
  if (message.includes('complet')) return tr('Le groupe est complet : cinq personnes au plus.');
  if (message.includes('code_inconnu')) return tr('Ce code n’existe pas ou ne marche plus. Vérifie-le avec ton ami.');
  if (message.includes('code_personnel')) return tr('C’est ton propre code : partage-le avec un ami.');
  if (message.includes('profiles_username_key')) return tr('Ce nom d’utilisateur est déjà pris. Choisis-en un autre.');
  if (code === '42501') return tr('Cette action n’est plus possible. Reviens en arrière et réessaie.');
  if (code === '23505') return tr('Déjà fait, ou ce nom est déjà pris.');
  if (code === '23514') return tr('Une des valeurs saisies n’est pas acceptée.');
  if (/network|fetch/i.test(message)) return tr('Pas de connexion. Vérifie ton réseau puis réessaie.');
  if (/expired|invalid.*(otp|token)/i.test(message)) return tr('Ce code est incorrect ou a expiré. Demandes-en un nouveau.');
  return tr('Une erreur est survenue. Réessaie dans un instant.');
}

const POST = `id, body, workout, audience, photo, more_photos, hidden, created_at, author:profiles!posts_author_id_fkey(${PERSON}), likes(count), comments(count)`;
type Row = Omit<Post, 'likes' | 'comments' | 'liked' | 'photos'> & { likes: { count: number }[]; comments: { count: number }[] };

const photoPaths = (p: Pick<Post, 'photo' | 'more_photos'>) => [...(p.photo ? [p.photo] : []), ...p.more_photos];

async function withLikes(rows: Row[], me: string): Promise<Post[]> {
  if (!rows.length) return [];
  const mine = ok(
    await db().from('likes').select('post_id').eq('user_id', me).in('post_id', rows.map((r) => r.id)),
  ) as { post_id: string }[];
  const liked = new Set(mine.map((l) => l.post_id));
  const paths = rows.flatMap(photoPaths);
  const urls = new Map<string, string>();
  if (paths.length) {
    // Sans adresse, la publication s'affiche quand même, sans sa photo.
    const { data } = await db().storage.from('photos').createSignedUrls(paths, 3600);
    for (const x of data ?? []) if (x.path && x.signedUrl) urls.set(x.path, x.signedUrl);
  }
  return rows.map((r) => ({
    ...r, photos: photoPaths(r).map((path) => ({ path, url: urls.get(path) ?? '' })).filter((p) => p.url),
    likes: r.likes[0]?.count ?? 0, comments: r.comments[0]?.count ?? 0, liked: liked.has(r.id),
  }));
}

export const PAGE = 20;

export async function fetchFeed(
  me: string,
  opts: { scope?: 'all' | 'following'; author?: string; before?: string },
): Promise<Post[]> {
  let q = db().from('posts').select(POST).order('created_at', { ascending: false }).limit(PAGE);
  if (opts.before) q = q.lt('created_at', opts.before);
  if (opts.author) q = q.eq('author_id', opts.author);
  if (opts.scope === 'following') {
    const f = ok(await db().from('follows').select('followed_id').eq('follower_id', me)) as { followed_id: string }[];
    q = q.in('author_id', [me, ...f.map((x) => x.followed_id)]);
  }
  return withLikes(ok(await q) as unknown as Row[], me);
}

export async function fetchPost(id: string, me: string): Promise<Post | null> {
  const rows = ok(await db().from('posts').select(POST).eq('id', id)) as unknown as Row[];
  return (await withLikes(rows, me))[0] ?? null;
}

export type Audience = Post['audience'];
export async function createPost(
  me: string, p: { body: string; workout: SharedWorkout | null; photoUris: string[]; audience: Audience },
) {
  const sent: string[] = [];
  try {
    for (const uri of p.photoUris) {
      const path = `${me}/${newId()}.jpg`;
      const bytes = await (await fetch(uri)).arrayBuffer();
      const { error } = await db().storage.from('photos').upload(path, bytes, { contentType: 'image/jpeg' });
      if (error) throw error;
      sent.push(path);
    }
    const [photo = null, ...more_photos] = sent;
    return ok(await db().from('posts').insert({ body: p.body.trim(), workout: p.workout, audience: p.audience, photo, more_photos }).select('id').single());
  } catch (e) {
    if (sent.length) await db().storage.from('photos').remove(sent); // Pas de photo orpheline en ligne.
    throw e;
  }
}
export async function deletePost(p: Pick<Post, 'id' | 'photo' | 'more_photos'>) {
  const paths = photoPaths(p);
  if (paths.length) {
    const { error } = await db().storage.from('photos').remove(paths);
    if (error) throw error;
  }
  return ok(await db().from('posts').delete().eq('id', p.id).select('id'));
}
/** Efface toutes mes photos en ligne, avant la suppression du compte. */
export async function deleteMyPhotos(me: string) {
  await emptyFolder('photos', me);
  await emptyFolder('portraits', me);
}
async function emptyFolder(bucket: string, me: string) {
  for (;;) {
    const { data, error } = await db().storage.from(bucket).list(me, { limit: 100 });
    if (error) throw error;
    if (!data.length) return;
    const gone = await db().storage.from(bucket).remove(data.map((f) => `${me}/${f.name}`));
    if (gone.error) throw gone.error;
    if (!gone.data?.length) throw new Error('photos');
  }
}

export const setLike = async (postId: string, me: string, liked: boolean) => {
  const { error } = liked
    ? await db().from('likes').insert({ post_id: postId })
    : await db().from('likes').delete().eq('post_id', postId).eq('user_id', me);
  if (error && error.code !== '23505') throw error;
};

/** Personnes qui aiment une publication, les plus récentes d'abord. */
export const fetchLikers = async (postId: string) =>
  (ok(
    await db().from('likes').select(`person:profiles!likes_user_id_fkey(${PERSON})`).eq('post_id', postId)
      .order('created_at', { ascending: false }).limit(100),
  ) as unknown as { person: Person | null }[]).flatMap((l) => l.person ?? []);

type CommentRow = Omit<Comment, 'likes' | 'liked'> & { likes: { count: number }[]; mine: { user_id: string }[] };
export const fetchComments = async (postId: string, me: string): Promise<Comment[]> =>
  (ok(
    await db()
      .from('comments')
      .select(`id, parent_id, body, gold, hidden, created_at, author:profiles!comments_author_id_fkey(${PERSON}), likes:comment_likes(count), mine:comment_likes(user_id)`)
      .eq('post_id', postId)
      .eq('mine.user_id', me)
      .order('gold', { ascending: false })
      .order('created_at')
      .limit(200),
  ) as unknown as CommentRow[]).map(({ mine, likes, ...c }) => ({ ...c, likes: likes[0]?.count ?? 0, liked: mine.length > 0 }));

/** Range les réponses sous leur commentaire. Une réponse dont le commentaire est masqué (blocage) passe au premier niveau. */
export function threads(comments: Comment[]): { comment: Comment; replies: Comment[] }[] {
  const shown = new Set(comments.map((c) => c.id));
  return comments.filter((c) => !c.parent_id || !shown.has(c.parent_id))
    .map((comment) => ({ comment, replies: comments.filter((r) => r.parent_id === comment.id) }));
}
export const addComment = async (postId: string, body: string, extra: { gold?: boolean; parentId?: string | null } = {}) =>
  ok(await db().from('comments').insert({ post_id: postId, body: body.trim(), gold: !!extra.gold, parent_id: extra.parentId ?? null }).select('id').single());
export const setCommentLike = async (commentId: string, me: string, liked: boolean) => {
  const { error } = liked
    ? await db().from('comment_likes').insert({ comment_id: commentId })
    : await db().from('comment_likes').delete().eq('comment_id', commentId).eq('user_id', me);
  if (error && error.code !== '23505') throw error;
};
export const deleteComment = async (id: string) =>
  ok(await db().from('comments').delete().eq('id', id).select('id'));

export async function fetchProfile(id: string, me: string) {
  const count = (column: 'followed_id' | 'follower_id') =>
    db().from('follows').select('*', { count: 'exact', head: true }).eq(column, id);
  const [profile, followers, following, mine, back] = await Promise.all([
    db().from('profiles').select('*').eq('id', id).maybeSingle(),
    count('followed_id'),
    count('follower_id'),
    db().from('follows').select('followed_id').eq('follower_id', me).eq('followed_id', id).maybeSingle(),
    db().from('follows').select('followed_id').eq('follower_id', id).eq('followed_id', me).maybeSingle(),
  ]);
  if (profile.error) throw profile.error;
  if (!profile.data) return null;
  return {
    profile: profile.data as Profile,
    followers: followers.count ?? 0, following: following.count ?? 0,
    followed: !!mine.data, followsMe: !!back.data,
  };
}

export const fetchPerson = async (id: string) =>
  ok(await db().from('profiles').select(PERSON).eq('id', id).single()) as Person;

export const updateProfile = async (
  me: string,
  patch: Pick<Profile, 'username' | 'display_name' | 'bio' | 'instagram'>,
) => ok(await db().from('profiles').update(patch).eq('id', me).select('id').single());

export async function searchPeople(text: string, me: string): Promise<Person[]> {
  // Les caractères propres aux filtres PostgREST sont retirés avant de composer la recherche.
  const q = text.trim().replace(/^@/, '').replace(/[%*,()"\\.:]/g, ' ').trim();
  if (q.length < 2) return [];
  return ok(
    await db()
      .from('profiles')
      .select(PERSON)
      .neq('id', me)
      .or(`username.ilike."%${q}%",display_name.ilike."%${q}%"`)
      .limit(20),
  ) as Person[];
}

export const setFollow = async (id: string, me: string, follow: boolean) => {
  const { error } = follow
    ? await db().from('follows').insert({ followed_id: id })
    : await db().from('follows').delete().eq('follower_id', me).eq('followed_id', id);
  if (error && error.code !== '23505') throw error;
};

export const blockPerson = async (id: string) => {
  const { error } = await db().from('blocks').insert({ blocked_id: id });
  if (error && error.code !== '23505') throw error;
};
export const fetchBlocks = async () =>
  (ok(await db().from('blocks').select('blocked_id, created_at').order('created_at')) as { blocked_id: string }[]).map(
    (b) => b.blocked_id,
  );
export const unblockAll = async (me: string) => {
  const { error } = await db().from('blocks').delete().eq('blocker_id', me);
  if (error) throw error;
};

export type ReportTarget =
  | 'post' | 'comment' | 'profile' | 'challenge' | 'rope' | 'relay_tip' | 'gym' | 'gym_request' | 'circle_message';
export const report = async (target_type: ReportTarget, target_id: string, reason: string) => {
  const { error } = await db().from('reports').insert({ target_type, target_id, reason });
  if (error && error.code !== '23505') throw error;
};

const CHALLENGE = 'id, creator_id, title, metric, target, starts_on, ends_on, challenge_members(count)';
type ChallengeRow = Omit<Challenge, 'members' | 'joined'> & { challenge_members: { count: number }[] };

async function withMembership(rows: ChallengeRow[], me: string): Promise<Challenge[]> {
  const mine = ok(await db().from('challenge_members').select('challenge_id').eq('user_id', me)) as {
    challenge_id: string;
  }[];
  const joined = new Set(mine.map((m) => m.challenge_id));
  return rows.map(({ challenge_members, ...c }) => ({
    ...c, members: challenge_members[0]?.count ?? 0, joined: joined.has(c.id),
  }));
}

/** Défis en cours ou à venir. */
export const fetchChallenges = async (me: string, today: string) =>
  withMembership(
    ok(
      await db().from('challenges').select(CHALLENGE).gte('ends_on', today).order('ends_on').limit(50),
    ) as unknown as ChallengeRow[],
    me,
  );
export async function fetchChallenge(id: string, me: string) {
  const rows = ok(await db().from('challenges').select(CHALLENGE).eq('id', id)) as unknown as ChallengeRow[];
  return (await withMembership(rows, me))[0] ?? null;
}
export const fetchLeaderboard = async (id: string) =>
  ok(await db().rpc('challenge_leaderboard', { challenge: id })) as Rank[];
export const fetchFriends = async (from_date: string, to_date: string) =>
  ok(await db().rpc('friends_leaderboard', { from_date, to_date })) as FriendRank[];

export async function createChallenge(c: Pick<Challenge, 'title' | 'metric' | 'target' | 'starts_on' | 'ends_on'>) {
  const { id } = ok(await db().from('challenges').insert(c).select('id').single()) as { id: string };
  await joinChallenge(id);
  return id;
}
export const joinChallenge = async (id: string) => {
  const { error } = await db().from('challenge_members').insert({ challenge_id: id });
  if (error && error.code !== '23505') throw error;
};
export const leaveChallenge = async (id: string, me: string) => {
  const { error } = await db().from('challenge_members').delete().eq('challenge_id', id).eq('user_id', me);
  if (error) throw error;
};
export const deleteChallenge = async (id: string) =>
  ok(await db().from('challenges').delete().eq('id', id).select('id'));
