// Montre un bouton par magasin où l'application est publiée. La fonction Supabase « magasins » fait la vérification,
// donc rien à changer ici le jour de la sortie. Sans réponse, la page garde son texte de départ.
const TEXTES = {
  fr: { oui: 'Disponible maintenant sur', bientot: 'Bientôt sur', et: 'et' },
  en: { oui: 'Available now on', bientot: 'Coming soon to', et: 'and' },
};

async function montrer() {
  const reponse = await fetch('https://jdlzgymbhjopmoyproti.supabase.co/functions/v1/magasins', {
    // Clé publique du projet, la même que dans l'application.
    headers: { apikey: 'sb_publishable_PJkPOOpWZqqdviPQ4-QmmA_4hW0ZRGB' },
    signal: AbortSignal.timeout(15000),
  });
  if (!reponse.ok) return;
  const { ios, android } = await reponse.json();
  if (!ios && !android) return;
  for (const [magasin, adresse] of Object.entries({ ios, android })) {
    if (!adresse) continue;
    for (const lien of document.querySelectorAll(`[data-magasin="${magasin}"]`)) {
      lien.href = adresse;
      lien.hidden = false;
    }
  }
  for (const bloc of document.querySelectorAll('.magasins, .telecharger')) bloc.hidden = false;

  const t = TEXTES[document.documentElement.lang] ?? TEXTES.fr;
  document.getElementById('dispo').textContent =
    ios && android ? `${t.oui} iOS ${t.et} Android.`
      : ios ? `${t.oui} iOS. ${t.bientot} Android.`
        : `${t.oui} Android. ${t.bientot} iOS.`;
}
montrer().catch(() => {});
