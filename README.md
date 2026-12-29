# Amigains

Application de musculation pour iOS et Android : suivi de séance, 1 324 exercices expliqués en français, objectifs,
gamification et communauté.

Expo SDK 58 (React Native, TypeScript, Expo Router) et Supabase (comptes, base de données). L'application fonctionne
hors ligne et sans compte ; Supabase n'est nécessaire que pour la communauté et la sauvegarde en ligne.

## Lancer l'application

```bash
npm install
npx expo start
```

Scanne le QR code avec Expo Go, ou appuie sur `w` pour un aperçu dans le navigateur. La connexion sociale demande une
version de développement (`npx eas-cli@latest build --profile development`), car Expo Go ne connaît pas l'adresse de
retour `amigains://`. Le lien avec la montre (Apple Santé, Health Connect) en a besoin aussi.

## Activer les comptes et la communauté

1. Crée un projet sur [supabase.com](https://supabase.com/dashboard).
2. Dans **SQL Editor**, exécute dans l'ordre `supabase/migrations/0001_communaute.sql`,
   `0002_ensemble.sql`, `0003_invitations.sql`, `0004_recompenses_invitations.sql`, `0005_avatars.sql`, `0006_publications.sql` puis `0007_sauvegarde_conditions.sql`. Le deuxième crée aussi l'espace de stockage privé `photos`.
3. L'adresse et la clé publique du projet Amigains sont dans `.env`. Pour brancher un autre projet, copie `.env.example` en
   `.env.local`, qui est prioritaire.
4. Dans **Authentication > URL Configuration**, ajoute `amigains://auth/callback` aux adresses de redirection.
5. Dans **Authentication > Providers**, active les réseaux voulus. Chacun demande un identifiant et un secret créés sur
   son portail développeur, avec comme adresse de retour `https://<projet>.supabase.co/auth/v1/callback` :

   | Réseau | Fournisseur Supabase | Portail |
   | --- | --- | --- |
   | Google | Google | console.cloud.google.com |
   | Facebook | Facebook | developers.facebook.com |
   | X (Twitter) | X / Twitter (OAuth 2.0) | developer.x.com |
   | LinkedIn | LinkedIn (OIDC) | linkedin.com/developers |
   | Apple | Apple (ajouter aussi l'identifiant `com.amigains.app`) | developer.apple.com |

   Un réseau laissé inactif n'a pas de bouton dans l'application : Google seul suffit pour commencer.
   Supabase n'annonce pas l'état de X : une fois X activé, ajoute `EXPO_PUBLIC_X_SIGN_IN=1` pour afficher son bouton.

6. Pour l'inscription par e-mail, avec mot de passe et code de confirmation :
   1. **Authentication > Emails > SMTP Settings** : branche un serveur d'envoi. Celui de Supabase
      [n'écrit qu'aux membres du projet](https://supabase.com/docs/guides/auth/auth-smtp). Pour Amigains : hôte
      `mail.infomaniak.com`, port `465`, une adresse amigains.com et son mot de passe d'appareil.
   2. **Authentication > Emails > Templates** : colle `supabase/templates/confirmation.html` dans **Confirm sign up**
      (objet : « Ton code Amigains ») et `supabase/templates/recovery.html` dans **Reset password** (objet : « Ton nouveau
      mot de passe Amigains »). L'app attend le code `{{ .Token }}`, pas un lien.
      Le logo vient de `assets/images/icon.png` sur la branche main de ce dépôt, public : s'il devient privé ou change
      de nom, le logo disparaît des e-mails.
   3. **Authentication > Providers > Email** : active-le en dernier, avec **Confirm email** et 8 caractères au moins
      (`MIN_PASSWORD` dans `src/lib/auth.ts`). Tant qu'il est coupé, l'app ne montre pas cette connexion.

**Instagram** n'est pas proposé pour se connecter : Meta a
[fermé en décembre 2024](https://developers.facebook.com/blog/post/2024/09/04/update-on-instagram-basic-display-api)
l'API ouverte aux comptes personnels. Le compte Instagram s'affiche à la place sur le profil public.

**Apple** est là parce que l'App Store exige (règle 4.8) une option équivalente respectueuse de la vie privée dès qu'une
application propose Google, Facebook, X ou LinkedIn.

## Partager vers Instagram et Facebook

La photo de séance, le film de saison et la comparaison de photos partent vers toutes les applications du téléphone par
le menu de partage, sans réglage. Rien n'est publié à la place de la personne : elle valide dans l'application choisie.

Les boutons **Story Instagram** et **Story Facebook** ouvrent directement l'éditeur de story. Ils apparaissent quand :

- `EXPO_PUBLIC_FACEBOOK_APP_ID` est renseigné dans `.env.local` : c'est l'identifiant de l'app créée sur
  [developers.facebook.com](https://developers.facebook.com), la même que pour la connexion Facebook.
  [Meta l'exige](https://developers.facebook.com/blog/post/2022/10/10/introducing-important-update-to-Instagram-sharing-to-stories/) ;
- l'application Instagram ou Facebook est installée ;
- Amigains tourne en version de développement ou publiée, car Expo Go ne contient pas `react-native-share`.

## Fonctions mises de côté

`src/lib/features.ts` masque ce qui ne sort pas dans la première version : cordée, séance à deux, duels, relais, défis de groupe, repas,
saison, photos du mois, finesse et mise sur soi. Le code, les données et les tests restent. Passer une ligne à `true` rend la fonction et
ses écrans. Une saison déjà commencée et des photos déjà prises restent accessibles à qui en a. Avant de rouvrir les repas, remettre les codes-barres dans le texte
d'autorisation de la caméra (`app.json` et `locales/en.json`).

## Conditions d'utilisation

Le texte est dans `src/data/terms.ts`, en français et en anglais. L'app l'affiche dans l'écran `terms`, et
`node --experimental-strip-types scripts/conditions.mjs` refait les pages du site ; un test vérifie qu'elles sont identiques. Changer
`TERMS_VERSION` redemande l'accord de tous. Il est demandé à la création du compte, et à l'entrée de la communauté pour les comptes plus
anciens. La base en garde la version et la date (`terms_acceptances`).

## Sauvegarde sur le compte

`src/lib/backup.ts` choisit ce qui part : achats, bonus, mises, programmes, objectifs, jours d'entraînement, pauses, saisons, favoris,
premières fois, défis du jour et réglages d'entraînement. L'objectif de poids de corps ne part pas. Les jetons gagnés grâce à une donnée privée (météo du corps, soirée,
repos) partent sous forme de bonus, sans la réponse. `src/lib/backup-sync.ts` envoie le tout quelques secondes après un changement, dans une
seule ligne de la table `backups`. Son numéro de version évite qu'un téléphone en retard efface le travail d'un autre : il relit, réunit,
puis renvoie. Rien ne part avant l'accord aux conditions.

## Site amigains.com

Le site est dans `site/`, en HTML sans étape de construction : accueil, contact, mentions légales, confidentialité et suppression
de compte. Pour le mettre en ligne, envoyer le contenu du dossier à la racine de l'hébergement. L'offre Starter d'Infomaniak,
comprise avec le domaine, suffit : 10 Mo, HTML seulement, sans PHP.

Chaque page existe en français à la racine et en anglais dans `en/`, avec un bouton FR / EN. Un changement de texte se fait dans
les deux. Les captures anglaises sont dans `en/img/`.

Trois pages répondent à des recherches Google : calcul du 1RM, disques à mettre sur la barre, carnet de musculation. Leurs calculs
sont dans `outils.js`, avec les règles de `src/lib/workout.ts` et `src/lib/plates.ts`. Ajouter toute nouvelle page à `sitemap.xml`.

`testeurs/index.html` (`en/testers.html` en anglais) recrute les testeurs du test fermé Google Play. Elle reste hors du plan du site et
des moteurs de recherche, et rien n'y mène depuis l'accueil. Elle pointe vers le groupe Google `amigains-testeurs` : changer l'adresse
dans les deux pages si le groupe porte un autre nom. La supprimer quand l'application est publiée.

La partie Premium de l'accueil (`#premium`) est écrite à la main, dans les deux langues. La mettre à jour si les prix changent dans les
magasins, si `src/lib/premium.ts` change ce qui est réservé, ou si `LAUNCH_PRICE` passe à `false`.

Les boutons App Store et Google Play de l'accueil sont cachés tant que l'application n'est pas publiée. `site/magasins.js`
interroge la fonction Supabase `supabase/functions/magasins`, qui cherche la fiche sur chaque magasin et garde la réponse dix
minutes. Rien à changer le jour de la sortie. Elle vérifie elle-même la clé publique du projet, d'où le déploiement avec
`npx supabase functions deploy magasins --no-verify-jwt --project-ref jdlzgymbhjopmoyproti`.

Le formulaire passe par la fonction Supabase `supabase/functions/contact`, qui envoie le message à contact@amigains.com et ne garde
rien en base. Pour l'activer :

1. Créer l'adresse contact@amigains.com chez Infomaniak.
2. Dans Supabase, **Edge Functions > Secrets**, ajouter `CONTACT_SMTP_PASSWORD` avec le mot de passe de cette adresse.
3. Déployer : `npx supabase functions deploy contact --no-verify-jwt --project-ref jdlzgymbhjopmoyproti`. Les visiteurs n'ont pas
   de compte, d'où l'absence de vérification du jeton.

La fonction n'accepte que les envois venant d'amigains.com. En cas d'échec, la page propose d'envoyer le message par e-mail.

## Signalements

Une publication ou un commentaire signalé est masqué tout de suite pour tout le monde, sauf son auteur. Chaque signalement, quel que soit
son type, envoie un e-mail à contact@amigains.com avec le motif, le texte et les photos. Pour remettre un contenu en ligne, mettre `hidden`
à `false` sur sa ligne dans Supabase. L'envoi passe par la fonction `supabase/functions/signalement`, avec le secret
`CONTACT_SMTP_PASSWORD` déjà utilisé par `contact` :
`npx supabase functions deploy signalement --no-verify-jwt --project-ref jdlzgymbhjopmoyproti`.

## Gamification

Tout est calculé dans `src/lib/game.ts` à partir de l'historique, sans donnée supplémentaire à stocker.

- **Streak** : semaines consécutives où l'objectif hebdomadaire est atteint. Il est hebdomadaire et non quotidien pour
  que les jours de repos ne soient jamais pénalisés.
- **XP et niveaux** : gagnés par séance, exercice, série et record, avec un plafond par séance. Un niveau rapporte 50 jetons, ou 200 tous
  les cinq niveaux, et cinq articles d'avatar se gagnent aux niveaux 3, 5, 10, 15 et 20 (`level` dans `src/data/avatar.ts`).
- **Jetons** : gagnés par séance, exercice, record, quête, badge, retour, jour de repos et duel. Ils servent dans la
  boutique, pour l'avatar, pour les mises sur soi et pour les encouragements en or. Ils ne s'achètent pas.
- **Quêtes** : trois par semaine et un défi par mois, tirés de façon stable selon la date.
- **Défis du jour** (`src/lib/daily.ts`) : trois défis réglés sur l'objectif, la médiane des six dernières séances, l'objectif
  de charge en cours ou la zone délaissée, et la météo du corps. Ils ne demandent jamais plus qu'une séance habituelle, sauf un
  petit minimum. Objectif de la semaine atteint, plusieurs jours enchaînés ou grande fatigue : ils passent à la récupération.
  En pause : aucun défi. Ils sont figés dès la première séance du jour, pour que les jetons gagnés ne changent plus.
- **Classement** : XP de la semaine, du mois ou de l'année entre amis, c'est-à-dire entre personnes abonnées l'une à l'autre.

L'XP du classement est calculée sur le téléphone puis envoyée, avec un plafond de 500 par séance côté serveur. Si les
jetons prennent un jour une valeur réelle, ce calcul devra passer sur le serveur.

## Publications

- Jusqu'à quatre photos par publication, prises ou choisies dans la galerie (`src/lib/pick-photos.ts`). Elles sont réduites à 1 440 px
  et réenregistrées, donc sans lieu ni date, puis rangées dans l'espace privé `photos`. Avec une photo, « Mes amis » est présélectionné.
- La première photo est dans `posts.photo`, les suivantes dans `posts.more_photos` : une ancienne version affiche la première.
- Un commentaire reçoit des j'aime et des réponses, sur un seul niveau. Le supprimer supprime ses réponses.
- L'auteur d'une publication peut supprimer tout commentaire dessous. Chacun peut signaler et bloquer.

## Avatar et photo de profil

Il se crée à la première ouverture, avec 150 jetons offerts, ou plus tard dans Profil. Musculature, silhouette, peau, yeux, coiffures et tenues simples sont gratuits ; le reste s'achète en
jetons, après un essai libre. Il remplace l'initiale partout où une personne apparaît, et se voit en pied sur son profil.

- L'avatar se désactive dans le profil. Une photo le remplace : prise dans la galerie, ou reprise de Facebook, Google, X ou LinkedIn
  si le compte y est relié. Apple n'en donne pas, et Instagram n'ouvre plus cet accès aux comptes personnels.
- La photo est recadrée, réduite à 512 px et débarrassée de son lieu et de sa date, puis envoyée dans l'espace privé `portraits` si
  la personne a un compte. Elle est d'abord réservée aux amis. L'ancienne est effacée.
- Le catalogue et les prix sont dans `src/data/avatar.ts`. Un identifiant déjà publié ne doit plus changer.
- Le dessin est dans `src/ui/avatar.tsx`, en vectoriel et sans image. Un vêtement est calculé à partir du corps, donc il va à
  toutes les carrures.
- Une couleur de vêtement s'achète une fois et sert pour le haut, le bas, les chaussures et le couvre-chef.
- La carrure se choisit : elle n'est jamais déduite du poids ou des mesures.
- Avec un compte, l'avatar est enregistré en ligne (`0005_avatars.sql`), visible par tous ou par les amis seulement. À la
  première connexion, celui déjà en ligne passe avant celui créé sur ce téléphone.

## Amigains Premium

Les achats passent par [RevenueCat](https://www.revenuecat.com) (`src/lib/purchases.ts`), qui parle à l'App Store et à
Google Play. **Sans clé RevenueCat, rien n'est en vente et tout reste ouvert** : c'est le cas par défaut, et toujours dans le
navigateur.

| Réservé à Premium | Toujours gratuit |
| --- | --- |
| Programmes personnels à partir du 3e | 2 programmes personnels |
| Tous les programmes proposés, et le conseil du matin choisi parmi eux | « Corps entier, machines » et « Maison sans matériel » |
| Compléments à partir du 3e | 2 compléments et leurs rappels |
| Jour de repos, soirée et montre (et les repas, mis de côté) | Bilan du matin, météo du corps, notifications, pause protégée |
| Résultats de « Ce qui te réussit » | Suivi des séances, exercices, objectifs |
| Trois tenues d'avatar : super-héros, champion de force, fitness néon | Tout le reste du catalogue, avec les jetons gagnés |
| Statistiques sur 1 an et depuis le début | Statistiques jusqu'à 3 mois, historique complet, export |
| Saisons, à partir de la deuxième | Première saison |
| Disques émeraude et aurore | Amis, défis, classement, photos |

Premium ne donne ni XP, ni avantage au classement. Les jetons du jour de repos et des défis de soirée ou de
marche passent par des écrans réservés : ces défis ne sont pas proposés en gratuit. Si l'abonnement s'arrête, rien n'est
effacé : les programmes et les compléments en trop restent utilisables, rappels compris, et l'avatar garde la tenue qu'il
porte jusqu'à ce qu'on en change. Seuls le rappel de soirée et la lecture de la montre s'arrêtent.
Les règles sont dans `src/lib/premium.ts`.

**Une semaine de Premium** s'achète aussi 1 500 jetons, dans la boutique et sur la page Premium, une fois la vente ouverte. À
trois séances par semaine, on gagne environ 440 jetons par semaine, hors badges : il faut trois à quatre semaines régulières. Le
prix est dans `src/lib/economy.ts`. Rien n'est débité et rien ne se renouvelle. Les jetons sont comptés sur le téléphone : une
personne qui modifie ses données ou son horloge peut tricher. Si cela devient fréquent, ce calcul devra passer sur le serveur.

Pour ouvrir la vente :

1. Dans App Store Connect et Google Play Console, signe les contrats de vente, puis crée un abonnement annuel à 29,99 €
   (avec 7 jours d'essai) et un abonnement mensuel à 2,99 €. Les prix se règlent là, jamais dans le code. L'économie affichée
   sur l'année (16 %) est calculée à partir de ces deux prix. L'app affiche « Prix de lancement »
   (`LAUNCH_PRICE` dans `src/lib/premium.ts`) : à retirer le jour de la hausse, ou si elle est abandonnée. Ne pas ajouter de prix barré qui n'a jamais été demandé : c'est
   une pratique commerciale trompeuse.
2. Dans RevenueCat, crée le droit d'accès `premium`, rattache-lui les deux produits, puis crée une offre par défaut avec les
   formules **Annual** et **Monthly**.
3. Renseigne `EXPO_PUBLIC_REVENUECAT_IOS_KEY`, `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` et `EXPO_PUBLIC_PRIVACY_URL`, en local et
   dans les variables d'environnement EAS. Une clé de test (`test_…`) ne doit jamais servir dans une version publiée.
4. Teste un achat, une résiliation et « Retrouver mon achat » sur un vrai téléphone, avec une version de développement.

**Essayer sans vendre** : `EXPO_PUBLIC_PREMIUM_DEMO=1` remplace le magasin par un faux achat, sans paiement, signalé sur la page
Premium (`src/lib/demo.ts`). C'est ce qu'il faut pour un APK d'essai, car une clé de test RevenueCat le ferait planter. Ne jamais
l'activer dans une version envoyée à un magasin.

RevenueCat reçoit les achats et l'identifiant du compte Amigains, jamais l'e-mail ni les séances. La politique de
confidentialité et les fiches des magasins doivent le mentionner.

## Confidentialité

Deux pages web sont prêtes dans `site/`, pas encore en ligne : `confidentialite.html` et `supprimer-mon-compte.html`. Google Play
demande les deux.

1. Remplace chaque `[À COMPLÉTER : …]` (surligné en jaune). `grep -rn "À COMPLÉTER" site` ne doit plus rien trouver.
2. Mets le dossier `site/` en ligne à une adresse publique, puis saisis les deux adresses dans Google Play Console.
3. Renseigne `EXPO_PUBLIC_PRIVACY_URL`, en local et dans les variables d'environnement EAS. Le lien apparaît alors dans les
   réglages, à la connexion et sur la page Premium.

Toute fonction qui envoie une nouvelle donnée en ligne, ou à un nouveau service, doit d'abord être ajoutée à la politique.
La connexion demande d'avoir 15 ans ou plus, et un objectif de poids ne rejoint une cordée qu'avec un accord exprès.

## Notifications

Elles sont programmées par le téléphone, sans serveur, et actives au départ (bilan à 8 h) une fois l'accord du téléphone
donné. `src/lib/reminders.ts` décide quoi envoyer et quand, `src/lib/notify.ts` les programme, un sujet à la fois (matin,
séance, soirée, semaine, compléments, amis).

- Le **bilan du matin** (`src/lib/morning.ts`) demande la météo du corps, dit où en est la semaine, une habitude et
  l'objectif du jour, en musculation, fitness ou bien-être selon l'objectif choisi. Le type de journée vient des défis du
  jour (`src/lib/daily.ts`).
- Les **jours d'entraînement** (`src/lib/schedule.ts`) donnent à chaque jour une séance et une heure, modifiables le matin
  même. Un rappel part une heure avant. Un jour hors de ces habitudes est un jour de repos, pour les défis aussi.
- Sept matins sont calculés d'avance, puis recalculés à chaque séance et à chaque ouverture. Sans ouverture, ils s'arrêtent.
- Un texte de notification se lit écran verrouillé : ni poids, ni sommeil, ni météo du corps.
- L'idée d'**inviter un ami** arrive le premier samedi du mois à 11 h, seulement avec un compte, sans pause, avec une séance
  récente et sans invitation partagée depuis 30 jours.
- iOS garde 64 notifications au plus et le total possible est de 62 : vérifier le total avant d'ajouter un sujet.

Les notifications venues d'autres personnes (encouragement, invitation, duel) demandent un serveur d'envoi : pas encore faites.

## Fin du repos et fin de séance

- **Fin du repos** : `useRestEnd` (`src/ui/rest-end.ts`) joue un son et deux vibrations, quel que soit l'écran ouvert. Le son se
  mélange à la musique et se tait en mode silencieux. Application en arrière-plan ou téléphone verrouillé, c'est la notification qui
  sonne et vibre, avec le même son. « Passer » ne déclenche rien. Le son `assets/sounds/fin_repos.wav` a été créé pour
  l'application.
- **Repos en arrière-plan sur Android** : `modules/rest-timer`, module natif du projet, donc à recompiler. Il affiche le
  compte à rebours, en notification en direct à partir d'Android 16, et sonne à l'heure sans l'autorisation « Alarmes et
  rappels ». Un service court (`shortService`) tient environ trois minutes ; au-delà, des alarmes approximatives de plus
  en plus rapprochées prennent la suite.
- **Durée douteuse** (`src/lib/duration.ts`) : plus de 30 minutes sans série validée, ou trop peu de temps pour les séries
  notées. L'application propose alors une durée avant d'enregistrer. Les heures de validation ne quittent pas le téléphone.
- **Programme tiré d'une séance libre** (`src/lib/routine-from.ts`) : proposé à partir de 3 exercices et 8 séries, sauf séance
  allégée, programme semblable (trois quarts des exercices en commun) ou limite gratuite atteinte.

## Clavier

- **Série validée** : la coche ferme le clavier. La valeur est enregistrée pendant la saisie, rien n'est perdu.
- **Retour dans l'application** : le clavier ne se rouvre jamais seul. `src/app/_layout.tsx` retire le focus en quittant
  l'application ; sur Android, `plugins/clavier-ferme-au-retour.js` règle aussi la fenêtre, ce qui demande de recompiler.

## Noter l'application

La fenêtre de notation d'Apple ou de Google s'ouvre sur l'accueil à partir de la deuxième ouverture, puis une fois par mois,
jamais pendant une séance (`src/lib/review.ts`). Revenir après moins de 30 minutes n'est pas une nouvelle ouverture.

- Les magasins ne disent pas si une note a été donnée. Ils peuvent aussi ne rien afficher : Apple s'arrête à trois demandes
  par an, Google applique son propre quota.
- Une fenêtre maison avant la leur est interdite (règle 5.6.1 d'Apple, consignes de Google). Pour ne plus être sollicité, on
  coupe **Réglages > Me proposer de noter l'app**.
- La ligne **Noter Amigains** apparaît quand `ios.appStoreUrl` et `android.playStoreUrl` sont dans `app.json`. La toucher
  arrête aussi les demandes.
- Rien ne s'affiche sur TestFlight ni dans le navigateur.

## Inviter des amis

Chaque compte a un code personnel (Communauté > Inviter), à partager par n'importe quelle messagerie. La personne qui
l'entre devient amie dans les deux sens. Un code changé ne marche plus. `amigains://invite?code=ABCDEFGH` ouvre l'écran
avec le code rempli, pour une future page web d'invitation.

Quand un nouvel inscrit (compte de moins de 14 jours) entre un code puis termine sa première séance, la personne qui
l'a invité gagne 100 jetons et lui 50, pour dix invités au plus (`INVITE_COINS`). Le serveur dit qui a gagné, le téléphone
ajoute les jetons.

## Ce qui reste sur le téléphone

Repas, compléments, météo du corps, poids, tour de taille, notes du soir, jours de repos, photos du mois et mesures de la montre ne sont jamais envoyés, même
avec un compte. Une photo ne part en ligne que si la personne la publie, une par une, ou la choisit comme photo de profil. La cordée ne reçoit qu'une phrase et
un pourcentage, un duel seulement un pourcentage de progrès.

L'application ne recommande aucun complément, rappelle la limite française de 3 g de créatine par jour, et ne récompense
jamais un repas sauté ni une perte de poids.

## Charte graphique

Les couleurs et la police (Gabarito) sont définies dans `src/ui/theme.ts`, pour les thèmes clair et sombre.
L'application suit le thème du téléphone ; la personne peut choisir dans son profil, carte « Thème ».
Les composants les lisent avec `useColors()` : aucune couleur en dur dans les écrans, sauf celles des disques
olympiques et des marques de connexion. `src/__tests__/theme.test.ts` vérifie les contrastes.

Pour un message ou une confirmation, utilise `notice` et `confirm` (`src/ui/dialogs.ts`), jamais `Alert` de React Native, qui
affiche la fenêtre du téléphone. Ajoute `'danger'` à `confirm` quand l'action efface ou fait quitter quelque chose.

## Dessins des exercices

Exercise data by [RepDB (repdb.co)](https://repdb.co). Tous les dessins viennent de cette seule collection, passée aux
couleurs d'Amigains. `scripts/catalogue/visuels.txt` associe à la main chaque mouvement aux exercices du catalogue, puis
`scripts/catalogue/visuels.py` prépare les images et `src/data/visuals.ts`. Un exercice sans dessin montre son muscle.
La mention de RepDB, dans les réglages de l'application, est obligatoire. Voir `THIRD_PARTY_NOTICES.md`.

## Langues

L'application suit la langue du téléphone, en français ou en anglais (l'anglais sert aussi aux autres langues). La personne
peut choisir dans son profil, carte « Langue ».

- Dans le code, un texte reste écrit en français et passe par `tr('Texte {0}', valeur)`. Un mot accordé passe par
  `plural(n, 'séance')`, une constante par `localized(...)`. Sa traduction va dans `src/i18n/en.ts`, rangée sous le texte français.
- `src/__tests__/i18n.test.ts` refuse un texte sans traduction ou écrit sans passer par `tr`.
- Les noms donnés par l'application (séances, programmes, aliments) sont enregistrés et publiés en français, puis traduits
  à l'affichage par `savedName`. Ce que la personne écrit n'est jamais traduit.
- Les explications anglaises des exercices sont dans `src/data/exercises.en.json`, écrit par `npm run catalogue`.
- Les demandes d'autorisation d'iOS se traduisent dans `locales/en.json`.

Pour ajouter une langue : un fichier à côté de `src/i18n/en.ts`, puis `LANGUAGES` et les dictionnaires de
`src/i18n/index.ts`, `src/data/catalog.ts`, et `app.json` (`supportedLocales` et `locales`).

## Vérifier

```bash
npm run typecheck
npm run lint
npm test
```

Les droits d'accès de la base se testent sur un Postgres vide :

```bash
createdb sc_test
psql -d sc_test -f supabase/tests/stub_supabase.sql \
  -f supabase/migrations/0001_communaute.sql -f supabase/migrations/0002_ensemble.sql \
  -f supabase/migrations/0003_invitations.sql -f supabase/migrations/0004_recompenses_invitations.sql \
  -f supabase/migrations/0005_avatars.sql -f supabase/migrations/0006_publications.sql \
  -f supabase/migrations/0007_sauvegarde_conditions.sql -f supabase/migrations/0008_signalements.sql -f supabase/migrations/0009_signalements_droits.sql \
  -f supabase/tests/rls.sql -f supabase/tests/ensemble.sql -f supabase/tests/invitations.sql \
  -f supabase/tests/recompenses_invitations.sql -f supabase/tests/avatars.sql -f supabase/tests/publications.sql \
  -f supabase/tests/sauvegarde_conditions.sql -f supabase/tests/signalements.sql
```

## Publier sur Google Play

1. `npx eas-cli@latest build --platform android --profile production` prépare le fichier `.aab`. Expo crée et garde la clé de
   signature : ne la perds pas, les mises à jour en dépendent.
2. Dans la Play Console, crée l'application, puis un **test fermé**, et dépose le fichier `.aab`.
3. Un compte personnel récent doit garder [12 testeurs inscrits pendant 14 jours de
   suite](https://support.google.com/googleplay/android-developer/answer/14151465) avant de demander la mise en ligne.
4. Ensuite, `npx eas-cli@latest submit --platform android` envoie les nouvelles versions en brouillon dans ce test fermé.

Pour un essai direct sur un téléphone, sans magasin : `npx eas-cli@latest build --platform android --profile preview` (fichier `.apk`).

## Avant une publication sur les magasins

- Comptes Apple Developer et Google Play, puis `npx eas-cli@latest build` et `submit`.
- `EXPO_PUBLIC_DOWNLOAD_URL` : adresse de téléchargement ajoutée au message d'invitation. Sans elle, il ne contient que
  le code.
- `ios.appStoreUrl` et `android.playStoreUrl` dans `app.json`, une fois les fiches créées, pour la ligne « Noter Amigains ».
- Politique de confidentialité et adresse de contact publiques. Elle doit couvrir les données de santé lues sur la
  montre ; Google demande en plus une déclaration pour Health Connect.
- Open Food Facts demande que chaque application s'identifie (nom et adresse de contact) : à ajouter à l'appel de
  `src/lib/food.ts` une fois l'adresse publique choisie.
- Modération : les signalements arrivent dans la table `reports`, les mots refusés sont dans `banned_words`.
  Les cercles réunissent des inconnus : il faut quelqu'un pour lire les signalements avant de les ouvrir à tous.
- L'identifiant `com.amigains.app` (`app.json`) ne peut plus changer après la première publication.

## Catalogue

`npm run catalogue` reconstruit `src/data/exercises.json` et `src/data/exercises.en.json`. Voir [les contenus tiers](THIRD_PARTY_NOTICES.md).
