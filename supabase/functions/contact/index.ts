// Formulaire de contact d'amigains.com : envoie le message à contact@amigains.com, sans rien garder en base.
// Le port 587 est bloqué par Supabase, d'où le 465. Secret à créer : CONTACT_SMTP_PASSWORD.
import nodemailer from 'npm:nodemailer@10.6.6';

import { limiter, readMessage } from './message.ts';

const BOX = 'contact@amigains.com';
const ORIGINS = ['https://amigains.com', 'https://www.amigains.com'];
const MINUTE = 60_000;

const perPerson = limiter(3, 10 * MINUTE);
const overall = limiter(40, 60 * MINUTE);

Deno.serve(async (req) => {
  const origin = req.headers.get('origin') ?? '';
  const allowed = ORIGINS.includes(origin);
  const headers = {
    'Access-Control-Allow-Origin': allowed ? origin : ORIGINS[0],
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Allow-Methods': 'POST',
    Vary: 'Origin',
  };
  const answer = (status: number) => new Response(null, { status, headers });

  if (req.method === 'OPTIONS') return answer(204);
  if (req.method !== 'POST') return answer(405);
  if (!allowed) return answer(403);

  const raw = await req.text();
  if (raw.length > 10_000) return answer(400);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return answer(400);
  }
  const mail = readMessage(body);
  if (!mail) return answer(400);
  // Un robot croit avoir réussi, et n'essaie pas autre chose.
  if (mail === 'robot') return answer(204);

  const now = Date.now();
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'inconnue';
  if (!perPerson(ip, now) || !overall('tous', now)) return answer(429);

  const pass = Deno.env.get('CONTACT_SMTP_PASSWORD');
  if (!pass) {
    console.error('CONTACT_SMTP_PASSWORD manque');
    return answer(503);
  }
  try {
    await nodemailer
      .createTransport({ host: 'mail.infomaniak.com', port: 465, secure: true, auth: { user: BOX, pass }, connectionTimeout: 10_000 })
      .sendMail({ from: { name: 'Formulaire Amigains', address: BOX }, to: BOX, replyTo: mail.replyTo, subject: mail.subject, text: mail.text });
  } catch (e) {
    console.error('Envoi impossible', e instanceof Error ? e.message : e);
    return answer(502);
  }
  return answer(204);
});
