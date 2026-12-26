# SportCompanion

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
retour `sportcompanion://`.

## Activer les comptes et la communauté

1. Crée un projet sur [supabase.com](https://supabase.com/dashboard).
2. Dans **SQL Editor**, exécute `supabase/migrations/0001_communaute.sql`.
3. Copie `.env.example` en `.env.local` et renseigne l'URL et la clé publique du projet.
4. Dans **Authentication > URL Configuration**, ajoute `sportcompanion://auth/callback` aux adresses de redirection.
5. Dans **Authentication > Providers**, active les réseaux voulus. Chacun demande un identifiant et un secret créés sur
   son portail développeur, avec comme adresse de retour `https://<projet>.supabase.co/auth/v1/callback` :

   | Réseau | Fournisseur Supabase | Portail |
   | --- | --- | --- |
   | Google | Google | console.cloud.google.com |
   | Facebook | Facebook | developers.facebook.com |
   | X (Twitter) | X / Twitter (OAuth 2.0) | developer.x.com |
   | LinkedIn | LinkedIn (OIDC) | linkedin.com/developers |
   | Apple | Apple (ajouter aussi l'identifiant `com.dubdubtoinou.sportcompanion`) | developer.apple.com |

6. Pour la connexion par e-mail, ajoute `{{ .Token }}` au modèle **Magic Link** afin que le message contienne le code.

**Instagram** n'est pas proposé pour se connecter : Meta a
[fermé en décembre 2024](https://developers.facebook.com/blog/post/2024/09/04/update-on-instagram-basic-display-api)
l'API ouverte aux comptes personnels. Le compte Instagram s'affiche à la place sur le profil public.

**Apple** est là parce que l'App Store exige (règle 4.8) une option équivalente respectueuse de la vie privée dès qu'une
application propose Google, Facebook, X ou LinkedIn.

## Gamification

Tout est calculé dans `src/lib/game.ts` à partir de l'historique, sans donnée supplémentaire à stocker.

- **Streak** : semaines consécutives où l'objectif hebdomadaire est atteint. Il est hebdomadaire et non quotidien pour
  que les jours de repos ne soient jamais pénalisés.
- **XP et niveaux** : gagnés par séance, exercice, série et record, avec un plafond par séance.
- **Jetons** : gagnés par séance, exercice, record, quête et badge. Rien ne les dépense pour l'instant.
- **Quêtes** : trois par jour, trois par semaine et un défi par mois, tirés de façon stable selon la date.
- **Classement** : XP de la semaine entre amis, c'est-à-dire entre personnes abonnées l'une à l'autre.

L'XP du classement est calculée sur le téléphone puis envoyée, avec un plafond de 500 par séance côté serveur. Si les
jetons prennent un jour une valeur réelle, ce calcul devra passer sur le serveur.

## Charte graphique

Les couleurs et la police (Gabarito) sont définies dans `src/ui/theme.ts`, pour les thèmes clair et sombre.
Les composants les lisent avec `useColors()` : aucune couleur en dur dans les écrans, sauf celles des disques
olympiques et des marques de connexion. `src/__tests__/theme.test.ts` vérifie les contrastes.

## Vérifier

```bash
npm run typecheck
npm run lint
npm test
```

Les droits d'accès de la base se testent sur un Postgres vide :

```bash
createdb sc_test
psql -d sc_test -f supabase/tests/stub_supabase.sql -f supabase/migrations/0001_communaute.sql -f supabase/tests/rls.sql
```

## Avant une publication sur les magasins

- Comptes Apple Developer et Google Play, puis `npx eas-cli@latest build` et `submit`.
- Politique de confidentialité et adresse de contact publiques.
- Modération : les signalements arrivent dans la table `reports`, les mots refusés sont dans `banned_words`.
- L'identifiant `com.dubdubtoinou.sportcompanion` (`app.json`) ne peut plus changer après la première publication.

## Catalogue

`npm run catalogue` reconstruit `src/data/exercises.json`. Voir [les contenus tiers](THIRD_PARTY_NOTICES.md).
