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

## App mobile (en préparation)

Les pages peuvent aussi être construites en fichiers statiques, pour les embarquer dans une app mobile (Capacitor). Elles parlent alors au serveur en ligne avec un jeton, sans cookie.

    NEXT_PUBLIC_API_URL=https://ton-serveur.fr npm run build:mobile   # → dossier build-mobile/

- Les routes API sont des fichiers `.ts` et les pages des `.tsx` : le build mobile ne garde que les `.tsx`. Une nouvelle page doit donc être un `.tsx`.
- Ne mets pas `NEXT_PUBLIC_API_URL` dans `.env` : `npm run build` refuse de construire le site avec.
- Le serveur accepte les origines de l'app listées dans `APP_ORIGINS` (voir `.env.example`).
- `scripts/test-mode-app.sh` lance une copie du projet en mode app, pour essayer dans le navigateur.

### Android (Capacitor 9)

Il faut Node 24 (`/snap/bin/node`), Java 21 et le SDK Android (`~/Android/Sdk`, indiqué dans `android/local.properties`).

    npm run android:local   # pages + projet Android, branchés sur npm run dev de l'ordinateur (10.0.2.2:4321 vu de l'émulateur)
    NEXT_PUBLIC_API_URL=https://ton-serveur.fr npm run android   # version à publier
    cd android && ./gradlew assembleDebug   # → android/app/build/outputs/apk/debug/app-debug.apk

`android:local` autorise le http non chiffré (réglage de test). `npm run android` avec une adresse en https le retire : relance-le toujours avant de construire une version à publier ou de commiter `android/`.

L'icône de l'app et l'écran de démarrage sont dessinés en vectoriel dans `android/app/src/main/res/drawable/`. L'icône du Play Store (PNG 512×512) est `store/icon-512.png`. Pour la refaire après avoir modifié `store/icon-512.svg` :

    node -e 'require("sharp")("store/icon-512.svg").png().toFile("store/icon-512.png")'

L'image de présentation du Play Store (1024×500) est `store/feature-1024x500.png`, rendue depuis `store/feature-1024x500.html` par Chrome (il faut internet pour les polices) :

    google-chrome --headless=new --hide-scrollbars --user-data-dir="$(mktemp -d)" --window-size=1024,500 --force-device-scale-factor=1 --virtual-time-budget=8000 --screenshot="$PWD/store/feature-1024x500.png" "file://$PWD/store/feature-1024x500.html"

#### Captures du Play Store

`store/captures/` contient les 7 captures à publier (1080×1920) : une légende au-dessus d'une capture brute de `store/captures/brut/`. Les légendes sont dans `store/captures/cadre.html`. Pour les refaire :

1. Lance `scripts/test-mode-app.sh 4410` et, dans la copie temporaire, ajoute `devIndicators: false,` dans `next.config.ts` (sinon la bulle « N » du serveur de dev apparaît sur les captures).
2. Crée un compte de test (ex. « Léa ») par l'API et garde son jeton :

        curl -X POST http://localhost:4410/api/register -H "Content-Type: application/json" -H "X-Clipizeme-Client: app" -H "Origin: http://127.0.0.1:4410" -d '{"name":"Léa","password":"…"}'

3. Prends les captures brutes, avec les données d'exemple (`--sample` les charge sur le compte) :

        google-chrome --headless=new --hide-scrollbars --user-data-dir="$(mktemp -d)" --remote-debugging-port=9444 about:blank &
        node store/captures/captures.mjs 9444 http://127.0.0.1:4410 <jeton> /tmp/brut --sample / /droits/ /collabs/ /contenus/calendrier/ "/contenus/production/#.board|128" /a-traiter/ /argent/

4. Copie-les dans `store/captures/brut/` sous les noms `1-accueil.png`… `7-argent.png`, puis ajoute les légendes :

        cd store/captures && for n in 1 2 3 4 5 6 7; do google-chrome --headless=new --hide-scrollbars --user-data-dir="$(mktemp -d)" --window-size=1080,1920 --force-device-scale-factor=1 --virtual-time-budget=8000 --screenshot="$PWD/$(ls brut | grep "^$n-")" "file://$PWD/cadre.html?n=$n"; done

5. Supprime le compte de test.

## Reprendre les données de la première version

Dans l'ancienne : Mon compte > Exporter mes données. Dans la nouvelle : crée un compte, puis Mon compte > Importer.

## Organisation

- `src/app` : pages (`.tsx`) et routes du serveur (`api`, en `.ts`)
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
