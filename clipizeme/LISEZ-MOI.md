# ClipizeMe

React 19, TypeScript, Next.js 16 et PostgreSQL (dans Docker).

## Installer sur Ubuntu

Il faut Node.js 24 et Docker ([installer Docker](https://docs.docker.com/engine/install/ubuntu/), puis `sudo usermod -aG docker $USER` et rouvre ta session).

    sudo snap install node --classic --channel=24/stable
    bash installer.sh

Le script crée `.env` avec un mot de passe aléatoire, démarre la base PostgreSQL dans Docker (`compose.yaml`), crée les tables, puis construit l'app.

## Base de données

La base tourne dans un conteneur Docker (PostgreSQL 16), sur `127.0.0.1:5433`, jamais sur le réseau. Elle redémarre toute seule avec l'ordinateur.

    docker compose ps            # état de la base
    docker compose up -d db      # la démarrer
    docker compose stop db       # l'arrêter, sans rien effacer
    docker compose logs db       # ses messages

Ses données sont dans `~/clipizeme-data/postgres` (ou `CLIPIZEME_DB_DIR`), pas dans un volume Docker : même `docker compose down -v` ne les efface pas. Ne supprime pas ce dossier.

Pour l'ouvrir dans VS Code (extension Database Client ou SQLTools) : hôte `127.0.0.1`, port `5433`, utilisateur et base `clipizeme`, mot de passe : `POSTGRES_PASSWORD` dans `.env`. Ou en ligne de commande :

    docker compose exec db psql -U clipizeme

### Passer la base dans Docker (installation d'avant, sur le PostgreSQL d'Ubuntu)

1. Arrête `npm run dev`, `npm start` et toute copie en mode app : plus rien ne doit écrire dans la base.
2. Fais une sauvegarde : `scripts/sauvegarde.sh`.
3. Ajoute dans `.env` la ligne `POSTGRES_PASSWORD=` suivie du mot de passe de `DATABASE_URL`, puis démarre la base : `docker compose up -d --wait db`.
4. Charge la sauvegarde dans la base Docker :

        gunzip -c ~/Documents/sauvegardes/clipizeme-AAAA-MM-JJ-HHMM.sql.gz | docker compose exec -T db psql -q -v ON_ERROR_STOP=1 --single-transaction -U clipizeme

5. Dans `DATABASE_URL`, mets `clipizeme` comme utilisateur et comme base, et `5433` comme port. Vérifie avec `npm run test:db`, puis relance l'app.

Le PostgreSQL d'Ubuntu garde ses données : remettre l'ancien `DATABASE_URL` suffit pour revenir en arrière. Quand tout marche depuis quelques jours, tu peux l'arrêter (`sudo systemctl disable --now postgresql`).

## Utiliser

    npm start        # http://localhost:4321
    npm run dev      # même adresse, avec mise à jour en direct quand tu modifies le code

Arrête d'abord l'ancienne version : elle utilise la même adresse.

### Dans Docker

L'app entière (site web + API) tourne aussi dans un conteneur, à côté de la base : c'est la version « comme en ligne », celle qu'on enverra chez l'hébergeur. Pour développer, `npm run dev` reste plus pratique.

    docker compose up -d --build app   # construit l'image et lance l'app : http://localhost:8080
    docker compose logs -f app         # ses messages
    docker compose stop app            # l'arrêter

- Elle utilise **la même base** que `npm run dev` et les mêmes vidéos (`videos/`, partagé avec le conteneur) : tes vraies données.
- Relance `docker compose up -d --build app` après chaque modification du code : l'image ne se met pas à jour toute seule.
- L'image (`Dockerfile`) ne contient ni `.env`, ni code source, ni projet Android. Les migrations passent à chaque démarrage, et l'app tourne avec un utilisateur sans droits d'administrateur.
- Réglages lus dans `.env` : `POSTGRES_PASSWORD`, et en option `COOKIE_SECURE`, `APP_ORIGINS`, `VIDEO_SECRET`.
- Pour brancher l'app du téléphone dessus plutôt que sur `npm run dev` : `adb reverse tcp:4321 tcp:8080`.
- Comme la base, elle redémarre avec l'ordinateur tant que tu ne l'as pas arrêtée.

## App mobile

Les pages sont aussi construites en fichiers statiques, embarqués dans l'app Android (Capacitor). Elles parlent alors au serveur avec un jeton, sans cookie. Tant que l'API n'est pas en ligne, l'app de test parle au serveur de dev de l'ordinateur.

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

#### Installer sur un vrai téléphone (débogage sans fil)

L'outil `adb` est dans `~/Android/Sdk/platform-tools` : commence par `export PATH=$HOME/Android/Sdk/platform-tools:$PATH`.

1. Sur le téléphone : Paramètres › Options de développement › **Débogage sans fil**, sur le même Wi‑Fi que l'ordinateur.
2. La première fois seulement, appaire l'ordinateur : « Associer l'appareil avec un code d'association » donne une adresse et un code, puis :

        adb pair <ip>:<port>        # puis le code affiché sur le téléphone

3. Connecte-toi. Le port change à chaque activation : `adb mdns services` donne l'adresse de la ligne `_adb-tls-connect`.

        adb mdns services
        adb connect <ip>:<port>
        adb devices

4. Construis et installe l'app, branchée sur `npm run dev` de l'ordinateur (`adb reverse` fait passer `localhost:4321` du téléphone vers l'ordinateur) :

        adb reverse tcp:4321 tcp:4321
        NEXT_PUBLIC_API_URL=http://localhost:4321 npm run android
        (cd android && ./gradlew assembleDebug && adb install -r app/build/outputs/apk/debug/app-debug.apk)

Le serveur de dev doit rester lancé pour que l'app marche. Au premier lancement après une modification, il prépare chaque page d'API : l'ouverture peut prendre quelques secondes.

Si `adb devices` liste deux fois le téléphone (nom `adb-…` et adresse IP), ajoute `-s <ip>:<port>` aux commandes `adb`, ou `export ANDROID_SERIAL=<ip>:<port>`.

Cette version de test modifie `android/app/src/main/AndroidManifest.xml` et crée `res/xml/network_security_config.xml` (ignoré par git). **Avant de commiter**, lance `npx cap sync android` sans `NEXT_PUBLIC_API_URL` pour retirer la ligne ajoutée au manifeste.

#### Icône et image de présentation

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

Dans l'ancienne : Mon compte > Exporter mes données. Dans la nouvelle : crée un compte, puis Mon compte > Importer un export.

## Organisation

- `src/app` : pages (`.tsx`) et routes du serveur (`api`, en `.ts`)
- `src/components` : écrans React ; `store.tsx` garde les données et enregistre les changements ; `native.ts` et `videos.ts` : fonctions du téléphone (rappels, vidéo, partage)
- `src/lib` : règles métier (seuil de contrat, dépassements, lecture des messages, rappels), sans interface
- `src/lib/server` : base de données, comptes, sessions, fichiers vidéo
- `db` : tables. Pour les modifier, ajoute le fichier suivant (`003_...sql`, sans toucher aux précédents), puis lance `npm run db`
- `tests` : tests `node:test` (`npm test` sans base, `npm run test:db` avec PostgreSQL)
- `android` : projet Android (Capacitor) ; `store` : visuels et textes du Play Store

## Vérifier

    npm run types && npm test && npm run test:db

## Intégration continue (GitHub Actions)

`.github/workflows/ci.yml` se lance à chaque push sur `main`, à chaque pull request, ou à la main (onglet Actions › CI › Run workflow) :

1. **Types, tests et builds** : `npm ci`, `npm run types`, `npm test`, migrations et `npm run test:db` sur une base PostgreSQL 16 temporaire (jamais la vraie), `npm run build`, `npm run build:mobile`, et vérification qu'aucune page n'appelle Google Fonts.
2. **Image Docker** : construite à chaque fois. Sur `main` seulement, et si tout le reste est passé, elle est publiée sur `ghcr.io/chaibi-halima/clipizeme`, avec les étiquettes `latest` et le début du numéro de commit.

Un échec affiche une croix rouge à côté du commit sur GitHub, et GitHub t'envoie un e-mail. Aucun secret n'est à configurer : la publication utilise le jeton fourni par GitHub au workflow.

Pour récupérer l'image publiée (dépôt privé : connexion avec un jeton GitHub ayant le droit `read:packages`) :

    docker pull ghcr.io/chaibi-halima/clipizeme:latest

## Sauvegarder et restaurer

    scripts/sauvegarde.sh               # sauvegarde maintenant
    scripts/sauvegarde.sh --installer   # puis chaque jour, automatiquement
    scripts/sauvegarde.sh --retirer     # arrête les sauvegardes automatiques

Les copies vont dans `~/Documents/sauvegardes` (ou `SAUVEGARDE_DIR`), lisibles par toi seule :

- la base, compressée : `clipizeme-AAAA-MM-JJ-HHMM.sql.gz`. Les 30 plus récentes sont gardées (`SAUVEGARDE_GARDER`) ;
- les vidéos, dans `videos/`. Rien n'y est effacé, pour qu'une vieille copie de la base retrouve encore ses vidéos.

`--installer` crée un minuteur systemd de l'utilisateur, qui se lance chaque jour à minuit. Si l'ordinateur était éteint, il se lance au démarrage suivant. Pour le suivre :

    systemctl --user list-timers clipizeme-sauvegarde.timer
    journalctl --user -u clipizeme-sauvegarde.service

En cas d'échec (base Docker arrêtée, `.env` absent), une notification s'affiche sur le bureau. Le script utilise le `pg_dump` de l'ordinateur s'il est installé (paquet `postgresql-client`, version 16 ou plus), sinon celui du conteneur.

Les copies sont sur le même disque que la base : elles protègent d'une erreur, pas d'une panne du disque. Copie de temps en temps `~/Documents/sauvegardes` sur une clé ou un disque externe.

Pour restaurer : arrête l'app, vide la base, charge une copie, puis remets les vidéos dans `videos/`. **Vider la base efface tout ce qu'elle contient** : fais d'abord une sauvegarde de l'état actuel.

    scripts/sauvegarde.sh
    docker compose exec -T db psql -U clipizeme -c 'DROP SCHEMA public CASCADE; CREATE SCHEMA public;'
    gunzip -c ~/Documents/sauvegardes/clipizeme-AAAA-MM-JJ-HHMM.sql.gz | docker compose exec -T db psql -q -v ON_ERROR_STOP=1 --single-transaction -U clipizeme
    rsync -a ~/Documents/sauvegardes/videos/ videos/

## Limites contre les abus

- **Connexion** : 8 échecs par compte et 30 par adresse en 10 minutes, puis attente. Au plus 4 vérifications de mot de passe en même temps (32 en attente, au-delà : « serveur occupé »).
- **Inscription** : 5 comptes par heure et par adresse, 50 par heure en tout.
- **Suppression du compte** : 5 mauvais mots de passe en 10 minutes.
- **Place par compte** : 2 Go de vidéos (500 Mo par vidéo) et 200 Mo de photos (3 Mo par photo).
- **Nettoyage** : une photo retirée, et les photos et vidéos d'un contenu supprimé, sont effacées un jour plus tard (le temps d'annuler).

Réglages dans `src/app/api/login/route.ts`, `register/route.ts`, `src/lib/server/photos.ts` et `videos.ts`.

## Avant une mise en ligne

HTTPS : en production, le cookie de session est réservé au https par défaut (ne mets pas `COOKIE_SECURE=false` sur le serveur). Un proxy devant l'app (Caddy, Nginx) qui transmet l'en-tête `Host` d'origine et **ajoute** l'adresse du client à `X-Forwarded-For` : les limites par adresse en dépendent. Limite des essais de connexion partagée entre serveurs, récupération du mot de passe par e-mail, sauvegardes automatiques et relecture de sécurité. Ne partage jamais le fichier `.env`.

Déjà en place : suppression du compte (Mon compte › Supprimer mon compte, avec toutes les données et les vidéos) et page publique des règles de confidentialité (`/confidentialite`). Dans `src/app/confidentialite/page.tsx`, remplace d'abord les trois mentions entre crochets : nom de l'éditeur, e-mail de contact, hébergeur et pays.

Pour l'app : construis-la avec l'adresse en https de l'API, puis une version signée (AAB) pour le Play Store. Les textes et visuels de la fiche sont dans `store/`, les réponses au questionnaire « Sécurité des données » dans `store/securite-des-donnees.md`.
