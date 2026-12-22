#!/usr/bin/env bash
# Prépare ClipizeMe sur Ubuntu : PostgreSQL, base, paquets et construction de l'app.
set -euo pipefail
cd "$(dirname "$0")"

if ! command -v node >/dev/null || ! node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=18)?0:1)'; then
  echo "Il faut Node.js 22.18 ou plus récent. Lance : sudo snap install node --classic --channel=24/stable"
  exit 1
fi
if ! command -v pg_lsclusters >/dev/null; then
  echo "Installation de PostgreSQL (ton mot de passe Ubuntu peut être demandé)…"
  sudo apt-get update && sudo apt-get install -y postgresql
fi
if [ ! -f .env ]; then
  sudo systemctl start postgresql 2>/dev/null || sudo service postgresql start
  mdp=$(node -e 'console.log(require("crypto").randomBytes(24).toString("hex"))')
  port=$(sudo -u postgres psql -tAc 'SHOW port')
  sudo -u postgres psql -v ON_ERROR_STOP=1 -q <<SQL
DO \$\$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'clipizeme') THEN CREATE ROLE clipizeme LOGIN; END IF;
END \$\$;
ALTER ROLE clipizeme PASSWORD '$mdp';
SELECT 'CREATE DATABASE clipizeme OWNER clipizeme' WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'clipizeme') \gexec
SQL
  (umask 077; printf 'DATABASE_URL=postgres://clipizeme:%s@127.0.0.1:%s/clipizeme\nCOOKIE_SECURE=false\n' "$mdp" "$port" > .env)
fi
npm ci
npm run db
npm run build
echo
echo "C'est prêt. Lance : npm start"
echo "Puis ouvre : http://localhost:4321"
