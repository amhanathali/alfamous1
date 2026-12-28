// Carte des thèmes : descriptions facultatives (thème, grand thème) : fichier G|A|Nom|Description et T|A|cre|Nom|Description,
// import qui n'efface rien, aperçu, export, annulation, correction de l'admin. Une carte sans description marche comme avant.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from '../src/js/themes-outils.js';
import * as C from '../src/js/themes-corriger-outils.js';

const texte = readFileSync(new URL('../scripts/lib/carte-themes-v1.txt', import.meta.url), 'utf8');
const S = JSON.parse(readFileSync(new URL('../donnees/sourates.json', import.meta.url))); const nb = Object.fromEntries(S.map((x) => [x.n, x.versets]));
const base = { ...T.lireFichierCarte(texte), version: 2 }; delete base.erreurs;
const D300 = 'x'.repeat(300);

test('sans description : rien ne change (noms en texte simple, export identique, aucune erreur)', () => {
  assert.equal(typeof base.grands.A, 'string'); assert.equal(T.nomGrand(base, 'A'), 'Allah et la création'); assert.equal(T.descGrand(base, 'A'), ''); assert.equal(T.descTheme(base, 'jou'), '');
  assert.deepEqual(C.verifierCarte(base, nb), []);
  assert.match(T.ecrireFichierCarte(base), /^G\|A\|Allah et la création\n/);
  assert.ok(!/^T\|[A-F]\|[a-z]{3}\|[^|\n]*\|/m.test(T.ecrireFichierCarte(base)), 'aucune ligne T n\'a de description');
});

test('lire : G|A|Nom|Description et T|A|cre|Nom|Description (dernier champ facultatif), 300 caractères au plus', () => {
  const r = T.lireFichierCarte(`G|A|Allah|Ce qu'Il crée\nG|B|Le message\nT|A|jou|Le jour|Le jour, le rassemblement\nT|A|ref|Refus\nT|B|abc|Test|${D300}\nT|B|abd|Trop|${D300}y`);
  assert.deepEqual(r.grands.A, { nom: 'Allah', desc: 'Ce qu\'Il crée' }); assert.equal(r.grands.B, 'Le message');
  assert.deepEqual(r.themes.jou, { nom: 'Le jour', grand: 'A', desc: 'Le jour, le rassemblement' }); assert.deepEqual(r.themes.ref, { nom: 'Refus', grand: 'A' });
  assert.equal(r.themes.abc.desc.length, 300); assert.equal(r.erreurs.length, 1); assert.match(r.erreurs[0], /Ligne 6 : description de plus de 300 caractères/);
  assert.deepEqual(T.lireFichierCarte('G|A|Allah|').grands, { A: 'Allah' }, 'un champ vide n\'est pas une description');
});

test('importer : une ligne sans description n\'efface pas celle qui existe ; une description change seulement ce qu\'elle décrit', () => {
  const avec = C.decrireGrand(C.decrireTheme(base, 'jou', 'Le jour du rassemblement.'), 'A', 'Allah et ce qu\'Il crée.');
  const sans = T.lireFichierCarte('G|A|Allah et la création\nT|A|jou|Le jour, le rassemblement'.replace('A|jou', `${base.themes.jou.grand}|jou`));
  const p0 = T.planImport(avec, sans, nb); assert.deepEqual([p0.grands, p0.themes, p0.erreurs], [[], [], []], 'rien ne change : les descriptions restent');
  assert.deepEqual(C.appliquerImport(avec, sans, p0, new Set()), avec);
  const neuf = T.lireFichierCarte(`G|A|Allah et la création|Nouvelle phrase.\nT|${base.themes.jou.grand}|jou|${base.themes.jou.nom}|Autre phrase.`);
  const p = T.planImport(avec, neuf, nb); assert.deepEqual(p.grands, ['A']); assert.deepEqual(p.themes, ['jou']);
  const n = C.appliquerImport(avec, neuf, p, new Set()); assert.equal(T.descGrand(n, 'A'), 'Nouvelle phrase.'); assert.equal(T.descTheme(n, 'jou'), 'Autre phrase.'); assert.equal(n.themes.jou.nom, base.themes.jou.nom);
});

test('exporter puis importer : aucun changement, descriptions comprises (Firestore range les champs dans un autre ordre)', () => {
  const avec = C.decrireTheme(C.decrireGrand(base, 'B', 'Le message reçu.'), 'ref', 'Ceux qui disent non.');
  const fichier = T.ecrireFichierCarte(avec); assert.match(fichier, /^G\|B\|Le message\|Le message reçu\.$/m); assert.match(fichier, /\|Ceux qui disent non\.$/m);
  const p = T.planImport(avec, T.lireFichierCarte(fichier), nb); assert.deepEqual([p.grands, p.themes, p.sourates, p.versets, p.erreurs], [[], [], [], [], []]);
  const melange = JSON.parse(JSON.stringify(avec)); melange.themes.ref = { desc: avec.themes.ref.desc, grand: avec.themes.ref.grand, nom: avec.themes.ref.nom };
  assert.deepEqual(T.planImport(melange, T.lireFichierCarte(fichier), nb).themes, [], 'l\'ordre des clés ne compte pas');
});

test('l\'aperçu avant / après, le journal et l\'annulation comprennent les descriptions', () => {
  const n = C.decrireTheme(C.decrireGrand(base, 'A', 'Phrase du grand thème.'), 'jou', 'Phrase du thème.');
  const d = C.delta(base, n); assert.deepEqual(Object.keys(d.apres.grands), ['A']); assert.deepEqual(Object.keys(d.apres.themes), ['jou']); assert.equal(C.nbChangements(d), 2);
  assert.equal(d.avant.grands.A, 'Allah et la création'); assert.deepEqual(d.apres.grands.A, { nom: 'Allah et la création', desc: 'Phrase du grand thème.' });
  assert.equal(C.peutAnnuler(n, { apres: d.apres }).ok, true);
  assert.deepEqual(C.appliquer(n, d.avant), base, 'annuler : la carte revient comme avant (sans description)');
  assert.equal(typeof C.appliquer(n, d.avant).grands.A, 'string');
});

test('l\'admin décrit un thème ou un grand thème : 300 caractères au plus, sans barre verticale, vide = retirer', () => {
  assert.equal(T.descTheme(C.decrireTheme(base, 'jou', '  Une phrase.  '), 'jou'), 'Une phrase.');
  assert.equal(C.decrireTheme(base, 'jou', D300 + 'x'), null); assert.equal(C.decrireTheme(base, 'jou', 'a|b'), null); assert.equal(C.decrireTheme(base, 'zzz', 'a'), null); assert.equal(C.decrireGrand(base, 'Z', 'a'), null);
  const v = C.decrireTheme(base, 'jou', 'Une phrase.'); assert.equal(C.decrireTheme(v, 'jou', '').themes.jou.desc, undefined);
  const g = C.decrireGrand(base, 'A', 'Une phrase.'); assert.equal(C.decrireGrand(g, 'A', '').grands.A, 'Allah et la création');
  const mal = JSON.parse(JSON.stringify(base)); mal.themes.jou.desc = 'a|b'; mal.grands.B = { nom: 'Le message', desc: D300 + 'x' };
  const e = C.verifierCarte(mal, nb); assert.equal(e.length, 2); assert.match(e.join(' '), /description/);
});

test('tout le code qui lit un grand thème passe par nomGrand / descGrand', () => {
  for (const f of ['themes.js', 'themes-table.js', 'themes-croiser.js', 'themes-corriger.js', 'themes-ampoules.js']) {
    const t = readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8');
    assert.ok(!/\bc\.grands\[|data\.grands\[|Object\.entries\((data|c)\.grands\)/.test(t), `${f} lit un grand thème sans nomGrand`);
  }
});

// Mise à jour 2 (descriptions des 6 grands thèmes et des 59 thèmes) : le fichier de l'auteur est rangé dans tests/fixtures/ ;
// sans lui, ce test est SAUTÉ (et le dit). Il importe le fichier sur la carte en version 2 (départ + mise à jour 1), jusqu'à verifierCarte.
import { existsSync } from 'node:fs';
import * as D from '../src/js/themes-corriger-outils.js';
const FICHIER_MAJ2 = new URL('./fixtures/carte-themes-mise-a-jour-2.txt', import.meta.url);
test('mise à jour 2 : 6 grands thèmes et 59 thèmes changent, 0 erreur, noms, passages et versets intacts', { skip: existsSync(FICHIER_MAJ2) ? false : 'fichier tests/fixtures/carte-themes-mise-a-jour-2.txt absent' }, () => {
  const v1 = { ...T.lireFichierCarte(texte) }; delete v1.erreurs;
  const m1 = T.lireFichierCarte(readFileSync(new URL('./fixtures/carte-themes-maj1.txt', import.meta.url), 'utf8')); const v2 = D.appliquerImport(v1, m1, T.planImport(v1, m1, nb), new Set(Object.keys(m1.sourates).map(Number)));
  const lu2 = T.lireFichierCarte(readFileSync(FICHIER_MAJ2, 'utf8')); assert.deepEqual(lu2.erreurs, []);
  const plan = T.planImport(v2, lu2, nb); assert.deepEqual(plan.erreurs, []);
  assert.equal(plan.grands.length, 6); assert.equal(plan.themes.length, 59); assert.deepEqual([plan.sourates.length, plan.versets.length, plan.relu.length], [0, 0, 0]);
  const n = D.appliquerImport(v2, lu2, plan, new Set()); assert.deepEqual(D.verifierCarte(n, nb), []);
  for (const k of Object.keys(v2.themes)) { assert.equal(n.themes[k].nom, v2.themes[k].nom, k); assert.equal(n.themes[k].grand, v2.themes[k].grand, k); assert.ok(n.themes[k].desc && n.themes[k].desc.length <= 300, `${k} décrit`); }
  for (const g of Object.keys(v2.grands)) { assert.equal(T.nomGrand(n, g), T.nomGrand(v2, g)); assert.ok(T.descGrand(n, g)); }
  assert.deepEqual(n.sourates, v2.sourates); assert.deepEqual(n.versets, v2.versets); assert.deepEqual(n.relu, v2.relu);
});
