import type { RecordItem } from './workout';
import { db } from './supabase';

export type Person = { id: string; username: string; display_name: string };
export type Profile = Person & { bio: string; instagram: string | null; created_at: string };

export type SharedWorkout = {
  title: string; durationSec: number; volumeKg: number; sets: number;
  exercises: { name: string; sets: number; best: string }[];
  records?: RecordItem[];
};

export type Post = {
  id: string; body: string; workout: SharedWorkout | null; created_at: string;
  author: Person; likes: number; comments: number; liked: boolean;
};
export type Comment = { id: string; body: string; created_at: string; author: Person };

export type Metric = 'sessions' | 'volume' | 'minutes';
export type Challenge = {
  id: string; creator_id: string | null; title: string; metric: Metric; target: number;
  starts_on: string; ends_on: string; members: number; joined: boolean;
};
export type Rank = { user_id: string; username: string; display_name: string; score: number };
export type FriendRank = { user_id: string; username: string; display_name: string; xp: number; sessions: number };

const PERSON = 'id, username, display_name';

function ok<T>(r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error) throw r.error;
  return r.data as NonNullable<T>;
}

/** Message lisible pour une erreur du serveur ou du réseau. */
export function errorText(e: unknown): string {
  const { message = '', code = '' } = (e ?? {}) as { message?: string; code?: string };
  if (message.includes('contenu_refuse')) return 'Ce texte contient un mot refusé. Modifie-le puis réessaie.';
  if (code === '23505') return 'Déjà fait, ou ce nom est déjà pris.';
  if (code === '23514') return 'Une des valeurs saisies n’est pas acceptée.';
  if (/network|fetch/i.test(message)) return 'Pas de connexion. Vérifie ton réseau puis réessaie.';
  if (/expired|invalid.*(otp|token)/i.test(message)) return 'Ce code est incorrect ou a expiré. Demandes-en un nouveau.';
  return 'Une erreur est survenue. Réessaie dans un instant.';
}

const POST = `id, body, workout, created_at, author:profiles!posts_author_id_fkey(${PERSON}), likes(count), comments(count)`;
type Row = Omit<Post, 'likes' | 'comments' | 'liked'> & { likes: { count: number }[]; comments: { count: number }[] };

async function withLikes(rows: Row[], me: string): Promise<Post[]> {
  if (!rows.length) return [];
  const mine = ok(
    await db().from('likes').select('post_id').eq('user_id', me).in('post_id', rows.map((r) => r.id)),
  ) as { post_id: string }[];
  const liked = new Set(mine.map((l) => l.post_id));
  return rows.map((r) => ({
    ...r, likes: r.likes[0]?.count ?? 0, comments: r.comments[0]?.count ?? 0, liked: liked.has(r.id),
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

export const createPost = async (body: string, workout: SharedWorkout | null) =>
  ok(await db().from('posts').insert({ body: body.trim(), workout }).select('id').single());
export const deletePost = async (id: string) => ok(await db().from('posts').delete().eq('id', id).select('id'));

export const setLike = async (postId: string, me: string, liked: boolean) => {
  const { error } = liked
    ? await db().from('likes').insert({ post_id: postId })
    : await db().from('likes').delete().eq('post_id', postId).eq('user_id', me);
  if (error && error.code !== '23505') throw error;
};

export const fetchComments = async (postId: string) =>
  ok(
    await db()
      .from('comments')
      .select(`id, body, created_at, author:profiles!comments_author_id_fkey(${PERSON})`)
      .eq('post_id', postId)
      .order('created_at')
      .limit(200),
  ) as unknown as Comment[];
export const addComment = async (postId: string, body: string) =>
  ok(await db().from('comments').insert({ post_id: postId, body: body.trim() }).select('id').single());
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

export type ReportTarget = 'post' | 'comment' | 'profile' | 'challenge';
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
