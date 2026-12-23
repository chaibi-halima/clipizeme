#!/usr/bin/env bash
# Sauvegarde la base ClipizeMe et les vidéos, en gardant les dernières copies de la base.
#
#   scripts/sauvegarde.sh               sauvegarde maintenant
#   scripts/sauvegarde.sh --installer   sauvegarde chaque jour (minuteur systemd de l'utilisateur)
#   scripts/sauvegarde.sh --retirer     arrête les sauvegardes automatiques
#
# Dossier : $SAUVEGARDE_DIR (par défaut ~/Documents/sauvegardes). Copies gardées : $SAUVEGARDE_GARDER (30).
# Restaurer une copie dans une base vide :  gunzip -c clipizeme-AAAA-MM-JJ-HHMM.sql.gz | psql "$DATABASE_URL"
set -euo pipefail
cd "$(dirname "$0")/.."
APP="$PWD"
DEST="${SAUVEGARDE_DIR:-$HOME/Documents/sauvegardes}"
GARDER="${SAUVEGARDE_GARDER:-30}"
UNITS="$HOME/.config/systemd/user"

case "${1:-}" in
  --installer)
    mkdir -p "$UNITS"
    cat > "$UNITS/clipizeme-sauvegarde.service" <<EOF
[Unit]
Description=Sauvegarde de la base ClipizeMe

[Service]
Type=oneshot
ExecStart=$APP/scripts/sauvegarde.sh
EOF
    # Persistent : si l'ordinateur était éteint à l'heure prévue, la sauvegarde part au démarrage suivant.
    cat > "$UNITS/clipizeme-sauvegarde.timer" <<EOF
[Unit]
Description=Sauvegarde quotidienne de la base ClipizeMe

[Timer]
OnCalendar=daily
Persistent=true

[Install]
WantedBy=timers.target
EOF
    systemctl --user daemon-reload
    systemctl --user enable --now clipizeme-sauvegarde.timer
    systemctl --user list-timers clipizeme-sauvegarde.timer --no-pager
    exit 0 ;;
  --retirer)
    systemctl --user disable --now clipizeme-sauvegarde.timer 2>/dev/null || true
    rm -f "$UNITS/clipizeme-sauvegarde.service" "$UNITS/clipizeme-sauvegarde.timer"
    systemctl --user daemon-reload
    echo "Sauvegardes automatiques arrêtées (les copies déjà faites sont gardées dans $DEST)."
    exit 0 ;;
  "") ;;
  *) echo "Option inconnue : $1 (voir l'en-tête du script)" >&2; exit 2 ;;
esac

# En cas d'échec, prévenir aussi sur le bureau : lancée par le minuteur, la sauvegarde n'a pas de terminal.
alerte() {
  echo "Sauvegarde ClipizeMe échouée : $1" >&2
  command -v notify-send >/dev/null && notify-send -u critical "Sauvegarde ClipizeMe échouée" "$1" || true
}
[ -f .env ] || { alerte "fichier .env introuvable dans $APP"; exit 1; }

umask 077 # sauvegardes lisibles par toi seule : elles contiennent toutes les données des comptes
mkdir -p "$DEST"
set -a; . ./.env; set +a

nom="clipizeme-$(date +%Y-%m-%d-%H%M).sql.gz"
tmp="$DEST/.$nom.part"
trap 'rm -f "$tmp"' EXIT
# pg_dump de l'ordinateur s'il est installé (paquet postgresql-client), sinon celui du conteneur de compose.yaml.
dump() {
  if command -v pg_dump >/dev/null; then pg_dump --no-owner "$DATABASE_URL"
  else docker compose exec -T db pg_dump --no-owner -U clipizeme clipizeme; fi
}
if ! dump | gzip -9 > "$tmp" || ! gzip -t "$tmp"; then
  alerte "pg_dump n'a pas pu lire la base (la base Docker est-elle lancée ? docker compose up -d db)"
  exit 1
fi
mv "$tmp" "$DEST/$nom"

# Vidéos : copie des fichiers terminés (pas les envois en cours). Rien n'y est effacé, pour qu'une vieille
# copie de la base retrouve encore ses vidéos.
if [ -d videos ]; then rsync -a --chmod=D700,F600 --exclude '*.part' videos/ "$DEST/videos/"; fi

# Ne garder que les copies les plus récentes de la base.
ls -1t "$DEST"/clipizeme-*.sql.gz | tail -n +"$((GARDER + 1))" | xargs -r rm -f --

echo "Sauvegarde : $DEST/$nom ($(du -h "$DEST/$nom" | cut -f1)), $(ls -1 "$DEST"/clipizeme-*.sql.gz | wc -l) copie(s) gardée(s)."
