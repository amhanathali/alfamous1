// En-tête d'un membre sur écran étroit ; « Reprendre » redessiné quand l'historique change ; « appareils » (29 déc. 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lu = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const css = lu('css/app.css');

test('en-tête : la cloche et le compte ne passent jamais à la ligne', () => {
  assert.match(css, /\n\.compte \{[^}]*flex-wrap: nowrap/);
  assert.match(css, /@media \(min-width: 481px\) and \(max-width: 600px\) \{[\s\S]*?\.logo-sous \{ display: none; \}/);
  assert.match(css, /\.entete \.badge-essai \{ position: absolute/);
});
test('accueil : « Reprendre » est redessiné quand l’historique change', () => {
  const h = lu('js/historique.js');
  assert.match(h, /dispatchEvent\(new Event\('historique-change'\)\)/);
  assert.match(h, /function ecrireLocal\(\) \{[\s\S]*?annoncer\(\);\n\}/);
  assert.match(lu('js/accueil.js'), /addEventListener\('historique-change', dessinerReprendre\)/);
});
test('textes : « tous tes appareils », plus de « machines » à l’écran', () => {
  assert.match(lu('js/historique.js'), /'tous tes appareils'/);
  assert.doesNotMatch(lu('js/historique.js'), /'[^'\n]*vos machines'/);
  assert.doesNotMatch(lu('js/aide-textes.js'), /tes machines/);
});
