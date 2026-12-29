/**
 * Conditions d'utilisation. L'application et le site montrent le même texte : après un changement, lance
 * `node --experimental-strip-types scripts/conditions.mjs` pour refaire les pages du site, et change la version si le sens a changé.
 * Une nouvelle version redemande l'accord de chacun. La version française fait foi.
 */
export const TERMS_VERSION = '2026-12-29';

export type Terms = { title: string; intro: string; updated: string; sections: { title: string; text: string[]; list?: string[] }[] };

export const TERMS: Record<'fr' | 'en', Terms> = {
  fr: {
    title: 'Conditions d’utilisation',
    updated: 'Version du 29 décembre 2026.',
    intro: 'Ces règles s’appliquent quand tu utilises Amigains, et surtout quand tu crées un compte pour rejoindre la communauté.',
    sections: [
      { title: 'Qui édite Amigains', text: [
        'Amigains est éditée par Dubuc Web Consulting, 40410 Belhade, France. Pour toute question : contact@amigains.com.',
      ] },
      { title: 'Ton compte', text: [
        'L’application fonctionne sans compte. Pour en créer un, tu dois avoir 15 ans ou plus.',
        'Ton compte est personnel : garde ton mot de passe pour toi. Tu peux supprimer ton compte à tout moment dans Réglages > Supprimer mon compte.',
      ] },
      { title: 'Ce que tu publies', text: [
        'Tes textes et tes photos restent à toi. Tu nous autorises seulement à les enregistrer, à les afficher aux personnes que tu as choisies et à adapter leur format à l’écran, gratuitement, dans tous les pays où l’application est disponible. Cette autorisation prend fin quand tu supprimes le contenu ou ton compte.',
        'Publie seulement ce que tu as le droit de partager. Si une autre personne est reconnaissable sur ta photo, demande-lui d’abord son accord.',
      ] },
      { title: 'Les règles de la communauté', text: ['Nous ne tolérons pas :'], list: [
        'le harcèlement, les menaces, les insultes, la haine et la discrimination ;',
        'la nudité, le contenu sexuel et le contenu violent ou choquant ;',
        'tout contenu qui met un mineur en danger ;',
        'les conseils dangereux, par exemple sur le dopage, les régimes extrêmes ou le fait de s’entraîner blessé ;',
        'les informations privées d’une autre personne et l’usurpation d’identité ;',
        'la publicité, les arnaques et les messages en masse ;',
        'tout contenu interdit par la loi ;',
        'la triche et les tentatives de contourner la sécurité de l’application.',
      ] },
      { title: 'Signalement et modération', text: [
        'Tu peux signaler une publication, un commentaire, un profil ou un groupe, et bloquer une personne, depuis le menu à trois points. Tu peux aussi nous écrire à contact@amigains.com, même sans compte.',
        'Une personne lit les signalements. Un filtre automatique refuse aussi certaines insultes avant la publication. Si un contenu enfreint ces règles ou la loi, nous pouvons le retirer. En cas de faute grave ou répétée, nous pouvons suspendre ou fermer le compte.',
        'Nous t’expliquons la raison de notre décision, sauf si la loi l’interdit. Si tu n’es pas d’accord, écris-nous : une personne réexamine ta situation.',
      ] },
      { title: 'Jetons, XP et avatar', text: [
        'Les jetons, l’XP, les badges et les articles d’avatar servent seulement dans l’application. Ils ne s’achètent pas, ne se vendent pas, ne s’échangent pas et n’ont aucune valeur en argent. Nous pouvons ajuster les gains et les prix en jetons.',
        'Ils disparaissent si tu effaces tes données ou supprimes ton compte.',
      ] },
      { title: 'Prix', text: [
        'L’application est gratuite. Amigains Premium est un abonnement facultatif, au mois ou à l’année, qui ouvre des fonctions en plus. Son contenu et son prix, taxes comprises, s’affichent dans l’application avant l’achat.',
        'Le paiement passe par l’App Store ou Google Play. L’abonnement se renouvelle tout seul, sauf si tu l’arrêtes au moins 24 heures avant la fin de la période, dans les réglages de ton magasin d’applications. Un essai gratuit devient payant à la fin si tu ne l’arrêtes pas. Après l’arrêt, tu gardes Premium jusqu’à la fin de la période en cours. Supprimer ton compte n’arrête pas l’abonnement.',
        'Les remboursements se demandent au magasin d’applications, selon ses règles. Tu gardes tous les droits que la loi te donne, dont le droit de rétractation quand il s’applique.',
        'Si le prix augmente, tu es prévenu avant, et ton magasin d’applications te demande ton accord quand il est nécessaire.',
      ] },
      { title: 'Ta santé', text: [
        'Amigains n’est pas un service médical. Les séances, les charges et les conseils sont donnés à titre indicatif, et les calculs sont des estimations.',
        'Demande l’avis d’un médecin avant de commencer si tu as un problème de santé, une blessure ou un doute. Arrête-toi en cas de douleur ou de malaise.',
      ] },
      { title: 'Disponibilité et responsabilité', text: [
        'Nous faisons de notre mieux pour que l’application fonctionne, mais elle peut être interrompue, contenir des erreurs ou changer. Exporte tes données depuis les réglages si tu veux en garder une copie.',
        'Nous ne répondons pas des dommages causés par un usage contraire à ces conditions, ni de ce que publient les autres membres tant que nous n’en avons pas été informés. Rien ici ne limite les droits que la loi te donne.',
      ] },
      { title: 'Tes données', text: [
        'La politique de confidentialité explique ce qui reste sur ton téléphone, ce qui part en ligne et comment exercer tes droits.',
      ] },
      { title: 'Changement de ces conditions', text: [
        'Si nous changeons ces règles de façon importante, l’application te demandera de nouveau ton accord. Si tu refuses, tu peux continuer sans la communauté ou supprimer ton compte.',
      ] },
      { title: 'Droit applicable', text: [
        'Ces conditions suivent le droit français. Si tu habites dans un autre pays, tu gardes aussi la protection que ses lois donnent aux consommateurs.',
      ] },
    ],
  },
  en: {
    title: 'Terms of use',
    updated: 'Version of 29 December 2026.',
    intro: 'These rules apply when you use Amigains, and above all when you create an account to join the community. The French version prevails.',
    sections: [
      { title: 'Who publishes Amigains', text: [
        'Amigains is published by Dubuc Web Consulting, 40410 Belhade, France. For any question: contact@amigains.com.',
      ] },
      { title: 'Your account', text: [
        'The app works without an account. To create one, you must be 15 or older.',
        'Your account is personal: keep your password to yourself. You can delete your account at any time in Settings > Delete my account.',
      ] },
      { title: 'What you post', text: [
        'Your texts and photos remain yours. You only allow us to store them, show them to the people you chose and adapt their format to the screen, free of charge, in every country where the app is available. This permission ends when you delete the content or your account.',
        'Only post what you have the right to share. If someone else can be recognised in your photo, ask for their consent first.',
      ] },
      { title: 'Community rules', text: ['We do not tolerate:'], list: [
        'harassment, threats, insults, hate and discrimination;',
        'nudity, sexual content, and violent or shocking content;',
        'any content that puts a minor at risk;',
        'dangerous advice, for example about doping, extreme diets or training while injured;',
        'another person’s private information, and impersonation;',
        'advertising, scams and mass messages;',
        'any content forbidden by law;',
        'cheating and attempts to get around the app’s security.',
      ] },
      { title: 'Reporting and moderation', text: [
        'You can report a post, a comment, a profile or a group, and block a person, from the three-dot menu. You can also write to us at contact@amigains.com, even without an account.',
        'A person reads the reports. An automatic filter also refuses certain insults before they are posted. If content breaks these rules or the law, we may remove it. In case of serious or repeated breaches, we may suspend or close the account.',
        'We explain the reason for our decision, unless the law forbids it. If you disagree, write to us: a person will review your case.',
      ] },
      { title: 'Tokens, XP and avatar', text: [
        'Tokens, XP, badges and avatar items are only used inside the app. They can’t be bought, sold or exchanged, and have no monetary value. We may adjust earnings and prices in tokens.',
        'They disappear if you erase your data or delete your account.',
      ] },
      { title: 'Price', text: [
        'The app is free. Amigains Premium is an optional subscription, monthly or yearly, that opens extra features. What it includes and its price, taxes included, are shown in the app before you buy.',
        'Payment goes through the App Store or Google Play. The subscription renews automatically unless you cancel it at least 24 hours before the end of the period, in your app store settings. A free trial becomes a paid subscription at the end if you don’t cancel it. After cancelling, you keep Premium until the end of the current period. Deleting your account doesn’t cancel the subscription.',
        'Ask your app store for refunds, under its own rules. You keep all the rights the law gives you, including the right of withdrawal where it applies.',
        'If the price goes up, you are told beforehand, and your app store asks for your consent where it is needed.',
      ] },
      { title: 'Your health', text: [
        'Amigains is not a medical service. Workouts, weights and advice are given for guidance only, and calculations are estimates.',
        'Ask a doctor before you start if you have a health problem, an injury or a doubt. Stop if you feel pain or unwell.',
      ] },
      { title: 'Availability and liability', text: [
        'We do our best to keep the app working, but it may be interrupted, contain errors or change. Export your data from the settings if you want to keep a copy.',
        'We are not liable for damage caused by use that breaks these terms, nor for what other members post as long as we have not been told about it. Nothing here limits the rights the law gives you.',
      ] },
      { title: 'Your data', text: [
        'The privacy policy explains what stays on your phone, what goes online and how to exercise your rights.',
      ] },
      { title: 'Changes to these terms', text: [
        'If we make significant changes to these rules, the app will ask for your consent again. If you refuse, you can carry on without the community or delete your account.',
      ] },
      { title: 'Applicable law', text: [
        'These terms follow French law. If you live in another country, you also keep the protection its laws give to consumers.',
      ] },
    ],
  },
};
