// Tests des interprétations de versets (fonctions pures) : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  idInterpretation, sourceDe, valeurMembre, optionsMenu, trierInterpretations, carteInterpretations, libelleBouton,
  CLAUDE_IA, estClaude, separerClaude, CATEGORIES,
} from '../src/js/interpretations-outils.js';

test('identifiant : une interprétation par membre et par verset', () => {
  assert.equal(idInterpretation('2:255', 'abc'), '2-255_abc');
  assert.equal(idInterpretation('112:1', 'U1'), '112-1_U1');
});

test('valeur du menu → source (aucune, Tanzil, membre)', () => {
  assert.equal(sourceDe(''), null);
  assert.equal(sourceDe('m:'), null);
  assert.deepEqual(sourceDe('fr.hamidullah'), { categorie: 'tanzil', id: 'fr.hamidullah' });
  assert.deepEqual(sourceDe(valeurMembre('abc')), { categorie: 'alfamous', uid: 'abc' });
});

test('menu de l\'en-tête : No Comment, groupes Tanzil et Alfamous, vous en premier', () => {
  const html = optionsMenu(
    [{ id: 'fr.hamidullah', nom: 'Muhammad Hamidullah', langue: 'fr' }],
    [{ uid: 'b', nom: 'Zoé' }, { uid: 'a', nom: 'Amha <x>' }, { uid: 'moi', nom: 'Moi' }],
    'moi',
  );
  assert.match(html, /^<option value="">No Comment<\/option>/);
  assert.match(html, /<optgroup label="Tanzil"><option value="fr.hamidullah">Muhammad Hamidullah \(fr\)<\/option><\/optgroup>/);
  const alfamous = html.slice(html.indexOf('label="Alfamous"'));
  assert.ok(alfamous.indexOf('Moi (vous)') < alfamous.indexOf('Amha') && alfamous.indexOf('Amha') < alfamous.indexOf('Zoé'));
  assert.match(html, /Amha &lt;x&gt;/);
  assert.doesNotMatch(optionsMenu([], []), /optgroup/);
});

test('ordre des interprétations : la vôtre, celle de l\'en-tête, puis par nom', () => {
  const l = [{ auteurUid: 'c', auteurNom: 'Élie' }, { auteurUid: 'b', auteurNom: 'Bruno' }, { auteurUid: 'moi', auteurNom: 'Zed' }, { auteurUid: 'x', auteurNom: 'Ali' }];
  assert.deepEqual(trierInterpretations(l, 'moi', 'c').map((x) => x.auteurUid), ['moi', 'c', 'x', 'b']);
  assert.deepEqual(trierInterpretations(l).map((x) => x.auteurNom), ['Ali', 'Bruno', 'Élie', 'Zed']);
});

test('carte d\'un membre : masquées et vides exclues', () => {
  const carte = carteInterpretations([
    { cle: '1:1', texte: 'Au nom' }, { cle: '1:2', texte: '', masque: { par: 'm' } }, { cle: '1:3', texte: '' },
  ]);
  assert.deepEqual([...carte], [['1:1', 'Au nom']]);
});

test('libellé du bouton sous le verset', () => {
  assert.deepEqual(libelleBouton(undefined), { long: 'Interprétations', court: '' });
  assert.deepEqual(libelleBouton(0), { long: 'Interpréter', court: '' });
  assert.deepEqual(libelleBouton(1), { long: '1 interprétation', court: '1' });
  assert.deepEqual(libelleBouton(3), { long: '3 interprétations', court: '3' });
  assert.equal(libelleBouton(3, true).long, 'Fermer');
});

// ---------- Claude IA (chantier Tafsir 5) ----------
test('Claude IA : signataire sans compte, à part des membres', () => {
  assert.deepEqual(CLAUDE_IA, { uid: 'import-claude-ia', nom: 'Claude IA' });
  assert.equal(CATEGORIES.claude, 'Claude IA');
  assert.ok(estClaude('import-claude-ia'));
  assert.ok(!estClaude('import-afrukh-ifereles') && !estClaude('abc'));
  assert.equal(idInterpretation('2:255', CLAUDE_IA.uid), '2-255_import-claude-ia');
  const { claude, membres } = separerClaude([{ auteurUid: 'a' }, { auteurUid: 'import-claude-ia' }, { auteurUid: 'b' }]);
  assert.deepEqual(claude.map((x) => x.auteurUid), ['import-claude-ia']);
  assert.deepEqual(membres.map((x) => x.auteurUid), ['a', 'b']);
  // Annuaire des interprètes (champ uid) aussi.
  assert.equal(separerClaude([{ uid: 'import-claude-ia', nom: 'Claude IA' }]).claude.length, 1);
});

test('menu de l\'en-tête : groupe Claude IA entre Tanzil et Alfamous', () => {
  const html = optionsMenu(
    [{ id: 'fr.hamidullah', nom: 'Muhammad Hamidullah', langue: 'fr' }],
    [{ uid: 'a', nom: 'Amha' }, { uid: 'import-claude-ia', nom: 'Claude IA' }],
  );
  assert.match(html, /<optgroup label="Claude IA"><option value="m:import-claude-ia">Claude IA<\/option><\/optgroup>/);
  assert.ok(html.indexOf('label="Tanzil"') < html.indexOf('label="Claude IA"') && html.indexOf('label="Claude IA"') < html.indexOf('label="Alfamous"'));
  assert.doesNotMatch(html.slice(html.indexOf('label="Alfamous"')), /Claude IA/);
  assert.deepEqual(sourceDe(valeurMembre('import-claude-ia')), { categorie: 'alfamous', uid: 'import-claude-ia' });
});
