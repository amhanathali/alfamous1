// Brouillon d'un champ d'écriture : champ redessiné avec du texte, champ retiré de la page (26 déc. 2026, « texte perdu
// dans l'Atelier »). Test avec jsdom, sans navigateur. npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'https://exemple.test/#/atelier' });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, location: dom.window.location });
const { brancherBrouillon, champSuivi } = await import('../src/js/brouillon-champ.js');
const { cleBrouillon, lireBrouillon } = await import('../src/js/brouillon-local.js');
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
const cle = cleBrouillon('#/atelier', 'atelier-source');

function champ(valeur, extra = '') {
  const boite = document.createElement('div');
  boite.innerHTML = `<div class="ed-brouillon" hidden><span data-texte></span><button data-ed="brouillon-non"></button></div><textarea name="texte" data-aide="atelier-source" ${extra}></textarea>`;
  document.body.append(boite);
  const t = boite.querySelector('textarea'); t.value = valeur;
  return { boite, t };
}
const taper = (t, v) => { t.value = v; t.dispatchEvent(new dom.window.Event('input', { bubbles: true })); };

test('champ redessiné avec du texte : suivi seulement s\'il le demande (data-brouillon)', () => {
  assert.equal(champSuivi(champ('déjà là').t), false);
  assert.equal(champSuivi(champ('déjà là', 'data-brouillon="oui"').t), true);
  assert.equal(champSuivi(champ('').t), true);
});

test('l\'Atelier demande le suivi de son champ', () => {
  assert.match(readFileSync(new URL('../src/js/atelier.js', import.meta.url), 'utf8'), /data-aide="atelier-source"[^>]*data-brouillon="oui"/);
});

test('champ redessiné avec du texte : la nouvelle frappe est gardée', async () => {
  dom.window.localStorage.clear();
  const { boite, t } = champ('Ancien texte', 'data-brouillon="oui"');
  brancherBrouillon(t, boite);
  taper(t, 'Ancien texte, puis la suite');
  await attendre(600);
  assert.equal(lireBrouillon(dom.window.localStorage, cle)?.texte, 'Ancien texte, puis la suite');
});

test('champ retiré de la page : à la sortie, il n\'écrase pas le brouillon du champ qui l\'a remplacé', async () => {
  dom.window.localStorage.clear();
  const a = champ('', ''); brancherBrouillon(a.t, a.boite);
  taper(a.t, 'Texte ancien'); await attendre(600);
  a.boite.remove(); // la page se redessine
  const b = champ('Texte ancien', 'data-brouillon="oui"'); brancherBrouillon(b.t, b.boite);
  taper(b.t, 'Texte ancien et nouveau'); await attendre(600);
  dom.window.dispatchEvent(new dom.window.Event('pagehide')); // rechargement
  assert.equal(lireBrouillon(dom.window.localStorage, cle)?.texte, 'Texte ancien et nouveau');
});

test('champ présent à la sortie : son texte est gardé même avant la fin du délai', async () => {
  dom.window.localStorage.clear();
  const { boite, t } = champ('', ''); brancherBrouillon(t, boite);
  taper(t, 'Tapé à l\'instant');
  dom.window.dispatchEvent(new dom.window.Event('pagehide'));
  assert.equal(lireBrouillon(dom.window.localStorage, cle)?.texte, 'Tapé à l\'instant');
});

test('champ retiré avant la fin du délai de 400 ms : sa minuterie n\'écrit rien', async () => {
  dom.window.localStorage.clear();
  const a = champ('', ''); brancherBrouillon(a.t, a.boite);
  taper(a.t, 'Texte du champ retiré');
  a.boite.remove(); // la page se redessine avant l'écriture différée
  const b = champ('', ''); brancherBrouillon(b.t, b.boite);
  taper(b.t, 'Texte du champ qui le remplace'); await attendre(250);
  await attendre(450); // la minuterie de a arrive après celle de b
  assert.equal(lireBrouillon(dom.window.localStorage, cle)?.texte, 'Texte du champ qui le remplace');
});
