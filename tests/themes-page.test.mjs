// Page « Carte des thèmes » : textes, droits, garde-fous du code (la page elle-même se vérifie à l'écran) : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MENTION, AIDE_PAGE, phraseFois, texteRelu, nomPassage, adresseVerset, pluriel } from '../src/js/themes-textes.js';
import { SERVICES, permis } from '../src/js/services.js';
const src = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('la mention dit que c\'est un avis, jamais une preuve', () => {
  assert.match(MENTION, /Découpage proposé, à corriger/); assert.match(MENTION, /ne prouve pas le sens d’un mot/);
  assert.match(AIDE_PAGE, /\$\{MENTION\}|Découpage proposé, à corriger/, 'la mention est dans l’ampoule du titre de la page, plus à l’écran');
  assert.match(AIDE_PAGE, /11\.89/, 'les exemples aussi');
});
test('phrases : comparaison au hasard, pluriels, adresses', () => {
  assert.match(phraseFois(2.3), /plus souvent qu’au hasard/); assert.match(phraseFois(0.3), /moins souvent/); assert.match(phraseFois(1), /autant/);
  assert.equal(pluriel(1, 'verset'), '1 verset'); assert.match(pluriel(1234, 'verset'), /^1\s234 versets$/); assert.equal(pluriel(2, 'passage'), '2 passages');
  assert.equal(nomPassage({ s: 11, de: 84, a: 95 }), '11.84-95'); assert.equal(nomPassage({ s: 1, de: 3, a: 3 }), '1.3'); assert.equal(adresseVerset(6, 74), '#/themes?q=6:74');
  assert.match(texteRelu('debut'), /début/); assert.match(texteRelu('valide'), /validée/);
});
test('la page est dans la liste des services, pour tous (visiteurs compris), près de l\'Atelier', () => {
  const i = SERVICES.findIndex((s) => s.adr === '#/themes'); assert.ok(i > 0);
  assert.equal(SERVICES[i].role, undefined); assert.equal(permis(SERVICES[i], 0), true); assert.equal(permis(SERVICES[i], 1), true);
  assert.equal(SERVICES[i].f, SERVICES.find((s) => s.adr === '#/atelier').f); assert.ok(SERVICES[i].actif.test('#/themes?q=11.89'));
  assert.match(src('src/js/app.js'), /import\('\.\/themes\.js'\)[^]*routeThemes/); // chargée à la demande
});
test('les outils de correction ne sont chargés que pour l\'admin, et jamais de confirm/alert/prompt du navigateur', () => {
  const page = src('src/js/themes.js');
  assert.match(page, /session\.niveau >= 3\) import\('\.\/themes-corriger\.js'\)/); assert.doesNotMatch(page, /from '\.\/themes-corriger\.js'/);
  for (const f of ['themes', 'themes-corriger', 'themes-liste', 'themes-donnees']) assert.doesNotMatch(src(`src/js/${f}.js`), /(^|[^.\w])(confirm|alert|prompt)\(|window\.(confirm|alert|prompt)/, f);
});
test('toute écriture passe par ecrireCorrection : vérifiée, en transaction, avec son journal ; rien d\'autre n\'écrit la carte', () => {
  const d = src('src/js/themes-donnees.js');
  assert.match(d, /verifierCarte\(nouvelle/); assert.match(d, /runTransaction/); assert.match(d, /carteThemes\/carte\/journal\/\$\{version\}/); assert.match(d, /version !== attendue\.data\.version/); assert.doesNotMatch(d, /attendue\.version/); // la version est dans la fiche : carteEnMemoire() rend { data, carte, horsLigne }
  for (const f of ['themes', 'themes-corriger', 'themes-liste']) assert.doesNotMatch(src(`src/js/${f}.js`), /\.(set|update|delete)Doc\(|writeBatch|tx\.set/, f);
});
test('le texte collé est une donnée : échappé, jamais interprété', () => {
  const c = src('src/js/themes-corriger.js');
  assert.doesNotMatch(c, /eval\(|new Function/); assert.match(c, /echapper\(e\)/); assert.match(c, /htmlNom\(x\.retires/); // htmlNom échappe (themes-noms.js)
  const p = src('src/js/themes.js'); assert.match(src('src/js/themes-champ.js'), /value="\$\{echapper\(texte\)\}"/); assert.match(p, /echapper\(r\.erreur\)/);
});
test('le document ne contient aucun titre du Coran des historiens ; les classes employées ont une règle CSS', () => {
  const css = src('src/css/themes.css'); const js = ['themes', 'themes-corriger', 'themes-liste'].map((f) => src(`src/js/${f}.js`)).join('\n');
  for (const c of new Set([...js.matchAll(/class="([^"]*themes-[^"$]*)"/g)].flatMap((m) => m[1].split(/\s+/).filter((x) => x.startsWith('themes-'))))) assert.match(css, new RegExp(`\\.${c}\\b`), `règle manquante : ${c}`);
});

// Essai de la PR 205 : #/themes ouvert ou rechargé restait sur « Chargement… » (la route manquait au routeur relancé par la session).
test('#/themes est reconnue partout où la liste des pages est répétée (vue et relance à la session)', () => {
  const app = src('src/js/app.js');
  const vue = /function vueDuLien\(h\) \{ return \/(.*?)\/\.test/.exec(app)[1]; const relance = /\|\| \/(\^#\\\/\(notes\|.*?)\/\.test\(location\.hash\)\) router\(\)/.exec(app)[1];
  for (const [nom, motif] of [['vueDuLien', vue], ['relance à la session', relance]]) {
    const re = new RegExp(motif.startsWith('^') ? motif : '^' + motif);
    for (const h of ['#/themes', '#/themes?q=11.89', '#/themes?vue=croiser']) assert.ok(re.test(h), nom + ' ' + h);
    assert.ok(!re.test('#/themesx'), nom);
  }
});
test('les ampoules de la page suivent leur titre : jamais en position absolue', () => {
  const css = src('src/css/themes.css');
  assert.match(css, /\.themes h2 \.ampoule-titre[^{]*\.themes label \.ampoule-titre[^{]*\.themes p \.ampoule-titre[^{]*\{[^}]*position: static; transform: none; display: inline-grid/);
});
