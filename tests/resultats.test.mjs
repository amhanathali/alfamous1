// Page de résultats allégée (30 déc. 2026) : une seule ligne de boutons par verset, rien de perdu, onglets, volet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const module_ = lire('src/js/resultats.js');
const app = lire('src/js/app.js');
const css = lire('src/css/resultats.css');

test('carte d’un verset : Écouter, Translit., Alfamous, Tanzil, « ••• » ; le reste est dans « ••• »', () => {
  assert.match(module_, /\$\{ecouter\}\$\{ouvre\('tr', 'Translit\.'\)\}\$\{ouvre\('int', 'Alfamous <small><\/small>'\)\}\$\{ouvre\('trad', 'Tanzil <small><\/small>'\)\}\$\{ouvre\('plus', '•••'/);
  assert.match(module_, /Mot à mot<\/a>\$\{ecrire\}\$\{voisins\}\$\{choisir\}\$\{partager\}/);
  for (const bout of ['boutonEcouter(s, x.v)', 'boutonInterpretations(cle)', 'boutonsVoisins(s, x.v)', 'caseChoisir(cle)', "boutonPartager({ titre: `Coran ${cle}`"]) assert.ok(app.includes(bout), bout);
  assert.match(css, /\.verset-pied > button \{ min-width: 44px; min-height: 44px;/);
});

test('résultats : onglets Versets, Répartition, Choisir… ; la page d’une racine garde les siens', () => {
  assert.match(app, /id: 'versets', nom: 'Versets' \}, \{ id: 'repartition'/);
  for (const id of ['amis', 'contigus', 'formes', 'repartition', 'themes', 'choisir']) assert.ok(app.includes(`id="o-${id}"`), id);
});

test('volet des options : toujours une sortie, thème inverse, → et ⟳ gardés dans le menu', () => {
  const html = lire('src/index.html');
  assert.match(html, /id="volet-recherche"[\s\S]*class="volet-fermer"[\s\S]*id="mot-entier"[\s\S]*id="contigus"[\s\S]*id="ecouter-champ"[\s\S]*id="bouton-reglages"/);
  assert.match(module_, /Escape/);
  assert.match(lire('src/css/app.css'), /\.clavier-ar, \.volet-inverse \{/);
  assert.match(lire('src/js/accueil.js'), /data-nav="suivant"[\s\S]*data-nav="actualiser"/);
});
