// Améliorations après la revue d'usage du 1er janv. 2027 : ce qui ne doit pas revenir.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { titreEcran } from '../src/js/references.js';
import { titreProjet, filtrerProjets } from '../src/js/barre-projet-outils.js';
import { pagesLoupe } from '../src/js/services.js';
import { sansPagesEnBas } from '../src/js/navigation.js';

const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

test('« 2.87 » d’un titre se montre « 2:87 », sans toucher au reste ; la saisie « 2.87 » trouve encore le projet', () => {
  assert.equal(titreEcran('Verset 2.87'), 'Verset 2:87');
  assert.equal(titreEcran('Versets 2.87-90, 3.4 croisé avec سلم'), 'Versets 2:87-90, 3:4 croisé avec سلم');
  assert.equal(titreEcran('Notes sur la version 1.5'), 'Notes sur la version 1.5');
  const p = { titre: 'Verset 2.87' };
  assert.equal(titreProjet(p), 'Verset 2:87'); assert.equal(p.titre, 'Verset 2.87', 'le titre enregistré ne change pas');
  assert.equal(filtrerProjets([{ id: 'a', projet: p }], '2.87').length, 1);
});
test('menu « Aller vers » : « Mes projets » pour un membre seulement', () => {
  for (const h of ['#/', '#/notes', '#/sourates']) {
    assert.ok(pagesLoupe(h, 1).some((s) => s.adr === '#/atelier?projets'), h);
    assert.ok(!pagesLoupe(h, 0).some((s) => s.adr === '#/atelier?projets'), h);
  }
});
test('pas de « Page précédente / suivante » en bas du lexique et de « Mes projets »', () => {
  for (const h of ['#/lexique', '#/lexique?q=a', '#/lexique/abc', '#/atelier?projets']) assert.ok(sansPagesEnBas(h), h);
  for (const h of ['#/', '#/atelier', '#/atelier?projet=x', '#/biblio']) assert.ok(!sansPagesEnBas(h), h);
});
test('page d’un projet : aucun cadre qui défile ; « Supprimer définitivement » rangé sous sa propre interprétation', () => {
  assert.match(src('css/selection.css'), /\.proj-versets\.proj-etales \{ max-height: none; overflow: visible; \}/);
  assert.doesNotMatch(src('js/projet-page.js'), /data-proj-defile=/);
  assert.match(src('js/commentaires.js'), /lexique && moi \? `<details class="plus-r com-plus">/);
  assert.match(src('js/commentaires.js'), /class="volet-inverse"/);
});
