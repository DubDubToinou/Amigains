import { tr } from '@/i18n';

/** `danger` : l'action efface ou fait quitter quelque chose, son bouton est en rouge. */
export type Tone = 'primary' | 'danger';
export type Dialog = {
  id: number; title: string; message?: string; action: string; tone: Tone;
  /** Absent pour un simple message, qui n'a qu'un bouton. */
  cancel?: string;
};

// Sans import de React Native : `src/lib` et les tests s'en servent aussi. Le dessin est dans `dialog-host.tsx`.
let queue: (Dialog & { resolve: (ok: boolean) => void })[] = [];
let lastId = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function open(dialog: Omit<Dialog, 'id'>) {
  return new Promise<boolean>((resolve) => {
    queue = [...queue, { ...dialog, id: ++lastId, resolve }];
    emit();
  });
}

/** Message avec un seul bouton « OK ». */
export function notice(title: string, message?: string) {
  void open({ title, message, action: tr('OK'), tone: 'primary' });
}

/** Question à deux boutons. Répond `false` si la personne annule ou ferme la fenêtre. */
export const confirm = (title: string, message: string, action: string, tone: Tone = 'primary') =>
  open({ title, message, action, tone, cancel: tr('Annuler') });

/** Fenêtre à montrer. Les suivantes attendent leur tour. */
export const currentDialog = (): Dialog | null => queue[0] ?? null;

/** Répond à une fenêtre. Un second appui sur la même est ignoré. */
export function answerDialog(id: number, ok: boolean) {
  const first = queue[0];
  if (first?.id !== id) return;
  queue = queue.slice(1);
  emit();
  first.resolve(ok);
}

export function watchDialogs(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
