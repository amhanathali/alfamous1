import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { paireTriee, idHypothese, documentHypothese, avisDeLaPaire, marquesPourDepot, racineValide } from '../src/js/hypotheses-outils.js';

const d = (m, j) => new Date(2026, 11, j);
const docs = [
  { uid: 'u1', auteurNom: 'Nora', racines: ['جرم', 'سلم'], marque: 'proche', creeLe: d(0, 20) },
  { uid: 'u2', auteurNom: 'Yanis', racines: ['جرم', 'سلم'], marque: 'opposé', creeLe: d(0, 21) },
  { uid: 'u3', auteurNom: 'Lina', racines: ['جرم', 'سلم'], marque: 'proche', creeLe: d(0, 22), modifieLe: d(0, 23) },
  { uid: 'u4', auteurNom: 'Sam', racines: ['حرج', 'سلم'], marque: 'à voir', creeLe: d(0, 22) },
];
test('la paire est triée et l\'identifiant ne dépend pas du sens', () => {
  assert.deepEqual(paireTriee('سلم', 'جرم'), paireTriee('جرم', 'سلم'));
  assert.equal(idHypothese('u1', 'سلم', 'جرم'), idHypothese('u1', 'جرم', 'سلم'));
  assert.ok(paireTriee('سلم', 'جرم')[0] < paireTriee('سلم', 'جرم')[1]);
});
test('document : nom du compte, paire triée, marque connue, racines valides', () => {
  const x = documentHypothese({ uid: 'u1', nom: 'Nora', a: 'سلم', b: 'جرم', marque: 'proche' });
  assert.deepEqual(Object.keys(x).sort(), ['auteurNom', 'marque', 'racines', 'uid']);
  assert.throws(() => documentHypothese({ uid: 'u', nom: 'N', a: 'a', b: 'b', marque: 'synonyme' }));
  assert.throws(() => documentHypothese({ uid: 'u', nom: 'N', a: 'a', b: 'a', marque: 'proche' }));
  assert.equal(racineValide('a/b'), false);
});
test('avis des autres : résumé, dernier avis, rien de coché à la place du membre', () => {
  const a = avisDeLaPaire(docs, 'سلم', 'جرم', 'moi');
  assert.equal(a.moi, '');
  assert.equal(a.autres.total, 3);
  assert.match(a.phrase, /2 proche, 1 opposé · dernier : proche, Lina, le 23 déc\./);
  assert.equal(a.reprise, 'proche');
});
test('ma marque existe : elle prime, plus de « Reprendre »', () => {
  const a = avisDeLaPaire(docs, 'جرم', 'سلم', 'u2');
  assert.equal(a.moi, 'opposé'); assert.equal(a.reprise, ''); assert.equal(a.autres.total, 2);
});
test('paire sans avis', () => {
  const a = avisDeLaPaire(docs, 'سلم', 'خلق', 'moi');
  assert.deepEqual([a.moi, a.autres, a.phrase], ['', null, '']);
});
test('dépôt pour l\'IA : seulement les marques du membre, valides', () => {
  assert.deepEqual(marquesPourDepot({ جرم: 'proche', سلم: 'n\'importe quoi' }), { جرم: 'proche' });
});
test('garde : le panneau ne coche rien à la place du membre et le dépôt n\'utilise que les marques locales', () => {
  const c = readFileSync(new URL('../src/js/croiser.js', import.meta.url), 'utf8');
  assert.match(c, /choisirMarque\(rp\.dataset\.crReprendre/); // « Reprendre » est un geste du membre
  assert.doesNotMatch(c, /etat\.marques\[[^\]]+\]\s*=\s*av\./);
  const dep = readFileSync(new URL('../src/js/depot-croise.js', import.meta.url), 'utf8');
  assert.doesNotMatch(dep, /hypotheses/);
});

test('garde (corrections 4 à 8) : erreur de lecture montrée, « pas encore partagée » avec Réessayer, rien à retirer si rien n\'existe, liste qui ne saute pas, phrase corrigée', () => {
  const c = readFileSync(new URL('../src/js/croiser.js', import.meta.url), 'utf8');
  assert.match(c, /lectureErreur[\s\S]*data-cr-relire/);                        // 4
  assert.match(c, /Pas encore partagée[\s\S]*data-cr-reessayer/);                // 5
  assert.match(c, /!marque && connu && !deja/);                                  // 6
  assert.match(c, /window\.scrollBy\(0, d\)/); assert.match(c, /preventScroll: true/); // 7
  const h = readFileSync(new URL('../src/js/hypotheses.js', import.meta.url), 'utf8');
  assert.match(h, /getDocFromServer/);                                           // 5 : pas de création en double
  for (const f of ['croiser-verset.js', 'depot-croise-outils.js']) {
    const t = readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8');
    assert.match(t, /rapprochés seulement par ce mot ne prouvent presque rien/); // 8
    assert.doesNotMatch(t, /croisés ne prouvent presque rien par lui/);
  }
});

test('garde : les hypothèses sont relues quand la session change (panneau ouvert avant la connexion)', () => {
  const c = readFileSync(new URL('../src/js/croiser.js', import.meta.url), 'utf8');
  assert.match(c, /surChangement\(\(\) => relireHypotheses\?\.\(\)\)/);
  assert.match(c, /relireHypotheses = \(\) =>/);
});
