// Carte des thèmes : la VRAIE fonction ecrireCorrection (src/js/themes-donnees.js), avec les vraies règles et un compte admin,
// sur les émulateurs : installer, importer la mise à jour 1, relire, annuler, corriger, conflit. npm run test:regles
import { test, before, after } from 'node:test';
import { register } from 'node:module';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, collection, setLogLevel } from 'firebase/firestore';

setLogLevel('silent');
register('./outils/themes-crochet.mjs', import.meta.url);
let env, DON, T, C; const lire = (u) => readFileSync(new URL(u, import.meta.url), 'utf8');
const S = JSON.parse(lire('../../donnees/sourates.json')); const nb = Object.fromEntries(S.map((x) => [x.n, x.versets]));
const PARTIES = ['grands', 'themes', 'sourates', 'versets', 'relu'];
const fiche = (d) => Object.fromEntries(PARTIES.map((p) => [p, d[p]])); // la fiche sans version, majLe ni majPar

before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-alfamous1', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8085 } });
  await env.clearFirestore();
  globalThis.__essaiThemes = { db: env.authenticatedContext('admin', { email_verified: true, niveau: 3 }).firestore() };
  DON = await import('../../src/js/themes-donnees.js'); T = await import('../../src/js/themes-outils.js'); C = await import('../../src/js/themes-corriger-outils.js');
});
after(async () => { await env?.cleanup(); });

const db = () => globalThis.__essaiThemes.db;
const relireFiche = async () => (await getDoc(doc(db(), 'carteThemes/carte'))).data();
const journal = async (n) => (await getDoc(doc(db(), `carteThemes/carte/journal/${n}`))).data();
let v1, apresImport, expectee;

test('a. installer la carte de départ : version 1', async () => {
  const sortie = execFileSync(process.execPath, ['scripts/installer-themes.mjs', '--ecrire'], { env: process.env, encoding: 'utf8' });
  assert.match(sortie, /Fait : version 1/);
  const m = await DON.lireCarte({ forcer: true }); assert.equal(m.data.version, 1); v1 = fiche(m.data);
  assert.equal((await journal(1)).genre, 'installation');
});

test('b. importer la mise à jour 1 : version 2, 12 sourates, 130 versets, 111 états de lecture, ligne 2 du journal', async () => {
  const attendue = DON.carteEnMemoire(); const lu = T.lireFichierCarte(lire('../fixtures/carte-themes-maj1.txt'));
  const plan = T.planImport(attendue.data, lu, nb); assert.deepEqual(plan.erreurs, []);
  assert.equal(plan.sourates.length, 12); assert.equal(plan.versets.length, 130); assert.equal(plan.relu.length, 111);
  expectee = C.appliquerImport(attendue.data, lu, plan, new Set(plan.sourates.map((x) => x.s)));
  const res = await DON.ecrireCorrection(attendue, expectee, { genre: 'import', cible: 'import : 12 sourates, 130 versets, 111 états de lecture', raison: 'Mise à jour 1' });
  assert.deepEqual({ ok: res.ok, version: res.version }, { ok: true, version: 2 });
  const l = await journal(2); assert.equal(l.genre, 'import'); assert.equal(l.par, 'admin');
  assert.equal(Object.keys(l.apres.sourates).length, 12); assert.equal(Object.keys(l.apres.versets).length, 130); assert.equal(Object.keys(l.apres.relu).length, 111);
  assert.equal(DON.carteEnMemoire().data.version, 2);
});

test('c. relire la fiche : égale à la fiche attendue', async () => {
  const f = await relireFiche(); assert.equal(f.version, 2); assert.equal(f.majPar, 'admin');
  assert.deepEqual(fiche(f), fiche(expectee));
  assert.deepEqual(C.verifierCarte(f, nb), []); apresImport = fiche(f);
});

test('d. annuler l\'import : version 3, contenu égal à celui de la version 1', async () => {
  const l = await journal(2); const cur = DON.carteEnMemoire();
  assert.equal(C.peutAnnuler(cur.data, { apres: l.apres }).ok, true);
  const res = await DON.ecrireCorrection(cur, C.appliquer(cur.data, l.avant), { genre: 'annulation', cible: 'annulation de la version 2', raison: 'Annulation de la version 2' });
  assert.deepEqual({ ok: res.ok, version: res.version }, { ok: true, version: 3 });
  const f = await relireFiche(); assert.equal(f.version, 3); assert.deepEqual(fiche(f), v1);
  assert.equal((await journal(3)).genre, 'annulation');
});

test('e. corriger un passage : version 4', async () => {
  const cur = DON.carteEnMemoire(); const i = T.lireLigne(cur.data.sourates[11]).findIndex((p) => p.de === 84);
  const n = C.themesDuPassage(cur.data, 11, i, ['shu', 'ibr']); assert.ok(n);
  const res = await DON.ecrireCorrection(cur, n, { genre: 'themes', cible: 'sourate 11, verset 84', raison: 'Essai' });
  assert.deepEqual({ ok: res.ok, version: res.version }, { ok: true, version: 4 });
  assert.deepEqual(T.lireLigne((await relireFiche()).sourates[11])[i].themes, ['shu', 'ibr']);
  assert.equal((await getDocs(collection(db(), 'carteThemes/carte/journal'))).size, 4);
});

test('f. vrai conflit : deux lectures de la même version ; la seconde écriture est refusée, la saisie est gardée, puis passe', async () => {
  const lecture1 = DON.carteEnMemoire(); const lecture2 = { ...lecture1 }; assert.equal(lecture1.data.version, 4);
  const a = C.marquerRelu(lecture1.data, 5, 'lu'); const b = C.marquerRelu(lecture2.data, 6, 'lu');
  const r1 = await DON.ecrireCorrection(lecture1, a, { genre: 'relu', cible: 'sourate 5', raison: 'Premier onglet' });
  assert.deepEqual({ ok: r1.ok, version: r1.version }, { ok: true, version: 5 });
  const r2 = await DON.ecrireCorrection(lecture2, b, { genre: 'relu', cible: 'sourate 6', raison: 'Second onglet' });
  assert.equal(r2.conflit, true); assert.equal(r2.version, 5); assert.deepEqual(r2.quoi.apres, { relu: { 5: 'lu' } });
  const f = await relireFiche(); assert.equal(f.version, 5); assert.equal(f.relu[6], 'debut'); // rien n'a été écrit
  assert.equal((await getDoc(doc(db(), 'carteThemes/carte/journal/6'))).exists(), false);
  assert.equal(DON.carteEnMemoire().data.version, 5); // la page a relu la fiche
  // la saisie est gardée : on la recalcule sur la fiche relue, comme la fenêtre, puis « Enregistrer » à nouveau
  const fraiche = DON.carteEnMemoire(); const b2 = C.marquerRelu(fraiche.data, 6, 'lu');
  const r3 = await DON.ecrireCorrection(fraiche, b2, { genre: 'relu', cible: 'sourate 6', raison: 'Second onglet' });
  assert.deepEqual({ ok: r3.ok, version: r3.version }, { ok: true, version: 6 });
  const fin = await relireFiche(); assert.equal(fin.relu[5], 'lu'); assert.equal(fin.relu[6], 'lu');
});

test('g. lire, corriger, relire sans recharger : themes-lecture.js rend la carte à jour, avec une seule lecture au départ', async () => {
  const L = await import('../../src/js/themes-lecture.js');
  const [p, q] = await Promise.all([L.carteLisible(), L.carteLisible()]); // deux lectures en même temps au démarrage : la même carte
  assert.ok(p && p === q, 'les deux appels partagent la même lecture');
  const avant = p.themesDe(11, 84); assert.deepEqual(avant, ['shu', 'ibr']);
  const cur = DON.carteEnMemoire(); const i = T.lireLigne(cur.data.sourates[11]).findIndex((x) => x.de === 84);
  const n = C.themesDuPassage(cur.data, 11, i, ['ibr', 'shu']); assert.ok(n);
  const res = await DON.ecrireCorrection(cur, n, { genre: 'themes', cible: 'sourate 11, verset 84', raison: 'Essai de relecture' });
  assert.equal(res.ok, true);
  const apres = await L.carteLisible(); // sans recharger : la correction est déjà là
  assert.notEqual(apres, p); assert.deepEqual(apres.themesDe(11, 84), ['ibr', 'shu']);
  const { ligneThemeVerset } = await import('../../src/js/themes-textes.js');
  assert.notEqual(ligneThemeVerset(apres, '11:84'), ligneThemeVerset(p, '11:84'), 'la ligne sous le verset se refait');
});

test('h. importer la mise à jour 2 (descriptions) : 6 grands thèmes et 59 thèmes changent, rien d\'autre ; écriture, relecture, puis annulation', async () => {
  const avant = DON.carteEnMemoire(); const lu = T.lireFichierCarte(lire('../fixtures/carte-themes-mise-a-jour-2.txt'));
  const plan = T.planImport(avant.data, lu, nb); assert.deepEqual(plan.erreurs, []);
  assert.equal(plan.grands.length, 6); assert.equal(plan.themes.length, 59); assert.deepEqual([plan.sourates.length, plan.versets.length, plan.relu.length], [0, 0, 0]);
  const nouvelle = C.appliquerImport(avant.data, lu, plan, new Set()); assert.deepEqual(C.verifierCarte(nouvelle, nb), []);
  const res = await DON.ecrireCorrection(avant, nouvelle, { genre: 'import', cible: 'import : 6 grands thèmes, 59 thèmes (descriptions)', raison: 'Mise à jour 2' });
  assert.equal(res.ok, true); const v = res.version; assert.equal(v, avant.data.version + 1);
  const f = await relireFiche(); assert.equal(f.version, v);
  for (const k of Object.keys(avant.data.themes)) { assert.equal(f.themes[k].nom, avant.data.themes[k].nom, k); assert.equal(f.themes[k].grand, avant.data.themes[k].grand, k); assert.ok(f.themes[k].desc, `${k} décrit`); }
  for (const g of Object.keys(avant.data.grands)) { assert.equal(T.nomGrand(f, g), T.nomGrand(avant.data, g)); assert.ok(T.descGrand(f, g)); }
  assert.deepEqual(f.sourates, avant.data.sourates); assert.deepEqual(f.versets, avant.data.versets); assert.deepEqual(f.relu, avant.data.relu);
  const l = await journal(v); assert.equal(l.genre, 'import'); assert.equal(Object.keys(l.apres.themes).length, 59); assert.equal(Object.keys(l.apres.grands).length, 6);
  // réimporter le même fichier : plus rien ne change
  const p2 = T.planImport(DON.carteEnMemoire().data, lu, nb); assert.deepEqual([p2.grands, p2.themes, p2.sourates, p2.versets], [[], [], [], []]);
  // annuler : la carte revient comme avant, sans description
  const cur = DON.carteEnMemoire(); assert.equal(C.peutAnnuler(cur.data, { apres: l.apres }).ok, true);
  const an = await DON.ecrireCorrection(cur, C.appliquer(cur.data, l.avant), { genre: 'annulation', cible: `annulation de la version ${v}`, raison: `Annulation de la version ${v}` });
  assert.equal(an.ok, true); const g = await relireFiche(); assert.equal(g.version, v + 1);
  assert.deepEqual(fiche(g), fiche(avant.data), 'la fiche est revenue exactement comme avant l\'import');
  assert.ok(!Object.values(g.themes).some((t) => t.desc) && Object.values(g.grands).every((x) => typeof x === 'string'));
});
