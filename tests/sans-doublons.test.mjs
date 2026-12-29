// Champs de recherche : jamais deux fois le même terme, par les suggestions ni par collage (29 déc. 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { termes, sansDoublons, ajouterTexte, messageDejaLa, termesEnCours } from '../src/js/suggestions-outils.js';

const choisir = (saisie, texte, o) => { const t = termesEnCours(saisie).at(-1); return ajouterTexte(saisie, t?.debut ?? null, t?.fin ?? null, texte, o); };

test('suggestion : le cas de la capture « سلم جرم سلم » ; le terme commencé est ôté, le reste gardé', () => {
  const r = choisir('سلم جرم سل', 'سلم');
  assert.equal(r.valeur, 'سلم جرم'); assert.deepEqual(r.retires, ['سلم']); assert.equal(r.curseur, 7);
  assert.equal(messageDejaLa(r.retires), '« سلم » est déjà dans le champ.');
});
test('suggestion : doublon au début, au milieu, à la fin', () => {
  assert.equal(ajouterTexte('سلم جرم ab', 8, 10, 'سلم').valeur, 'سلم جرم');
  assert.equal(ajouterTexte('ab سلم جرم', 0, 2, 'سلم').valeur, 'سلم جرم');
  assert.equal(ajouterTexte('جرم ab سلم', 4, 6, 'سلم').valeur, 'جرم سلم');
  assert.equal(ajouterTexte('جرم + سلم + سل', 12, 14, 'سلم').valeur, 'جرم + سلم');
  assert.equal(ajouterTexte('سلم r:سل', 6, 8, 'سلم').valeur, 'سلم');
  assert.equal(ajouterTexte('جرم سلم', null, null, 'سلم').valeur, 'جرم سلم');
  assert.equal(ajouterTexte('جرم', null, null, 'سلم').valeur, 'جرم سلم');
});
test('recherche récente de plusieurs termes : seuls les absents sont ajoutés', () => {
  const r = ajouterTexte('سلم', null, null, 'سلم جرم', { recente: true });
  assert.equal(r.valeur, 'سلم جرم'); assert.deepEqual(r.retires, ['سلم']);
});
test('collage « سلم جرم سلم » : la première occurrence reste, en comptant le champ', () => {
  assert.deepEqual(sansDoublons('سلم جرم سلم', ''), { texte: 'سلم جرم', retires: ['سلم'] });
  assert.equal(sansDoublons('سلم جرم', 'سلم ').texte, 'جرم');
  assert.equal(sansDoublons('سلم', 'سلم').texte, '');
});
test('voyelles ignorées ; jamais deux termes différents confondus', () => {
  assert.equal(sansDoublons('سَلِمَ', 'سلم').retires.length, 1);
  assert.equal(sansDoublons('Ibrahim', 'Ibrāhīm').retires.length, 1);
  for (const [a, b] of [['سلم', 'إسلام'], ['سال', 'سأل'], ['امر', 'أمر'], ['رحمه', 'رحمة'], ['علي', 'على'], ['ḥamd', 'hamd'], ['ʿalim', 'alim'], ['ṣabr', 'sabr']]) {
    assert.deepEqual(sansDoublons(a, b).retires, [], `${a} / ${b}`);
  }
});
test('références : « 2.87 » = « 2:87 » ; « 36 » ≠ « 36.1 » ; « p 50 » est un terme', () => {
  assert.equal(sansDoublons('2:87', '2.87').retires.length, 1);
  assert.equal(sansDoublons('36.1', '36').retires.length, 0);
  assert.equal(sansDoublons('50', 'p 50').retires.length, 0);
  assert.equal(sansDoublons('page 50', 'p 50').retires.length, 1);
  assert.equal(sansDoublons('2.1 - 5', '5').retires.length, 0);
  assert.equal(sansDoublons('p 50 جرم', 'p 20').texte, 'p 50 جرم');
});
test('une clé ou un nom de plusieurs mots est un seul terme', () => {
  assert.equal(termes('دون الله سلم', ['دون الله']).length, 2);
  assert.deepEqual(sansDoublons('الله', 'دون الله', ['دون الله']).retires, []);
  const nom = 'Le jour, le rassemblement';
  assert.deepEqual(sansDoublons(nom, 'سلم', [nom]), { texte: nom, retires: [] });
  assert.equal(ajouterTexte('دون الله', null, null, 'دون الله').valeur, 'دون الله');
});
test('« mots qui se suivent » coché : rien n’est retiré ; un préfixe nouveau n’est pas ôté', () => {
  assert.equal(ajouterTexte('دكا', null, null, 'دكا', { tout: true }).valeur, 'دكا دكا');
  assert.deepEqual(sansDoublons('r:سلم', 'سلم').retires, []);
  assert.equal(sansDoublons('سلم', 'r:سلم').retires.length, 1);
});
test('un seul contrôle pour les deux champs ; la carte et la recherche principale le branchent', () => {
  const lu = (f) => readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8');
  const l = lu('liste-champ.js');
  assert.match(l, /ajouterTexte\(/); assert.match(l, /sansDoublons\(/); assert.match(l, /insertFrom\(Paste\|Drop\)/);
  assert.match(lu('historique.js'), /garderTout: \(\) => !!contigus\?\.checked/);
  assert.match(lu('themes-champ.js'), /composes: async/);
});
