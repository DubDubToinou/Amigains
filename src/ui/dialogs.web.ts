import { tr } from '@/i18n';

import { FONT } from './theme';

/** `Alert` ne fait rien sur le web : on utilise l'élément <dialog> du navigateur. */
function open(title: string, message: string | undefined, buttons: { label: string; value: boolean; main?: boolean }[]) {
  return new Promise<boolean>((resolve) => {
    const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const [bg, fg, line] = dark ? ['#0C2118', '#EDF7F1', '#23493A'] : ['#FFFFFF', '#0A1F15', '#C5D8CD'];
    const el = document.createElement('dialog');
    el.setAttribute('aria-label', title);
    el.style.cssText = `border:0;border-radius:14px;padding:20px;width:min(340px,86vw);background:${bg};color:${fg};font:16px/1.45 ${FONT.regular},system-ui`;
    const h = document.createElement('strong');
    h.textContent = title;
    h.style.cssText = `font:18px/1.3 ${FONT.heading},system-ui`;
    const p = document.createElement('p');
    p.textContent = message ?? '';
    p.style.margin = '8px 0 18px';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;justify-content:flex-end';
    let answer = false;
    for (const b of buttons) {
      const button = document.createElement('button');
      button.textContent = b.label;
      button.style.cssText = `min-height:44px;padding:0 16px;border-radius:10px;font:16px ${FONT.strong},system-ui;cursor:pointer;${
        b.main ? 'background:linear-gradient(#087546,#04502F);color:#fff;border:0' : `background:transparent;color:${fg};border:1px solid ${line}`
      }`;
      button.onclick = () => {
        answer = b.value;
        el.close();
      };
      row.append(button);
    }
    el.append(h, p, row);
    el.onclose = () => {
      el.remove();
      resolve(answer);
    };
    document.body.append(el);
    el.showModal();
  });
}

export function notice(title: string, message?: string) {
  void open(title, message, [{ label: tr('OK'), value: true, main: true }]);
}

export const confirm = (title: string, message: string, action: string) =>
  open(title, message, [{ label: tr('Annuler'), value: false }, { label: action, value: true, main: true }]);
