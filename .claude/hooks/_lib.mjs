// Utilitaires partagés par les hooks. Écrits en Node pour marcher sous Linux, macOS et Windows.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const projectDir = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();

/** Dossier de l'app Next.js : `clipizeme/` sous la racine du dépôt, ou le dossier ouvert lui-même. */
export const appDir = fs.existsSync(path.join(projectDir, 'clipizeme', 'package.json'))
  ? path.join(projectDir, 'clipizeme')
  : projectDir;

/** Lit le JSON envoyé par Claude Code sur stdin. */
export async function readInput() {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  try {
    return JSON.parse(raw || '{}');
  } catch {
    return {};
  }
}

/** Lance Node avec des arguments, depuis le dossier de l'app, sans passer par npx ni le shell. */
export function runNode(args) {
  const res = spawnSync(process.execPath, args, {
    cwd: appDir,
    encoding: 'utf8',
    env: { ...process.env, FORCE_COLOR: '0', CI: 'true' },
  });
  return { code: res.status ?? 1, output: `${res.stdout ?? ''}${res.stderr ?? ''}`.trim() };
}

/** git lancé depuis le dossier de l'app : les chemins rendus sont relatifs à ce dossier avec --relative. */
export function git(args) {
  const res = spawnSync('git', args, { cwd: appDir, encoding: 'utf8' });
  return res.status === 0 ? res.stdout.trim() : null;
}

/** Chemin d'un fichier relatif au dossier de l'app, avec des « / ». */
export const rel = (file) => path.relative(appDir, path.resolve(appDir, file)).split(path.sep).join('/');

/** Garde la fin d'une sortie longue : c'est là que sont les erreurs utiles. */
export const tail = (text, max = 4000) => (text.length > max ? `…\n${text.slice(-max)}` : text);
