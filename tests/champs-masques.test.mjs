// Un champ masqué n'a ni clavier ni ampoule (27 déc. 2026) : vu en production, « Question libre » laissait deux ampoules près de la liste,
// posées sur la case « cible » masquée. La règle vaut pour tous les champs, masqués par leur propre attribut ou par celui d'une enveloppe : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM(`<!DOCTYPE html><body>
  <label id="e1" hidden>Cible <input id="a" name="cible" type="text" dir="auto"></label>
  <label id="e2">Visible <input id="b" name="titre" type="text" dir="auto"></label>
  <input id="c" name="autre" type="text" hidden>
  <div id="e3" hidden><textarea id="d" name="texte"></textarea></div>
</body>`, { pretendToBeVisual: true });
for (const k of ['window', 'document', 'Event', 'KeyboardEvent', 'HTMLElement']) globalThis[k] = dom.window[k];
const { accepteClavier, equiperClavier } = await import('../src/js/clavier.js');
const { equiperAide } = await import('../src/js/aides.js');
const $ = (s) => document.querySelector(s);

test('champ masqué (lui-même ou par son enveloppe) : ni clavier arabe ni ampoule', () => {
  for (const id of ['a', 'c', 'd']) {
    assert.equal(accepteClavier($(`#${id}`)), false, `#${id} : pas de clavier`);
    equiperClavier($(`#${id}`)); equiperAide($(`#${id}`));
    assert.equal(document.querySelectorAll(`#${id} ~ .bouton-aide, #${id} ~ .bouton-clavier`).length, 0, `#${id} : aucun bouton à côté`);
    assert.equal($(`#${id}`).dataset.clavier, undefined);
    assert.equal($(`#${id}`).dataset.aideFaite, undefined);
  }
  assert.equal($('#e1').querySelectorAll('button').length, 0, 'rien dans la case masquée');
});

test('un champ visible est équipé, et un champ masqué l\'est quand il apparaît', () => {
  equiperClavier($('#b')); equiperAide($('#b'));
  assert.ok($('#e2').querySelector('.bouton-clavier'), 'clavier du champ visible');
  $('#e1').hidden = false;
  assert.equal(accepteClavier($('#a')), true);
  equiperClavier($('#a')); equiperAide($('#a'));
  assert.ok($('#e1').querySelector('.bouton-clavier'), 'clavier une fois la case montrée');
});

test('champs.js regarde l\'attribut hidden : un champ montré plus tard est équipé', () => {
  const s = readFileSync(new URL('../src/js/champs.js', import.meta.url), 'utf8');
  assert.match(s, /attributeFilter: \['hidden'\]/);
  assert.match(s, /m\.type === 'attributes'/);
});
