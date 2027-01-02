// Accueil : « Reprendre » sur une ligne, qui ouvre les recherches récentes sans rien écrire dans le champ (29 déc. 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { ajouterTexte } from '../src/js/suggestions-outils.js';

const dom = new JSDOM('<!DOCTYPE html><body><input id="q"><div id="l" hidden></div><button id="b">x</button></body>', { pretendToBeVisual: true });
for (const k of ['window', 'document', 'Event']) globalThis[k] = dom.window[k];
const { creerListeChamp } = await import('../src/js/liste-champ.js');

const champ = document.querySelector('#q'); const zone = document.querySelector('#l');
const serie = Array.from({ length: 20 }, (_, i) => `2.${i + 1}`).join(' ');
let recentes = [serie, 'سلم جرم', 'دكا دكا'];
const liste = creerListeChamp({ champ, zone, fournir: async () => (recentes.length ? { groupes: [{ titre: 'Recherches récentes', genre: 'recente', lignes: recentes.map((q) => ({ texte: q })) }] } : null) });
const attendre = () => new Promise((r) => setTimeout(r, 200));
const ligne = (q) => [...zone.querySelectorAll('a')].find((a) => a.dataset.historique === q);

test('champ vide : la liste s’ouvre sans rien écrire ; fermée, le champ reste vide', async () => {
  await liste.ouvrirRecentes(); await attendre();
  assert.equal(zone.hidden, false); assert.equal(champ.value, ''); assert.equal(document.activeElement, champ);
  zone.querySelector('[data-historique-fermer]').click();
  assert.equal(zone.hidden, true); assert.equal(champ.value, '');
});
test('une ligne choisie remplit le champ en entier, sans espace au début, mots répétés gardés', async () => {
  for (const q of [serie, 'دكا دكا']) {
    champ.value = ''; champ.blur(); await liste.ouvrirRecentes(); ligne(q).click();
    assert.equal(champ.value, q);
  }
  assert.equal(ajouterTexte('', null, null, 'دكا دكا', { recente: true }).valeur, 'دكا دكا');
});
test('champ déjà rempli : rien n’est ajouté, la liste s’ouvre', async () => {
  champ.value = 'جرم'; champ.blur(); await liste.ouvrirRecentes();
  assert.equal(champ.value, 'جرم'); assert.equal(zone.hidden, false);
});
test('parti puis revenu aussitôt : la liste ne se referme pas ; sans récente, aucune liste', async () => {
  champ.value = ''; champ.focus(); document.querySelector('#b').focus(); await liste.ouvrirRecentes(); await attendre();
  assert.equal(zone.hidden, false);
  recentes = []; champ.blur(); await attendre(); await liste.ouvrirRecentes();
  assert.equal(zone.hidden, true);
});
test('sens de lecture des récentes : l’arabe de droite à gauche (le « … » à la fin), les références de gauche à droite', async () => {
  recentes = [serie, 'سلم جرم']; champ.value = ''; champ.blur(); await liste.ouvrirRecentes();
  assert.equal(ligne(serie).querySelector('span').dir, 'ltr'); assert.equal(ligne('سلم جرم').querySelector('span').dir, 'rtl');
});
test('accueil : un seul bouton, la dernière recherche seulement ; visiteur et sans récente : la phrase d’accueil', () => {
  const lu = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
  const a = lu('js/accueil.js'); const css = lu('css/app.css');
  assert.match(a, /membre\(\) \? recherchesRecentes\(1\) : \[\]/); assert.match(a, /aria-label="Reprendre une recherche récente"/);
  assert.match(a, /dir="\$\{sensDuTexte\(libelleRecherche\(derniere\)\)\}"/); assert.match(a, /: 'Libère le texte/);
  assert.match(a, /addEventListener\('click', ouvrirRecentes\)/);
  assert.match(css, /\.acc-reprendre \{[^}]*min-height: 44px/); assert.match(css, /\.acc-reprendre-q \{[^}]*text-overflow: ellipsis/);
  assert.match(css, /data-genre='recente'\] > span \{[^}]*text-overflow: ellipsis/);
});
