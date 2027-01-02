import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filtrerNotes, estArchivee } from '../src/js/notes-archives-outils.js';

const notes = [
  { id: 'a', publie: false, t: 'racine' },
  { id: 'b', publie: true, t: 'autre' },
  { id: 'c', publie: false, t: 'racine', archivee: true },
  { id: 'd', publie: true, t: 'autre', archivee: true },
  { id: 'e', publie: false, t: 'autre', archivee: false },
];
const ids = (r) => r.liste.map((n) => n.id).join('');

test('les trois filtres cachent les archivées, « Archivées » les montre', () => {
  assert.equal(ids(filtrerNotes(notes, 'toutes')), 'abe');
  assert.equal(ids(filtrerNotes(notes, 'privees')), 'ae');
  assert.equal(ids(filtrerNotes(notes, 'publiees')), 'b');
  assert.equal(ids(filtrerNotes(notes, 'archivees')), 'cd');
  assert.equal(filtrerNotes(notes, 'toutes').total, 3);
  assert.equal(filtrerNotes(notes, 'archivees').total, 2);
});

test('filtre texte : les trouvailles rangées sont comptées, seulement hors « Archivées »', () => {
  const racine = (n) => n.t === 'racine';
  assert.equal(filtrerNotes(notes, 'toutes', racine, true).dansArchives, 1);
  assert.equal(filtrerNotes(notes, 'archivees', racine, true).dansArchives, 0);
  assert.equal(filtrerNotes(notes, 'toutes', () => true, false).dansArchives, 0);
});

test('sans champ, une note est en cours', () => {
  assert.equal(estArchivee({}), false);
  assert.equal(estArchivee(null), false);
});
