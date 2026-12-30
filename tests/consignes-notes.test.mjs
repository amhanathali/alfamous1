// Atelier d'interprétation, lot 3b : consignes modifiées depuis des notes « Skill_ » de l'admin.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONSIGNES_DEPART } from '../scripts/lib/consignes-depart.mjs';
import { estSkill, titreConsigne, titreDeNote, idConsigne, noteEnConsigne, consigneEnHtml, comparer, nbChangements, etatDeLaNote, verifierMiseAJour, ordreSuivant } from '../src/js/consignes-notes-outils.js';

test('titre « Skill_ » : reconnu, préfixe retiré, identifiant sans accents', () => {
  assert.ok(estSkill('Skill_Étudier un mot') && estSkill('  Skill_x') && !estSkill('Mon skill') && !estSkill(undefined));
  assert.equal(titreConsigne('Skill_Étudier un mot'), 'Étudier un mot');
  assert.equal(titreConsigne('Skill_ - Étudier'), 'Étudier');
  assert.equal(titreDeNote('Étudier un mot'), 'Skill_Étudier un mot');
  assert.equal(idConsigne('Skill_Étudier un mot ou une racine'), 'etudier-un-mot-ou-une-racine');
  assert.equal(idConsigne('Skill_M’aider à publier'), 'm-aider-a-publier');
  assert.equal(idConsigne('Skill_ ??? '), '');
  assert.ok(idConsigne(`Skill_${'a'.repeat(80)}`).length <= 40);
  assert.match(idConsigne('Skill_Écrire un article'), /^[a-z0-9_-]{1,40}$/);
});

test('consigne → note → consigne : aucune perte (lignes vides, numéros, retraits, accolades)', () => {
  for (const c of CONSIGNES_DEPART) assert.equal(noteEnConsigne(consigneEnHtml(c.texte)), c.texte.trim(), c.id);
  assert.equal(noteEnConsigne(consigneEnHtml('a <b> & "c"\n\nd')), 'a <b> & "c"\n\nd');
  assert.equal(consigneEnHtml('<script>x</script>'), '<p>&lt;script&gt;x&lt;/script&gt;</p>');
});

test('note de l\'éditeur : paragraphes, retours de ligne et listes à puces gardent leur forme', () => {
  assert.equal(noteEnConsigne('<p>Un</p><p>Deux<br>suite</p>'), 'Un\n\nDeux\nsuite');
  assert.equal(noteEnConsigne('<p>Liste :</p><ul><li>a</li><li>b</li></ul><p>Fin</p>'), 'Liste :\n\n- a\n- b\n\nFin');
  assert.equal(noteEnConsigne('<p>x&nbsp;y &amp; z</p>'), 'x y & z');
  assert.equal(noteEnConsigne(''), '');
});

test('comparaison avant/après : lignes ajoutées, retirées, communes', () => {
  const c = comparer('a\nb\nc', 'a\nc\nd');
  assert.deepEqual(c.map((x) => x.t + x.texte), ['=a', '-b', '=c', '+d']);
  assert.deepEqual(nbChangements(c), { ajoutes: 1, retires: 1 });
  assert.deepEqual(nbChangements(comparer('x', 'x')), { ajoutes: 0, retires: 0 });
  assert.equal(comparer('', 'a').filter((x) => x.t === '+').length, 1);
});

test('état de la note : neuve, identique, différente', () => {
  assert.equal(etatDeLaNote('t', null), 'neuve');
  assert.equal(etatDeLaNote(' t ', { texte: 't' }), 'identique');
  assert.equal(etatDeLaNote('u', { texte: 't' }), 'differente');
});

test('mise à jour : raison requise, genre pour une consigne neuve, nom déjà pris, taille', () => {
  const ok = { texte: 'x', titre: 'Titre', raison: 'Plus clair' };
  assert.equal(verifierMiseAJour(ok), '');
  assert.match(verifierMiseAJour({ ...ok, raison: ' ' }), /pourquoi/);
  assert.match(verifierMiseAJour({ ...ok, texte: ' ' }), /vide/);
  assert.match(verifierMiseAJour({ ...ok, texte: 'x'.repeat(10001) }), /trop longue/);
  assert.match(verifierMiseAJour({ ...ok, titre: '' }), /titre/);
  assert.match(verifierMiseAJour({ ...ok, raison: 'r'.repeat(301) }), /trop longue/);
  const neuve = { ...ok, raison: '', neuve: true, id: 'titre', genre: 'tache' };
  assert.equal(verifierMiseAJour(neuve), '');
  assert.match(verifierMiseAJour({ ...neuve, genre: 'autre' }), /genre/);
  assert.match(verifierMiseAJour({ ...neuve, id: '' }), /lettres/);
  assert.match(verifierMiseAJour({ ...neuve, idPris: true }), /déjà/);
});

test('ordre d\'une consigne nouvelle : après la dernière du même genre, 100 au plus', () => {
  assert.equal(ordreSuivant([{ genre: 'tache', ordre: 4 }, { genre: 'ajout', ordre: 5 }], 'tache'), 5);
  assert.equal(ordreSuivant([], 'tache'), 1);
  assert.equal(ordreSuivant([{ genre: 'tache', ordre: 100 }], 'tache'), 100);
});

test('écran de l\'admin : réservé au niveau 3, jamais de boîte du navigateur, champs nommés, raison requise', () => {
  const src = readFileSync(new URL('../src/js/consignes-admin.js', import.meta.url), 'utf8');
  assert.ok(!/\b(alert|confirm|prompt)\s*\(/.test(src.replace(/\/\/.*$/gm, '')));
  assert.match(src, /session\.niveau >= 3/);
  for (const n of ['skill-raison', 'skill-genre', 'skill-description']) assert.match(src, new RegExp(`name="${n}"`));
  assert.match(src, /Annuler/); assert.match(src, /Réessayer/);
  const notes = readFileSync(new URL('../src/js/notes.js', import.meta.url), 'utf8');
  assert.match(notes, /estAdmin\(\) && estSkill\(n\.titre\)/);
  const consignes = readFileSync(new URL('../src/js/consignes.js', import.meta.url), 'utf8');
  assert.ok(!/skill/i.test(consignes.replace(/\/\/.*$/gm, '').replace(/data-skill[-\w]*|brancherModifier|modifierHtml|zoneSkill/g, '')), 'le mot « skill » ne paraît pas à l’écran du membre');
});

test('note d\'une consigne supprimée : le refus de lecture veut dire « n\'existe plus », la note est recréée', () => {
  const src = readFileSync(new URL('../src/js/consignes-admin.js', import.meta.url), 'utf8');
  const i = src.indexOf('async function noteExiste');
  assert.match(src.slice(i, i + 500), /permission-denied['"]\) return false/);
  assert.match(src, /if \(c\.noteId && await noteExiste\(c\.noteId\)\) return c\.noteId;/);
});

test('note d\'une consigne : ouverte dans le même onglet (deux onglets se disputent le cache Firestore)', () => {
  const src = readFileSync(new URL('../src/js/consignes-admin.js', import.meta.url), 'utf8');
  assert.ok(!/target="_blank"/.test(src));
  assert.match(src, /location\.hash = `#\/note\/\$\{id\}`/);
});
