// SessionStart : donne à Claude l'état du dépôt, du serveur de dev et de la config Android dès le début de session.
import net from 'node:net';
import { git } from './_lib.mjs';

const lines = [];
const branch = git(['branch', '--show-current']);
if (branch === null) {
  lines.push('Le dossier n’est pas encore un dépôt git.');
} else {
  const status = git(['status', '--short', '--', '.']) ?? '';
  const changed = status ? status.split('\n').length : 0;
  lines.push(`Branche git courante : ${branch || '(détachée)'} ; fichiers modifiés non commités dans l'app : ${changed}.`);

  // La config HTTP en clair n'existe que dans les APK de test (NEXT_PUBLIC_API_URL=http://…) : jamais dans un commit.
  if (/AndroidManifest\.xml|network_security_config\.xml/.test(status)) {
    lines.push(
      'La config Android de test (HTTP en clair) est dans l’arbre de travail : lance `npx cap sync android` ' +
        '(sans NEXT_PUBLIC_API_URL) depuis clipizeme/ avant tout commit pour la retirer.',
    );
  }
}

// Le serveur de dev (`npm run dev`) écoute sur 127.0.0.1:4321 ; l'app du téléphone y accède via `adb reverse`.
const devUp = await new Promise((resolve) => {
  const socket = net.connect({ host: '127.0.0.1', port: 4321, timeout: 500 });
  socket.on('connect', () => (socket.destroy(), resolve(true)));
  socket.on('error', () => resolve(false));
  socket.on('timeout', () => (socket.destroy(), resolve(false)));
});
lines.push(devUp ? 'Le serveur de dev tourne sur http://127.0.0.1:4321.' : 'Le serveur de dev ne tourne pas (port 4321 libre).');

process.stdout.write(lines.join('\n'));
