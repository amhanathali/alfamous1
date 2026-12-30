// Carte des thèmes (29 déc. 2026) : la puce de thème est commune à tout l'écran. Thème = contour ; grand thème = pleine et en gras ;
// thème principal d'un passage = contour épais ; jamais de lien dans un lien ; contraste d'au moins 4,5 (texte) et 3 (bord) dans les quatre
// contextes (page claire, page sombre, liste ou fenêtre en thème inverse sur l'une et sur l'autre). Modèle : tests/champs-16px.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { puceTheme, puceGrand, puces, pucesEnLigne, adresseTheme, adresseGrand, CLASSE_PUCE } from '../src/js/themes-puces.js';

const lu = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const c = { themes: { a: { nom: 'Le jour', grand: 'G' }, b: { nom: '<b>x</b> & Cie', grand: 'G' } }, grands: { G: { nom: 'Dieu & l\'au-delà' } } };

test('puce de thème : un lien vers le thème, nom échappé, principal à contour épais et dit aux lecteurs d\'écran', () => {
  assert.equal(adresseTheme('a'), '#/themes?theme=a'); assert.equal(adresseGrand('G'), '#/themes?g=G');
  assert.equal(puceTheme(c, 'a'), '<a class="puce-theme" href="#/themes?theme=a"><span class="nom-theme">Le jour</span></a>');
  const p = puceTheme(c, 'a', { principal: true });
  assert.match(p, /class="puce-theme puce-principal"/); assert.match(p, /title="Thème principal du passage"/); assert.match(p, /<span class="sr-seul"> \(thème principal\)<\/span>/);
  assert.ok(puceTheme(c, 'b').includes('&lt;b&gt;x&lt;/b&gt; &amp; Cie'), 'nom échappé');
  assert.equal(puceTheme(c, 'zzz'), '<a class="puce-theme" href="#/themes?theme=zzz"><span class="nom-theme">zzz</span></a>', 'thème inconnu : son code');
});

test('puce de grand thème : pleine (classe puce-grand), lien vers le grand thème ; aucun « @ » ni « & » comme séparateur ou préfixe', () => {
  const g = puceGrand(c, 'G');
  assert.match(g, /^<a class="puce-theme puce-grand" href="#\/themes\?g=G">/); assert.ok(g.includes('Dieu &amp; l&#39;au-delà') || g.includes('Dieu &amp; l\'au-delà'));
  const liste = puces(c, ['a', 'b'], { principal: 'a', grands: ['G'] });
  assert.doesNotMatch(liste.replace(/&amp;|&lt;|&gt;|&#39;|&quot;/g, ''), /[@&]/, 'ni « @ » ni « & » dans le balisage ou le texte des puces');
  for (const f of ['themes-puces', 'themes-table', 'themes-resultat', 'themes-textes']) assert.doesNotMatch(lu(`src/js/${f}.js`), /'&'|"&"|'@'|`@\$\{/, `${f} : pas de séparateur « @ » ou « & »`);
});

test('suites de puces : thèmes puis grands thèmes, un seul principal, notes, rien si rien', () => {
  const l = puces(c, ['a', 'b'], { principal: 'b', grands: ['G'], notes: { a: '(3 versets)' } });
  assert.match(l, /^<ul class="puces-themes">/); assert.equal((l.match(/<li>/g) || []).length, 3, 'une ligne de liste par puce');
  assert.ok(l.indexOf('theme=a') < l.indexOf('theme=b') && l.indexOf('theme=b') < l.indexOf('g=G'), 'thèmes puis grands thèmes');
  assert.equal((l.match(/puce-principal/g) || []).length, 1); assert.ok(l.includes('<span class="discret">(3 versets)</span>'));
  assert.equal(puces(c, []), ''); assert.equal(pucesEnLigne(c, []), '');
  const e = pucesEnLigne(c, ['a'], { principal: 'a' }); assert.match(e, /^<span class="puces-themes">/); assert.doesNotMatch(e, /<ul|<li/, 'en ligne : valable dans un paragraphe');
  assert.deepEqual(CLASSE_PUCE, { theme: 'puce-theme', grand: 'puce-theme puce-grand' });
});

test('règle : partout où des thèmes se suivent, ce sont ces puces ; jamais un nom de thème écrit à la main en lien', () => {
  // Aucun fichier du dossier js ne fabrique à la main « un lien vers un thème dont le texte est le nom du thème ».
  for (const f of readdirSync(new URL('../src/js/', import.meta.url)).filter((x) => x.endsWith('.js') && x !== 'themes-puces.js')) {
    assert.doesNotMatch(lu(`src/js/${f}`), /<a[^>]*href="#\/themes\?(?:theme|g)=[^"]*"[^>]*>\$\{[^}]*(?:\.nom|nomGrand)/, `${f} : un thème s'écrit avec une puce (themes-puces.js)`);
  }
  const emploi = { 'themes-table': /puces\(c, codes/, 'themes-resultat': /puces\(c, codes, \{ principal: p\.themes\[0\] \}\)/, themes: /puceTheme|puces\(c/, 'themes-textes': /pucesEnLigne\(c, codes, \{ principal: codes\[0\] \}\)/,
    'themes-lecture': /puceTheme\(c, x\.code\)/, 'themes-croiser': /puceTheme\(c, z\.code\)/, 'themes-champ': /CLASSE_PUCE\.theme[\s\S]*CLASSE_PUCE\.grand/ };
  for (const [f, re] of Object.entries(emploi)) assert.match(lu(`src/js/${f}.js`), re, `${f} utilise les puces`);
  // Les étiquettes du champ et les suggestions reprennent l'apparence (classes), pas un second lien.
  assert.match(lu('src/js/themes-champ.js'), /themes-critere\$\{CLASSE_PUCE\[x\.genre\] \?/); assert.match(lu('src/js/liste-champ.js'), /classe \|\| \(l\.arabe/);
  assert.doesNotMatch(lu('src/js/themes-table.js') + lu('src/js/themes-resultat.js'), /avec \$\{|'avec '|« avec »|avec <\/span>/, 'plus de « avec » devant les thèmes d\'un passage');
});

test('ligne de passage : « 11.84-95 · 12 versets », puces dessous et hors du lien ou du bouton de la ligne', () => {
  const t = lu('src/js/themes-table.js'); const r = lu('src/js/themes-resultat.js');
  assert.match(t, /texte: `<b>\$\{nomPassage\(p\)\}<\/b> <span class="discret">· \$\{pluriel\(O\.nbVersets\(p\), 'verset'\)\}<\/span>`/);
  assert.match(t, /\$\{corps\}\$\{ampoule\}<\/div>\$\{pu \? `<div class="tm-puces">\$\{pu\}<\/div>` : ''\}<div class="tm-contenu"/, 'table : les puces suivent la ligne, elles n\'y sont pas');
  assert.match(r, /<span class="tr-detail">\$\{total\}<\/span>/); assert.match(r, /const total = `<span class="discret">· \$\{pluriel\(l\.refs\.length, 'verset'\)\}<\/span>`/);
  assert.match(r, /<\/div>\n    \$\{codes\.length \? `<div class="tr-puces">\$\{puces\(c, codes, \{ principal: p\.themes\[0\] \}\)\}<\/div>` : ''\}\n    <div class="tr-versets"/, 'résultat : les puces sont entre la tête de ligne et les versets');
  // Une puce ne se place jamais dans un texte de lien : ni dans `texte:` d'un nœud de table, ni dans la tête (bouton ou lien) d'une ligne de résultat.
  assert.doesNotMatch(t.match(/texte: `<b>\$\{nomPassage\(p\)\}[^\n]*/)[0], /puce/); assert.doesNotMatch(r.match(/const tete = [^\n]*\n[^\n]*/)[0], /puce/);
});

const lum = (h) => { const x = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * x[0] + 0.7152 * x[1] + 0.0722 * x[2]; };
const rapport = (a, b) => { const [p, q] = [lum(a), lum(b)].sort((m, n) => n - m); return (p + 0.05) / (q + 0.05); };

test('contraste des puces : texte ≥ 4,5, bord ≥ 3, dans la page claire, la page sombre et les listes en thème inverse sur l\'une et l\'autre', () => {
  const css = lu('src/css/puces-themes.css'); const app = lu('src/css/app.css');
  // Les règles lues ici sont celles dont on calcule le contraste.
  assert.match(css, /\.puce-theme \{[^}]*border: 1\.5px solid var\(--lien\)[^}]*background: transparent; color: var\(--texte\)/);
  assert.match(css, /\.puce-theme\.puce-grand \{ background: var\(--accent\); border-color: var\(--lien\); color: #fff; font-weight: 700; \}/);
  assert.match(css, /:root\[data-theme='sombre'\] \.puce-theme\.puce-grand \{ color: #1d2024; \}/);
  assert.match(css, /:root :is\(\.barre-projet, \.fiche-mot, \.fenetre, \.infobulle, \.historique, \.mention-liste, \.modes-menu\) \.puce-theme\.puce-grand \{ color: #fff; \}/);
  assert.match(css, /\.puce-theme\.puce-principal \{ border-width: 3px; font-weight: 600; \}/);
  // Couleurs des variables (app.css) dans chaque contexte : fond, texte, lien (bord), accent, texte posé sur l'accent.
  assert.match(app, /--accent: #8a4b16; --accent-doux: #f3e5d6;/); assert.match(app, /--accent: #e0a46c; --accent-doux: #3a2b1d;/); assert.match(app, /--lien: #e8b27d;/);
  const contextes = {
    'page claire': { fond: '#ffffff', texte: '#1f2328', lien: '#8a4b16', accent: '#8a4b16', surAccent: '#ffffff' },
    'page sombre': { fond: '#1d2024', texte: '#e8e6e1', lien: '#e8b27d', accent: '#e0a46c', surAccent: '#1d2024' },
    'liste inverse sur page claire (sombre)': { fond: '#1d2024', texte: '#e8e6e1', lien: '#e8b27d', accent: '#8a4b16', surAccent: '#ffffff' },
    'liste inverse sur page sombre (claire)': { fond: '#ffffff', texte: '#1f2328', lien: '#8a4b16', accent: '#8a4b16', surAccent: '#ffffff' },
  };
  for (const [nom, x] of Object.entries(contextes)) {
    assert.ok(rapport(x.texte, x.fond) >= 4.5, `${nom} : texte d'une puce à contour (${rapport(x.texte, x.fond).toFixed(2)})`);
    assert.ok(rapport(x.surAccent, x.accent) >= 4.5, `${nom} : texte d'une puce pleine (${rapport(x.surAccent, x.accent).toFixed(2)})`);
    assert.ok(rapport(x.lien, x.fond) >= 3, `${nom} : bord de la puce (${rapport(x.lien, x.fond).toFixed(2)})`);
  }
});

test('44 px, rien ne déborde : puce lien de 44 px, retour à la ligne, largeur bornée ; marges de la table et des résultats', () => {
  const css = lu('src/css/puces-themes.css'); const th = lu('src/css/themes.css');
  assert.match(css, /\.puce-theme \{[^}]*min-height: 44px; max-width: 100%;[^}]*overflow-wrap: anywhere;/);
  assert.match(css, /\.puces-themes \{[^}]*flex-wrap: wrap;/); assert.match(css, /\.puces-themes > li \{[^}]*max-width: 100%;/);
  assert.match(th, /\.tm-puces \{/); assert.match(th, /\.tr-puces \{/); assert.match(lu('src/index.html'), /css\/puces-themes\.css/);
  assert.match(css, /\.historique \.puce-theme \{ min-height: 36px;/, 'dans une suggestion : 4 + 36 + 4 = 44 px (avec 32 px, la ligne ne mesurait que 40 px)');
});
