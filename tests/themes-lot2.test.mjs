// Carte des thèmes, lot 2 : fiche de verset (H), fiche de racine (I), bloc de l'Atelier (J), passage du verset (K).
// Les calculs sont purs ; l'écran est essayé par tests/e2e/themes-lot2.e2e.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from '../src/js/themes-outils.js';
import { ligneThemeVerset } from '../src/js/themes-textes.js';
import { assembler, assemblerAllege } from '../src/js/atelier-dossier-outils.js';
import { assemblerVerset, assemblerCroise, allegerDepot, genererCode } from '../src/js/depot-croise-outils.js';
import { normaliserEtatVerset } from '../src/js/croiser-verset-outils.js';

const lu = T.lireFichierCarte(readFileSync(new URL('../scripts/lib/carte-themes-v1.txt', import.meta.url), 'utf8'));
const c = T.construireCarte({ grands: lu.grands, themes: lu.themes, sourates: lu.sourates, versets: { '11:89': ['nuh'] }, relu: {} });
const lire = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');

test('H : « Thème : … » donne les thèmes du verset (passage et propres), échappés, avec un lien vers la carte', () => {
  const h = ligneThemeVerset(c, '11:89');
  assert.match(h, /Thèmes? :/); assert.match(h, /href="#\/themes\?q=11:89"[^>]*>Voir dans la carte</); assert.match(h, /Šuʿayb|Madyan/);
  const codes = c.themesDe(11, 89); assert.ok(codes.length >= 2);
  for (const t of codes) assert.ok(h.includes(`href="#/themes?theme=${t}"`), `le thème ${t} est son propre lien`);
  assert.match(h, new RegExp(`<a class="puce-theme puce-principal" href="#/themes\\?theme=${codes[0]}"`), 'le thème principal : puce à contour épais'); assert.equal((h.match(/puce-principal/g) || []).length, 1, 'une seule puce principale');
  assert.doesNotMatch(h, /<b>/, 'plus de gras : le gras est réservé au grand thème');
  assert.ok(h.includes(c.themes.nuh.nom.replace(/&/g, '&amp;')) || h.includes(c.themes.nuh.nom), 'le thème propre est dit');
  const faux = T.construireCarte({ grands: { A: 'a' }, themes: { zzz: { nom: '<b>x</b>', grand: 'A' } }, sourates: { 1: '1-7 zzz' }, versets: {}, relu: {} });
  const hf = ligneThemeVerset(faux, '1:1'); assert.ok(!hf.includes('<b>x'), 'le nom du thème est échappé'); assert.ok(hf.includes('&lt;b&gt;x'));
  assert.equal(ligneThemeVerset(c, '2:9999'), '', 'verset sans passage : aucune ligne');
});

test('H : l\'emplacement est dans la carte du verset, caché, rempli après coup, et jamais sur une longue liste', () => {
  const app = lire('../src/js/app.js'); const l = lire('../src/js/themes-lecture.js');
  assert.match(lire('../src/js/carte-verset.js'), /data-verset-theme="\$\{cle\}" hidden/); assert.match(app, /initThemesVersets\(contenu\)/);
  assert.match(l, /annoncerAuPied\(z\.closest\('\.verset'\), 'themes'/); assert.match(l, /MutationObserver/); assert.match(l, /if \(!c\) return/);
  assert.doesNotMatch(l, /session\.niveau < 1/, 'ouverte à tous (28 déc. 2026) : plus de garde sur la lecture, visiteur compris');
});

test('I : l\'onglet « Thèmes » est caché au départ ; la carte le montre après coup', () => {
  const app = lire('../src/js/app.js'); const l = lire('../src/js/themes-lecture.js');
  assert.match(app, /id: 'themes', nom: 'Thèmes', cache: true/); assert.match(app, /id="o-themes" hidden/); assert.match(app, /afficherThemesRacine\(contenu, R,/);
  assert.match(l, /bouton\.hidden = false/); assert.match(l, /ne prouve pas le sens d’un mot/);
  const l8 = T.themesDesRefs(c, ['11:84', '11:85', '11:86', '11:89']); assert.ok(l8.length >= 1 && l8[0].refs.length >= 1);
});

test('J : le bloc dit que les thèmes rangent et ne prouvent pas, par groupe de versets ; vide si aucun passage', () => {
  const b = T.blocThemesDossier(c, [{ titre: 'Les versets du dossier', refs: ['11:89', '11:84'] }, { titre: 'Racine سلم', refs: ['11:90'] }]);
  assert.match(b, /^## Thèmes des passages/); assert.match(b, /ne prouvent pas le sens d'un mot/); assert.match(b, /### Les versets du dossier/); assert.match(b, /### Racine سلم/); assert.match(b, /11\.89/);
  assert.equal(T.blocThemesDossier(c, [{ titre: 'x', refs: ['2:9999'] }]), '');
  assert.equal(T.blocThemesDossier(c, []), '');
});

test('J : au-delà de 8 thèmes, le bloc finit par « … et N autres thèmes »', () => {
  const themes = {}; for (let i = 0; i < 10; i++) themes['t' + i] = { nom: 'Thème ' + i, grand: 'A' };
  const g = T.construireCarte({ grands: { A: 'a' }, themes, sourates: { 1: '1-7 t0' }, versets: { '1:1': ['t1', 't2', 't3', 't4', 't5'], '1:2': ['t6', 't7', 't8'], '1:3': ['t9'] }, relu: {} });
  const refs = ['1:1', '1:2', '1:3', '1:4'];
  const b = T.blocThemesDossier(g, [{ titre: 'x', refs }]); assert.match(b, /- … et 2 autres thèmes\s*$/);
  assert.equal((b.match(/^- Thème/gm) || []).length, 8);
  assert.match(T.blocThemes(g, refs, 9), /- … et 1 autre thème\s*$/);
  assert.ok(!/… et/.test(T.blocThemesDossier(g, [{ titre: 'x', refs: ['1:1'] }])), 'six thèmes : rien à ajouter');
});

test('J : la case est décochée au départ, la limite de 40 000 caractères est gardée, le bloc part en premier', () => {
  const d = lire('../src/js/atelier-dossier.js');
  assert.match(d, /themes: false, textesArticles/); assert.match(d, /\['themes', 'Les thèmes des passages'\]/); assert.match(d, /themesDuDossier\(d\.options/);
  const base = { titre: 'T', texte: '', date: 'x', reperes: {}, versets: [{ ref: '11:89', ar: 'ا', tr: 'a' }], racines: [], articles: null, commentaires: null, incomplets: [] };
  const bloc = T.blocThemesDossier(c, [{ titre: 'Les versets du dossier', refs: ['11:89'] }]);
  const plein = assembler({ ...base, themes: bloc }); assert.ok(plein.includes(bloc)); assert.ok(!assembler(base).includes('Thèmes des passages'));
  const al = assemblerAllege({ ...base, themes: bloc }, plein.length - 5);
  assert.match(al.retires[0], /Thèmes des passages/); assert.ok(!al.texte.includes(bloc));
  // les deux dépôts croisés (racine croisée, verset croisé) portent le bloc et le retirent aussi en premier
  const dv = { date: 'x', ref: '11:89', mots: [], versets: [{ ref: '11:89', ar: 'ا', etude: true, via: [] }], contexte: [], proches: [], endroits: [], code: genererCode(), preuves: [], themes: bloc };
  assert.ok(assemblerVerset(dv).includes(bloc));
  const sans = allegerDepot(assemblerVerset, dv, assemblerVerset(dv).length - 5); assert.match(sans.retires[0], /Thèmes des passages/); assert.ok(!sans.texte.includes(bloc));
  const dc = { date: 'x', racine: 'سلم', totalRacine: 1, mots: [], versets: [{ ref: '11:89', ar: 'ا', via: [] }], nbCroisement: 1, lexiques: [], articles: null, code: genererCode(), preuves: [], themes: bloc, incomplets: [] };
  assert.ok(assemblerCroise(dc).includes(bloc));
});

test('K : « Le passage du verset » remplace les versets d\'avant et d\'après ; refsPassage garde les plus proches', () => {
  const p = T.refsPassage(c, '11:89'); assert.ok(p.length && !p.includes('11:89') && p.every((r) => r.startsWith('11:')));
  assert.deepEqual(p, [...p].sort((a, b) => Number(a.split(':')[1]) - Number(b.split(':')[1])), 'dans l\'ordre du Coran');
  assert.equal(T.refsPassage(c, '11:89', 4).length, 4); assert.equal(T.refsPassage(c, '2:9999'), null);
  const grand = T.refsPassage(c, '2:1'); assert.ok(grand === null || grand.length <= 20);
  assert.equal(normaliserEtatVerset({ passage: true }).passage, true);
  const k = lire('../src/js/croiser-verset.js'); const dc = lire('../src/js/depot-croise.js');
  assert.match(k, /name="crv-contexte"/); assert.match(k, /value="passage"/); assert.match(k, /data-crv-contexte hidden/);
  assert.match(dc, /c\.etat\.passage \? await refsDuPassage\(c\.ref\) : null/);
});

test('copie des versets : seules les options de sa fenêtre l\'ouvrent ; une case de l\'Atelier (data-option) ne l\'ouvre plus', () => {
  const s = lire('../src/js/selection.js');
  assert.match(s, /e\.target\.closest\('#fenetre \[data-option\]'\)/); assert.doesNotMatch(s, /closest\('\[data-option\]'\)/);
  assert.match(lire('../src/js/atelier-dossier.js'), /data-option="\$\{k\}"/, 'les cases de l\'Atelier gardent leur data-option : c\'est la copie qui ne doit plus les écouter');
});

test('K : l\'ampoule du choix du contexte suit son titre (jamais en position absolue) et les classes employées ont une règle', () => {
  const css = lire('../src/css/themes.css');
  assert.match(css, /\.croiser-contexte legend \.ampoule-titre[^{]*\{[^}]*position: static/);
  for (const c of ['verset-theme', 'themes-racine', 'croiser-contexte']) assert.ok(css.includes('.' + c), `la classe ${c} a une règle`);
});
