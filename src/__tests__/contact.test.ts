import { limiter, readMessage } from '../../supabase/functions/contact/message';

const ok = { sujet: 'test', nom: 'Inès', email: 'ines@example.com', message: 'Je veux bien tester.', site: '' };

describe('formulaire de contact', () => {
  test('met en forme un message valable', () => {
    expect(readMessage(ok)).toEqual({
      subject: '[amigains.com] Veut tester sur Android : Inès',
      text: 'Je veux bien tester.\n\nInès\nines@example.com',
      replyTo: { name: 'Inès', address: 'ines@example.com' },
    });
  });

  test('refuse un champ vide, trop long ou inconnu', () => {
    const bad = [null, 'texte', { ...ok, nom: ' ' }, { ...ok, message: '' }, { ...ok, message: 'a'.repeat(4001) }, { ...ok, sujet: 'toString' }];
    for (const body of bad) expect(readMessage(body)).toBeNull();
  });

  test('refuse plusieurs adresses ou un saut de ligne dans l’e-mail', () => {
    for (const email of ['ines', 'a@b.fr,c@d.fr', 'a@b.fr\nBcc: c@d.fr', '<a@b.fr>']) expect(readMessage({ ...ok, email })).toBeNull();
  });

  test('garde le nom sur une ligne', () => {
    expect(readMessage({ ...ok, nom: 'Inès\r\nBcc: x' })).toMatchObject({ replyTo: { name: 'Inès Bcc: x' } });
  });

  test('repère un robot', () => expect(readMessage({ ...ok, site: 'http://spam.example' })).toBe('robot'));

  test('limite le nombre de messages, puis laisse passer', () => {
    const pass = limiter(2, 1000);
    expect([pass('a', 0), pass('a', 10), pass('a', 20), pass('b', 20), pass('a', 1005)]).toEqual([true, true, false, true, true]);
  });
});
