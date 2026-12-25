// Racine d'un mot arabe écrit par la personne (Atelier d'interprétation, lot 2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normaliserMot, indexerFormes, racinesDuMot, racineRetenue, enrichirReperes } from '../src/js/mots-racines.js';

const base = new URL('../donnees/texte/', import.meta.url);
const textes = new Map();
for (let i = 1; i <= 114; i++) { const d = JSON.parse(readFileSync(new URL(`${String(i).padStart(3, '0')}.json`, base), 'utf8')); textes.set(d.sourate, d); }
const index = indexerFormes(textes);

test('normaliser : voyelles et signes coraniques retirés, alef ramenés à une forme', () => {
  assert.equal(normaliserMot('يَعْبُدُونَ'), 'يعبدون');
  assert.equal(normaliserMot('ٱلْحَمْدُ'), 'الحمد');
  assert.equal(normaliserMot('أَعُوذُ'), 'اعوذ');
  assert.equal(normaliserMot(undefined), '');
});

test('l\'index couvre tout le texte, avec des milliers de formes', () => {
  assert.ok(index.exact.size > 14000);
});

test('un mot conjugué ou préfixé retrouve sa racine', () => {
  for (const [mot, racine] of [['يَعْبُدُونَ', 'عبد'], ['فَاعْبُدُوهُ', 'عبد'], ['ربنا', 'ربب'], ['للمتقين', 'وقي'], ['والعصر', 'عصر'], ['كتاب', 'كتب']]) {
    assert.equal(racineRetenue(mot, index).racine, racine, mot);
  }
});

test('« الصابرين » (alef long) est retrouvé malgré le petit alef du Coran', () => {
  assert.equal(racineRetenue('الصابرين', index).racine, 'صبر');
});

test('ربب : le mot ربنا ne devient jamais la particule « رب » ni un mot de liaison', () => {
  const r = racineRetenue('ربنا', index);
  assert.equal(r.racine, 'ربب'); assert.ok(!r.liaison);
});

test('un mot de liaison est reconnu comme tel et n\'est pas retenu ; un mot absent du Coran est dit inconnu', () => {
  assert.ok(racineRetenue('منهم', index).liaison !== undefined);
  assert.ok(racineRetenue('الذين', index).liaison !== undefined);
  assert.deepEqual(racineRetenue('كمبيوتر', index), { inconnu: true });
  assert.deepEqual(racinesDuMot('', index), []);
});

test('hamza et alef : آمنوا, أمنوا, امنوا et ءَامَنُوا donnent tous أمن', () => {
  for (const mot of ['آمَنُوا', 'آمنوا', 'أمنوا', 'امنوا', 'ءَامَنُوا۟', 'والذين آمنوا'.split(' ')[1]]) assert.equal(racineRetenue(mot, index).racine, 'أمن', mot);
  assert.equal(racineRetenue('آتوا', index).racine, 'أتي');
});

test('conjugaisons courantes : قالوا → قول, كانت → كون, أسلم → سلم, المسلمين → سلم, الأرض → أرض', () => {
  for (const [m, r] of [['قالوا', 'قول'], ['كانت', 'كون'], ['أسلم', 'سلم'], ['المسلمين', 'سلم'], ['الأرض', 'أرض'], ['السماوات', 'سمو'], ['الليل', 'ليل'], ['النهار', 'نهر']]) assert.equal(racineRetenue(m, index).racine, r, m);
});

test('enrichirReperes : racines des mots, liaison retirée d\'office, aucun plafond', () => {
  const l = [{ cle: 'يعبدون', type: 'mot', ok: true }, { cle: 'منهم', type: 'mot', ok: true }, { cle: 'كمبيوتر', type: 'mot', ok: true },
    { cle: 'من', type: 'racine', ok: true }, { cle: 'ربب', type: 'racine', ok: true }, { cle: '2.255', type: 'verset', ok: true }];
  const reperes = enrichirReperes(l, index);
  const par = (c) => reperes.find((x) => x.cle === c);
  assert.equal(par('يعبدون').racine, 'عبد'); assert.ok(!par('يعبدون').retireParDefaut);
  assert.ok(par('منهم').liaison && par('منهم').retireParDefaut);
  assert.ok(par('كمبيوتر').inconnu);
  assert.ok(par('من').liaison && par('من').retireParDefaut);
  assert.ok(!par('ربب').liaison && !par('ربب').retireParDefaut);
  assert.equal(par('2.255').type, 'verset');
  // 200 mots à racine significative : aucun n'est mis de côté
  const beaucoup = enrichirReperes(Array.from({ length: 200 }, (_, i) => ({ cle: i % 2 ? 'قالوا' : 'كانت', type: 'mot', ok: true })), index);
  assert.ok(beaucoup.every((x) => x.racine && !x.retireParDefaut));
});
