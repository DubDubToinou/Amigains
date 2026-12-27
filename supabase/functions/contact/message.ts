/** Vérification et mise en forme du formulaire de contact, sans dépendance pour être testable avec Jest. */
const SUBJECTS = {
  question: 'Question',
  test: 'Veut tester sur Android',
  probleme: 'Problème signalé',
  autre: 'Message',
} as const;

export type Mail = { subject: string; text: string; replyTo: { name: string; address: string } };

const field = (v: unknown, max: number) => (typeof v === 'string' && v.trim().length <= max ? v.trim() : '');

/** `null` si un champ manque ou n'est pas valable, `'robot'` si le champ caché est rempli. */
export function readMessage(body: unknown): Mail | 'robot' | null {
  if (typeof body !== 'object' || body === null) return null;
  const b = body as Record<string, unknown>;
  if (b.site) return 'robot';
  // Un nom sur une seule ligne : il finit dans les en-têtes de l'e-mail.
  const name = field(b.nom, 80).replace(/\s+/g, ' ');
  const address = field(b.email, 200);
  const message = field(b.message, 4000);
  const subject = Object.entries(SUBJECTS).find(([id]) => id === b.sujet)?.[1];
  if (!name || !message || !subject || !/^[^\s@<>,;:"]+@[^\s@<>,;:"]+\.[^\s@<>,;:"]+$/.test(address)) return null;
  return {
    subject: `[amigains.com] ${subject} : ${name}`,
    text: `${message}\n\n${name}\n${address}`,
    replyTo: { name, address },
  };
}

/** Limite l'envoi à `max` messages par clé sur `windowMs`. En mémoire : repart de zéro avec la fonction. */
export function limiter(max: number, windowMs: number) {
  const seen = new Map<string, number[]>();
  return (key: string, now: number) => {
    for (const [k, times] of seen) if (times.every((t) => now - t >= windowMs)) seen.delete(k);
    const recent = (seen.get(key) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= max) return false;
    seen.set(key, [...recent, now]);
    return true;
  };
}
