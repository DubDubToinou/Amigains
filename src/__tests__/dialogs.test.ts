import { answerDialog, confirm, currentDialog, notice, watchDialogs } from '@/ui/dialogs';

describe('fenêtres de message et de confirmation', () => {
  test('la réponse revient à la question posée', async () => {
    const yes = confirm('Supprimer ?', 'Pour de bon.', 'Supprimer', 'danger');
    expect(currentDialog()).toMatchObject({ title: 'Supprimer ?', action: 'Supprimer', tone: 'danger', cancel: expect.any(String) });
    answerDialog(currentDialog()!.id, true);
    await expect(yes).resolves.toBe(true);
    const no = confirm('Quitter ?', '', 'Quitter');
    answerDialog(currentDialog()!.id, false);
    await expect(no).resolves.toBe(false);
    expect(currentDialog()).toBeNull();
  });

  test('deux fenêtres se suivent, et un double appui ne ferme pas la seconde', async () => {
    const seen = jest.fn();
    const stop = watchDialogs(seen);
    notice('Un');
    const second = confirm('Deux', '', 'Oui');
    const { id, cancel } = currentDialog()!;
    expect(cancel).toBeUndefined();
    answerDialog(id, true);
    answerDialog(id, true);
    expect(currentDialog()?.title).toBe('Deux');
    answerDialog(currentDialog()!.id, true);
    await expect(second).resolves.toBe(true);
    expect(seen).toHaveBeenCalledTimes(4);
    stop();
  });
});
