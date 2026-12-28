// Suggestions du lexique sous le champ de recherche : terme en cours, saisie au milieu d'une clé.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { termesEnCours, suggererCles, insererCle, contientPlie } from '../src/js/suggestions-outils.js';

const CLES = ['سلم', 'سلب', 'مسلم', 'أسلم', 'جرم', 'جريمة', 'Épreuve et ṣabr', 'Sabr', 'Ṣabr'];

test('terme en cours : dernier terme, puis fins de plus en plus courtes', () => {
  assert.deepEqual(termesEnCours('سلم + جر').map((t) => t.texte), ['جر']);
  assert.deepEqual(termesEnCours('épreuve et s').map((t) => t.texte), ['épreuve et s', 'et s', 's']);
  assert.deepEqual(termesEnCours('a + épreuve et s').map((t) => t.texte), ['épreuve et s', 'et s', 's']);
});

test('terme en cours : rien juste après une espace ou un « + », préfixe r: / m: exclu, versets ignorés', () => {
  assert.deepEqual(termesEnCours('سلم '), []);
  assert.deepEqual(termesEnCours('سلم +'), []);
  assert.deepEqual(termesEnCours('r:جر').map((t) => t.texte), ['جر']);
  assert.deepEqual(termesEnCours('2.87 5.46'), []);
  assert.deepEqual(termesEnCours('11.84-95'), []);
});

test('terme en cours : seul ce qui précède le curseur compte', () => {
  const t = termesEnCours('سلم + جر', 3);
  assert.deepEqual(t.map((x) => x.texte), ['سلم']);
});

test('سل trouve les clés qui le contiennent au milieu, celles qui commencent par lui d\'abord', () => {
  const r = suggererCles(CLES, 'سل');
  assert.ok(r.seul);
  assert.deepEqual(r.cles.slice(0, 2).sort(), ['سلب', 'سلم'].sort());
  assert.ok(r.cles.includes('مسلم') && r.cles.includes('أسلم'));
  assert.ok(r.cles.indexOf('مسلم') > r.cles.indexOf('سلم'));
});

test('saisie latine sans accents : « sabr » trouve « Épreuve et ṣabr » ; « epreuve et s » aussi', () => {
  assert.ok(suggererCles(CLES, 'sabr').cles.includes('Épreuve et ṣabr'));
  assert.ok(suggererCles(CLES, 'epreuve et s').cles.includes('Épreuve et ṣabr'));
});

test('clé exacte : elle n\'est pas reproposée, les autres le sont comme avant', () => {
  const r = suggererCles(['جرم', 'جرمة'], 'جرم');
  assert.deepEqual(r.cles, ['جرمة']);
  assert.equal(suggererCles(['جرم'], 'جرم'), null);
});

test('dernier terme : la suggestion remplace seulement ce terme, le premier est gardé', () => {
  const s = 'سلم + جر';
  const r = suggererCles(CLES, s);
  assert.equal(r.seul, false);
  assert.ok(r.cles.includes('جرم'));
  const { valeur, curseur } = insererCle(s, r.debut, r.fin, 'جرم');
  assert.equal(valeur, 'سلم + جرم');
  assert.equal(curseur, valeur.length);
  // curseur au milieu : le reste de la saisie est gardé
  const m = suggererCles(CLES, 'سلم + جر ثم', 8);
  assert.equal(insererCle('سلم + جر ثم', m.debut, m.fin, 'جرم').valeur, 'سلم + جرم ثم');
});

test('série de versets : aucune suggestion du lexique', () => {
  assert.equal(suggererCles(CLES, '2.87 5.46'), null);
  assert.equal(suggererCles(CLES, 'سلم '), null);
});

test('recherches récentes : comparaison sans accents ni voyelles', () => {
  assert.ok(contientPlie('Fātiḥa', 'fatiha'));
  assert.ok(contientPlie('r:شُكْر', 'شكر'));
  assert.ok(!contientPlie('sabr', 'kitab'));
});
