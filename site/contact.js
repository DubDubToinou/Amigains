const TEXTES = {
  fr: {
    envoi: 'Envoi en cours…',
    ok: 'C’est envoyé, merci ! On te répond par e-mail.',
    trop: 'Tu as déjà envoyé plusieurs messages. Réessaie dans quelques minutes.',
    invalide: 'Vérifie ton e-mail et ton message, puis réessaie.',
    echec: 'L’envoi n’a pas marché. Ton message est toujours là : ',
    lien: 'envoie-le par e-mail',
  },
  en: {
    envoi: 'Sending…',
    ok: 'Sent, thank you! We’ll reply by email.',
    trop: 'You’ve already sent several messages. Try again in a few minutes.',
    invalide: 'Check your email and your message, then try again.',
    echec: 'Your message couldn’t be sent. It’s still here: ',
    lien: 'send it by email',
  },
};
const textes = TEXTES[document.documentElement.lang] ?? TEXTES.fr;

const form = document.getElementById('formulaire');
const { sujet, nom, email, message, site } = form.elements;
const bouton = form.querySelector('button');
const retour = document.getElementById('retour');

const adapter = () => { document.getElementById('aide').hidden = sujet.value !== 'test'; };
if (location.hash === '#test') sujet.value = 'test';
sujet.addEventListener('change', adapter);
adapter();

function dire(texte, erreur) {
  retour.className = erreur ? 'erreur' : '';
  retour.textContent = texte;
}

/** Si l'envoi échoue, le message n'est pas perdu : il s'ouvre dans la messagerie de la personne. */
function proposerEmail() {
  dire(textes.echec, true);
  const lien = document.createElement('a');
  const objet = sujet.selectedOptions[0].textContent;
  lien.href = `mailto:contact@amigains.com?subject=${encodeURIComponent(objet)}&body=${encodeURIComponent(message.value)}`;
  lien.textContent = textes.lien;
  retour.append(lien, '.');
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  bouton.disabled = true;
  dire(textes.envoi);
  try {
    const reponse = await fetch(form.action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sujet: sujet.value, nom: nom.value, email: email.value, message: message.value, site: site.value }),
      signal: AbortSignal.timeout(20000),
    });
    if (reponse.status === 429) dire(textes.trop, true);
    else if (reponse.status === 400) dire(textes.invalide, true);
    else if (!reponse.ok) proposerEmail();
    else {
      form.reset();
      adapter();
      dire(textes.ok);
    }
  } catch {
    proposerEmail();
  }
  bouton.disabled = false;
});
