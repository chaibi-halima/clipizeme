# ClipizeMe

[![CI](https://github.com/chaibi-halima/clipizeme/actions/workflows/ci.yml/badge.svg)](https://github.com/chaibi-halima/clipizeme/actions/workflows/ci.yml)

L'outil des créatrices et créateurs de contenu qui travaillent avec des marques : collabs, droits d'usage,
argent et planning de publications, au même endroit. Application web et app Android.

<p>
  <img src="clipizeme/store/captures/1-accueil.png" width="200" alt="Accueil : argent à encaisser et tâches à traiter">
  <img src="clipizeme/store/captures/2-droits.png" width="200" alt="Droits d'usage et dépassements">
  <img src="clipizeme/store/captures/4-contenus-calendrier.png" width="200" alt="Calendrier des contenus">
  <img src="clipizeme/store/captures/5-contenus-production.png" width="200" alt="Tableau de production">
</p>

## Fonctionnalités

- **Argent** : ce qui reste à encaisser, réparti entre encaissé, à facturer, signé et en discussion ; les paiements en retard remontent dans les tâches.
- **Collabs** : suivi de chaque marque de la demande au paiement, livrables, cadeaux, comparaison avec tes tarifs. Un message de marque collé dans l'app est transformé en collab, avec une réponse préparée. Rappel du contrat écrit obligatoire au-delà de 1 000 € HT par marque et par an.
- **Droits d'usage** : jours de diffusion après la fin des droits, montant à réclamer et preuves à joindre.
- **Contenus** : calendrier du mois par réseau, tableau de production en glisser-déposer, report des retards sur les jours libres, idées, simulateur de feed Instagram, suivi des abonnés et des objectifs.
- **Sur le téléphone** : vidéo filmée ou choisie dans la galerie, partage vers TikTok ou Instagram avec la légende copiée, rappels 30 minutes avant chaque publication et la veille de chaque livrable.
- **Données** : export et import complets, suppression du compte avec toutes ses données, [règles de confidentialité](clipizeme/src/app/confidentialite/page.tsx).

## Technique

| | |
|---|---|
| Interface | React 19, TypeScript strict, Next.js 16 (App Router, Turbopack) |
| Serveur | Routes API Next.js, PostgreSQL 16 dans Docker (`compose.yaml`), validation zod, sessions par cookie httpOnly (web) ou jeton (app) |
| Mobile | Capacitor 9 : l'interface est exportée en fichiers statiques dans l'app Android et appelle l'API à distance ; plugin natif pour filmer |
| Tests | `node:test` sur la logique métier et sur l'accès à la base (cloisonnement entre comptes) |

Pas de service tiers : polices embarquées, aucune mesure d'audience, aucune publicité.

## Démarrer

Sur Ubuntu, avec Node.js 24 et Docker :

```sh
cd clipizeme
bash installer.sh   # .env, base PostgreSQL dans Docker, dépendances, construction
npm start           # http://localhost:4321
```

Dans Docker (app et base) : `docker compose up -d --build app`, puis http://localhost:8080.

En développement : `npm run dev`. Vérifications : `npm run types && npm test && npm run test:db`.

À chaque push, GitHub Actions vérifie les types, les tests (avec une base PostgreSQL temporaire) et les builds web, mobile et Docker ; sur `main`, l'image est publiée sur `ghcr.io/chaibi-halima/clipizeme`.

L'installation détaillée, l'app Android, les visuels du Play Store et la sauvegarde de la base sont décrits dans
[clipizeme/LISEZ-MOI.md](clipizeme/LISEZ-MOI.md).

## Organisation

```
clipizeme/
├── src/app/            pages (.tsx) et routes de l'API (api/**/route.ts)
├── src/components/     écrans React, store des données, appels API, fonctions natives
├── src/lib/            règles métier sans interface (contrats, dépassements, dates, rappels…)
├── src/lib/server/     base de données, comptes, sessions, vidéos
├── db/                 migrations SQL
├── tests/              tests node:test
├── android/            projet Android (Capacitor)
└── store/              icône, image de présentation, captures et textes du Play Store
```

## État du projet

L'application web et l'app Android fonctionnent en local. La mise en ligne de l'API et la publication sur le
Play Store sont prévues pour une étape suivante.
