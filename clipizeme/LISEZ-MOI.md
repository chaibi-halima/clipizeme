# ClipizeMe

React 19, TypeScript, Next.js 16 et PostgreSQL.

## Installer sur Ubuntu

    sudo snap install node --classic --channel=24/stable
    bash installer.sh

Le script installe PostgreSQL si besoin, crée la base `clipizeme` avec un mot de passe aléatoire (dans `.env`), puis construit l'app.

## Utiliser

    npm start        # http://localhost:4321
    npm run dev      # même adresse, avec mise à jour en direct quand tu modifies le code

Arrête d'abord l'ancienne version : elle utilise la même adresse.

## Reprendre les données de la première version

Dans l'ancienne : Mon compte > Exporter mes données. Dans la nouvelle : crée un compte, puis Mon compte > Importer.

## Organisation

- `src/app` : pages et routes du serveur (`api`)
- `src/components` : écrans React ; `store.tsx` garde les données et enregistre les changements
- `src/lib` : règles métier (seuil de contrat, dépassements, lecture des messages), sans interface
- `src/lib/server` : base de données, comptes, sessions
- `db` : tables. Pour les modifier, ajoute un fichier `002_...sql`, puis lance `npm run db`

## Vérifier

    npm run types && npm test && npm run test:db

## Sauvegarder et restaurer

    (set -a; . ./.env; pg_dump "$DATABASE_URL" > sauvegarde.sql)

Pour restaurer, charge ce fichier avec `psql` dans une base vide.

## Avant une mise en ligne

HTTPS avec `COOKIE_SECURE=true`, limite des essais de connexion partagée entre serveurs, récupération du mot de passe par e-mail, suppression du compte, sauvegardes automatiques et relecture de sécurité. Ne partage jamais le fichier `.env`.
