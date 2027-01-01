// Page Versets, lot 2 ter (28 déc. 2026) : la liste « Auteur » en groupes, le texte trouvé nomme son auteur, un verset une seule fois,
// les traductions Tanzil chargées seulement si le groupe les demande. Plus : thème inverse de la barre des versets choisis, cibles de 44 px.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { besoinTraductions, estGroupe, auteurAffiche, versetsInterpretes, filtrerVersetsTafsir } from '../src/js/interpretations-outils.js';

const lu = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const plier = (c) => c.toLowerCase();
const docs = [
  { cle: '2:255', texte: 'Dieu, nulle divinité sauf lui', auteurUid: 'u1', auteurNom: 'Amha', creeLe: 5 },
  { cle: '2:255', texte: 'Allah ! Pas de dieu sauf Lui', auteurUid: 't:fr', auteurNom: 'Hamidullah' },
  { cle: '2:256', texte: 'Pas de contrainte en religion', auteurUid: 't:fr', auteurNom: 'Hamidullah' },
];

test('les groupes : seuls « tous », « tanzil » et une traduction demandent les traductions', () => {
  assert.equal(besoinTraductions('tous'), true); assert.equal(besoinTraductions('tanzil'), true); assert.equal(besoinTraductions('t:fr'), true);
  for (const c of ['alfamous', 'moi', 'u1', null]) assert.equal(besoinTraductions(c), false, String(c));
  assert.deepEqual(['tous', 'alfamous', 'tanzil', 'moi', 'u1', 't:fr'].map(estGroupe), [true, true, true, false, false, false]);
});

test('un verset n\'apparaît qu\'une fois, et chaque résultat dit de quel auteur vient le texte trouvé', () => {
  const l = versetsInterpretes(docs); assert.equal(l.length, 2); assert.equal(l.filter((x) => x.cle === '2:255').length, 1);
  const v = l.find((x) => x.cle === '2:255'); assert.equal(v.auteurs.length, 2);
  assert.equal(auteurAffiche(v, '', plier).nom, 'Amha', 'sans filtre : le plus récent');
  assert.equal(auteurAffiche(v, 'pas de dieu', plier).nom, 'Hamidullah', 'le texte trouvé est celui de la traduction');
  assert.equal(auteurAffiche(v, 'divinité', plier).nom, 'Amha');
  assert.equal(auteurAffiche(v, 'hamidullah', plier).nom, 'Hamidullah', 'à défaut, le nom');
  assert.equal(auteurAffiche(v, '2:255', plier).nom, 'Amha', 'un numéro de verset ne change pas l\'auteur affiché');
  assert.equal(filtrerVersetsTafsir(l, 'contrainte', { plier }).length, 1, 'le filtre cherche dans le groupe chargé');
});

test('page Versets : ordre des choix, traductions chargées à la demande, message sans traduction choisie', () => {
  const t = lu('src/js/tafsir.js');
  const ordre = ["opt('tous', 'Tous (Alfamous et mes Tanzil)')", "opt('alfamous', 'Alfamous (tous les membres)')", "opt('tanzil', 'Tanzil (mes choix)')", "opt('moi', 'Mes versets')", '<optgroup label="Alfamous">'];
  const pos = ordre.map((x) => t.indexOf(x)); assert.ok(pos.every((p) => p > 0) && pos.every((p, i) => i === 0 || p > pos[i - 1]), `ordre ${pos}`);
  assert.match(t, /if \(choix === 'alfamous'\) return docsAlfamous\(null\)/); assert.match(t, /return docsAlfamous\(choix === 'moi' \? uid : choix\)/);
  assert.match(t, /if \(choix === 'tanzil'\) return \(await Promise\.all\(mesTraductions\(\)\.map\(docsTanzil\)\)\)\.flat\(\)/);
  assert.match(t, /Tu n’as choisi aucune interprétation Tanzil/); assert.match(t, /Choisir mes interprétations Tanzil/);
  assert.doesNotMatch(t, /Tous les auteurs/);
});

test('page Versets : défaut « Alfamous » pour un visiteur, « Mes versets » pour un membre', () => {
  const t = lu('src/js/tafsir.js');
  assert.match(t, /return choixAuteur \?\? \(uid \? 'moi' : 'alfamous'\)/);
  assert.match(t, /if \(choixAuteur === 'moi' && !uid\) return 'alfamous'/);
});

test('barre des versets choisis : thème inverse de la page (clair et sombre), liens lisibles', () => {
  const css = lu('src/css/app.css');
  assert.match(css, /\.barre-projet, \.fiche-mot, \.fenetre, \.infobulle, \.historique, \.mention-liste, \.modes-menu, \.clavier-ar, \.volet-inverse \{\n\s+--fond: #15171a;/);
  assert.match(css, /:root\[data-theme='sombre'\] :is\(\.barre-projet, \.fiche-mot[^)]*\) \{\n\s+--fond: #f7f4ee;/);
  assert.match(css, /:root:not\(\[data-theme='clair'\]\) :is\(\.barre-projet, \.fiche-mot[^)]*\) \{\n\s+--fond: #f7f4ee;/);
  assert.match(css, /\.barre-projet a \{ color: var\(--lien\); \}/); assert.match(css, /:root :is\(\.barre-projet, \.fiche-mot[^)]*\) \.btn\.principal \{ color: #fff; \}/);
  // Contrastes calculés sur les couleurs de ces règles : texte sur fond de la barre (≥ 4,5).
  const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const rapport = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const [nom, f, tx] of [['texte sombre', '#1d2024', '#e8e6e1'], ['discret sombre', '#1d2024', '#a3a8b0'], ['lien sombre', '#1d2024', '#e8b27d'], ['texte clair', '#ffffff', '#1f2328'], ['discret clair', '#ffffff', '#5f6670'], ['lien clair', '#ffffff', '#8a4b16'], ['bouton principal', '#8a4b16', '#ffffff']]) assert.ok(rapport(f, tx) >= 4.5, `${nom} : ${rapport(f, tx).toFixed(2)}`);
});

test('cibles de 44 px : loupe « … » des deux champs, renvois Lexique → et Versets →, « Ouvrir les n versets » ; texte centré', () => {
  assert.match(lu('src/css/app.css'), /\.recherche \.bouton-autres \{\n\s+flex: none; display: inline-flex; align-items: center; gap: 4px; height: 44px;/);
  assert.match(lu('src/css/renvoi-page.css'), /\.renvoi-page \{[^}]*align-items: center; justify-content: center;[^}]*min-height: 44px/);
  assert.match(lu('src/css/themes.css'), /\.tr-envoi \{[^}]*align-items: center; justify-content: center;[^}]*min-height: 44px/);
});

test('liste simple : seulement le nom du grand thème au-dessus du titre ; partie de nom sans verset : on invite à choisir un thème', () => {
  const r = lu('src/js/themes-resultat.js'); const th = lu('src/js/themes.js');
  assert.doesNotMatch(r, /Grand thème du thème|Grand thème :/); assert.match(r, /m\.nomsThemes\.length && m\.codesGrands\.length \? `<div class="tr-grand">\$\{puces\(c, \[\], \{ grands: m\.codesGrands \}\)\}<\/div>`/);
  assert.match(th, /if \(r\.erreur && contenant\) \{ zone\.innerHTML = `\$\{contenant\}<p class="aide" role="status">Choisis un thème ci-dessus pour voir ses passages\.<\/p>`; return; \}/);
});
