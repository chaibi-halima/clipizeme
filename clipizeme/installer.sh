#!/usr/bin/env bash
# Prépare ClipizeMe : base PostgreSQL dans Docker, fichier .env, paquets et construction de l'app.
set -euo pipefail
cd "$(dirname "$0")"

if ! command -v node >/dev/null || ! node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=18)?0:1)'; then
  echo "Il faut Node.js 22.18 ou plus récent. Lance : sudo snap install node --classic --channel=24/stable"
  exit 1
fi
if ! command -v docker >/dev/null || ! docker compose version >/dev/null 2>&1; then
  echo "Il faut Docker et Docker Compose : https://docs.docker.com/engine/install/ubuntu/"
  exit 1
fi
if ! docker info >/dev/null 2>&1; then
  echo "Docker ne répond pas. Démarre-le (sudo systemctl start docker) et vérifie que tu es dans le groupe docker :"
  echo "  sudo usermod -aG docker \$USER   puis ferme et rouvre ta session"
  exit 1
fi

if [ ! -f .env ]; then
  mdp=$(node -e 'console.log(require("crypto").randomBytes(24).toString("hex"))')
  (umask 077; printf '%s\n' \
    "DATABASE_URL=postgres://clipizeme:$mdp@127.0.0.1:5433/clipizeme" \
    "COOKIE_SECURE=false" \
    "# Base Docker (compose.yaml) : même mot de passe que DATABASE_URL" \
    "POSTGRES_PASSWORD=$mdp" > .env)
  echo "Fichier .env créé (mot de passe de la base tiré au hasard)."
fi
if ! grep -q '^POSTGRES_PASSWORD=' .env; then
  # .env d'avant Docker : la base est celle de PostgreSQL installé sur Ubuntu. Elle continue de marcher telle quelle.
  echo "Ton .env n'a pas de POSTGRES_PASSWORD : la base Docker n'est pas démarrée, l'app garde la base de DATABASE_URL."
  echo "Pour passer à Docker, vois « Passer la base dans Docker » dans LISEZ-MOI.md."
else
  echo "Démarrage de la base (le premier lancement télécharge l'image PostgreSQL)…"
  # Dossier des données de la base (voir compose.yaml) : réservé à toi.
  if [ -z "${CLIPIZEME_DB_DIR:-}" ]; then mkdir -p "$HOME/clipizeme-data" && chmod 700 "$HOME/clipizeme-data"; fi
  docker compose up -d --wait db
fi

npm ci
npm run db
npm run build
echo
echo "C'est prêt. Lance : npm start"
echo "Puis ouvre : http://localhost:4321"
