// Atelier d'interprétation : fonctions pures de saisie.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { htmlEnTexte, LIMITES_ATELIER } from '../src/js/atelier-outils.js';

test('htmlEnTexte : un paragraphe par bloc, entités décodées, scripts retirés', () => {
  const t = htmlEnTexte('<h1>Titre</h1><p>Un&nbsp;texte &laquo;&nbsp;cité&nbsp;&raquo;.</p><script>x()</script><ul><li>a</li><li>b &amp; c</li></ul>');
  assert.equal(t, 'Titre\n\nUn texte « cité ».\n\na\n\nb & c');
  assert.equal(htmlEnTexte(null), '');
  assert.equal(htmlEnTexte('x'.repeat(70000)).length, LIMITES_ATELIER.source);
});

import { ajouterAuTexte, avecTitre, titreDuTexte } from '../src/js/atelier-outils.js';
test('ajouter un document : titre en tête de son texte, ligne vide entre les deux, plusieurs ajouts possibles', () => {
  const a = ajouterAuTexte('Mon texte.', 'Texte de l’article.', 'Un article');
  assert.equal(a.texte, 'Mon texte.\n\nUn article\n\nTexte de l’article.');
  const b = ajouterAuTexte(a.texte, 'Ma note.', 'Une note');
  assert.equal(b.texte, 'Mon texte.\n\nUn article\n\nTexte de l’article.\n\nUne note\n\nMa note.');
  assert.equal(ajouterAuTexte('', 'Seul.', 'T').texte, 'T\n\nSeul.');
  assert.equal(ajouterAuTexte('A', 'B', '').texte, 'A\n\nB');
});
test('ajouter un document : refusé s\'il dépasse la limite, rien n\'est coupé', () => {
  assert.deepEqual(ajouterAuTexte('x'.repeat(50), 'y'.repeat(50), '', 80), { trop: true });
  assert.ok(ajouterAuTexte('x'.repeat(10), 'y'.repeat(10), '', 80).texte);
});

test('avecTitre : le titre ouvre le texte, sans doublon', () => {
  assert.equal(avecTitre('Texte.', 'Titre'), 'Titre\n\nTexte.');
  assert.equal(avecTitre('Titre\n\nTexte.', 'Titre'), 'Titre\n\nTexte.');
  assert.equal(avecTitre('  Texte. ', ''), 'Texte.');
});
test('titreDuTexte : première ligne utile, sans # ni puce, 80 caractères au plus', () => {
  assert.equal(titreDuTexte('\n\n## Mon étude\nsuite'), 'Mon étude');
  assert.equal(titreDuTexte('- une puce'), 'une puce');
  assert.equal(titreDuTexte(''), '');
  const t = titreDuTexte('x'.repeat(200)); assert.ok(t.length <= 80 && t.endsWith('…'));
});
