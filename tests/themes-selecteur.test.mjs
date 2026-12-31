// « Rechercher par thèmes » et l'interface allégée de la carte des thèmes (29 déc. 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { themesAlphabetiques, filtrerThemes, groupesThemes, filtrerGroupes, nbVersets, MESSAGE_AUCUN_THEME } from '../src/js/themes-selecteur-outils.js';
import { brancherSelecteur } from '../src/js/themes-selecteur.js';
import { ampouleGrand, ampouleTheme } from '../src/js/themes-ampoules.js';

const lu = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const carte = { themes: { n: { nom: 'Nūḥ', grand: 'r' }, a: { nom: 'Ādam et Iblīs', grand: 'r' }, s: { nom: 'Ṣalāt', grand: 'c' }, j: { nom: 'Janna', grand: 's' }, v: { nom: 'Le jour, le rassemblement', grand: 's' }, x: {} }, grands: {} };

test('sélecteur : tous les thèmes, par ordre alphabétique (voyelles longues rangées avec leur lettre), sans thème sans nom', () => {
  const l = themesAlphabetiques(carte);
  assert.deepEqual(l.map((x) => x.nom), ['Ādam et Iblīs', 'Janna', 'Le jour, le rassemblement', 'Nūḥ', 'Ṣalāt']);
  assert.deepEqual(themesAlphabetiques(null), []);
});
test('sélecteur : le filtre ignore accents et voyelles longues ; vide = tous ; sans résultat = liste vide', () => {
  const l = themesAlphabetiques(carte);
  assert.deepEqual(filtrerThemes(l, 'nuh').map((x) => x.code), ['n']);
  assert.deepEqual(filtrerThemes(l, 'SALAT').map((x) => x.code), ['s']);
  assert.deepEqual(filtrerThemes(l, 'jour').map((x) => x.code), ['v']);
  assert.equal(filtrerThemes(l, '  ').length, 5);
  assert.deepEqual(filtrerThemes(l, 'zzz'), []);
  assert.match(MESSAGE_AUCUN_THEME, /Aucun thème\. Essaie un autre mot\./);
});
test('sélecteur : volet en thème inverse, filtre, ×, Échap, liste qui défile, message, 44 px ; un thème touché est ajouté au champ', () => {
  const j = lu('src/js/themes-selecteur.js'); const css = lu('src/css/themes.css'); const p = lu('src/css/puces-themes.css');
  assert.match(j, /class="historique themes-volet"/, 'surface temporaire : la classe commune .historique donne le thème inverse');
  assert.match(j, /Filtrer les thèmes/); assert.match(j, /data-selecteur-fermer/); assert.match(j, /e\.key === 'Escape'/);
  assert.match(j, /MESSAGE_AUCUN_THEME/); assert.match(j, /aria-expanded/); assert.match(j, /aria-controls="themes-volet"/);
  assert.match(j, /class="puce-theme puce-double"/, 'les thèmes sont des puces');
  assert.match(css, /\.themes-volet-liste \{[^}]*overflow-y: auto/); assert.match(css, /\.themes-volet-liste \{[^}]*max-height/);
  assert.match(css, /\.themes-selecteur-ouvrir \{[^}]*min-height: 44px/); assert.match(css, /\.themes-volet-filtre \{[^}]*min-height: 44px[^}]*font-size: var\(--champ\)/);
  assert.match(css, /\.themes-volet \.historique-fermer \{ width: 44px; height: 44px/);
  assert.match(p, /\.themes-volet \.puce-theme \{ min-height: 44px/);
  assert.match(lu('src/js/themes.js'), /brancherSelecteur\(.*surChoix: \(code\) => champ\.ajouter\(code\)/);
  const champ = lu('src/js/themes-champ.js');
  assert.match(champ, /ajouter\(code\) \{[\s\S]*y\.code === code && y\.genre === 'theme'[\s\S]*lancer\(\{[^}]*envoi: true/, 'une étiquette de plus (jamais deux fois la même), puis la recherche');
  assert.doesNotMatch(lu('src/js/themes-selecteur.js'), /ampouleTitre|AIDE_SELECTEUR/, 'interface allégée : pas d’ampoule à côté du bouton ; son contenu est dans l’ampoule du titre de la page');
  assert.match(lu('src/js/themes-textes.js').replace(/\r\n/g, '\n'), /Rechercher par thèmes<\/b> ouvre la liste de tous les thèmes[^;]*filtre[^;]*les étiquettes se cumulent/);
});
test('interface allégée : ni phrase d’aide, ni « Tout replier », ni compteur sur la table ; titre court avec ampoule ; exemples et mention dans l’ampoule de la page', () => {
  const t = lu('src/js/themes-table.js'); const h = lu('src/js/themes.js'); const champ = lu('src/js/themes-champ.js');
  assert.match(t, /TITRE_TABLE = 'Rechercher par catégories de thèmes'/); assert.match(t, /ampouleTitre\(TITRE_TABLE, aideTable\(/);
  assert.doesNotMatch(t, /<p class="aide">Touche la flèche/); assert.doesNotMatch(t, /Tout replier|data-tm-compte|affichés \/ \$\{ctx\.codes\.length\}/);
  assert.doesNotMatch(t, /<span class="discret">\$\{pluriel\([^)]*'(thème|passage)'\)\}[^`]*<\/span>`,\s*\n?\s*libelle: `le (grand )?thème/, 'plus de compte sur les lignes de thème');
  assert.doesNotMatch(t, /pluriel\(ctx\.codes\.filter/, 'plus de compte sur la ligne d’un grand thème');
  assert.match(t, /\$\{pluriel\(O\.nbVersets\(p\), 'verset'\)\}/, 'les passages gardent « n versets »');
  assert.doesNotMatch(champ, /Par exemple|themes-exemples/); assert.doesNotMatch(h, /themes-mention|\$\{MENTION\}/);
});
test('les comptes retirés des lignes sont dans les ampoules : thèmes d’un grand thème, passages et versets d’un thème', () => {
  const c = { grands: { r: { nom: 'Les récits', desc: 'Des récits.' } }, themes: { n: { nom: 'Nūḥ', grand: 'r', desc: 'Nūḥ.' }, a: { nom: 'Ādam', grand: 'r' } },
    passageDe: (s, v) => v, refsTheme: new Map([['n', new Set(['1:1', '1:2', '1:3'])]]) };
  assert.match(ampouleGrand(c, 'r'), /2 thèmes/);
  const a = ampouleTheme(c, 'n'); assert.match(a, /3 passages/); assert.match(a, /3 versets/);
});
test('onglet Thèmes d’une racine : la liste est des puces, sans « • »', () => {
  assert.match(lu('src/css/themes.css'), /\.themes-racine \{ list-style: none;/);
});

const carteG = { grands: { B: { nom: 'Les croyants' }, A: 'Les récits', Z: { nom: 'Sans thème' } }, themes: { n: { nom: 'Nūḥ', grand: 'A' }, a: { nom: 'Ādam et Iblīs', grand: 'A' }, s: { nom: 'Ṣalāt', grand: 'B' }, j: { nom: 'Janna', grand: 'B' }, x: { nom: '', grand: 'A' } } };
test('sélecteur groupé : grands thèmes dans l’ordre de la table (codes), thèmes alphabétiques dessous, pas de groupe vide', () => {
  const g = groupesThemes(carteG);
  assert.deepEqual(g.map((x) => x.nom), ['Les récits', 'Les croyants']);
  assert.deepEqual(g.map((x) => x.themes.map((t) => t.nom)), [['Ādam et Iblīs', 'Nūḥ'], ['Janna', 'Ṣalāt']]);
  assert.deepEqual(groupesThemes(null), []);
});
test('sélecteur groupé : le filtre garde l’intertitre des thèmes trouvés, cache les groupes vides, un nom de grand thème montre tout son groupe', () => {
  const g = groupesThemes(carteG);
  assert.equal(filtrerGroupes(g, '').length, 2);
  const f = filtrerGroupes(g, 'nuh'); assert.deepEqual(f.map((x) => [x.nom, x.themes.map((t) => t.code)]), [['Les récits', ['n']]]);
  const r = filtrerGroupes(g, 'RÉCITS'); assert.equal(r.length, 1); assert.equal(r[0].themes.length, 2, 'le groupe entier');
  assert.deepEqual(filtrerGroupes(g, 'zzz'), []);
});
test('sélecteur groupé : intertitre non cliquable, groupe relié à son intertitre, tout visible dans la liste qui défile', () => {
  const j = lu('src/js/themes-selecteur.js'); const css = lu('src/css/themes.css');
  assert.match(j, /role="group" aria-labelledby="tv-g-\$\{echapper\(g\.grand\)\}"/); assert.match(j, /<h3 class="themes-volet-grand" id="tv-g-/);
  assert.doesNotMatch(j, /<h3[^>]*(data-|tabindex|button)|<details|aria-expanded="(true|false)">\$\{echapper\(g\.nom/, 'ni flèche, ni compteur, ni clic sur l’intertitre');
  assert.match(css, /\.themes-volet-liste \{[^}]*overflow-y: auto/); assert.match(css, /\.themes-volet-puces \{ display: flex; flex-wrap: wrap/);
  assert.match(lu('src/js/themes-textes.js'), /rangés sous leur grand thème/);
});

const carteN = { passageDe: () => null, grands: { A: { nom: 'Les récits', desc: 'Des récits.' } }, themes: { n: { nom: 'Nūḥ', grand: 'A', desc: 'Le récit.' }, a: { nom: 'Ādam', grand: 'A' }, v: { nom: 'Vide', grand: 'A' } },
  parTheme: new Map(), refsTheme: new Map([['n', new Set(['1:1', '1:2'])], ['a', new Set(['1:2', '1:3'])]]) };

test('nombres : versets distincts par thème, réunion (jamais la somme) pour le grand thème, 0 sans verset ; le filtre ne change pas les nombres', () => {
  const [g] = groupesThemes(carteN);
  assert.equal(g.versets, 3); assert.deepEqual(g.themes.map((t) => [t.code, t.versets]), [['a', 2], ['n', 2], ['v', 0]]);
  assert.equal(nbVersets(carteN, []), 0);
  assert.equal(filtrerGroupes([g], 'nuh')[0].versets, 3);
});

// Faux éléments : assez pour brancher le sélecteur et lire ce qu'il dessine.
const element = (plus = {}) => ({ hidden: true, value: '', innerHTML: '', ecoute: {}, addEventListener(t, f) { this.ecoute[t] = f; }, setAttribute() {}, focus() {}, ...plus });
test('puce en deux parties : nom et nombre lus ensemble, ampoule en bouton frère, rien sans description ; toucher l’ampoule ne choisit pas', () => {
  const els = { ouvrir: element(), volet: element(), filtre: element(), liste: element(), fermer: element() };
  const racine = { querySelector: (s) => els[s.match(/data-selecteur-(\w+)/)[1]] };
  const choix = []; globalThis.matchMedia = () => ({ matches: false });
  brancherSelecteur(racine, carteN, { surChoix: (code) => choix.push(code) });
  els.ouvrir.ecoute.click();
  const h = els.liste.innerHTML;
  assert.match(h, /aria-label="Nūḥ, 2 versets"/); assert.match(h, /aria-label="Vide, 0 verset"/); assert.match(h, /aria-label="Les récits, 3 versets"/);
  assert.equal(h.match(/data-ampoule /g).length, 2, 'le grand thème et le seul thème décrit');
  assert.doesNotMatch(h, /<button[^>]*>(?:(?!<\/button>)[\s\S])*<button/, 'jamais un bouton dans un bouton');
  const touche = (attribut, data) => els.liste.ecoute.click({ target: { closest: (s) => (s === attribut ? { dataset: data } : null) } });
  touche('[data-ampoule]', {}); assert.deepEqual(choix, []); assert.equal(els.volet.hidden, false, 'le volet reste ouvert');
  touche('[data-selecteur-theme]', { selecteurTheme: 'n' }); assert.deepEqual(choix, ['n']);
  delete globalThis.matchMedia;
});
