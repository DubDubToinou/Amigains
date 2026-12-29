// Envoie à contact@amigains.com un e-mail par signalement, appelée par la base (supabase/migrations/0008_signalements.sql).
// Secret : CONTACT_SMTP_PASSWORD, le même que pour `contact`. Aucune clé demandée à l'appelant : la fonction n'accepte aucune donnée,
// ne renvoie rien, et n'envoie que les signalements qui ne l'ont pas encore été.
import { createClient } from 'npm:@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@10.6.6';

import { reportMail, type Content, type Report } from './mail.ts';

const BOX = 'contact@amigains.com';
const WEEK = 7 * 24 * 3600;

const db = createClient(Deno.env.get('SUPABASE_URL')!,
  JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false } });

async function read(r: Report): Promise<Content> {
  if (r.target_type !== 'post' && r.target_type !== 'comment') return null;
  const post = r.target_type === 'post';
  const { data, error } = await db.from(post ? 'posts' : 'comments')
    .select(`body, ${post ? 'photo, more_photos, author:profiles!posts_author_id_fkey(username)' : 'author:profiles!comments_author_id_fkey(username)'}`)
    .eq('id', r.target_id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const row = data as unknown as { body: string; photo?: string | null; more_photos?: string[]; author: { username: string } };
  const paths = [...(row.photo ? [row.photo] : []), ...(row.more_photos ?? [])];
  const signed = paths.length ? (await db.storage.from('photos').createSignedUrls(paths, WEEK)).data ?? [] : [];
  return { author: `@${row.author.username}`, text: row.body, photos: signed.flatMap((x) => x.signedUrl || []) };
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  // Marqués avant l'envoi : deux appels en même temps n'envoient pas deux fois le même.
  const { data, error } = await db.from('reports').update({ mailed_at: new Date().toISOString() }).is('mailed_at', null)
    .select('id, target_type, target_id, reason');
  if (error) {
    console.error('Signalements illisibles', error.message);
    return new Response(null, { status: 502 });
  }
  const smtp = nodemailer.createTransport({
    host: 'mail.infomaniak.com', port: 465, secure: true, auth: { user: BOX, pass: Deno.env.get('CONTACT_SMTP_PASSWORD') }, connectionTimeout: 10_000,
  });
  let failed = false;
  for (const r of data as (Report & { id: string })[]) {
    try {
      await smtp.sendMail({ from: { name: 'Signalements Amigains', address: BOX }, to: BOX, ...reportMail(r, await read(r)) });
    } catch (e) {
      failed = true;
      console.error('Envoi impossible', e instanceof Error ? e.message : e);
      await db.from('reports').update({ mailed_at: null }).eq('id', r.id); // Repart avec le prochain signalement.
    }
  }
  return new Response(null, { status: failed ? 502 : 204 });
});
