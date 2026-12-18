// Espace disque par membre (functions/quota-outils.js) : dossiers comptés, totaux, bornes, défaut des règles Storage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ESPACE_DEFAUT, ESPACE_MAX, uidDeChemin, utiliseParMembre, espaceValide, octetsDeGio } from '../functions/quota-outils.js';

test('uidDeChemin : seuls les dossiers personnels (notes, biblio, livres) ont un propriétaire', () => {
  assert.equal(uidDeChemin('biblio/u1/f1/a.pdf'), 'u1');
  assert.equal(uidDeChemin('livres/u1/u1_1/source.pdf'), 'u1');
  assert.equal(uidDeChemin('notes/u1/n1/images/x.png'), 'u1');
  assert.equal(uidDeChemin('articles/a1/images/x.png'), null, 'articles : pas comptés');
  assert.equal(uidDeChemin('sons/x.mp3'), null);
  assert.equal(uidDeChemin('biblio/u1'), null, 'pas de fichier dans le dossier');
});

test('utiliseParMembre : additionne par membre, ignore le reste', () => {
  const t = utiliseParMembre([
    { name: 'biblio/u1/f1/a.pdf', size: 100 }, { name: 'notes/u1/n1/fichiers/b.pdf', size: 50 },
    { name: 'livres/u2/u2_1/source.docx', size: 7 }, { name: 'articles/a1/images/c.png', size: 999 },
  ]);
  assert.equal(t.get('u1'), 150);
  assert.equal(t.get('u2'), 7);
  assert.equal(t.has('a1'), false);
});

test('espaceValide : entier de 0 à 50 Gio', () => {
  assert.equal(espaceValide(0), true);
  assert.equal(espaceValide(ESPACE_MAX), true);
  assert.equal(espaceValide(ESPACE_MAX + 1), false);
  assert.equal(espaceValide(-1), false);
  assert.equal(espaceValide(1.5), false);
  assert.equal(espaceValide(NaN), false);
});

test('octetsDeGio : Gio saisis en octets ; défaut de 1 Gio', () => {
  assert.equal(octetsDeGio(1), ESPACE_DEFAUT);
  assert.equal(octetsDeGio(0.5), 512 * 1024 ** 2);
  assert.equal(ESPACE_DEFAUT, 1024 ** 3);
});

test('les règles Storage reprennent le même défaut (quotaOk)', () => {
  const regles = readFileSync(new URL('../storage.rules', import.meta.url), 'utf8');
  assert.ok(regles.includes(` ? ${ESPACE_DEFAUT} :`), 'storage.rules : le défaut de quotaOk doit être ESPACE_DEFAUT');
});
