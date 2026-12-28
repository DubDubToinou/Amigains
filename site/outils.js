// Calculs des pages « 1RM » et « disques ». Mêmes règles que l'application : src/lib/workout.ts et src/lib/plates.ts.
const fr = document.documentElement.lang === 'fr';
const DISQUES = [25, 20, 15, 10, 5, 2.5, 1.25];

const nombre = (n) => n.toLocaleString(fr ? 'fr-FR' : 'en-GB', { maximumFractionDigits: 2 });
const kg = (n) => `${nombre(n)} kg`;
const lire = (champ) => Number(champ.value.replace(',', '.'));
const outil = document.getElementById('outil');
const resultat = document.getElementById('resultat');

/** Formule d'Epley, jusqu'à 12 répétitions. */
function calculer1rm() {
  const poids = lire(outil.elements.poids);
  const reps = lire(outil.elements.reps);
  if (!(poids > 0 && Number.isInteger(reps) && reps >= 1 && reps <= 12)) {
    resultat.textContent = fr ? 'Entre un poids et de 1 à 12 répétitions.' : 'Enter a weight and 1 to 12 reps.';
    return;
  }
  const max = reps === 1 ? poids : Math.round(poids * (1 + reps / 30) * 10) / 10;
  resultat.textContent = kg(max);
  for (const cellule of document.querySelectorAll('[data-part]')) {
    cellule.textContent = kg(Math.round(max * cellule.dataset.part / 10) / 10);
  }
}

function calculerDisques() {
  const barre = lire(outil.elements.barre);
  const total = lire(outil.elements.total);
  const dessin = document.getElementById('dessin');
  dessin.replaceChildren();
  if (!(total >= barre && total <= 500)) {
    resultat.textContent = fr ? `Le poids doit être entre ${kg(barre)} et 500 kg.` : `The weight must be between ${kg(barre)} and 500 kg.`;
    return;
  }
  let reste = (total - barre) / 2;
  const disques = [];
  for (const d of DISQUES) {
    while (reste >= d - 1e-9) {
      disques.push(d);
      reste -= d;
    }
  }
  resultat.textContent = disques.length ? disques.map(nombre).join(' + ') : fr ? 'Barre à vide' : 'Empty bar';
  const manque = Math.round(reste * 200) / 100;
  if (manque > 0) resultat.textContent += fr ? ` (il manque ${kg(manque)} au total)` : ` (${kg(manque)} short in total)`;
  for (const d of disques) {
    const rond = document.createElement('span');
    rond.dataset.kg = d;
    rond.textContent = nombre(d);
    dessin.append(rond);
  }
}

const calculer = outil.elements.reps ? calculer1rm : calculerDisques;
outil.addEventListener('input', calculer);
outil.addEventListener('submit', (e) => e.preventDefault());
calculer();
