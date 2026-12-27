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
  dire('L’envoi n’a pas marché. Ton message est toujours là : ', true);
  const lien = document.createElement('a');
  const objet = sujet.selectedOptions[0].textContent;
  lien.href = `mailto:contact@amigains.com?subject=${encodeURIComponent(objet)}&body=${encodeURIComponent(message.value)}`;
  lien.textContent = 'envoie-le par e-mail';
  retour.append(lien, '.');
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  bouton.disabled = true;
  dire('Envoi en cours…');
  try {
    const reponse = await fetch(form.action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sujet: sujet.value, nom: nom.value, email: email.value, message: message.value, site: site.value }),
      signal: AbortSignal.timeout(20000),
    });
    if (reponse.status === 429) dire('Tu as déjà envoyé plusieurs messages. Réessaie dans quelques minutes.', true);
    else if (reponse.status === 400) dire('Vérifie ton e-mail et ton message, puis réessaie.', true);
    else if (!reponse.ok) proposerEmail();
    else {
      form.reset();
      adapter();
      dire('C’est envoyé, merci ! On te répond par e-mail.');
    }
  } catch {
    proposerEmail();
  }
  bouton.disabled = false;
});
