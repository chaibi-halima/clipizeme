# Image de ClipizeMe (site web + API), en trois étapes : seule la dernière est gardée.
#   docker compose up -d --build app      construit l'image et lance l'app (voir compose.yaml)

# 1. Paquets npm, installés à part pour être gardés en cache tant que package-lock.json ne change pas.
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# 2. Build Next.js en mode standalone : le serveur et les seuls fichiers dont il a besoin.
#    Aucun secret ici : .env n'entre pas dans l'image (.dockerignore), les réglages sont donnés au lancement.
FROM node:24-alpine AS build
WORKDIR /app
ENV BUILD_TARGET=docker NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# 3. Image finale : Node, le serveur, les migrations. Ni code source, ni outils de build, ni droits d'administrateur.
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=4321 VIDEO_DIR=/app/videos
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build /app/db ./db
COPY --from=build /app/scripts/migrate.ts ./scripts/migrate.ts
# Les vidéos sont dans un dossier partagé avec l'ordinateur (compose.yaml) ; l'utilisateur node (1000) y écrit.
RUN mkdir -p videos && chown node:node videos
USER node
EXPOSE 4321
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s CMD wget -qO /dev/null http://127.0.0.1:4321/connexion || exit 1
# Les migrations passent à chaque démarrage (chacune une seule fois), puis le serveur prend la main.
CMD ["sh", "-c", "node scripts/migrate.ts && exec node server.js"]
