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
