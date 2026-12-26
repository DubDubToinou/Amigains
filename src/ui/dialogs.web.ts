/** `Alert` ne fait rien sur le web : on utilise l'élément <dialog> du navigateur. */
function open(title: string, message: string | undefined, buttons: { label: string; value: boolean; main?: boolean }[]) {
  return new Promise<boolean>((resolve) => {
    const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const [bg, fg, line] = dark ? ['#1A1F24', '#F1F3F5', '#323A42'] : ['#FFFFFF', '#14171B', '#D3D8DD'];
    const el = document.createElement('dialog');
    el.setAttribute('aria-label', title);
    el.style.cssText = `border:0;border-radius:14px;padding:20px;width:min(340px,86vw);background:${bg};color:${fg};font:16px/1.45 system-ui`;
    const h = document.createElement('strong');
    h.textContent = title;
    const p = document.createElement('p');
    p.textContent = message ?? '';
    p.style.margin = '8px 0 18px';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;justify-content:flex-end';
    let answer = false;
    for (const b of buttons) {
      const button = document.createElement('button');
      button.textContent = b.label;
      button.style.cssText = `min-height:44px;padding:0 16px;border-radius:10px;font:inherit;font-weight:600;cursor:pointer;${
        b.main ? 'background:#C8202F;color:#fff;border:0' : `background:transparent;color:${fg};border:1px solid ${line}`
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
  void open(title, message, [{ label: 'OK', value: true, main: true }]);
}

export const confirm = (title: string, message: string, action: string) =>
  open(title, message, [{ label: 'Annuler', value: false }, { label: action, value: true, main: true }]);
