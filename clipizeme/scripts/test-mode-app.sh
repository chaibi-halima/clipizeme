#!/usr/bin/env bash
# Lance ClipizeMe en « mode app » pour tester à la main ce que fera l'app mobile (Capacitor) :
# la page et l'API sont sur deux origines différentes, et la session passe par un jeton, pas par un cookie.
#
#   page (joue l'app)  : http://127.0.0.1:PORT
#   API  (joue le serveur en ligne) : http://localhost:PORT/api/...
#
# Le projet est copié dans un dossier temporaire : rien n'est modifié ici, et ton `npm run dev`
# peut continuer de tourner à côté. La copie utilise la même base que .env : les comptes créés
# pendant le test y restent (à supprimer ensuite depuis l'app ou en base).
#
# Usage : scripts/test-mode-app.sh [port]   (port par défaut : 4400)  —  Ctrl+C pour arrêter.
set -euo pipefail
cd "$(dirname "$0")/.."

port="${1:-4400}"
if [ ! -f .env ]; then echo "Il manque le fichier .env : lance d'abord ./installer.sh"; exit 1; fi
if [ ! -d node_modules ]; then echo "Il manque node_modules : lance d'abord npm ci"; exit 1; fi
if (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null; then echo "Le port $port est déjà pris. Essaie : $0 <autre port>"; exit 1; fi

copy="$(mktemp -d "${TMPDIR:-/tmp}/clipizeme-mode-app.XXXXXX")"
cleanup() { rm -rf "$copy"; echo; echo "Copie temporaire supprimée."; }
trap cleanup EXIT

echo "Copie du projet dans $copy…"
tar --exclude=./node_modules --exclude=./.next --exclude=./tsconfig.tsbuildinfo -cf - . | tar -xf - -C "$copy"
# Liens physiques : rapide et sans doubler l'espace disque. Sinon (autre disque), vraie copie.
cp -al node_modules "$copy/node_modules" 2>/dev/null || cp -a node_modules "$copy/node_modules"

# Dans la copie seulement : le serveur de dev de Next refuse sinon de servir ses fichiers à 127.0.0.1.
grep -q 'poweredByHeader: false,' "$copy/next.config.ts" || { echo "next.config.ts a changé : adapte ce script."; exit 1; }
sed -i 's/poweredByHeader: false,/poweredByHeader: false, allowedDevOrigins: ["127.0.0.1"],/' "$copy/next.config.ts"

cat <<EOF

Ouvre http://127.0.0.1:$port dans ton navigateur (pas localhost : c'est l'adresse de l'API).
À vérifier :
  - après connexion, localStorage contient « clipizeme.token » (64 caractères) ;
  - les requêtes /api/ partent vers http://localhost:$port avec l'en-tête Authorization ;
  - les photos du feed s'affichent avec une adresse blob: ;
  - après déconnexion, le jeton disparaît et l'ancien jeton reçoit 401.

EOF
cd "$copy"
NEXT_PUBLIC_API_URL="http://localhost:$port" APP_ORIGINS="http://127.0.0.1:$port" npx next dev -H 0.0.0.0 -p "$port"
