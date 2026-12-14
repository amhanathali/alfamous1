// Politique de sécurité du contenu (CSP, audit lot E, 14 déc. 2026) : scripts en ligne autorisés par leur empreinte.
// Partagé par le test tests/csp.test.mjs (les empreintes de firebase.json doivent suivre les scripts) et le serveur local.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

// Scripts en ligne exécutables (<script> sans type) de la page de l'application et des pages publiques des articles.
// Leur texte est fixe (pas de ${…}) : il se lit directement dans les fichiers sources.
export function scriptsEnLigne(racine) {
  const sources = [join(racine, 'src', 'index.html'), join(racine, 'scripts', 'lib', 'pages-articles.mjs')];
  return sources.flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => ({ fichier: f, texte: m[1] })));
}
// Le navigateur calcule l'empreinte sur le texte lu par l'analyseur HTML, qui ramène toute fin de ligne CRLF à LF :
// sous Windows (git en CRLF), le fichier doit être normalisé de même, sinon l'empreinte ne correspond jamais.
export const empreinte = (texte) => `'sha256-${createHash('sha256').update(texte.replace(/\r\n?/g, '\n'), 'utf8').digest('base64')}'`;

// En-têtes de firebase.json pour toutes les adresses (source « ** »).
export function entetesCommuns(racine) {
  const f = JSON.parse(readFileSync(join(racine, 'firebase.json'), 'utf8'));
  return Object.fromEntries((f.hosting.headers.find((h) => h.source === '**')?.headers || []).map((h) => [h.key, h.value]));
}
