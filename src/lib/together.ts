import { localized } from '@/i18n';

import { fetchFriends, ok, type Person } from './community';
import { addDays, dayKey, daysBetween } from './format';
import { newId } from './id';
import { db } from './supabase';
import type { Routine } from './types';
import { weekStart } from './workout';

const PERSON = 'id, username, display_name';
const run = async (q: PromiseLike<{ error: { message: string } | null }>) => {
  const { error } = await q;
  if (error) throw error;
};

/** Amis réciproques. */
export async function fetchFriendList(me: string): Promise<Person[]> {
  const today = dayKey(Date.now());
  return (await fetchFriends(today, today)).filter((f) => f.user_id !== me).map((f) => ({ ...f, id: f.user_id }));
}

// ---------------------------------------------------------------- Encouragements

export type CheerKind = 'allez' | 'bravo' | 'ensemble' | 'encore';
export const CHEERS: { value: CheerKind; label: string }[] = localized([
  { value: 'allez', label: 'Allez !' }, { value: 'bravo', label: 'Bien joué' }, { value: 'encore', label: 'Encore une' },
  { value: 'ensemble', label: 'On y va ensemble ?' },
], ['label']);
export const cheerText = (k: CheerKind) => CHEERS.find((c) => c.value === k)?.label ?? '';
export type Cheer = { id: string; message: CheerKind; created_at: string; from: Person };

export const sendCheer = (to_id: string, message: CheerKind) => run(db().from('cheers').insert({ to_id, message }));
export const fetchCheers = async (me: string) =>
  ok(
    await db().from('cheers').select(`id, message, created_at, from:profiles!cheers_from_id_fkey(${PERSON})`)
      .eq('to_id', me).gte('created_at', new Date(Date.now() - 7 * 86400000).toISOString())
      .order('created_at', { ascending: false }).limit(10),
  ) as unknown as Cheer[];

// ---------------------------------------------------------------- Cordée

export type RopeMember = { joined: boolean; goal: string; progress: number; updated_at: string; person: Person };
export type Rope = { id: string; name: string; members: RopeMember[]; joined: boolean };

/** Ma cordée d'abord, puis les invitations. */
export async function fetchRopes(me: string): Promise<Rope[]> {
  const rows = ok(
    await db().from('ropes').select(
      `id, name, rope_members(joined, goal, progress, updated_at, person:profiles!rope_members_user_id_fkey(${PERSON}))`,
    ).order('created_at'),
  ) as unknown as { id: string; name: string; rope_members: (Omit<RopeMember, 'person'> & { person: Person | null })[] }[];
  return rows.map((r) => {
    const members = r.rope_members.flatMap((m) => (m.person ? [{ ...m, person: m.person }] : []));
    return { id: r.id, name: r.name, members, joined: members.some((m) => m.person.id === me && m.joined) };
  }).sort((a, b) => Number(b.joined) - Number(a.joined));
}
export const createRope = async (name: string, goal: string) =>
  ok(await db().rpc('create_rope', { name: name.trim(), goal: goal.trim() })) as string;
export const inviteToRope = (rope: string, friend: string) => run(db().rpc('invite_to_rope', { rope, friend }));
export const joinRope = (rope: string, goal: string) => run(db().rpc('join_rope', { rope, goal: goal.trim() }));
export const leaveRope = (rope: string, me: string) => run(db().from('rope_members').delete().eq('rope_id', rope).eq('user_id', me));
export const updateRope = (me: string, patch: { goal?: string; progress?: number }) =>
  run(db().from('rope_members').update({ ...patch, updated_at: new Date().toISOString() }).eq('user_id', me).eq('joined', true));

/** Hauteur du groupe : la moyenne des progrès, pour qu'un débutant pèse autant qu'un champion. */
export function climb(members: RopeMember[]) {
  const on = members.filter((m) => m.joined);
  const pct = on.length ? Math.round(on.reduce((n, m) => n + m.progress, 0) / on.length) : 0;
  return { pct, camp: Math.floor(pct / 20) };
}

// ---------------------------------------------------------------- Duels

export type Duel = {
  id: string; exercise_id: string; days: number; status: 'pending' | 'active' | 'declined'; starts_on: string | null;
  challenger: Person; opponent: Person;
};
export type DuelScore = { user_id: string; percent: number; ready: boolean };
const DUEL = `id, exercise_id, days, status, starts_on, challenger:profiles!duels_challenger_id_fkey(${PERSON}), opponent:profiles!duels_opponent_id_fkey(${PERSON})`;

export const fetchDuels = async () =>
  ok(await db().from('duels').select(DUEL).order('created_at', { ascending: false }).limit(20)) as unknown as Duel[];
export async function fetchDuel(id: string) {
  const [duel, scores] = await Promise.all([
    db().from('duels').select(DUEL).eq('id', id).maybeSingle(), db().rpc('duel_scores', { duel: id }),
  ]);
  if (duel.error) throw duel.error;
  return { duel: duel.data as unknown as Duel | null, scores: ok(scores) as DuelScore[] };
}
export const createDuel = async (opponent_id: string, exercise_id: string, days: number) =>
  run(db().from('duels').insert({ opponent_id, exercise_id, days }));
export const answerDuel = (duel: string, accept: boolean) => run(db().rpc('answer_duel', { duel, accept }));
export const deleteDuel = (id: string) => run(db().from('duels').delete().eq('id', id));
export const duelEnd = (d: Duel) => (d.starts_on ? addDays(d.starts_on, d.days - 1) : null);
/** Jours restants, 0 le dernier jour, négatif une fois fini. */
export const duelLeft = (d: Duel, today: string) => daysBetween(today, duelEnd(d) ?? today);

// ---------------------------------------------------------------- Séance à deux

export type LiveState = {
  user_id: string; exercise_id: string; last_set: string; sets_done: number; sets_total: number;
  message: CheerKind | null; message_at: string | null; updated_at: string;
};
export type Live = {
  now: string; status: 'invited' | 'open' | 'ended'; rest_ends_at: string | null; rest_sec: number | null; states: LiveState[];
};
export type LiveSession = { id: string; status: Live['status']; created_at: string; host: Person; guest: Person };

export const fetchLives = async () =>
  ok(
    await db().from('live_sessions')
      .select(`id, status, created_at, host:profiles!live_sessions_host_id_fkey(${PERSON}), guest:profiles!live_sessions_guest_id_fkey(${PERSON})`)
      .neq('status', 'ended').gte('created_at', new Date(Date.now() - 6 * 3600000).toISOString())
      .order('created_at', { ascending: false }).limit(5),
  ) as unknown as LiveSession[];
export const createLive = async (guest_id: string) =>
  (ok(await db().from('live_sessions').insert({ guest_id }).select('id').single()) as { id: string }).id;
export const syncLive = async (
  session: string, s: Pick<LiveState, 'exercise_id' | 'last_set' | 'sets_done' | 'sets_total'>, message: CheerKind | null,
) =>
  ok(await db().rpc('live_sync', {
    session, exercise: s.exercise_id, last_set: s.last_set, sets_done: s.sets_done, sets_total: s.sets_total, message,
  })) as Live;
export const restTogether = (session: string, seconds: number) => run(db().rpc('live_rest', { session, seconds }));
export const endLive = (id: string) => run(db().from('live_sessions').update({ status: 'ended' }).eq('id', id));

// ---------------------------------------------------------------- Relais

export type RelayItem = Routine['exercises'][number];
export type Leg = {
  id: string; status: 'offered' | 'running' | 'done' | 'declined'; started_on: string | null; created_at: string;
  runner: Person | null; passer: Person | null;
};
export type Relay = { id: string; title: string; weeks: number; program: RelayItem[]; legs: Leg[] };
export type Advice = { id: string; week: number; author_id: string; author: string; body: string | null };

const RELAY = `id, title, weeks, program, relay_legs(id, status, started_on, created_at, runner:profiles!relay_legs_runner_id_fkey(${PERSON}), passer:profiles!relay_legs_passed_by_fkey(${PERSON}))`;
type RelayRow = Omit<Relay, 'legs' | 'program'> & { program: unknown; relay_legs: Leg[] };
const asRelay = ({ relay_legs, program, ...r }: RelayRow): Relay => ({
  ...r, program: readProgram(program), legs: [...relay_legs].sort((a, b) => a.created_at.localeCompare(b.created_at)),
});

/** Le programme vient d'un autre téléphone : on ne garde que des valeurs utilisables. */
export function readProgram(raw: unknown): RelayItem[] {
  if (!Array.isArray(raw)) return [];
  const int = (v: unknown, min: number, max: number, or: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : or;
  return raw.slice(0, 15).flatMap((x: Record<string, unknown> | null) =>
    x && typeof x.exerciseId === 'string'
      ? [{ id: newId(), exerciseId: x.exerciseId, sets: int(x.sets, 1, 10, 3), reps: int(x.reps, 1, 50, 10), restSec: int(x.restSec, 0, 600, 90) }]
      : [],
  );
}
export const fetchRelays = async () =>
  (ok(await db().from('relays').select(RELAY).order('created_at', { ascending: false }).limit(30)) as unknown as RelayRow[]).map(asRelay);
export async function fetchRelay(id: string) {
  const [relay, advice] = await Promise.all([
    db().from('relays').select(RELAY).eq('id', id).maybeSingle(), db().rpc('relay_advice', { relay: id }),
  ]);
  if (relay.error) throw relay.error;
  return { relay: relay.data ? asRelay(relay.data as unknown as RelayRow) : null, advice: ok(advice) as Advice[] };
}
export const createRelay = async (title: string, weeks: number, items: RelayItem[]) =>
  ok(await db().rpc('create_relay', {
    title: title.trim(), weeks, program: items.slice(0, 15).map(({ exerciseId, sets, reps, restSec }) => ({ exerciseId, sets, reps, restSec })),
  })) as string;
export const answerRelay = (relay: string, accept: boolean) => run(db().rpc('answer_relay', { relay, accept }));
export const passRelay = (relay: string, friend: string, week: number, body: string) =>
  run(db().rpc('pass_relay', { relay, friend, week, body: body.trim() }));
export const relayWeek = (leg: Leg, today: string) => (leg.started_on ? Math.floor(daysBetween(leg.started_on, today) / 7) + 1 : 0);

// ---------------------------------------------------------------- Salle

export type Gym = { id: string; name: string; city: string };
export type GymRequest = { id: string; note: string; created_at: string; expires_at: string; author: Person; helper: Person | null };

export async function fetchMyGym(me: string) {
  const mine = await db().from('gym_members').select('gym:gyms(id, name, city)').eq('user_id', me).maybeSingle();
  if (mine.error) throw mine.error;
  const gym = (mine.data as unknown as { gym: Gym } | null)?.gym ?? null;
  if (!gym) return { gym: null, people: [], requests: [] };
  const [people, requests] = await Promise.all([
    db().from('gym_members').select(`person:profiles!gym_members_user_id_fkey(${PERSON})`).eq('gym_id', gym.id).neq('user_id', me).limit(100),
    db().from('gym_requests')
      .select(`id, note, created_at, expires_at, author:profiles!gym_requests_author_id_fkey(${PERSON}), helper:profiles!gym_requests_helper_id_fkey(${PERSON})`)
      .eq('gym_id', gym.id).gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }),
  ]);
  return {
    gym,
    people: (ok(people) as unknown as { person: Person | null }[]).flatMap((x) => x.person ?? []),
    requests: (ok(requests) as unknown as GymRequest[]).filter((r) => r.author),
  };
}
export async function searchGyms(text: string): Promise<Gym[]> {
  const q = text.trim().replace(/[%*,()"\\.:]/g, ' ').trim();
  if (q.length < 2) return [];
  return ok(await db().from('gyms').select('id, name, city').or(`name.ilike."%${q}%",city.ilike."%${q}%"`).order('name').limit(15)) as Gym[];
}
export const createGym = async (name: string, city: string) =>
  (ok(await db().from('gyms').insert({ name: name.trim(), city: city.trim() }).select('id').single()) as { id: string }).id;
export async function joinGym(gym_id: string, me: string) {
  await leaveGym(me);
  await run(db().from('gym_members').insert({ gym_id }));
}
export const leaveGym = (me: string) => run(db().from('gym_members').delete().eq('user_id', me));
export const askHelp = (gym_id: string, note: string) => run(db().from('gym_requests').insert({ gym_id, note: note.trim() }));
export const giveHelp = (request: string) => run(db().rpc('help_request', { request }));
export const cancelHelp = (id: string) => run(db().from('gym_requests').delete().eq('id', id));

// ---------------------------------------------------------------- Cercle

export type CircleMessage = { id: string; kind: 'answer' | 'win'; week: string; body: string; created_at: string; author: Person };

export async function fetchCircle(me: string) {
  const mine = await db().from('circle_members').select('circle:circles(id, theme)').eq('user_id', me).maybeSingle();
  if (mine.error) throw mine.error;
  const circle = (mine.data as unknown as { circle: { id: string; theme: string } } | null)?.circle ?? null;
  if (!circle) return { circle: null, people: [], messages: [] };
  const [people, messages] = await Promise.all([
    db().from('circle_members').select(`person:profiles!circle_members_user_id_fkey(${PERSON})`).eq('circle_id', circle.id),
    db().from('circle_messages').select(`id, kind, week, body, created_at, author:profiles!circle_messages_author_id_fkey(${PERSON})`)
      .eq('circle_id', circle.id).order('created_at', { ascending: false }).limit(60),
  ]);
  return {
    circle,
    people: (ok(people) as unknown as { person: Person | null }[]).flatMap((x) => x.person ?? []),
    messages: (ok(messages) as unknown as CircleMessage[]).filter((m) => m.author),
  };
}
export const joinCircle = (theme: string) => run(db().rpc('join_circle', { theme }));
export const leaveCircle = (me: string) => run(db().from('circle_members').delete().eq('user_id', me));
export const writeCircle = (circle_id: string, kind: CircleMessage['kind'], body: string) =>
  run(db().from('circle_messages').insert({ circle_id, kind, body: body.trim(), week: dayKey(weekStart(Date.now())) }));
export const deleteCircleMessage = (id: string) => run(db().from('circle_messages').delete().eq('id', id));

const QUESTIONS = localized([
  'Qu’est-ce qui t’a fait venir cette semaine ?', 'Quel exercice évites-tu, et pourquoi ?', 'Ton meilleur souvenir à l’entraînement ?',
  'Qu’est-ce qui te fait rater une séance ?', 'De quoi es-tu fier ce mois-ci ?', 'Le conseil que tu aurais aimé avoir au début ?',
  'Que manges-tu avant de t’entraîner ?', 'Seul ou accompagné ?', 'Quelle est ta musique de séance ?',
  'Comment récupères-tu après une grosse séance ?', 'Quel petit progrès les autres ne voient pas ?', 'Que dirais-tu à quelqu’un qui commence ?',
]);
/** La même question pour tout le monde, une par semaine. */
export const weekQuestion = (monday: string) =>
  QUESTIONS[Math.abs(Math.round(daysBetween('2026-01-05', monday) / 7)) % QUESTIONS.length];
