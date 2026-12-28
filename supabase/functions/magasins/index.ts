// Dit à amigains.com sur quels magasins l'application est publiée, pour n'afficher que les boutons utiles.
// Ne lit que des pages publiques. La clé attendue est la clé publique du projet, celle de l'application.
import { APP_ID, appStoreLookup, playPage, readAppStore, readPlay } from './stores.ts';

const ORIGINS = ['https://amigains.com', 'https://www.amigains.com'];
const TEN_MINUTES = 600_000;

const KEYS: string[] = Object.values(JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}'));

type Stores = { ios: string | null; android: string | null };
let known: Stores = { ios: null, android: null };
let checkedAt = 0;

const get = (url: string) => fetch(url, { signal: AbortSignal.timeout(8000) });

/** Si un magasin ne répond pas, on garde la dernière réponse connue. */
async function keep(previous: string | null, read: () => Promise<string | null>) {
  try {
    return await read();
  } catch (e) {
    console.error('Magasin illisible', e instanceof Error ? e.message : e);
    return previous;
  }
}

async function check(): Promise<Stores> {
  if (Date.now() - checkedAt < TEN_MINUTES) return known;
  const [ios, android] = await Promise.all([
    keep(known.ios, async () => readAppStore(await (await get(appStoreLookup(APP_ID))).json())),
    keep(known.android, async () => {
      const page = await get(playPage(APP_ID));
      await page.body?.cancel();
      return readPlay(page.status, APP_ID);
    }),
  ]);
  known = { ios, android };
  checkedAt = Date.now();
  return known;
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin') ?? '';
  const headers = {
    'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0],
    'Access-Control-Allow-Headers': 'apikey',
    'Access-Control-Allow-Methods': 'GET',
    Vary: 'Origin',
  };
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method !== 'GET') return new Response(null, { status: 405, headers });
  if (!KEYS.includes(req.headers.get('apikey') ?? '')) return new Response(null, { status: 401, headers });
  return Response.json(await check(), { headers: { ...headers, 'Cache-Control': 'max-age=600' } });
});
