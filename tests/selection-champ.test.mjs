// Menu des termes dans les champs de saisie (6 déc. 2026) : selectionChamp (src/js/selection-voix.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

// selection-voix.js charge Firebase et l'audio : on teste la fonction recopiée telle quelle du module.
const source = readFileSync(new URL('../src/js/selection-voix.js', import.meta.url), 'utf8');
const debut = source.indexOf('const TYPES_CHAMP');
const fin = source.indexOf('\nfunction montrer()');
// propre() est prise dans le module : une copie dans le test avait caché la faute « /s+/g » (30 déc. 2026).
const propre = new Function(`${source.match(/^const propre = .*$/m)[0]} return propre;`)();
const selectionChamp = new Function('propre', `${source.slice(debut, fin).replace('export function', 'function')}; return selectionChamp;`)(propre);

const champ = (tag, type, value, a, b) => ({ tagName: tag, getAttribute: (n) => (n === 'type' ? type : null), value, selectionStart: a, selectionEnd: b, closest: () => null });

test('selectionChamp : texte sélectionné d\'un champ texte, recherche ou zone de texte', () => {
  assert.deepEqual(selectionChamp(champ('INPUT', 'text', 'le kitab ici', 3, 8)).texte, 'kitab');
  assert.equal(selectionChamp(champ('INPUT', 'search', 'كتاب  الله', 0, 10)).texte, 'كتاب الله');
  assert.equal(selectionChamp(champ('INPUT', null, 'abc', 0, 3)).texte, 'abc');
  assert.equal(selectionChamp(champ('TEXTAREA', null, 'a\nsabr\n', 2, 6)).texte, 'sabr');
});

test('selectionChamp : rien sans sélection, ni pour un mot de passe, un courriel ou un nombre', () => {
  assert.equal(selectionChamp(champ('INPUT', 'text', 'abc', 1, 1)), null);
  assert.equal(selectionChamp(champ('INPUT', 'text', 'a   b', 1, 4)), null);
  for (const t of ['password', 'email', 'number', 'url']) assert.equal(selectionChamp(champ('INPUT', t, 'abc', 0, 3)), null, t);
  assert.equal(selectionChamp(null), null);
  assert.equal(selectionChamp({ tagName: 'DIV' }), null);
});

test('selectionChamp : les « s » restent ; les blancs sont réunis pour chercher, la copie garde la sélection telle quelle', () => {
  const r = selectionChamp(champ('TEXTAREA', null, 'Essai  sans\nfautes ', 0, 20));
  assert.equal(r.texte, 'Essai sans fautes');
  assert.equal(r.brut, 'Essai  sans\nfautes ');
  assert.match(source, /clipboard\.writeText\(brut\)/);
});

// Garde : un « \ » perdu devant s, d ou w change le sens d'un motif sans rien casser à la lecture.
test('aucun motif du code ne porte s+, d+ ou w+ à la place de \\s+, \\d+, \\w+', () => {
  const fautes = [];
  const va = (d) => { for (const n of readdirSync(d, { withFileTypes: true })) {
    if (n.isDirectory()) { if (!['node_modules', 'vendor', 'data'].includes(n.name)) va(new URL(`${n.name}/`, d)); continue; }
    if (!/\.m?js$/.test(n.name)) continue;
    readFileSync(new URL(n.name, d), 'utf8').split('\n').forEach((l, i) => { if (/(?:replace|replaceAll|split|match|matchAll|search)\(\s*\/\^?[sdwSDW][+*]/.test(l)) fautes.push(`${n.name}:${i + 1}`); });
  } };
  for (const d of ['../src/js/', '../scripts/', '../functions/']) va(new URL(d, import.meta.url));
  assert.deepEqual(fautes, []);
});
