// Champ unique de la carte des thèmes, liste commune, passage par le menu « loupe … » (structure ; 28 déc. 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('la liste sous le champ est un composant commun, utilisé par la recherche principale et par la carte', () => {
  assert.match(src('src/js/historique.js'), /creerListeChamp\(\{ champ, zone: \$\('#historique'\)/);
  assert.match(src('src/js/themes-champ.js'), /creerListeChamp\(\{ champ, zone: form\.querySelector\('#themes-liste'\)/);
  const l = src('src/js/liste-champ.js');
  for (const m of ['ArrowDown', 'ArrowUp', 'Escape', 'Enter', 'Delete', 'data-historique-fermer', 'mousedown']) assert.ok(l.includes(m), `${m} dans le composant`);
  assert.doesNotMatch(l, /location\.hash/, 'toucher une ligne ne change jamais l\'adresse');
  assert.doesNotMatch(l, /\.blur\(\)/, 'le clavier reste ouvert');
});

test('règles : la carte est lue par get seulement (pas de liste) ; le journal et l\'écriture restent à l\'admin', () => {
  const r = src('firestore.rules'); const i = r.indexOf('match /carteThemes/{id}'); const b = r.slice(i, r.indexOf('// interpretes/{uid}'));
  assert.match(b, /allow get: if true;/); assert.doesNotMatch(b, /allow read: if true|allow list/);
  assert.match(b, /match \/journal\/\{n\} \{\s*allow read: if niveau\(\) >= 3;/);
  assert.match(b, /allow create: if niveau\(\) >= 3/); assert.match(b, /allow update: if niveau\(\) >= 3/);
});

test('visiteur : aucun mur à la lecture ; les outils de l\'admin ne sont jamais chargés pour lui', () => {
  const t = src('src/js/themes.js');
  assert.doesNotMatch(t, /Connecte-toi pour ouvrir|Vérifie ton courriel pour ouvrir/);
  assert.match(t, /session\.niveau >= 3\) import\('\.\/themes-corriger\.js'\)/); assert.doesNotMatch(t, /from '\.\/themes-corriger\.js'/);
  assert.match(src('src/js/themes-table.js'), /session\.niveau >= 3 \?/, 'le bouton Corriger reste réservé à l\'admin');
  assert.match(src('src/js/themes-lecture.js'), /async function carteLisible\(\) \{\s*try \{/, 'la carte est lue sans condition de compte');
  assert.match(t, /\^#\\\/themes\(\\\?\|\$\)/); assert.match(src('src/js/themes.js'), /MENTION/);
  assert.match(src('src/js/themes-textes.js'), /ne prouve pas le sens d’un mot/);
});

test('menu « loupe … » : « Carte des thèmes » dans le champ principal, « Recherche principale » en première ligne dans la carte', () => {
  const a = src('src/js/autres-recherche.js');
  assert.match(a, /PAGES_AVEC_FILTRE = \[[^\]]*'#\/themes'/);
  assert.match(a, /data-vers-principale/); assert.match(a, /adresses\.filter\(\(a\) => a !== '#\/themes'\)/, 'la carte ne se propose pas elle-même');
  assert.match(a, /ils ne sont pas gardés/, 'les thèmes laissés sont dits en une ligne');
  assert.match(src('src/js/themes-champ.js'), /data-loupe-carte/);
  // Aucun renvoi automatique : seule la commande du menu change de champ.
  for (const f of ['src/js/historique.js', 'src/js/liste-champ.js', 'src/js/themes-champ.js']) assert.doesNotMatch(src(f), /autres-recherche|versCarte|versPrincipale/, `${f} ne renvoie pas d'un champ à l'autre`);
});

test('les classes de la carte ont une règle CSS ; les anciens onglets Croiser ont disparu, les anciennes adresses restent lues', () => {
  const css = src('src/css/themes.css'); const js = ['themes', 'themes-champ', 'themes-croiser'].map((f) => src(`src/js/${f}.js`)).join('\n');
  for (const c of new Set([...js.matchAll(/class="([^"]*themes-[^"$]*)"/g)].flatMap((m) => m[1].split(/\s+/).filter((x) => x.startsWith('themes-'))))) assert.match(css, new RegExp(`\\.${c}\\b`), `règle manquante : ${c}`);
  assert.match(src('src/js/themes.js'), /const VUES = \{ chercher: 'Chercher', parcourir: 'Parcourir', comparer: 'Comparer' \}/);
  assert.match(src('src/js/themes-index.js'), /params\.get\('t'\) \?\? params\.get\('croiser'\)/); assert.match(src('src/js/themes-index.js'), /params\.get\('racine'\)/);
});

test('rien n\'est perdu au clavier ouvert : le champ n\'est jamais remplacé par la carte', () => {
  const t = src('src/js/themes.js');
  assert.ok(t.indexOf('${htmlChamp(') < t.indexOf('async function montrer'), 'le formulaire est dessiné une fois');
  const m = t.slice(t.indexOf('async function montrer'), t.indexOf('// Un envoi, ou une étiquette retirée'));
  assert.doesNotMatch(m, /form\.innerHTML|champ\.value\s*=/, 'montrer ne remplace que la zone du résultat');
});

test('carte : recherches récentes du champ principal (mêmes règles), champ pleine largeur au téléphone', () => {
  const c = readFileSync(new URL('../src/js/themes-champ.js', import.meta.url), 'utf8');
  assert.match(c, /groupeRecentes\(brute, curseur, connues\)/); assert.match(c, /surRetirer: \(q\) => retirerRecherches\(\[q\]\), surEffacer: retirerToutes/);
  const h = readFileSync(new URL('../src/js/historique.js', import.meta.url), 'utf8');
  assert.match(h, /export function groupeRecentes/); assert.doesNotMatch(h.slice(h.indexOf('export function groupeRecentes')), /themes/, 'une recherche lancée dans la carte n\'entre pas dans l\'historique');
  const css = readFileSync(new URL('../src/css/themes.css', import.meta.url), 'utf8');
  assert.match(css, /\.themes-saisie \.themes-champ > \.avec-clavier \{ flex: 1 1 100%;/); assert.match(css, /\.themes-saisie \.themes-champ \{ flex-wrap: wrap; \}/);
});
