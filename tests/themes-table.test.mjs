// Carte des thèmes : la table des matières de « Parcourir », les ampoules, la recherche d'une plage et la vue « Croiser » (structure).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from '../src/js/themes-outils.js';
import * as O from '../src/js/themes-table-outils.js';
import * as A from '../src/js/themes-ampoules.js';
import { analyserRequete } from '../src/js/recherche.js';
import { lireSerie, resoudreSerie } from '../src/js/references.js';

const lu = T.lireFichierCarte(readFileSync(new URL('../scripts/lib/carte-themes-v1.txt', import.meta.url), 'utf8'));
const c = T.construireCarte(lu);
const sourates = JSON.parse(readFileSync(new URL('../donnees/sourates.json', import.meta.url)));
const lire = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const refsDeRecherche = (q) => {
  const a = analyserRequete(q);
  if (a.type === 'versets') return Array.from({ length: a.a - a.de + 1 }, (_, i) => `${a.sourate}:${a.de + i}`);
  assert.equal(a.type, 'serie', `« ${q} » doit être une plage seule ou une série`);
  return resoudreSerie(lireSerie(q), sourates).versets.map((x) => `${x.s}:${x.v}`);
};

test('un thème : passages principaux, passages secondaires, versets seuls ; rien n\'est perdu', () => {
  const g = T.construireCarte({ ...lu, versets: { '11:89': ['nuh'], '36:33': ['mor'] } });
  for (const k of Object.keys(g.themes)) {
    const S = O.sectionsTheme(g, k);
    assert.equal(S.principaux.length + S.aussi.length, (g.parTheme.get(k) || []).length, k);
    assert.ok(S.principaux.every((p) => p.themes[0] === k) && S.aussi.every((p) => p.themes[0] !== k && p.themes.includes(k)));
    for (const r of S.seuls) { const [s, v] = r.split(':').map(Number); assert.ok(!g.passageDe(s, v).themes.includes(k), `${k} ${r} est propre au verset`); }
  }
  const nuh = O.sectionsTheme(g, 'nuh'); assert.equal(nuh.seuls.includes('11:89'), !g.passageDe(11, 89).themes.includes('nuh'), 'un thème propre à un verset est « seul » sauf s\'il est déjà dans son passage');
});

test('au-delà de 20 passages, un thème se range par sourate ; le regroupement garde l\'ordre', () => {
  assert.equal(O.SEUIL_SOURATES, 20); assert.equal(O.parSourateThemes(c, 'jou'), true);
  const petit = Object.keys(c.themes).find((k) => (c.parTheme.get(k) || []).length <= 20 && (c.parTheme.get(k) || []).length); assert.equal(O.parSourateThemes(c, petit), false);
  const g = O.grouperParSourate(c.parTheme.get('jou'), (p) => p.s); assert.deepEqual(g.map((x) => x.s), [...new Set(c.parTheme.get('jou').map((p) => p.s))]);
  assert.equal(g.reduce((n, x) => n + x.items.length, 0), c.parTheme.get('jou').length);
});

test('plages : « 11.84-95 36.1-5 » ; trop de versets : pas d\'envoi, la liste de la page reste', () => {
  assert.equal(O.plages(['11:84', '11:85', '11:86', '36:1', '36:3']), '11.84-86 36.1 36.3');
  assert.equal(O.requetePassage({ s: 11, de: 84, a: 95 }), '11.84-95'); assert.equal(O.requetePassage({ s: 2, de: 5, a: 5 }), '2.5');
  assert.equal(O.requeteEnvoi([]), null);
  assert.equal(O.requeteEnvoi([...c.refsTheme.get('jou')]), null, 'Le jour, le rassemblement : 823 versets, plus que la recherche n\'en prend d\'un coup');
  const e = O.requeteEnvoi(['2:1', '2:2']); assert.deepEqual(e, { q: '2.1-2', n: 2 });
  assert.equal(O.adresseRecherche('11.84-95 36.1-5'), '#/q/11.84-95%2036.1-5');
});

test('la recherche principale accepte une plage seule et une série de plages (ce que « Tout envoyer » lui donne)', () => {
  assert.deepEqual(refsDeRecherche('11.84-95'), Array.from({ length: 12 }, (_, i) => `11:${84 + i}`));
  assert.deepEqual(refsDeRecherche('11.84-86 36.1-2').sort(), ['11:84', '11:85', '11:86', '36:1', '36:2'].sort());
  assert.deepEqual(refsDeRecherche('2.255'), ['2:255']);
});

test('« Tout envoyer » rend exactement les versets du thème, pour chaque thème qui peut l\'envoyer', () => {
  let envoyes = 0;
  for (const k of Object.keys(c.themes)) {
    const refs = [...(c.refsTheme.get(k) || [])]; const e = O.requeteEnvoi(refs); if (!e) continue; envoyes++;
    assert.deepEqual(refsDeRecherche(e.q).sort(), refs.sort(), k); assert.equal(e.n, refs.length);
  }
  assert.ok(envoyes >= 40, `${envoyes} thèmes s'envoient`);
});

test('le filtre par nom de thème : sans accent ni majuscule, vide = tous', () => {
  assert.equal(O.themesFiltres(c, '').length, 59);
  assert.ok(O.themesFiltres(c, 'JOUR').includes('jou')); assert.ok(O.themesFiltres(c, 'rassemblement').includes('jou'));
  assert.deepEqual(O.themesFiltres(c, 'zzzzqx'), []);
});

test('ampoules : la description, sans mise en garde répétée, une seule par ligne, rien sans description', () => {
  assert.equal(A.ampouleTheme(c, 'jou'), '', 'pas de description : rien');
  assert.equal(A.ampouleGrand(c, 'A'), '');
  const d = T.construireCarte({ ...lu, grands: { ...lu.grands, A: { nom: lu.grands.A, desc: 'Ce que <b>Dieu</b> crée.' } }, themes: { ...lu.themes, jou: { ...lu.themes.jou, desc: 'Le jour & le rassemblement.' }, ref: { ...lu.themes.ref, desc: 'Ceux qui disent non.' } } });
  assert.equal(T.nomGrand(d, 'A'), lu.grands.A); assert.equal(T.descGrand(d, 'A'), 'Ce que <b>Dieu</b> crée.');
  const g = A.ampouleGrand(d, 'A'); assert.match(g, /Ce que &lt;b&gt;Dieu&lt;\/b&gt; crée\./); assert.doesNotMatch(g, /ne prouve pas/);
  const t = A.ampouleTheme(d, 'jou'); assert.match(t, /Le jour &amp; le rassemblement\./); assert.doesNotMatch(t, /ne prouve pas/);
  const p = d.passages.find((x) => x.themes.includes('jou') && x.themes.includes('ref')) || d.passages.find((x) => x.themes.includes('jou'));
  const ap = A.ampoulePassage(d, p); assert.ok(ap.includes('Le jour &amp; le rassemblement.')); assert.equal((ap.match(/<button/g) || []).length, 1, 'une seule ampoule');
  assert.equal(A.ampoulePassage(c, p), '', 'aucun thème du passage n\'a de description');
  const so = A.ampouleSourate(c, 11); assert.match(so, /123 versets/); assert.match(so, /passages/); assert.match(so, /Thèmes dominants/); assert.match(so, /Lecture du découpage/); assert.doesNotMatch(so, /ne prouve pas/);
  assert.equal((A.ampouleThemes(d, ['jou', 'ref'], 'x').match(/<button/g) || []).length, 1);
  assert.equal(A.ampouleThemes(c, ['jou', 'ref']), '');
});

test('table : de vrais boutons, aria-expanded, deux gestes séparés, l\'arabe lu à l\'ouverture seulement', () => {
  const t = lire('../src/js/themes-table.js');
  assert.match(t, /<button type="button" class="tm-fleche" data-tm-basculer aria-expanded="false" aria-controls=/); assert.match(t, /setAttribute\('aria-expanded'/);
  assert.match(t, /remplirCompactes\(x, x\.dataset\.tmCartes\.split\(' '\)\)/, 'les versets d\'un passage sont les cartes communes, posées à l\'ouverture');
  assert.match(t, /lien: O\.adresseRecherche\(O\.requetePassage\(p\)\)/, 'un passage ouvre la recherche de sa plage');
  assert.match(t, /Tout envoyer à la recherche/); assert.doesNotMatch(t, /Tout replier|data-tm-compte/); assert.match(t, /sessionStorage/);
  assert.ok(!/\b(confirm|alert|prompt)\(/.test(t));
  assert.doesNotMatch(t, /D\.texte|donnees\.js/, 'la table ne lit pas le texte arabe elle-même : les cartes le lisent à l\'ouverture d\'un passage');
  assert.match(lire('../src/css/themes.css'), /\.tm-fleche \{[^}]*min-width: 44px; min-height: 44px/);
  assert.match(lire('../src/css/themes.css'), /\.tm-texte \{[^}]*min-height: 44px/);
});

test('Croiser, Comparer, Chercher : l\'envoi ne remplace ni le formulaire ni ses champs', () => {
  const x = lire('../src/js/themes-croiser.js'); const m = lire('../src/js/themes.js');
  assert.ok(!/\baller\(/.test(x), 'aucun changement d\'adresse qui redessine la page');
  assert.doesNotMatch(x, /<form|champEffacable|Tout effacer/, 'Comparer n\'a plus de formulaire : il lit le champ (29 déc. 2026)'); // Chercher et Croiser sont réunis (themes-champ.js)
  assert.match(lire('../src/js/themes-champ.js'), /document\.activeElement\?\.blur\?\.\(\)/, 'le clavier se ferme avant l\'envoi');
  assert.match(m, /pousserAdresse\(adresseCriteres\(criteres, texte\)\);\s*return montrer\('chercher'\)/, 'Chercher ne redessine que la zone du résultat');
  assert.match(m, /pousserAdresse\(adresseVue\(v, r\.criteres, r\.texte\)\);\s*montrer\(v\)/, 'la carte et la balance non plus');
  const n = lire('../src/js/themes-nav.js'); assert.match(n, /basEntete/); assert.match(n, /querySelector\('\.entete'\)/, 'amener() tient compte de la hauteur de l\'en-tête fixe'); assert.doesNotMatch(n, /champEffacable|brancherEffacer|data-effacer/, 'les champs à effacer de l\'ancien Comparer sont retirés');
});

test('passages d’un thème : ceux qui en contiennent un verset, thèmes propres compris (comme le résultat)', () => {
  // Deux passages de la sourate 1 ; « seul » n'est posé que sur des versets ; « mixte » sur le 1er passage et sur un verset du 2e.
  const passages = [{ s: 1, de: 1, a: 3 }, { s: 1, de: 4, a: 7 }];
  const refs = (l) => new Set(l);
  const c2 = { passageDe: (s, v) => passages.find((p) => p.s === s && v >= p.de && v <= p.a),
    themes: { seul: { nom: 'Seul', desc: 'd' }, mixte: { nom: 'Mixte', desc: 'd' } },
    refsTheme: new Map([['seul', refs(['1:2', '1:3', '1:5'])], ['mixte', refs(['1:1', '1:2', '1:3', '1:6'])]]), parTheme: new Map([['mixte', [passages[0]]]]) };
  assert.equal(A.nbPassages(c2, 'seul'), 2); assert.equal(A.nbPassages(c2, 'mixte'), 2); assert.equal(A.nbPassages(c2, 'absent'), 0);
  assert.match(A.ampouleTheme(c2, 'seul'), /2 passages · 3 versets/); assert.match(A.ampouleTheme(c2, 'mixte'), /2 passages · 4 versets/);
});
