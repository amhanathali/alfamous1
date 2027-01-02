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
  assert.match(t, /\^#\\\/themes\(\\\?\|\$\)/); assert.doesNotMatch(src('src/js/themes.js'), /MENTION|themes-mention/, 'interface allégée : plus de bandeau à l’écran, la mention est dans l’ampoule du titre');
  assert.match(src('src/js/themes-textes.js'), /ne prouve pas le sens d’un mot/);
});

test('loupe de la barre du bas : « Carte des thèmes » depuis la recherche, « Recherche principale » en première ligne dans la carte', () => {
  const a = src('src/js/autres-recherche.js'); const b = src('src/js/barre-projet.js');
  assert.match(src('src/js/services.js'), /LOUPE_RUBRIQUES = \[[^\]]*'interpreter'/);
  assert.match(b, /data-bp-vers="principale"/); assert.match(b, /\^#\\\/themes\/\.test\(location\.hash\)/, '« Recherche principale » seulement depuis la carte');
  assert.match(a, /export function allerVers/); assert.match(a, /adresse === '#\/themes'/);
  assert.match(a, /ils ne sont pas gardés/, 'les thèmes laissés sont dits en une ligne');
  assert.doesNotMatch(src('src/js/themes-champ.js'), /data-loupe-carte/, 'plus de loupe dans le champ de la carte');
  // Aucun renvoi automatique : seule la commande du menu change de champ.
  for (const f of ['src/js/historique.js', 'src/js/liste-champ.js', 'src/js/themes-champ.js']) assert.doesNotMatch(src(f), /autres-recherche|versCarte|versPrincipale/, `${f} ne renvoie pas d'un champ à l'autre`);
});

test('les classes de la carte ont une règle CSS ; les anciens onglets Croiser ont disparu, les anciennes adresses restent lues', () => {
  const css = src('src/css/themes.css'); const js = ['themes', 'themes-champ', 'themes-croiser'].map((f) => src(`src/js/${f}.js`)).join('\n');
  for (const c of new Set([...js.matchAll(/class="([^"]*themes-[^"$]*)"/g)].flatMap((m) => m[1].split(/\s+/).filter((x) => x.startsWith('themes-'))))) assert.match(css, new RegExp(`\\.${c}\\b`), `règle manquante : ${c}`);
  assert.match(src('src/js/themes.js'), /const VUES = \{ chercher: 'Chercher', carte: 'Carte', comparer: 'Comparer' \}/);
  for (const c of ['vues-zone', 'bouton-vue']) assert.match(css, new RegExp(`\\.${c}\\b`), `règle manquante : ${c}`);
  assert.match(src('src/js/themes-index.js'), /params\.get\('t'\) \?\? params\.get\('croiser'\)/); assert.match(src('src/js/themes-index.js'), /params\.get\('racine'\)/);
});

test('rien n\'est perdu au clavier ouvert : le champ n\'est jamais remplacé par la carte', () => {
  const t = src('src/js/themes.js');
  assert.ok(t.indexOf('${htmlChamp(') < t.indexOf('async function montrer'), 'le formulaire est dessiné une fois');
  const m = t.slice(t.indexOf('async function montrer'), t.indexOf('// Un envoi, ou une étiquette retirée'));
  assert.doesNotMatch(m, /form\.innerHTML|champ\.value\s*=/, 'montrer ne remplace que la zone du résultat');
});

test('carte : recherches récentes du champ principal (mêmes règles)', () => {
  const c = readFileSync(new URL('../src/js/themes-champ.js', import.meta.url), 'utf8');
  assert.match(c, /groupeRecentes\(brute, curseur, connues\)/); assert.match(c, /surRetirer: \(q\) => retirerRecherches\(\[q\]\), surEffacer: retirerToutes/);
  const h = readFileSync(new URL('../src/js/historique.js', import.meta.url), 'utf8');
  assert.match(h, /export function groupeRecentes/); assert.doesNotMatch(h.slice(h.indexOf('export function groupeRecentes')), /themes/, 'une recherche lancée dans la carte n\'entre pas dans l\'historique');
});

test('le champ de la carte est le jumeau du champ principal : mêmes classes, mêmes styles, sans copie (lot 2 ter, point 6)', async () => {
  const lu = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  const champ = lu('src/js/themes-champ.js'); const html = champ.slice(champ.indexOf('export const htmlChamp'), champ.indexOf('// Branche le champ.'));
  const idx = lu('src/index.html'); const principal = idx.slice(idx.indexOf('<div class="recherche-ciel">'), idx.indexOf('<div id="accueil-suite"'));
  // La même carte, les mêmes éléments (loupe à gauche, ×, →, trait du bas, menu « loupe … »).
  for (const k of ['recherche-ciel', 'class="recherche', 'class="champ"', 'icone-loupe', 'class="effacer"', 'bouton-chercher', 'rangee-bas']) {
    assert.ok(principal.includes(k), `le champ principal a ${k}`); assert.ok(html.includes(k), `le jumeau a ${k}`);
  }
  // Ce que le jumeau n'a pas : Chercher, Réciter, Mes réglages, cases « entiers » et « qui se suivent ».
  assert.doesNotMatch(html, /btn principal|ecouter-champ|bouton-reglages|reglages-zone|mot-entier|contigus|barre-recherche/);
  assert.ok(html.indexOf('data-themes-criteres') < html.indexOf('class="champ"'), 'les étiquettes sont dans la carte, au-dessus du champ');
  assert.doesNotMatch(html, /Par exemple|themes-exemples/, 'interface allégée : les exemples sont dans l’ampoule du titre de la page');
  assert.doesNotMatch(html, /data-loupe-carte|autres-zone|bouton-autres/, 'plus de loupe dans les champs (barre du bas)'); assert.match(html, /data-aide="carte-recherche"/); assert.match(champ, /AIDES\['carte-recherche'\]/);
  // Les styles du champ principal valent pour lui : plus aucun sélecteur propre à #requete seul ; clavier et ampoule le posent comme sur #requete.
  const app = lu('src/css/app.css'); assert.doesNotMatch(app, /input#requete/); assert.match(app, /input:is\(#requete, \.requete-jumeau\)/);
  assert.match(app, /data-vue='autre'\] \.recherche:not\(\.recherche-jumelle\)/, 'la carte reste visible sur la page de la carte');
  assert.match(lu('src/js/clavier.js'), /champ\.classList\.contains\('requete-jumeau'\)/); assert.match(lu('src/js/aides.js'), /classList\.contains\('requete-jumeau'\)/);
  const css = lu('src/css/themes.css'); assert.doesNotMatch(css, /\.themes-saisie|\.themes-loupe/);
  // × et → comme le champ principal : × s'il y a du texte, → s'il y a du texte ou une étiquette ; Entrée lance (submit).
  assert.match(champ, /effacer\.hidden = !champ\.value; fleche\.hidden = !champ\.value\.trim\(\) && !criteres\.length/);
});
