// Minification à la construction (audit, lot H, 21 déc. 2026) : chaque fichier de l'application est compacté à sa place
// (aucun regroupement, les imports ne changent pas). Les bibliothèques de vendor/ le sont déjà ; sw.js est réécrit par
// lib/hors-ligne.mjs et reste lisible. Le code source complet est public (GPL v3).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { transformSync } from 'esbuild';

const ENTETE = '/* Alfamous1, GPL v3. Source : https://github.com/amhanathali/alfamous1 */';

export function minifier(dist, dossiers = ['js', 'css']) {
  let avant = 0; let apres = 0;
  for (const dossier of dossiers) {
    for (const nom of readdirSync(join(dist, dossier), { recursive: true })) {
      const loader = nom.endsWith('.js') ? 'js' : nom.endsWith('.css') ? 'css' : null;
      if (!loader) continue;
      const f = join(dist, dossier, nom);
      const source = readFileSync(f, 'utf8');
      // charset utf8 : l'arabe et les accents restent tels quels (plus courts que des séquences \u).
      const { code } = transformSync(source, { loader, minify: true, charset: 'utf8', banner: ENTETE, sourcefile: nom });
      writeFileSync(f, code);
      avant += Buffer.byteLength(source); apres += Buffer.byteLength(code);
    }
  }
  return { avant, apres };
}
