// « Mots entiers » en arabe (1er janv. 2027) : sur tout le texte du Coran (donnees/texte, lu seulement).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { chercherMots } from '../src/js/recherche.js';
import { memeMot } from '../src/js/mot-entier.js';
import { chercherDansTextes } from '../src/js/recherche-textes.js';

const dossier = new URL('../donnees/texte/', import.meta.url);
const texte = new Map(readdirSync(dossier).sort().map((f) => { const d = JSON.parse(readFileSync(new URL(f, dossier), 'utf8')); return [d.sourate, d]; }));
const trouver = (termes, options = {}) => chercherMots(texte, termes.split(' '), 'ar', { motEntier: true, ...options });
const mots = (termes) => trouver(termes).flatMap((r) => { const m = texte.get(r.s).versets.find((x) => x.v === r.v).ar.split(/\s+/); return r.positions.map((i) => m[i]); });
const formes = (l) => l.reduce((o, m) => ({ ...o, [m.normalize('NFC')]: (o[m.normalize('NFC')] || 0) + 1 }), {});

test('قُل : 332 mots, sans « qāla », « qīla » ni « yaqūlu »', () => {
  const l = mots('قُل');
  assert.equal(l.length, 332);
  const attendu = { 'قُلْ': 218, 'قُل': 45, 'قُلِ': 30, 'فَقُلْ': 12, 'فَقُل': 4, 'فَقُلِ': 2, 'وَقُل': 12, 'وَقُلْ': 5, 'وَقُلِ': 4 };
  assert.deepEqual(formes(l), formes(Object.entries(attendu).flatMap(([m, n]) => Array(n).fill(m))));
  assert.equal(mots('قُلْ').length, 332, 'le soukoun final tapé ne change rien');
});

test('l’orthographe coranique reste trouvée : الكتاب, الصلاة, les petites lettres', () => {
  for (const [terme, vu] of [['الكتاب', 'ٱلْكِتَٰبُ'], ['الصلاة', 'ٱلصَّلَوٰةَ'], ['الصلوة', 'ٱلصَّلَوٰةَ'], ['إبراهيم', 'إِبْرَٰهِيمَ'], ['الرحمن', 'ٱلرَّحْمَٰنِ'], ['التوراة', 'ٱلتَّوْرَىٰةَ']]) {
    const l = mots(terme).map((m) => m.normalize('NFC'));
    assert.ok(l.includes(vu.normalize('NFC')), `${terme} → ${vu}`);
  }
  assert.ok(!mots('الصلاة').some((m) => m.normalize('NFC') === 'ٱلصَّلَوَٰتِ'.normalize('NFC')), 'le pluriel n’est pas le mot');
  assert.ok(mots('الكتاب').every((m) => !/^كُتُب/.test(m)));
});

test('و et ف acceptés devant le mot, jamais ceux du mot lui-même', () => {
  assert.ok(!mots('عد').some((m) => m.normalize('NFC') === 'وَعَدَ'.normalize('NFC')), '« عد » ne trouve pas « wa-ʿada »');
  assert.equal(memeMot('وَعَدَ', 'عد', 'وعد'), false);
  assert.equal(memeMot('وَعَدَ', 'وعد', 'وعد'), true);
  assert.equal(memeMot('وَقُودُهَا', 'قودها', 'وقد'), false);
  assert.equal(memeMot('وَوَعَدَ', 'وعد', 'وعد'), true);
  assert.equal(memeMot('وَيَذَرُ', 'يذر', 'وذر'), true);
  assert.equal(memeMot('وَٱتَّقُوا۟', 'اتقوا', 'وقي'), true);
  assert.equal(memeMot('وَقِنَا', 'قنا', 'وقي'), true);
  assert.equal(memeMot('فَسَقَ', 'سق', 'فسق'), false);
  assert.equal(memeMot('وَٱلْكِتَٰبِ', 'الكتاب', 'كتب'), true);
});

test('toutes les lettres comptent ; les voyelles tapées aussi', () => {
  assert.equal(memeMot('قَالَ', 'قل', 'قول'), false);
  assert.equal(memeMot('قِيلَ', 'قل', 'قول'), false);
  assert.equal(memeMot('قَلَّ', 'قُل', 'قلل'), false);
  assert.equal(memeMot('كُتِبَ', 'كَتَبَ', 'كتب'), false);
  assert.equal(memeMot('كَتَبَ', 'كَتَبَ', 'كتب'), true);
});

test('un mot copié du texte se retrouve toujours lui-même', () => {
  const rates = [];
  for (const [, { versets }] of texte) for (const x of versets) {
    const r = x.racines;
    x.ar.split(/\s+/).forEach((m, i) => { if (!memeMot(m, m, r[i])) rates.push(m); });
  }
  assert.deepEqual(rates.slice(0, 5), []);
});

test('mots qui se suivent, sans la case, et interprétations', () => {
  assert.ok(trouver('قل هو', { contigus: true }).some((r) => r.s === 112 && r.v === 1));
  assert.ok(chercherMots(texte, ['قل'], 'ar').length > 1000, 'sans la case, rien ne change');
  const textes = new Map([['1:1', [{ id: 'a', texte: 'il est écrit قُل ici' }]], ['1:2', [{ id: 'b', texte: 'قَالَ' }]]]);
  assert.deepEqual(chercherDansTextes(textes, ['قل'], { motEntier: true }).map((r) => r.v), [1]);
});
