// Liste sous le champ principal : terme en cours, saisie au milieu d'une clé, racines, récentes qui se combinent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { termesEnCours, suggererCles, insererTexte, contientPlie, recentesPour, secombine } from '../src/js/suggestions-outils.js';
import { suggestionsCles } from '../src/js/lexique-outils.js';
import { plier } from '../src/js/surligner.js';

const RACINES_COMPLETES = Object.keys(JSON.parse(readFileSync(new URL('../donnees/racines.json', import.meta.url), 'utf8')));
const CONNUES = new Set(RACINES_COMPLETES);
const CLES = ['سلم', 'سلب', 'مسلم', 'أسلم', 'جرم', 'جريمة', 'قوم', 'Épreuve et ṣabr', 'Sabr', 'Ṣabr', 'Ibrāhīm', 'أجر'];
const cles = (r) => r?.cles ?? [];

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
  assert.deepEqual(termesEnCours('سلم + جر', 3).map((x) => x.texte), ['سلم']);
});

test('سل trouve les clés qui le contiennent au milieu, celles qui commencent par lui d\'abord', () => {
  const r = suggererCles(CLES, 'سل');
  assert.deepEqual(r.cles.slice(0, 2).sort(), ['سلب', 'سلم'].sort());
  assert.ok(r.cles.includes('مسلم') && r.cles.includes('أسلم'));
  assert.ok(r.cles.indexOf('مسلم') > r.cles.indexOf('سلم'));
});

test('saisie latine sans accents : « sabr » et « epreuve et s » trouvent « Épreuve et ṣabr »', () => {
  assert.ok(cles(suggererCles(CLES, 'sabr')).includes('Épreuve et ṣabr'));
  assert.ok(cles(suggererCles(CLES, 'epreuve et s')).includes('Épreuve et ṣabr'));
});

test('clé identique : écartée ; clé égale seulement après pliage : proposée, en tête', () => {
  assert.equal(suggererCles(['جرم'], 'جرم'), null);
  assert.deepEqual(cles(suggererCles(['جرم', 'جرمة'], 'جرم')), ['جرمة']);
  assert.equal(cles(suggererCles(CLES, 'اجر'))[0], 'أجر', 'اجر propose أجر');
  assert.equal(cles(suggererCles(CLES, 'سلم + اجر'))[0], 'أجر', 'سلم + اجر propose أجر');
  assert.equal(cles(suggererCles(CLES, 'Ibrahim'))[0], 'Ibrāhīm', 'Ibrahim propose Ibrāhīm');
  const e = ['أجر', 'أجل', 'رأجل'].map((cle) => ({ cle }));
  assert.deepEqual(suggestionsCles(e, 'أَجْر').map((x) => x.cle), []); // voyelles : même clé
  assert.deepEqual(suggestionsCles(e, 'اجر', { plier }).map((x) => x.cle), ['أجر']);
});

test('racines du Coran : après les clés du lexique, sans doublon, limite propre à chaque groupe', () => {
  const r = suggererCles(CLES, 'سلم + قو', undefined, { racines: RACINES_COMPLETES });
  assert.ok(r.cles.includes('قوم'), 'قوم (lexique)');
  assert.ok(r.racines.includes('قول'), 'قول (racine)');
  assert.ok(!r.racines.includes('قوم'), 'pas de doublon : قوم est déjà dans le lexique');
  const l = suggererCles([], 'سل', undefined, { racines: RACINES_COMPLETES, maxRacines: 4 });
  assert.equal(l.racines.length, 4);
  assert.deepEqual(l.cles, []);
  const m = suggererCles(['سلم', 'سلب', 'سلك'], 'سل', undefined, { racines: RACINES_COMPLETES, maxLexique: 2, maxRacines: 3 });
  assert.equal(m.cles.length, 2);
  assert.ok(m.racines.length <= 3);
});

test('dernier terme : la clé remplace seulement ce terme, le reste de la saisie est gardé', () => {
  const s = 'سلم + جر';
  const r = suggererCles(CLES, s);
  assert.ok(r.cles.includes('جرم'));
  const { valeur, curseur } = insererTexte(s, r.debut, r.fin, 'جرم');
  assert.equal(valeur, 'سلم + جرم');
  assert.equal(curseur, valeur.length);
  const m = suggererCles(CLES, 'سلم + جر ثم', 8);
  assert.equal(insererTexte('سلم + جر ثم', m.debut, m.fin, 'جرم').valeur, 'سلم + جرم ثم');
});

test('ajout à la fin : une espace si nécessaire, curseur après l\'ajout', () => {
  assert.equal(insererTexte('صبر', null, null, 'جرم').valeur, 'صبر جرم');
  assert.equal(insererTexte('صبر ', null, null, 'جرم').valeur, 'صبر جرم');
  assert.equal(insererTexte('صبر +', null, null, 'جرم').valeur, 'صبر + جرم');
  assert.equal(insererTexte('', null, null, 'جرم').valeur, 'جرم');
  assert.equal(insererTexte('صبر ', null, null, 'جرم').curseur, 7);
});

test('série de versets : aucune suggestion', () => {
  assert.equal(suggererCles(CLES, '2.87 5.46'), null);
  assert.equal(suggererCles(CLES, 'سلم '), null);
});

test('comparaison des récentes : sans accents ni voyelles', () => {
  assert.ok(contientPlie('Fātiḥa', 'fatiha'));
  assert.ok(contientPlie('r:شُكْر', 'شكر'));
  assert.ok(!contientPlie('sabr', 'kitab'));
});

const RECENTES = ['r:شكر', 'r:سلم + r:جرم', 'm:شكر', '2:255', '36', 'p 50', 'سلم جرم', 'جرم'];
const apres = (saisie) => recentesPour(RECENTES, saisie, null, { racinesConnues: CONNUES, maxTout: 50 }).map((x) => x.q);

test('récentes ajoutées après un terme : seules celles qui gardent leur type (racines réelles)', () => {
  const a = apres('صبر ');
  assert.ok(a.includes('r:شكر') && a.includes('r:سلم + r:جرم'));
  assert.ok(a.includes('m:شكر'), 'm:شكر après صبر : le « m: » garde son terme comme mot (recherche mixte)');
  for (const q of ['2:255', '36', 'p 50']) assert.ok(a.includes(q), `${q} se croise avec صبر (lot 2 bis)`);
  assert.ok(a.includes('سلم جرم') && a.includes('جرم'), 'sans préfixe : toujours proposées');
  assert.ok(apres('مسلمين ').includes('m:شكر'), 'm:شكر après مسلمين');
  assert.ok(!apres('Ibrahim ').includes('r:شكر'), 'r:شكر masquée après Ibrahim');
  assert.ok(apres('2.87 ').includes('2:255'), '2:255 après 2.87');
});

test('récentes : champ vide, espace seule ou terme commencé unique : toutes proposées', () => {
  assert.equal(apres('').length, RECENTES.length);
  assert.equal(apres(' ').length, RECENTES.length);
  const t = recentesPour(RECENTES, 'شك', 2, { racinesConnues: CONNUES });
  assert.deepEqual(t.map((x) => x.q), ['r:شكر', 'm:شكر']);
  assert.equal(t[0].debut, 0);
});

test('récentes pendant la frappe : filtrées par le terme en cours, 3 au plus, après le tri des combinables', () => {
  const R = ['سلم 1', 'سلم 2', 'سلم 3', 'سلم 4', 'قول'];
  assert.equal(recentesPour(R, 'صبر سل', 6, { racinesConnues: CONNUES }).length, 3);
  const t = recentesPour(['m:سلم', '2:255', 'r:سلم', 'سلمى', 'سلمين', 'سلم'], 'صبر سل', 6, { racinesConnues: CONNUES });
  assert.deepEqual(t.map((x) => x.q), ['m:سلم', 'r:سلم', 'سلمى'], 'les trois se combinent');
});

test('récente à la place d\'un terme commencé : le reste est gardé', () => {
  const [r] = recentesPour(['سلم جرم'], 'صبر سل', 6, { racinesConnues: CONNUES });
  assert.equal(insererTexte('صبر سل', r.debut, r.fin, r.q).valeur, 'صبر سلم جرم');
});

test('préfixe tapé : gardé, sauf si la récente a le sien', () => {
  const [a] = recentesPour(['سلم جرم'], 'r:سل', 4, { racinesConnues: CONNUES });
  assert.equal(insererTexte('r:سل', a.debut, a.fin, a.q).valeur, 'r:سلم جرم');
  const [b] = recentesPour(['r:سلم'], 'r:سل', 4, { racinesConnues: CONNUES });
  assert.equal(insererTexte('r:سل', b.debut, b.fin, b.q).valeur, 'r:سلم');
});

test('secombine : même type, versets et série comptant pour le même', () => {
  assert.equal(secombine('2:255', '2.87 2:255', CONNUES), true);
  assert.equal(secombine('2:255', 'صبر 2:255', CONNUES), true, 'une référence se croise avec un mot (lot 2 bis)');
  assert.equal(secombine('r:شكر', '36 r:شكر', CONNUES), true, 'après une référence, le reste garde son type');
  assert.equal(secombine('r:شكر', 'صبر r:شكر', CONNUES), true);
  assert.equal(secombine('m:شكر', 'صبر m:شكر', CONNUES), true, 'le « m: » garde son terme comme mot');
});

// ---- Retouches du lot 2 (28 déc. 2026) ----
test('après un verset, une série ou une sourate : lexique, racines et récentes comme après un mot (lot 2 bis)', () => {
  assert.ok(suggererCles(CLES, '2.87 سل', undefined, { racines: RACINES_COMPLETES }), 'après 2.87');
  assert.ok(suggererCles(CLES, '2.87 5.46 سل'), 'après une série');
  assert.ok(suggererCles(CLES, '36 سل'), 'après une sourate');
  assert.ok(suggererCles(CLES, 'سلم سل'), 'après un mot : comme avant');
  const t = suggererCles(CLES, '2.87 ibra', undefined, { themes: ['Ibrāhīm'] });
  assert.deepEqual(t.themes, ['Ibrāhīm']);
  const r = apres('2.87 ');
  assert.ok(r.includes('2:255') && r.includes('سلم جرم'), 'après 2.87 : références et mots');
  assert.ok(apres('36 ').some((q) => !/^\d/.test(q)), 'après une sourate : des mots aussi');
});

test('une récente identique à ce qui est déjà écrit n\'est pas proposée (« سلم » ne donne pas « سلم سلم »)', () => {
  const R = ['سلم', 'جرم', 'سلم جرم'];
  const a = (s, c = null) => recentesPour(R, s, c, { racinesConnues: CONNUES, maxTout: 50 }).map((x) => x.q);
  assert.ok(!a('سلم ').includes('سلم'));
  assert.ok(a('سلم ').includes('جرم'));
  assert.ok(!a('سلم').includes('سلم') && !a('سلم', 3).includes('سلم'), 'terme commencé déjà complet');
  assert.ok(!a('صبر جرم ').includes('جرم'), 'déjà à la fin du champ');
  assert.ok(!a('صبر + جرم ').includes('جرم'));
  assert.ok(a('سلم جرم ').includes('سلم'), 'seulement la fin compte : « سلم » après « سلم جرم » reste possible');
});

test('thèmes et grands thèmes : proposés comme les clés, noms trouvés sans accents', () => {
  const r = suggererCles(CLES, 'ibrahim + nuh', undefined, { themes: ['Nūḥ', 'Ibrāhīm'], grands: ['Les prophètes'] });
  assert.deepEqual(r.themes, ['Nūḥ']);
  assert.deepEqual(suggererCles([], 'prophet', undefined, { grands: ['Les prophètes'] }).grands, ['Les prophètes']);
});
