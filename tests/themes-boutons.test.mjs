// Carte des thèmes (29 déc. 2026) : deux boutons (carte, balance) à la place des onglets Chercher / Comparer ; comparaison lue dans le champ ;
// accordéon de la table. Modèle de règle gardée : tests/champs-16px.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { termesAComparer } from '../src/js/themes-comparer-outils.js';
import { freresAReplier } from '../src/js/themes-table-outils.js';
import { adresseVue, adresseCriteres, effectifs } from '../src/js/themes-index.js';
import { MESSAGE_COMPARER, RENVOI_BOUTONS } from '../src/js/themes-textes.js';

const src = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('comparer : exactement deux mots ou racines du champ, sinon le message', () => {
  const r = (texte, codes = [], grands = []) => termesAComparer({ codes, grands, texte });
  assert.deepEqual(r('سلم صلاة'), { termes: ['سلم', 'صلاة'] });
  assert.deepEqual(r('  سلم   +صلاة '), { termes: ['سلم', 'صلاة'] }, 'espaces multiples et « + »');
  assert.deepEqual(r('سلم'), { message: MESSAGE_COMPARER }, 'un seul terme');
  assert.deepEqual(r('سلم صلاة جرم'), { message: MESSAGE_COMPARER }, 'trois termes');
  assert.deepEqual(r(''), { message: MESSAGE_COMPARER }, 'champ vide');
  assert.deepEqual(r('سلم صلاة', ['jour']), { message: MESSAGE_COMPARER }, 'une étiquette de thème');
  assert.deepEqual(r('سلم صلاة', [], ['g1']), { message: MESSAGE_COMPARER }, 'une étiquette de grand thème');
  assert.equal(MESSAGE_COMPARER, 'Pour comparer, écris deux racines ou deux mots dans le champ.');
  // Les étiquettes « mot » comptent avec la saisie (effectifs réunit les deux).
  assert.deepEqual(termesAComparer(effectifs([{ genre: 'texte', texte: 'سلم' }], 'صلاة')), { termes: ['سلم', 'صلاة'] });
});

test('adresses : la carte et la balance gardent les critères ; Chercher n\'a pas de « vue »', () => {
  const crit = [{ genre: 'theme', code: 'jour', texte: 'Le jour' }];
  assert.equal(adresseVue('chercher', crit, 'سلم'), adresseCriteres(crit, 'سلم'));
  assert.equal(adresseVue('carte', crit, 'سلم'), `${adresseCriteres(crit, 'سلم')}&vue=carte`);
  assert.equal(adresseVue('comparer', [], 'سلم صلاة'), `#/themes?q=${encodeURIComponent('سلم صلاة')}&vue=comparer`);
  assert.equal(adresseVue('carte', [], ''), '#/themes?vue=carte', 'sans critère : seulement la vue');
});

test('accordéon : un grand thème ou un thème ouvert replie ses frères ; passages et sourates restent libres', () => {
  assert.deepEqual(freresAReplier('g:eau', ['g:eau', 'g:feu']), ['g:feu'], 'grand thème');
  assert.deepEqual(freresAReplier('t:jour', ['t:jour', 't:nuit', 't:mer']), ['t:nuit', 't:mer'], 'thème');
  assert.deepEqual(freresAReplier('p:jour/2:1', ['p:jour/2:1', 'p:jour/3:1']), [], 'passage : inchangé');
  assert.deepEqual(freresAReplier('s:jour/pr/2', ['s:jour/pr/2', 's:jour/pr/3']), [], 'sourate : inchangée');
  assert.deepEqual(freresAReplier('v:jour/2:1', ['v:jour/2:1']), [], 'verset : inchangé');
  assert.deepEqual(freresAReplier('g:eau', []), [], 'rien d\'ouvert');
});

test('plus d\'onglets : deux boutons sous le champ, avant la loupe, avec ampoule, title, aria-label et aria-pressed', () => {
  const champ = src('src/js/themes-champ.js'); const page = src('src/js/themes.js');
  assert.doesNotMatch(page, /class="onglets"|aria-current/, 'les onglets Chercher / Comparer sont retirés');
  const html = champ.slice(champ.indexOf('export const htmlChamp'), champ.indexOf('// Branche le champ.'));
  const pos = ["ampouleTitre('La carte et la balance'", 'data-themes-vue="carte"', 'data-themes-vue="comparer"'].map((x) => html.indexOf(x));
  assert.ok(pos.every((p) => p > 0) && pos.every((p, i) => !i || p > pos[i - 1]), `ordre ampoule, carte, balance : ${pos}`);
  assert.ok(!html.includes('data-loupe-carte'), 'plus de loupe dans le champ : elle est dans la barre du bas');
  for (const v of ['carte', 'comparer']) {
    const b = html.match(new RegExp(`<button[^>]*data-themes-vue="${v}"[^>]*>`))[0];
    assert.match(b, /title="[^"]+"/); assert.match(b, /aria-label="[^"]+"/); assert.match(b, /aria-pressed="false"/);
  }
  assert.match(html, /data-themes-vue="carte"[^>]*>\$\{SVG_CARTE\}<\/button>/); assert.match(html, /data-themes-vue="comparer"[^>]*>\$\{SVG_BALANCE\}<\/button>/);
  for (const n of ['SVG_CARTE', 'SVG_BALANCE']) assert.match(champ, new RegExp(`const ${n} = '<svg viewBox="0 0 24 24" aria-hidden="true"`), `${n} est une icône SVG`);
  assert.match(page, /setAttribute\('aria-pressed', String\(b\.dataset\.themesVue === vu\)\)/, 'la vue affichée est « appuyée »');
  // Cible de 44 px, même puce que la loupe.
  const css = src('src/css/themes.css');
  assert.match(css, /\.recherche \.bouton-vue \{[^}]*min-width: 44px; height: 44px;/);
  assert.match(css, /\.recherche \.bouton-vue[^{]*\{[^}]*background: var\(--accent-doux\); color: var\(--accent\)/);
  assert.match(css, /\.vues-zone \.ampoule-titre \{[^}]*width: 44px; height: 44px;/);
  assert.doesNotMatch(css, /\.themes-champ|\.themes-effacer/, 'styles de l\'ancien formulaire Comparer retirés');
});

test('carte : toute repliée au bouton, retour gardé ; anciennes adresses lues ; pas de table d\'office sans résultat', () => {
  const p = src('src/js/themes.js'); const t = src('src/js/themes-table.js'); const x = src('src/js/themes-croiser.js');
  assert.match(p, /if \(v === 'carte'\) oublierTable\(\)/, 'le bouton ouvre la carte repliée');
  assert.match(p, /v === 'carte' \|\| v === 'parcourir' \? 'carte'/, '?vue=parcourir (ancienne adresse) ouvre la carte');
  assert.match(p, /p\.has\('comparer'\)/, '?comparer=a,b est encore lue');
  assert.match(p, /const ancienne = p\.get\('comparer'\); if \(ancienne\) depart = \{ criteres: \[\], texte: ancienne\.split\(','\)/, '…et remplit le champ');
  assert.doesNotMatch(src('src/js/themes-croiser.js'), /سلم,جرم|'سلم'/, 'la comparaison d\'exemple disparaît');
  // Sans résultat (erreur ou zéro verset) : un message qui renvoie aux boutons, jamais la table.
  assert.match(p, /\$\{RENVOI_BOUTONS\}<\/p>\$\{rappelPrincipale\(q\)\}/); assert.match(x, /RENVOI_BOUTONS/g);
  assert.equal((x.match(/RENVOI_BOUTONS/g) || []).length >= 4, true);
  assert.match(RENVOI_BOUTONS, /carte.*balance/);
  const vc = p.slice(p.indexOf('async function vueChercher')); assert.equal((vc.match(/vueParcourir/g) || []).length, 1, 'une seule voie vers la table dans vueChercher : champ vide');
  // Écouteurs : sur .tm (recréé à chaque appel), pas sur la zone qui reste ; le suivi du défilement aussi.
  assert.match(t, /tm\.addEventListener\('click'/); assert.doesNotMatch(t, /zone\.addEventListener\('click'/);
  assert.match(t, /if \(!tm\.isConnected\) \{ window\.removeEventListener\('scroll', suivre\)/);
  assert.match(t, /scrollBy\(\{ top: li\.getBoundingClientRect\(\)\.top - avant, behavior: 'instant' \}\)/, 'la ligne touchée reste à la même place');
});
