/** L'e-mail envoyé pour un signalement, sans dépendance pour être testable avec Jest. */
const KINDS: Record<string, string> = {
  post: 'publication', comment: 'commentaire', profile: 'profil', circle_message: 'message de cercle', gym_request: 'demande dans une salle',
  gym: 'salle', challenge: 'défi', rope: 'cordée', relay_tip: 'conseil de relais',
};
const EDITOR = 'https://supabase.com/dashboard/project/jdlzgymbhjopmoyproti/editor';

export type Report = { target_type: string; target_id: string; reason: string };
/** `null` si le contenu n'existe plus. */
export type Content = { author: string; text: string; photos: string[] } | null;

export function reportMail(r: Report, content: Content): { subject: string; text: string } {
  const kind = KINDS[r.target_type] ?? r.target_type;
  const table = { post: 'posts', comment: 'comments' }[r.target_type];
  return {
    subject: `[Amigains] Signalement : ${kind}`,
    text: [
      `Type : ${kind}\nMotif : ${r.reason}\nIdentifiant : ${r.target_id}`,
      ...(content ? [`Auteur : ${content.author}\nTexte : ${content.text || '(aucun)'}`] : []),
      ...(content?.photos.length ? [`Photos (liens valables 7 jours) :\n${content.photos.join('\n')}`] : []),
      table
        ? `Ce contenu est masqué pour tout le monde, sauf son auteur. Si tu ne fais rien, il le reste.\n\nPour le remettre en ligne ou le supprimer, ouvre la table « ${table} » et cherche la ligne avec cet identifiant (colonne id). Mets « hidden » à false pour le remettre, ou supprime la ligne :\n${EDITOR}`
        : `Ce contenu reste visible : seuls les publications et les commentaires sont masqués automatiquement. À voir dans Supabase :\n${EDITOR}`,
    ].join('\n\n'),
  };
}
