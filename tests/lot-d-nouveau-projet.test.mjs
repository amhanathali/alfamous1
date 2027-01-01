// Lot D (1er janv. 2027) : un seul formulaire « Nouveau projet », et « Mes projets » facile à retrouver.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { disparus } from '../src/js/projets-outils.js';

const lire = (f) => readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8');
const commun = lire('projet-nouveau.js'); const barre = lire('barre-projet.js'); const mes = lire('atelier-projets.js');

test('la barre du bas et « Mes projets » montent le même formulaire', () => {
  for (const s of [barre, mes]) {
    assert.match(s, /monterNouveauProjet\(/);
    assert.doesNotMatch(s, /name="titre"/);
  }
  for (const attendu of ['name="titre"', 'choixTypeHtml(', 'data-np-depart', '>Annuler</button>', '>Créer</button>']) assert.ok(commun.includes(attendu), attendu);
});

test('« Tous mes projets » reste offert quand un projet est en cours', () => {
  assert.match(barre, /^ {4}<a class="bp-page" href="#\/atelier\?projets" data-bp-page>Tous mes projets<\/a>$/m);
});

test('les projets archivés se rouvrent depuis « Mes projets »', () => {
  assert.match(mes, /data-atp-archives>Projets archivés</);
  assert.match(mes, /voirArchives\(\)/);
});

test('après une suppression, on arrive sur « Mes projets »', () => {
  for (const f of ['projets-etape.js', 'projet-page.js']) {
    const s = lire(f);
    assert.match(s, /supprimé\.[^\n]*location\.hash = '#\/atelier\?projets'/, f);
    assert.doesNotMatch(s, /supprimé\.[^\n]*location\.hash = '#\/atelier'/, f);
  }
});

test('un projet envoyé pendant la lecture de la liste n’est pas pris pour supprimé', () => {
  assert.deepEqual(disparus(['ancien', 'attente', 'parti'], new Set(['ancien']), new Set(['attente'])), ['parti']);
  assert.deepEqual(disparus([], new Set(), new Set()), [], 'un projet pas encore envoyé avant la lecture n’est jamais dans la liste à vérifier');
  const s = lire('projets.js');
  assert.ok(s.indexOf('const envoyesAvant') > 0 && s.indexOf('const envoyesAvant') < s.indexOf("F.collection(db, 'projets'), F.where"), 'noté avant la lecture');
});
