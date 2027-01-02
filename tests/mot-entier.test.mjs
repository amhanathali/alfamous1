// Recherche d’un mot arabe, avec et sans « mots entiers » (1er janv. 2027) : sur tout le texte du Coran (donnees/texte, lu seulement).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { chercherMots, analyserRequete } from '../src/js/recherche.js';
import { motPourRecherche } from '../src/js/arabe.js';
import { empreinteDeRequete } from '../src/js/projets-depart-outils.js';
import { memeMot, unites, preparerPartie, partieDeMot } from '../src/js/mot-entier.js';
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
  assert.equal(memeMot('وَٱتَّقُوا۟', 'اتّقوا', 'وقي'), true);
  assert.equal(memeMot('وَٱتَّقُوا۟', 'اتتقوا', 'وقي'), true);
  assert.equal(memeMot('وَٱتَّقُوا۟', 'اتقوا', 'وقي'), false, 'la shadda double le ت');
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

const vu = (q, m, options) => (options?.partie ? partieDeMot(unites(m), preparerPartie(q)) : memeMot(m, q));

test('une lettre tapée sans voyelle est libre, dans les deux modes', () => {
  for (const partie of [false, true]) {
    assert.ok(vu('كَتب', 'كَتَبَ', { partie }));
    assert.ok(vu('كَتب', 'كَتِبَ', { partie }));
    assert.ok(!vu('كَتب', 'كُتِبَ', { partie }), 'la voyelle tapée compte');
  }
});

test('la shadda double la lettre qui la porte ; une shadda tapée vaut la lettre doublée', () => {
  for (const partie of [false, true]) {
    assert.ok(vu('قلل', 'قَلَّ', { partie }));
    assert.ok(vu('قَلَّ', 'قَلَّ', { partie }));
    assert.ok(vu('قَلَّ', 'قَلَلَ', { partie }));
    assert.ok(vu('ربّ', 'رَبِّ', { partie }));
    assert.ok(vu('ربب', 'رَبِّ', { partie }));
  }
  assert.ok(!vu('إن', 'إِنَّ'));
  assert.ok(!vu('رب', 'رَبِّ'));
  assert.ok(!vu('قُل', 'قُلّ'));
});

test('lettre à shadda tapée une seule fois : article, début de mot, الذي, lām doublé', () => {
  for (const [q, m] of [['الناس', 'ٱلنَّاسِ'], ['النّاس', 'ٱلنَّاسِ'], ['للناس', 'لِلنَّاسِ'], ['من', 'مِّن'], ['مّن', 'مِّن'], ['الذين', 'ٱلَّذِينَ'], ['الّذين', 'ٱلَّذِينَ'], ['للذين', 'لِلَّذِينَ'], ['التي', 'ٱلَّتِى'], ['الله', 'ٱللَّهِ'], ['لله', 'لِلَّهِ'], ['الليل', 'ٱلَّيْلِ'], ['الّيل', 'ٱلَّيْلِ'], ['فلمّا', 'فَلَمَّا'], ['فلمما', 'فَلَمَّا']]) {
    for (const partie of [false, true]) assert.ok(vu(q, m, { partie }), `${q} → ${m}${partie ? ' (partie)' : ''}`);
  }
});

test('repères en « mots entiers », sans préfixes', () => {
  // Sans préfixe : la première lettre du mot trouvé est celle du terme.
  const sansPrefixe = (q) => mots(q).filter((m) => unites(m)[0].l === unites(q)[0].l).length;
  assert.equal(sansPrefixe('الناس'), 182);
  assert.equal(sansPrefixe('الله'), 2153);
  assert.equal(sansPrefixe('الليل'), 59);
  assert.ok(mots('الذين').length > 0);
});

test('mots qui se suivent, sans la case, et interprétations', () => {
  assert.ok(trouver('قل هو', { contigus: true }).some((r) => r.s === 112 && r.v === 1));
  assert.ok(chercherMots(texte, ['قل', 'هو'], 'ar', { contigus: true }).some((r) => r.s === 112 && r.v === 1));
  const textes = new Map([['1:1', [{ id: 'a', texte: 'il est écrit قُل ici' }]], ['1:2', [{ id: 'b', texte: 'قَالَ' }]]]);
  assert.deepEqual(chercherDansTextes(textes, ['قل'], { motEntier: true }).map((r) => r.v), [1]);
});

test('sans « mots entiers » : les alif, wāw et yā’ non tapés sont retirés, les voyelles tapées comptent', () => {
  const sans = (q) => chercherMots(texte, [q], 'ar');
  const vus = (q) => sans(q).flatMap((r) => { const m = texte.get(r.s).versets.find((x) => x.v === r.v).ar.split(/\s+/); return r.positions.map((i) => m[i].normalize('NFC')); });
  const a = vus('قُل');
  assert.equal(a.length, 772);
  assert.equal(sans('قُل').length, 657);
  assert.ok(a.includes('يَقُولُ'.normalize('NFC')));
  for (const m of ['قَالَ', 'قِيلَ']) assert.ok(!a.includes(m.normalize('NFC')), m);
  assert.equal(vus('قُلْ').length, 772, 'le soukoun final ne compte pas');
  assert.ok(vus('الكتاب').includes('ٱلْكِتَٰبُ'.normalize('NFC')));
  assert.ok(vus('الصلاة').includes('ٱلصَّلَوٰةَ'.normalize('NFC')));
  assert.ok(vus('كتب').includes('ٱلْكِتَٰبُ'.normalize('NFC')));
});

test('la case ne touche jamais au champ : seule une saisie présente sur les résultats est relancée', () => {
  const app = readFileSync(new URL('../src/js/app.js', import.meta.url), 'utf8');
  const debut = app.indexOf("[['mot-entier', 'motEntier'], ['contigus', 'contigus']]");
  const bloc = app.slice(debut, app.indexOf('\n}', debut));
  assert.match(bloc, /if \(!q \|\| !\/\^#\\\/q\\\/\/\.test\(location\.hash\)\) return;/);
  assert.match(bloc, /lienRequete\(q\)/);
  assert.ok(!/value\s*=[^=]/.test(bloc), 'le champ n’est pas écrit');
});

test('menu d’un terme et fiche d’un son : chaque mot du texte se retrouve, avec et sans « mots entiers »', () => {
  const rates = { entier: [], partie: [] };
  for (const [, { versets }] of texte) for (const x of versets) {
    x.ar.split(/\s+/).forEach((m, i) => {
      const [q] = analyserRequete(`m:${motPourRecherche(m)}`).termes;
      if (!memeMot(m, q, x.racines[i])) rates.entier.push(m);
      if (!partieDeMot(unites(m), preparerPartie(q))) rates.partie.push(m);
    });
  }
  assert.deepEqual([rates.entier.length, rates.partie.length], [0, 0], [...rates.entier.slice(0, 3), ...rates.partie.slice(0, 3)].join(' '));
  for (const f of ['selection-voix.js', 'sons.js']) {
    const code = readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8');
    assert.match(code, /motPourRecherche/, f);
    assert.ok(!code.includes('normaliserArabe'), f);
  }
});

test('empreinte d’une recherche : les voyelles sont ignorées, pas la shadda ni la hamza', () => {
  assert.equal(empreinteDeRequete('m:إِنَّ'), empreinteDeRequete('m:إنّ'));
  assert.notEqual(empreinteDeRequete('m:إن'), empreinteDeRequete('m:إنّ'));
});
