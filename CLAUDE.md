# ClipizeMe

App pour créatrices et créateurs de contenu : collabs avec les marques, droits d'usage, argent, calendrier et
production des contenus, simulateur de feed Instagram. Web (Next.js) et app Android (Capacitor).
L'app Next.js est dans `clipizeme/` : toutes les commandes se lancent depuis ce dossier.

Réponds toujours en français.

## Commandes
- `npm run dev` : serveur de dev sur http://127.0.0.1:4321 (souvent déjà lancé par l'utilisatrice : ne pas le relancer)
- `npm run types` : TypeScript ; `npm test` : tests rapides (`node:test`) ; `npm run test:db` : tests avec PostgreSQL
- `npm run db` : applique les migrations de `db/` ; `npm run build` ; `npm run build:mobile` (export statique de l'app)
- Base : PostgreSQL 16 dans Docker (`compose.yaml`, `127.0.0.1:5433`, données dans `~/clipizeme-data/postgres`) ; `docker compose ps`, `docker compose exec db psql -U clipizeme`
- App dans Docker (`Dockerfile`, service `app`) : `docker compose up -d --build app` → http://localhost:8080, même base et mêmes vidéos que `npm run dev`
- `scripts/sauvegarde.sh` : sauvegarde de la base et des vidéos (lancée chaque nuit par un minuteur systemd)
- `scripts/test-mode-app.sh <port>` : copie temporaire en mode app, pour tester sans toucher au serveur de dev

## Stack
Next.js 16 (Turbopack), React 19, TypeScript strict lancé directement par Node 24, PostgreSQL (`pg`), zod,
Capacitor 9 (Android). Pas d'ESLint, pas de Jest : les tests utilisent `node:test`.
Next.js 16 diffère de ce que tu connais : lis `clipizeme/node_modules/next/dist/docs/` avant d'écrire du code Next
(voir `clipizeme/AGENTS.md`, réécrit par `next dev`).

## Architecture
- `src/app/(app)/…/page.tsx` : écrans ; `src/components/` : composants clients, store, appels API (`api.ts`), natif (`native.ts`)
- `src/app/api/**/route.ts` : API ; `src/lib/server/` : authentification, base, HTTP, vidéos (jamais importé côté client)
- `src/lib/` : logique métier pure (domaine, dates, rappels, validation zod, types), testée dans `tests/`
- `db/NNN_*.sql` : migrations, appliquées une seule fois dans l'ordre

## Web et app mobile
- Le même code client sert au web (cookie httpOnly) et à l'app (jeton Bearer). `NEXT_PUBLIC_API_URL` définie = mode app (`IN_APP`).
- L'app embarque l'export statique (`BUILD_TARGET=mobile`, dossier `build-mobile`) et appelle l'API à distance :
  rien dans les pages ne doit empêcher cet export.
- Routes appelées par l'app : `route(...)`, `requireUser()`, `export const OPTIONS = preflight` (voir le skill `api-endpoint`).
- Plugins Capacitor : ne jamais renvoyer le proxy d'un plugin depuis une fonction async (l'envelopper dans un objet).
- L'API n'est pas encore en ligne : l'app de test parle au serveur de dev de l'ordinateur via `adb reverse`.

## Installer l'app sur le téléphone (Samsung, débogage sans fil)
```sh
export PATH=$HOME/Android/Sdk/platform-tools:$PATH
adb devices                                  # sinon : adb mdns services, puis adb connect <ip:port> (_adb-tls-connect)
adb reverse tcp:4321 tcp:4321
NEXT_PUBLIC_API_URL=http://localhost:4321 npm run android
(cd android && ./gradlew -q assembleDebug && adb install -r app/build/outputs/apk/debug/app-debug.apk)
adb shell monkey -p fr.clipizeme.app -c android.intent.category.LAUNCHER 1
```
Cela ajoute la config de test HTTP en clair (`AndroidManifest.xml`, `res/xml/network_security_config.xml`) :
**avant tout commit**, lance `npx cap sync android` sans la variable pour la retirer.

## Conventions
- Textes de l'interface en français. Pas de `any`. Imports internes avec l'alias `@/` et l'extension `.ts`.
- Toute requête SQL est paramétrée et filtrée sur `user_id`.
- Polices auto-hébergées via `next/font` : jamais de requête vers un CDN (engagement de la page de confidentialité).
- Nouvelle logique dans `src/lib/` = nouveau test dans `tests/`.

## Données
- Ne jamais modifier les données du compte réel « Halima » : seulement le consulter.
- Pour tester, créer des comptes temporaires (`test-…`) sur la base locale, puis les supprimer.

## Automatismes (hooks dans `.claude/settings.json`)
- Début de session : état git, rappel si la config Android de test est présente, serveur de dev lancé ou non.
- Avant la fin de ton tour : `tsc` et, si `src/lib/` ou `tests/` a changé, `npm test` ; en cas d'échec tu dois corriger.
- `package-lock.json`, `.env*`, `next-env.d.ts` et les dossiers générés (`.next`, `build-mobile`, `videos`, builds Android) sont protégés en écriture.

## Git
- Commiter et pousser **uniquement** quand l'utilisatrice le demande (« commite et push »), un commit par sujet.
- Auteur : `git commit --author="Halima CHAIBI <chaibihalima2015@gmail.com>"`, sans ligne `Co-Authored-By`.
- Messages de commit en français, qui disent ce qui change pour l'utilisatrice.
