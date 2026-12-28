import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from '../src/js/themes-outils.js';
import * as C from '../src/js/themes-corriger-outils.js';
const lu = T.lireFichierCarte(readFileSync(new URL('../scripts/lib/carte-themes-v1.txt', import.meta.url), 'utf8'));
const S = JSON.parse(readFileSync(new URL('../donnees/sourates.json', import.meta.url))); const nb = Object.fromEntries(S.map((x) => [x.n, x.versets]));
const data = { grands: lu.grands, themes: lu.themes, sourates: lu.sourates, versets: {}, relu: {} };

test('la carte de départ est valide', () => assert.deepEqual(C.verifierCarte(data, nb), []));
test('couper : le journal garde seulement la sourate touchée, et annuler rend la carte identique', () => {
  const apres = C.couperIci(data, 11, 90); assert.ok(apres); assert.deepEqual(C.verifierCarte(apres, nb), []);
  const d = C.delta(data, apres); assert.deepEqual(Object.keys(d.avant), ['sourates']); assert.deepEqual(Object.keys(d.avant.sourates), ['11']);
  assert.equal(C.couperIci(data, 11, 84), null); // 84 est déjà le début d'un passage
  const retour = C.appliquer(apres, d.avant); assert.deepEqual(retour, data);
  assert.equal(C.peutAnnuler(apres, { apres: d.apres }).ok, true);
  assert.equal(C.peutAnnuler(C.couperIci(apres, 11, 92), { apres: d.apres }).ok, false); // la sourate a encore changé : annulation refusée en clair
});
test('réunir, déplacer, changer les thèmes d\'un passage', () => {
  const i = T.lireLigne(data.sourates[11]).findIndex((p) => p.de === 84);
  assert.deepEqual(C.verifierCarte(C.reunirAvecSuivant(data, 11, i), nb), []);
  assert.deepEqual(C.verifierCarte(C.deplacerLaBorne(data, 11, i, 86), nb), []);
  assert.equal(C.themesDuPassage(data, 11, i, ['shu', 'jus', 'peu', 'ibr']), null);
  assert.deepEqual(T.lireLigne(C.themesDuPassage(data, 11, i, ['shu', 'ibr']).sourates[11])[i].themes, ['shu', 'ibr']);
});
test('thème propre à un verset et état de lecture', () => {
  const a = C.themesPropres(data, '36:33', ['mor']); assert.deepEqual(a.versets, { '36:33': ['mor'] }); assert.deepEqual(C.delta(data, a).avant.versets, { '36:33': null });
  assert.deepEqual(C.appliquer(a, C.delta(data, a).avant), data); assert.deepEqual(C.verifierCarte(C.themesPropres(data, '36:333', ['mor']), nb), ['Verset inconnu : 36:333']);
  assert.equal(C.marquerRelu(data, 2, 'valide').relu[2], 'valide'); assert.equal(C.marquerRelu(data, 2, 'zzz'), null);
});
test('thèmes : créer, renommer, réunir, supprimer seulement s\'il n\'est pas utilisé', () => {
  assert.equal(C.creerTheme(data, 'jou', 'x', 'F'), null); assert.equal(C.creerTheme(data, 'AB', 'x', 'F'), null);
  const nouveau = C.creerTheme(data, 'xyz', 'Un thème', 'F'); assert.equal(nouveau.themes.xyz.nom, 'Un thème'); assert.ok(C.supprimerTheme(nouveau, 'xyz'));
  assert.equal(C.supprimerTheme(data, 'jou'), null);
  assert.equal(C.renommerTheme(data, 'jou', 'Le jour').themes.jou.nom, 'Le jour');
  const u = C.usagesTheme(data, 'ser'); assert.ok(u.passages >= 1);
  const r = C.reunirThemes(data, 'sui', 'ref'); assert.equal(r.themes.ref, undefined); assert.deepEqual(C.verifierCarte(r, nb), []);
  assert.equal(C.usagesTheme(r, 'sui').passages >= C.usagesTheme(data, 'sui').passages, true);
  assert.deepEqual(C.appliquer(r, C.delta(data, r).avant), data); // annuler la réunion rend la carte identique, thème retiré compris
});
test('la ligne du journal : genre connu, raison courte', () => {
  const l = C.ligneJournal({ genre: 'couper', cible: 'sourate 11, verset 90', raison: ' Trop long ' }, data, C.couperIci(data, 11, 90), 'admin');
  assert.equal(l.raison, 'Trop long'); assert.equal(l.par, 'admin'); assert.ok(Object.keys(l.avant).length <= 6);
  assert.throws(() => C.ligneJournal({ genre: 'zzz', cible: 'x', raison: 'x' }, data, data, 'a'));
});

test('avant / après : seuls les passages qui changent', () => {
  const apres = C.couperIci(data, 11, 90); const d = C.diffLigne(data.sourates[11], apres.sourates[11]);
  assert.deepEqual(d.retires, ['84-95 shu jus peu']); assert.deepEqual(d.ajoutes, ['84-89 shu jus peu', '90-95 shu jus peu']);
  assert.match(C.passageEnMots('84-95 shu jus peu', data.themes), /^84-95 · Šuʿayb et Madyan, /);
});
test('importer : une sourate validée ne change que si on la coche ; le texte fautif ne passe pas', () => {
  const lu2 = T.lireFichierCarte('S|1|1-7 lou\nS|2|1-286 kit\nV|36:33|mor'); const d0 = { ...data, relu: { 1: 'valide' } };
  const plan = T.planImport(d0, lu2, nb); assert.deepEqual(plan.erreurs, []); assert.equal(plan.sourates.length, 2);
  assert.ok(C.sourateAValider(d0, 1)); assert.ok(!C.sourateAValider(d0, 2));
  const sans = C.appliquerImport(d0, lu2, plan, new Set([2])); assert.equal(sans.sourates[1], data.sourates[1]); assert.equal(sans.sourates[2], '1-286 kit'); assert.deepEqual(sans.versets, { '36:33': ['mor'] });
  assert.equal(C.appliquerImport(d0, lu2, plan, new Set([1, 2])).sourates[1], '1-7 lou');
  assert.deepEqual(C.verifierCarte(sans, nb), []);
  assert.ok(T.planImport(d0, T.lireFichierCarte('S|1|1-7 zzz'), nb).erreurs.length); // un thème inconnu bloque tout l'import
});

test('ligne R : état de lecture, jamais « valide », jamais sur une sourate validée ; sans ligne R rien ne change', () => {
  const d0 = { ...data, relu: { 1: 'valide', 2: 'lu', 3: 'debut', 4: 'debut' } };
  assert.deepEqual(T.lireFichierCarte('R|1-3|lu\nR|5,7-8|debut').relu, { 1: 'lu', 2: 'lu', 3: 'lu', 5: 'debut', 7: 'debut', 8: 'debut' });
  for (const mauvais of ['R|1-3|valide', 'R|0-3|lu', 'R|115|lu', 'R|abc|lu', 'R|1-3|zzz', 'R|1-3|lu\nR|3|debut']) assert.ok(T.lireFichierCarte(mauvais).erreurs.length, mauvais);
  const plan = T.planImport(d0, T.lireFichierCarte('R|1-4|lu'), nb);
  assert.deepEqual(plan.erreurs, []); assert.deepEqual(plan.ignorees, [1]); assert.deepEqual(plan.relu.map((x) => x.s), [3, 4]); // 2 est déjà « lu », 1 est validée
  const apres = C.appliquerImport(d0, T.lireFichierCarte('R|1-4|lu'), plan, new Set());
  assert.deepEqual(apres.relu, { 1: 'valide', 2: 'lu', 3: 'lu', 4: 'lu' }); assert.deepEqual(apres.sourates, d0.sourates);
  const d = C.delta(d0, apres); assert.deepEqual(Object.keys(d.apres), ['relu']); assert.deepEqual(C.appliquer(apres, d.avant), d0); // annuler défait
  const vide = T.planImport(d0, T.lireFichierCarte('# rien'), nb); assert.deepEqual([vide.sourates, vide.relu, vide.ignorees, vide.themes, vide.versets], [[], [], [], [], []]);
  assert.equal(C.nbChangements(C.delta(d0, C.appliquerImport(d0, T.lireFichierCarte('# rien'), vide, new Set()))), 0);
  const sortie = T.ecrireFichierCarte({ ...d0, relu: { 1: 'valide', 2: 'lu', 3: 'lu', 4: 'debut', 6: 'debut' } });
  assert.match(sortie, /R\|2-3\|lu\n/); assert.match(sortie, /R\|4\|debut\n/); assert.match(sortie, /R\|6\|debut\n/); assert.doesNotMatch(sortie, /valide/);
  assert.deepEqual(T.lireFichierCarte(sortie).relu, { 2: 'lu', 3: 'lu', 4: 'debut', 6: 'debut' });
});

// ---------- Thèmes propres d'un verset : jusqu'à 6 (MAX_PROPRES) ; un passage reste à 3 (MAX_THEMES) ----------
const CODES = ['mar', 'mus', 'ibr', 'nuh', 'ada', 'ayy', 'lut'];
test('verset : 5 thèmes propres acceptés, 7 refusés ; passage : 4 thèmes refusés', () => {
  assert.equal(T.MAX_PROPRES, 6); assert.equal(T.MAX_THEMES, 3);
  const cinq = C.themesPropres(data, '2:177', CODES.slice(0, 5)); assert.deepEqual(cinq.versets['2:177'], CODES.slice(0, 5)); assert.deepEqual(C.verifierCarte(cinq, nb), []);
  assert.deepEqual(C.verifierCarte(C.themesPropres(data, '2:177', CODES.slice(0, 6)), nb), []);
  assert.equal(C.themesPropres(data, '2:177', CODES), null); // 7
  const sept = { ...data, versets: { '2:177': CODES } }; assert.deepEqual(C.verifierCarte(sept, nb), ['Verset 2:177 : 6 thèmes propres au plus']);
  const i = T.lireLigne(data.sourates[11]).findIndex((p) => p.de === 84); assert.equal(C.themesDuPassage(data, 11, i, ['shu', 'jus', 'peu', 'ibr']), null); // 4 pour un passage
});
test('la fenêtre d\'un verset propose 6 listes, celle d\'un passage 3', () => {
  const src = readFileSync(new URL('../src/js/themes-corriger.js', import.meta.url), 'utf8');
  assert.match(src, /NOMS_T = \['t1', 't2', 't3', 't4', 't5', 't6'\]/);
  assert.match(src, /g === 'verset' \? T\.MAX_PROPRES : T\.MAX_THEMES/);
  assert.match(src, /const fautes = C\.verifierCarte\(nouvelle, nb\)/); // l'aperçu de l'import fait les mêmes contrôles que l'enregistrement
  assert.match(src, /NOMS_T\.forEach\(\(n, j\) => \{ f\[n\]\.value = base\[j\]/); // préremplit les 6 : corriger un verset à 5 thèmes n'en efface aucun
});
test('cadre « Sourates validées » : absent sans sourate validée', async () => {
  const { htmlPlusImport } = await import('../src/js/themes-textes.js');
  assert.equal(htmlPlusImport(0, [], new Set()), ''); assert.doesNotMatch(htmlPlusImport(2, [], new Set()), /fieldset/);
  const h = htmlPlusImport(0, [3, 4], new Set([3])); assert.match(h, /<fieldset>/); assert.match(h, /data-th-ok="3" checked/); assert.doesNotMatch(h, /data-th-ok="4" checked/);
});

// ---------- Importer « mise à jour 1 » (page Notion du 27 déc. 2026) sur la carte de départ ----------
test('mise à jour 1 : importée sur la carte de départ, aucune erreur jusqu\'à verifierCarte', () => {
  const relu = Object.fromEntries(S.map((x) => [x.n, [2, 11, 36].includes(x.n) ? 'lu' : 'debut']));
  const depart = { ...data, relu };
  const maj = T.lireFichierCarte(readFileSync(new URL('./fixtures/carte-themes-maj1.txt', import.meta.url), 'utf8'));
  const plan = T.planImport(depart, maj, nb); assert.deepEqual(plan.erreurs, []);
  assert.equal(plan.sourates.length, 12); assert.equal(plan.versets.length, 130);
  const apres = C.appliquerImport(depart, maj, plan, new Set(plan.sourates.map((x) => x.s)));
  assert.deepEqual(C.verifierCarte(apres, nb), []);
  assert.ok(Object.values(apres.versets).some((t) => t.length === 5)); // 4:163 et 6:84
  assert.ok(Object.values(apres.versets).every((t) => t.length <= T.MAX_PROPRES));
  assert.ok(S.every((x) => apres.relu[x.n] === 'lu')); // R|1-114|lu
});
