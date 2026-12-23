// Atelier de posts, « Traiter automatiquement » : relecture du script reçu, côté navigateur (src/js/atelier-auto-outils.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pagesDepuisScript, refsDuVerset, proposerFr, coutEstime, dollars } from '../src/js/atelier-auto-outils.js';

const SOURATES = JSON.parse(readFileSync(new URL('../donnees/sourates.json', import.meta.url), 'utf8'));

test('pagesDepuisScript : jamais de traduction venue de l’IA ; verset à valider ; arabe absent', () => {
  const r = pagesDepuisScript(`Et si ʿabd ne voulait pas dire « esclave » ?

Verset 39:17-18
Annonce la bonne nouvelle (traduction inventée par l'IA)

Et toi, qui suis-tu ?`, SOURATES);
  assert.deepEqual(r.pages.map((p) => p.t), ['couv', 'verset', 'fin']);
  assert.equal(r.pages[1].fr, '', 'le français d’un verset n’est jamais celui de l’IA');
  assert.equal(r.pages[1].valide, false);
  assert.deepEqual(r.problemes, []);
});

test('pagesDepuisScript : référence introuvable, page trop longue et trop de pages sont signalées, jamais corrigées en silence', () => {
  const r = pagesDepuisScript(`Début

Verset 1:99

Texte (26:300)

${'x'.repeat(501)}

Fin`, SOURATES);
  assert.equal(r.problemes.length, 3);
  assert.match(r.problemes[0], /Page 2 : .*1:99|Page 2 : .*7 versets/);
  assert.match(r.problemes[1], /Page 3/);
  assert.match(r.problemes[2], /Page 4 : 501 caractères/);
  const onze = pagesDepuisScript(Array.from({ length: 11 }, (_, i) => `page ${i}`).join('\n\n'), SOURATES);
  assert.match(onze.problemes[0], /11 pages/);
});

test('refsDuVerset : de 39:17 à 39:18 ; bornée à 5 versets ; plage invalide = aucune', () => {
  assert.deepEqual(refsDuVerset({ de: '39:17', a: '39:18' }), [{ s: 39, v: 17 }, { s: 39, v: 18 }]);
  assert.deepEqual(refsDuVerset({ de: '2:255', a: '' }), [{ s: 2, v: 255 }]);
  assert.equal(refsDuVerset({ de: '2:1', a: '2:50' }).length, 5);
  assert.deepEqual(refsDuVerset({ de: '39:18', a: '39:17' }), []);
  assert.deepEqual(refsDuVerset({ de: '2:1', a: '3:1' }), []);
  assert.deepEqual(refsDuVerset({ de: 'abc', a: '' }), []);
});

test('proposerFr : reprend l’interprétation de l’auteur seulement si tous les versets en ont une et que le total tient', () => {
  assert.deepEqual(proposerFr(['Un.', 'Deux.']), { fr: 'Un. Deux.' });
  assert.deepEqual(proposerFr(['Un.', '']), { fr: '', raison: 'partielle' });
  assert.deepEqual(proposerFr(['', null]), { fr: '', raison: 'aucune' });
  assert.deepEqual(proposerFr([]), { fr: '', raison: 'aucune' });
  assert.deepEqual(proposerFr(['a'.repeat(1201)]), { fr: '', raison: 'longue' });
  assert.equal(proposerFr(['a'.repeat(1200)]).fr.length, 1200);
});

test('coutEstime : arrondi au cent supérieur, environ 3 cents pour un article typique ; dollars en français', () => {
  assert.equal(coutEstime(20000), 0.03);
  assert.ok(coutEstime(60000) <= 0.08);
  assert.equal(coutEstime(10), 0.02);
  assert.match(dollars(0.03), /^0,03\s\$$/);
});
