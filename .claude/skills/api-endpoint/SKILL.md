---
name: api-endpoint
description: Procédure pour ajouter ou modifier une route de l'API ClipizeMe (route Next.js, validation zod, SQL, appel côté client, web et app mobile, tests). À utiliser dès qu'une demande ajoute un nouvel appel réseau.
---

# Ajouter une route à l'API

Tout se passe dans `clipizeme/`. Next.js 16 diffère de ce que tu connais : relis
`node_modules/next/dist/docs/` (route handlers) avant d'utiliser une API Next que tu n'as pas vue dans le projet.

1. **Base** : si une table ou une colonne change, ajoute une migration numérotée dans `db/` (`003_….sql`),
   jamais en modifiant une migration existante. Les tables liées à un compte ont `user_id … ON DELETE CASCADE`
   (la suppression du compte en dépend). Applique-la avec `npm run db`.
2. **Types et validation** : types partagés dans `src/lib/types.ts`, schémas zod dans `src/lib/validate.ts`
   (ou en tête de la route s'ils ne servent qu'à elle).
3. **Route** : `src/app/api/<nom>/route.ts`, sur le modèle de `src/app/api/account/route.ts` :
   - chaque méthode est enveloppée dans `route(async (request) => …)` de `@/lib/server/http.ts` :
     elle refuse les écritures d'un autre site et transforme les erreurs en réponses claires ;
   - `const user = await requireUser()` en premier, sauf pour une route publique ;
   - corps lu avec `readJson(request, max)` ou `readBody(request, max)`, avec une taille maximale adaptée, puis `schema.parse(...)` ;
   - SQL paramétré (`$1`) via `pool` de `@/lib/server/db.ts`, **toujours** filtré sur `user_id` ;
   - erreurs métier : `fail(status, "message en français")` ou `throw new HttpError(...)`.
     Pas de 401 pour un mauvais mot de passe : l'app croirait que la session a expiré ;
   - `export const OPTIONS = preflight;` pour que l'app mobile (autre origine) puisse l'appeler.
4. **Client** : appelle la route avec `api(url, method, body)` (ou `apiBlob` pour un fichier) de
   `src/components/api.ts`. Il ajoute le jeton et l'en-tête de l'app quand `IN_APP`. Jamais de `fetch` direct
   ni de simple lien `<a href="/api/…">` : dans l'app, le cookie n'existe pas.
   Les données de l'espace de travail passent plutôt par le store (`src/components/store.tsx`) et `/api/changes`.
5. **Tests** : logique pure dans `tests/domain.test.ts` (`npm test`) ; accès à la base et cloisonnement entre deux
   comptes dans `tests/workspace.test.ts` (`npm run test:db`).
6. **Vérification réelle** : avec le serveur de dev (`http://127.0.0.1:4321`), essaie la route avec `curl` :
   sans session (401), avec des données invalides (400), puis le cas nominal. Pour l'app, ajoute l'en-tête
   `X-Clipizeme-Client: app` et `Origin: https://localhost`, et vérifie aussi la requête `OPTIONS` (204).
   Utilise un compte de test créé pour l'occasion, puis supprime-le ; ne touche pas au compte « Halima ».
