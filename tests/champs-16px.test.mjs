// Champs de saisie à 16 px au moins : en dessous, Safari sur iPhone zoome quand on touche le champ.
// La correction passe par la taille de police (le zoom reste permis : pas de maximum-scale ni de user-scalable=no).
// Ce test lit src/css/app.css : toute règle qui vise un champ (input, select, textarea ou une classe de champ)
// et fixe une police doit la fixer à 16 px au moins.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lire = (n) => readFileSync(new URL(`../src/css/${n}.css`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
// Les tailles sont des variables (echelle.css) : on les remplace par leur valeur sur téléphone.
const ECHELLE = Object.fromEntries([...lire('echelle').split('@media')[0].matchAll(/--([\w-]+)\s*:\s*([\d.]+px)/g)].map((m) => [m[1], m[2]]));
const source = lire('app');
const css = source.replace(/var\(--([\w-]+)\)/g, (m, n) => ECHELLE[n] ?? m);
const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');

// Classes posées directement sur des champs de saisie (src/js/*.js).
const CLASSES_CHAMPS = ['filtre-lexique', 'art-recherche', 'note-ctx', 'zone-html', 'dossier'];
// Cases à cocher, boutons radio, fichiers : pas de zoom.
const SANS_ZOOM = /\[type=['"]?(checkbox|radio|file)['"]?\]/;

// Règles simples (les @media sont ouvertes : leur contenu est lu comme des règles ordinaires).
function regles(texte) {
  const out = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(texte))) {
    const sel = m[1].trim();
    if (sel && !sel.startsWith('@')) out.push({ selecteurs: sel.split(',').map((s) => s.trim()), corps: m[2] });
  }
  return out;
}
function taillePolice(corps) {
  const fs = corps.match(/font-size\s*:\s*([\d.]+)px/);
  if (fs) return +fs[1];
  const f = corps.match(/(?:^|;)\s*font\s*:\s*(?:[\w-]+\s+)*?([\d.]+)px/);
  return f ? +f[1] : null;
}
function visseUnChamp(selecteur) {
  const dernier = selecteur.split(/\s+|>|\+|~/).filter(Boolean).pop() || '';
  if (SANS_ZOOM.test(dernier)) return false;
  if (/(^|[^\w-])(input|select|textarea)(?![\w-])/.test(dernier)) return true;
  return CLASSES_CHAMPS.some((c) => new RegExp(`\\.${c}(?![\\w-])`).test(dernier));
}

test('aucune règle ne met un champ de saisie sous 16 px', () => {
  const fautifs = [];
  for (const { selecteurs, corps } of regles(css)) {
    const t = taillePolice(corps);
    if (t === null || t >= 16) continue;
    for (const s of selecteurs) if (visseUnChamp(s)) fautifs.push(`${s} : ${t} px`);
  }
  assert.deepEqual(fautifs, []);
});

test('règle de base : un champ prend la taille de son parent, jamais moins de 16 px', () => {
  // Cas des listes de l'en-tête, placées dans des libellés à 14 px.
  assert.match(css, /\ninput, select, textarea \{ font-size: max\(16px, 1em\); \}/);
  assert.equal(ECHELLE.champ, '16px');
});

// « font: inherit » sur un champ reprend la taille du parent et annule la règle de base : il faut alors une taille
// de 16 px au moins dans la même règle. Exceptions vérifiées : la règle de base elle-même, et .ecrire textarea
// (commentaires et réponses), qui hérite des 17 px du corps de page.
test('un champ en « font: inherit » fixe aussi sa taille', () => {
  const EXCEPTIONS = ['select, input, button', '.ecrire textarea'];
  const fautifs = [];
  for (const { selecteurs, corps } of regles(css)) {
    if (!/(^|;)\s*font\s*:\s*inherit/.test(corps)) continue;
    if (EXCEPTIONS.includes(selecteurs.join(', '))) continue;
    const t = taillePolice(corps);
    if (t !== null && t >= 16) continue;
    for (const s of selecteurs) if (visseUnChamp(s)) fautifs.push(s);
  }
  assert.deepEqual(fautifs, []);
});

test('le zoom n\'est pas bloqué', () => {
  assert.doesNotMatch(html, /maximum-scale|user-scalable\s*=\s*(no|0)/i);
});

test('la loupe n\'est plus dans le champ : une seule, dans la barre du bas, avec nom accessible et icône cachée aux lecteurs', () => {
  assert.doesNotMatch(html, /id="bouton-autres"|id="autres-recherche"/);
  const barre = readFileSync(new URL('../src/js/barre-projet.js', import.meta.url), 'utf8');
  assert.match(barre, /class="bp-btn bp-loupe"[^>]*aria-label="Aller vers une autre page"/);
  assert.match(barre, /<svg viewBox="0 0 24 24" aria-hidden="true"/);
  assert.match(html, /id="bouton-reglages"[^>]*aria-label="Mes réglages"/, 'la roue des réglages reste dans le champ');
});
