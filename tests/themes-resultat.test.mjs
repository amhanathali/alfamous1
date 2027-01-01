// Carte des thèmes, lot 2 ter : le résultat d'un thème en liste simple, la partie de nom, Chercher et Parcourir réunis, les titres
// Versets et Lexique. Calculs purs sur la carte d'essai (scripts/lib/carte-themes-v1.txt) ; structure des fichiers pour le reste.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from '../src/js/themes-outils.js';
import * as R from '../src/js/themes-resultat-outils.js';

const c = T.construireCarte(T.lireFichierCarte(readFileSync(new URL('../scripts/lib/carte-themes-v1.txt', import.meta.url), 'utf8')));
const src = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const toutes = (s) => c.parSourate.get(s).flatMap((p) => Array.from({ length: p.a - p.de + 1 }, (_, i) => `${s}:${p.de + i}`));

test('un thème : tous ses versets, une ligne par passage, jamais le thème cherché dans « avec »', () => {
  const m = R.construireResultat(c, { codes: ['epr'] });
  assert.equal(m.nbVersets, c.refsTheme.get('epr').size, 'aucun verset perdu ni ajouté');
  assert.equal(m.refs.length, m.nbVersets); assert.equal(new Set(m.refs).size, m.nbVersets, 'aucun verset en double');
  assert.equal(m.nbPassages, m.lignes.length);
  for (const l of m.lignes) { assert.ok(!l.autres.includes('epr') && !l.nommes.includes('epr'), l.nom); assert.ok(l.refs.length > 0); }
  assert.deepEqual(m.nomsThemes, ['Épreuve et ṣabr']); assert.deepEqual(m.grandsEntete, [T.nomGrand(c, c.themes.epr.grand)]);
  assert.match(R.phraseTotal(m), /^[\d\s  ]+versets? dans [\d\s  ]+passages?$/);
});

test('les passages suivent l\'ordre du Coran et chaque sourate n\'apparaît qu\'une fois', () => {
  const m = R.construireResultat(c, { codes: ['jou'] });
  const ordre = m.lignes.map((l) => [l.s, l.passage.de]); assert.deepEqual(ordre, [...ordre].sort((a, b) => a[0] - b[0] || a[1] - b[1]));
  assert.equal(new Set(m.sourates.map((g) => g.s)).size, m.sourates.length);
  assert.equal(m.sourates.reduce((n, g) => n + g.items.length, 0), m.lignes.length);
});

test('sourate 2 et Ibrāhīm : les passages entiers 2.124-129, 2.130-141 et 2.258-260', () => {
  const m = R.construireResultat(c, { codes: ['ibr'], refs: toutes(2) });
  assert.deepEqual(m.lignes.map((l) => l.nom), ['2:124-129', '2:130-141', '2:258-260']);
  assert.equal(m.nbVersets, 6 + 12 + 3);
});

test('un croisement ne montre et ne compte que les versets qui conviennent', () => {
  const m = R.construireResultat(c, { codes: ['ibr'], refs: ['2:125', '2:126', '2:259', '14:35'] });
  assert.deepEqual(m.refs, ['2:125', '2:126', '2:259', '14:35']); assert.equal(m.nbVersets, 4);
  const l = m.lignes.find((x) => x.s === 2 && x.passage.de === 124); assert.equal(l.nom, '2:125-126', 'les plages gardées, pas le passage entier');
  assert.equal(R.construireResultat(c, { codes: ['ibr'], refs: ['2:1'] }).nbVersets, 0);
});

test('un grand thème : chaque ligne nomme le thème du passage', () => {
  const g = c.themes.ibr.grand; const m = R.construireResultat(c, { grands: [g] });
  assert.ok(m.nbVersets > 0); assert.deepEqual(m.nomsGrands, [T.nomGrand(c, g)]); assert.deepEqual(m.grandsEntete, [T.nomGrand(c, g)]);
  for (const l of m.lignes) { assert.ok(l.nommes.length > 0, `${l.nom} nomme son thème`); assert.ok(l.nommes.every((t) => c.themes[t].grand === g)); }
  const pasGrand = R.construireResultat(c, { codes: ['ibr'] }); assert.ok(pasGrand.lignes.every((l) => l.nommes.length === 0), 'un thème seul : pas de « thème du passage »');
});

test('partie de nom : « jour » trouve les thèmes qui la contiennent, les noms d\'abord ; rien pour un numéro', () => {
  const l = R.themesContenant(c, 'jour'); assert.ok(l.includes('jou')); assert.equal(l[0] !== undefined, true);
  const noms = l.filter((k) => c.themes[k].nom.toLowerCase().includes('jour')); assert.deepEqual(l.slice(0, noms.length), noms, 'les noms avant les descriptions');
  assert.deepEqual(R.themesContenant(c, 'JOUR'), l, 'majuscules ignorées');
  assert.deepEqual(R.themesContenant(c, 'j'), []); assert.deepEqual(R.themesContenant(c, '36'), []); assert.deepEqual(R.themesContenant(c, 'p 50'), []); assert.deepEqual(R.themesContenant(c, 'zzzzqx'), []);
});

test('Chercher et Parcourir sont une seule vue ; le filtre de Parcourir est retiré ; les anciennes adresses sont lues', () => {
  const t = src('src/js/themes.js'); const table = src('src/js/themes-table.js');
  assert.doesNotMatch(t, /parcourir: 'Parcourir'/); assert.match(t, /if \(!codes\.length && !grands\.length && !q\) return vueParcourir\(ctx\)/);
  assert.match(t, /themeAdr = p\.get\('theme'\)/, '?theme= ouvre la liste simple (étiquette de thème)');
  assert.doesNotMatch(table, /tm-filtre|themesFiltres|etat\.filtre/); assert.doesNotMatch(table, /data-tm-replier|Tout replier|affichés \/ \$\{ctx\.codes\.length\}/, 'interface allégée : ni « Tout replier » ni compteur de thèmes');
  assert.match(t, /blocContenant/, 'la partie de nom montre les thèmes qui la contiennent');
});

test('un seul composant pour tous les résultats de thème : la liste simple, avec Corriger pour l\'admin seulement', () => {
  const cr = src('src/js/themes-croiser.js'); const res = src('src/js/themes-resultat.js');
  assert.match(cr, /afficherResultat\(ctx, m,/); assert.doesNotMatch(cr, /listeVersets|Les 40 premiers/);
  assert.match(res, /session\.niveau >= 3 \? [^;]*data-themes-corriger="\$\{p\.s\}:\$\{p\.de\}"/, 'Corriger sur chaque passage, niveau 3 seulement');
  assert.match(res, /Ouvrir les \$\{e\.n\.toLocaleString\('fr-CA'\)\} versets dans la recherche/); assert.match(res, /remplirCompactes\(z, m\.lignes\[i\]\.refs\)/, 'les versets d\'un passage sont les cartes communes (leur référence ouvre la recherche : carte-verset.test.mjs)');
  const css = src('src/css/themes.css'); for (const k of new Set([...res.matchAll(/class="([^"$]*\btr-[^"$]*)"/g)].flatMap((x) => x[1].split(/\s+/).filter((y) => y.startsWith('tr-'))))) assert.match(css, new RegExp(`\\.${k}\\b`), `règle manquante : ${k}`);
});

test('Versets et Lexique : nouveaux noms, titres et renvoi direct ; les autres « Interprétations » ne bougent pas', () => {
  const s = src('src/js/services.js'); assert.match(s, /titre: 'Les versets', desc: 'Les interprétations ; pour lire : Les sourates', adr: '#\/tafsir\/versets'/);
  assert.match(s, /titre: 'Le lexique'/); assert.match(s, /titre: 'Interprétations Tanzil'/);
  const ta = src('src/js/tafsir.js'); const lx = src('src/js/lexique.js');
  assert.match(ta, /titreService\('#\/tafsir\/versets', 'Versets : Interprétations'\)/); assert.match(ta, /href="#\/lexique"[^>]*>Lexique →</);
  assert.match(lx, /titreService\('#\/lexique', 'Lexique : Interprétations et annotations'\)/); assert.match(lx, /href="#\/tafsir\/versets"[^>]*>Versets →</);
  assert.match(src('src/css/renvoi-page.css'), /\.renvoi-page \{[^}]*min-height: 44px/); assert.match(src('src/index.html'), /css\/renvoi-page\.css/);
});
