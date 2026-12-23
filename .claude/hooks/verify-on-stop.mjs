// Stop : avant que Claude rende la main, vérifie le typage et lance les tests rapides si du code a changé.
// En cas d'échec, Claude est relancé avec l'erreur. stop_hook_active évite de boucler indéfiniment.
// Les tests avec base de données (`npm run test:db`) ne sont pas lancés ici : ils créent des comptes temporaires.
import fs from 'node:fs';
import path from 'node:path';
import { appDir, git, readInput, runNode, tail } from './_lib.mjs';

const input = await readInput();
if (input.stop_hook_active) process.exit(0);

// Fichiers de l'app modifiés depuis le dernier commit + nouveaux fichiers non suivis (chemins relatifs à l'app)
const modified = git(['diff', '--name-only', '--relative', 'HEAD']);
const untracked = git(['ls-files', '--others', '--exclude-standard']);
if (modified === null || untracked === null) process.exit(0); // pas de dépôt git ou aucun commit

const changed = `${modified}\n${untracked}`
  .split('\n')
  .map((f) => f.trim())
  .filter((f) => /^(src|tests|scripts)\/.*\.(ts|tsx)$/.test(f) && fs.existsSync(path.join(appDir, f)));
if (changed.length === 0) process.exit(0);

const problems = [];

const tsc = runNode(['node_modules/typescript/bin/tsc', '--noEmit', '--pretty', 'false']);
if (tsc.code !== 0) problems.push(`TypeScript :\n${tail(tsc.output, 2500)}`);

// Les tests rapides couvrent src/lib (domaine, dates, rappels, lecture des messages…).
if (changed.some((f) => f.startsWith('src/lib/') || f.startsWith('tests/'))) {
  const tests = runNode(['--test', 'tests/domain.test.ts', 'tests/reminders.test.ts']);
  if (tests.code !== 0) problems.push(`Tests (npm test) :\n${tail(tests.output, 3000)}`);
}

if (problems.length > 0) {
  process.stdout.write(
    JSON.stringify({
      decision: 'block',
      reason: `La vérification automatique a échoué. Corrige avant de terminer :\n\n${problems.join('\n\n')}`,
    }),
  );
}
