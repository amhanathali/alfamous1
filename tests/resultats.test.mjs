// Page de résultats allégée (30 déc. 2026) : une seule ligne de boutons par verset, rien de perdu, onglets, carte de recherche.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const module_ = lire('src/js/resultats.js');
const app = lire('src/js/app.js');
const carte = lire('src/js/carte-verset.js'); // la carte d'un verset (31 déc. 2026)
const css = lire('src/css/resultats.css');

test('carte d’un verset : une seule ligne, Écouter, Translit., Alfamous, Tanzil, Mots, Articles, Thèmes, « ••• »', () => {
  assert.match(module_, /\$\{ecouter\}\$\{ouvre\('tr'\)\}\$\{ouvre\('int'\)\}\$\{ouvre\('trad'\)\}\$\{mots \? ouvre\('mam'\) : ''\}\$\{ouvre\('art', ' hidden'\)\}\$\{ouvre\('themes', ' hidden'\)\}<button type="button" data-ouvre="plus"/);
  assert.match(module_, /Apprendre à le lire<\/a>\$\{ecrire\}\$\{voisins\}\$\{choisir\}\$\{partager\}/);
  assert.ok(!module_.includes('>Mot à mot<'), 'le lien du menu ne porte plus le même nom que le bouton « Mots »');
  for (const bout of ['boutonEcouter(s, x.v)', 'boutonInterpretations(cle)', 'boutonsVoisins(s, x.v)', 'caseChoisir(cle)', "boutonPartager({ titre: `Coran ${cle}`"]) assert.ok(carte.includes(bout), bout);
  assert.match(css, /\.verset-pied > button \{[^}]*min-width: 44px; min-height: 44px;/);
});

test('la place manque : signes seuls (Mots, Articles, Thèmes d’abord), nom lisible et expliqués dans l’ampoule', () => {
  assert.match(module_, /'icones-1'\], \[pieds, 'icones-2'\], \[cartes, 'serre'/);
  assert.match(module_, /title="\$\{NOMS\[quoi\]\[1\]\}"/);
  assert.match(module_, /\$\{ICONES\[q\]\} <b>\$\{court\}<\/b>/);
  assert.match(css, /\.verset-pied\.icones-2 \.lib \{ position: absolute; width: 1px;/);
});

test('toutes les cartes d’une page ont la même ligne : la plus chargée décide', async () => {
  const { ajusterPieds } = await import('../src/js/resultats.js');
  const classes = () => { const c = new Set(); return { c, add: (x) => c.add(x), remove: (...x) => x.forEach((y) => c.delete(y)) }; };
  const carte = (besoin, visible = true) => {
    const carteEl = { classList: classes() };
    return { besoin, clientWidth: visible ? 300 : 0, classList: classes(), closest: () => carteEl, carteEl };
  };
  const pieds = [carte(0), carte(2), carte(1), carte(0, false)]; // besoin : nombre de crans nécessaires
  ajusterPieds(pieds, (p) => p.classList.c.size < p.besoin);
  for (const p of pieds) assert.deepEqual([...p.classList.c], ['icones-1', 'icones-2']);
  assert.ok(pieds.every((p) => !p.carteEl.classList.c.has('serre')));
});

test('translittération à droite partout : une seule règle', () => {
  assert.match(lire('src/css/app.css'), /\n\.tr \{[^}]*text-align: right; direction: ltr; \}/);
});

test('résultats : onglets Versets, Répartition, Choisir… ; la page d’une racine garde les siens', () => {
  assert.match(app, /id: 'versets', nom: 'Versets' \}, \{ id: 'repartition'/);
  for (const id of ['amis', 'contigus', 'formes', 'repartition', 'themes', 'choisir']) assert.ok(app.includes(`id="o-${id}"`), id);
});

test('résultats : la même carte de recherche que l’accueil, sans volet ni bouton à réglettes (2 janv. 2027)', () => {
  const html = lire('src/index.html');
  assert.match(html, /id="requete"[\s\S]*id="ecouter-champ"[\s\S]*id="mot-entier"[\s\S]*id="contigus"[\s\S]*id="bouton-reglages"/);
  for (const vieux of ['bouton-options', 'volet-recherche', 'volet-fermer', 'volet-outils', 'texte-volet']) {
    for (const f of [html, module_, css]) assert.ok(!f.includes(vieux), vieux);
  }
  // Aucune règle ne cache ni ne redessine un élément de la carte sur les résultats les cases comprises.
  const carteRecherche = /page-resultats[^{}]*(\.recherche(?!-)|\.champ|\.recherche-ciel|\.rangee-bas|\.icone-loupe|\.bouton-aide|\.bouton-clavier|\.reglages-zone)[^{}]*\{/g;
  assert.deepEqual(css.match(carteRecherche) || [], []);
  assert.doesNotMatch(css, /page-resultats[^{}]*\.barre-recherche/);
  // Les styles propres à la carte de l’accueil valent aussi sur les résultats.
  const app_ = lire('src/css/app.css');
  assert.doesNotMatch(app_, /:root\[data-accueil\] (\.recherche|\.barre-recherche)/);
  assert.match(app_, /:root:is\(\[data-accueil\], \.page-resultats\) \.recherche-ciel \{ max-width: 780px; \}/);
});

test('←, → et ⟳ restent dans l’en-tête à toutes les largeurs', () => {
  const html = lire('src/index.html');
  assert.match(html, /class="nav-hist"[^>]*>\s*<button[^>]*data-nav="precedent"[\s\S]{0,200}data-nav="suivant"[\s\S]{0,200}data-nav="actualiser"[^<]*<\/button>\s*<\/span>/, 'un seul bloc');
  for (const f of ['src/css/app.css', 'src/css/resultats.css']) assert.doesNotMatch(lire(f), /\[data-nav[^{}]*\{[^}]*display: none/, `${f} ne cache aucun bouton de navigation`);
  for (const f of ['src/js/accueil.js', 'src/js/services.js']) assert.doesNotMatch(lire(f), /data-nav=|menu-nav/, `${f} : ces boutons ne sont pas répétés dans le menu ☰`);
});

test('« Mots : entiers, se suivent » : noms complets pour les lecteurs d’écran, une seule ampoule pour les deux', () => {
  const html = lire('src/index.html');
  assert.match(html, /class="filtrer-titre" aria-hidden="true">Mots :<\/span>\s*<label><input id="mot-entier" type="checkbox" aria-label="Mots entiers"> entiers<\/label>\s*<label><input id="contigus" type="checkbox" aria-label="Mots qui se suivent"> se suivent<\/label>/);
  const j = lire('src/js/accueil.js');
  const corps = j.slice(j.indexOf('function equiperReglages'), j.indexOf('// ---------- Menu'));
  assert.equal((corps.match(/ampouleTitre\(/g) || []).length, 1);
});

test('accueil et résultats : une seule ligne sous le champ, ▶ seul, les cases, la roue ; puces de 32 px à zone tactile de 44 px', () => {
  const html = lire('src/index.html');
  const ligne = html.slice(html.indexOf('<div class="rangee-bas">'), html.indexOf('</form>', html.indexOf('<div class="rangee-bas">')));
  assert.match(ligne, /id="ecouter-champ"[\s\S]*class="barre-recherche"[\s\S]*id="bouton-reglages"/);
  assert.doesNotMatch(ligne, /…<\/span>/);
  const js = lire('src/js/lecteur.js');
  assert.ok(js.includes('bouton.innerHTML = ICONE_LIRE;'));
  assert.ok(js.includes("bouton.setAttribute('aria-label', `Réciter ${cle}`);"));
  const css = lire('src/css/app.css');
  const ici = ':root:is([data-accueil], .page-resultats) .rangee-bas';
  assert.ok(css.includes(`${ici} { gap: 6px; min-height: 44px; margin-top: 4px; padding-top: 0; border-top: 0; }`));
  assert.ok(css.includes('width: 32px; min-width: 32px; height: 32px;'));
  assert.ok(css.includes(`${ici} :is(.ecouter-champ, .bouton-autres)::after { content: ''; position: absolute; inset: -6px; }`));
});
