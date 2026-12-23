---
name: dod
description: Vérifie la Definition of Done de ClipizeMe (types, tests, builds web et mobile, sécurité de l'API, accessibilité) sur les changements en cours.
disable-model-invocation: true
allowed-tools: Bash(npm run types) Bash(npm test) Bash(npm run test:db) Bash(npm run build) Bash(NEXT_PUBLIC_API_URL=https://clipizeme.fr npm run build:mobile) Bash(git diff *) Bash(git status *)
---

# Definition of Done

## Changements en cours
!`git status --short || true`

## À faire
Toutes les commandes se lancent depuis `clipizeme/`.

1. Lance dans l'ordre : `npm run types`, `npm test`, `npm run test:db`, `npm run build`,
   `NEXT_PUBLIC_API_URL=https://clipizeme.fr npm run build:mobile`.
   Arrête-toi au premier échec et explique-le.
   - `npm run build` écrit dans `.next/`, et le serveur de dev dans `.next/dev/` : il peut tourner pendant le build.
   - Le build mobile exige une adresse d'API (`next.config.ts` refuse sans). Une adresse en https suffit pour vérifier
     l'export ; il ne construit que `build-mobile/`, sans toucher au projet Android ni à l'app du téléphone.
   - Après le build mobile, vérifie qu'aucun fichier de `build-mobile/` ne cite `googleapis` ou `gstatic` (polices embarquées).
2. Relis le diff (`git diff`) et vérifie :
   - chaque nouvelle logique de `src/lib/` a un test dans `tests/` ;
   - pas de `any`, pas de `console.log` oublié, pas de TODO ;
   - chaque route d'API ajoutée appelle `requireUser()`, valide son entrée avec zod, filtre son SQL sur `user_id`
     et exporte `OPTIONS = preflight` ;
   - rien n'empêche l'export statique de l'app mobile ;
   - textes de l'interface en français ; chaque élément interactif ajouté a un nom accessible ;
   - la config Android de test (HTTP en clair) n'est pas dans les changements : `AndroidManifest.xml` et
     `res/xml/network_security_config.xml` doivent être absents de `git status` (sinon `npx cap sync android`).
3. Délègue une relecture d'accessibilité au sous-agent `a11y-reviewer` si des composants d'interface ont changé.
4. Rends un tableau : critère | ✅ / ❌ | détail. Ne corrige rien sans qu'on te le demande.
