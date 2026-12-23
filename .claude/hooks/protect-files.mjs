// PreToolUse (Edit|Write) : empêche Claude de modifier des fichiers générés ou sensibles.
// Exit 2 = l'outil est bloqué et le message de stderr est renvoyé à Claude.
import { readInput, rel } from './_lib.mjs';

const RULES = [
  { test: (f) => f === 'package-lock.json', why: 'il est généré : utilise `npm install <paquet>`' },
  { test: (f) => f === 'next-env.d.ts', why: 'il est généré par Next.js' },
  { test: (f) => /(^|\/)\.env(\.|$)/.test(f), why: 'il peut contenir des secrets' },
  {
    test: (f) => /^(node_modules|\.next|build-mobile|videos)\//.test(f),
    why: 'c’est un dossier généré (ou les vidéos des utilisateurs)',
  },
  {
    test: (f) => /^android\/(app\/build|build|\.gradle)\//.test(f) || f.startsWith('android/app/src/main/assets/public/'),
    why: 'c’est généré par Gradle ou par `npx cap sync android`',
  },
  {
    test: (f) => f === 'android/app/src/main/res/xml/network_security_config.xml',
    why: 'c’est la config de test HTTP en clair ; elle est créée et retirée par `npx cap sync android` selon NEXT_PUBLIC_API_URL',
  },
];

const input = await readInput();
const file = input.tool_input?.file_path;
if (!file) process.exit(0);

const target = rel(file);
if (target.startsWith('..')) process.exit(0); // hors de l'app (mémoire, scratchpad, .claude…)

const rule = RULES.find((r) => r.test(target));
if (rule) {
  process.stderr.write(`Modification de ${target} refusée par le hook protect-files : ${rule.why}.`);
  process.exit(2);
}
