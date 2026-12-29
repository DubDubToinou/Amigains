import { reportMail } from '../../supabase/functions/signalement/mail';

test('l’e-mail d’un signalement dit quoi, pourquoi et comment le traiter', () => {
  const r = { target_type: 'post', target_id: 'abc', reason: 'Spam' };
  const { subject, text } = reportMail(r, { author: '@bob', text: 'Bonjour', photos: ['https://photo'] });
  expect(subject).toBe('[Amigains] Signalement : publication');
  for (const part of ['Motif : Spam', 'Identifiant : abc', '@bob', 'Bonjour', 'https://photo', '« posts »']) expect(text).toContain(part);
  expect(reportMail({ ...r, target_type: 'profile' }, null).text).toContain('reste visible');
});
