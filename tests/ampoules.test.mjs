// Ampoules : une au plus par ligne ou par bloc de choix, jamais superposées (règle de l'auteur, 26 déc. 2026) : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { ampouleTitre, ampoulesEnDouble } from '../src/js/aides-outils.js';

const src = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const dom = new JSDOM('<!DOCTYPE html><body></body>');
const rendre = (html) => { const d = dom.window.document.createElement('div'); d.innerHTML = html; return d; };

test('ampoulesEnDouble : trouve une ligne à deux ampoules, laisse passer une ampoule par bloc', () => {
  assert.equal(ampoulesEnDouble(rendre(`<div class="sel-liste"><button class="btn">a</button>${ampouleTitre('A', 'x')}${ampouleTitre('B', 'y')}</div>`)).length, 1);
  assert.equal(ampoulesEnDouble(rendre(`<h2>Un ${ampouleTitre('A', 'x')}</h2><h2>Deux ${ampouleTitre('B', 'y')}</h2>`)).length, 0);
});

// Le défaut vu à l'essai : « Choisir tous les versets » et « Projets de recherche » côte à côte dans la barre des listes.
test('barreListe : une seule ampoule, « Choisir et classer », et la zone des projets n\'en ajoute pas', () => {
  const s = src('src/js/selection.js');
  const corps = s.slice(s.indexOf('export function barreListe'), s.indexOf('// « Tout choisir » sans barre de liste'));
  assert.equal((corps.match(/ampouleTitre\(/g) || []).length, 1);
  assert.match(corps, /ampouleTitre\('Choisir et classer'/);
  assert.match(corps, /« Ajouter à un projet » garde cette recherche et ses versets pour ton étude, sur tous tes appareils/);
  const p = src('src/js/projets.js');
  const zone = p.slice(p.indexOf('function zoneListe'), p.indexOf('// ---------- Mise en route'));
  assert.equal((zone.match(/ampouleTitre\(|\$\{aide\}/g) || []).length, 0, 'zoneListe n\'ajoute aucune ampoule : celle de la ligne est celle de barreListe');
});

// Les cinq ampoules de la page du projet étaient en position absolue, au même endroit : quatre inaccessibles.
test('page du projet : chaque ampoule suit son titre (règle CSS en flux, pas en absolu)', () => {
  const css = src('src/css/selection.css');
  assert.match(css, /\.proj-carte h2 \.ampoule-titre[^{]*\{[^}]*position: static/);
  const page = src('src/js/projet-page.js');
  const cartes = page.match(/<div class="carte proj-carte[^"]*"><h2>[^]*?<\/h2>/g) || [];
  assert.ok(cartes.length >= 5, 'cinq cartes avec ampoule');
  for (const c of cartes) assert.equal((c.match(/ampouleTitre\(/g) || []).length, 1, c.slice(0, 80));
});

test('texte de l\'ampoule « Recherches du projet » : le retrait demande pour les versets', () => {
  const page = src('src/js/projet-page.js');
  assert.match(page, /Quand tu en retires une, Alfamous te demande si tu retires aussi les versets qu\\'elle seule a apportés/);
  assert.doesNotMatch(page, /En retirer une ne retire pas ses versets/);
});

test('formulaire du projet : ampoule « Ta question » à côté du champ, la même dans la fenêtre de modification', () => {
  const p = src('src/js/projets.js');
  assert.match(p, /export const champQuestionHtml/);
  assert.match(p, /ampouleTitre\('Ta question', AIDE_QUESTION\)/);
  for (const mot of ['Ta question décide de la consigne donnée à ton IA', 'Interpréter un verset</b> : comprendre un verset', 'Étudier une racine</b> : chercher un sens qui tienne dans ses versets', 'Question libre</b> : tout autre sujet']) assert.ok(p.includes(mot), mot);
  assert.equal((p.match(/\$\{champQuestionHtml\(\)\}/g) || []).length, 1);
  assert.match(src('src/js/projet-page.js'), /\$\{champQuestionHtml\(\)\}/);
  assert.doesNotMatch(src('src/js/projet-page.js'), /<label>Ta question <select/);
});

test('Atelier, « Mes recherches » : ampoule à côté de « Nouveau projet »', () => {
  const s = src('src/js/atelier-sources.js');
  assert.match(s, /data-nouveau-projet>Nouveau projet<\/button>\$\{ampouleTitre\('Mes recherches', AIDE_PROJETS\)\}/);
  assert.match(s, /Touche le titre d\\'un projet pour préparer son dossier\. « Ouvrir la page du projet » sert à revoir ses recherches et à écarter des versets/);
  assert.match(src('src/css/app.css'), /\.atelier-nouveau \.ampoule-titre/);
});

test('projet libre à plusieurs racines : écrit dans la page, rappelé au « Rassembler »', () => {
  const o = src('src/js/projets-outils.js');
  assert.match(o, /TEXTE_CHOISIR_TACHE = 'Ce projet réunit plusieurs racines : choisis ce que ton IA doit faire\.'/);
  assert.match(src('src/js/consignes.js'), /tacheProjet === 'choisir' \? TEXTE_CHOISIR_TACHE/);
  const d = src('src/js/atelier-dossier.js');
  assert.match(d, /!tacheEffective\(etat\) \|\| etat\.source\?\.tacheProjet === 'choisir'/);
  assert.match(d, /Sans choix, le dossier partirait sans consigne/);
  assert.match(src('src/js/atelier-sources.js'), /msg\(TEXTE_CHOISIR_TACHE\)/);
});

// Garde générale : aucun modèle de page ne met deux ampouleTitre sur la même ligne de code, hors titres de blocs distincts.
test('aucune ligne de code ne rend deux ampoules dans le même élément', () => {
  const exceptions = new Set(); // une exception se décide avec l'auteur et s'écrit ici, avec sa raison
  const dir = new URL('../src/js/', import.meta.url);
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.js'))) {
    src(`src/js/${f}`).split('\n').forEach((l, i) => {
      if ((l.match(/ampouleTitre\(/g) || []).length > 1 && !exceptions.has(`${f}:${i + 1}`)) assert.fail(`${f}:${i + 1} : deux ampoules sur la même ligne`);
    });
  }
});

// Rendu réel de la barre des listes (le défaut vu à l'essai) : une seule ampoule dans la ligne.
test('barreListe rendue : une ampoule, pas de doublon dans la ligne', async () => {
  const d2 = new JSDOM('<!DOCTYPE html><body></body>', { url: 'http://localhost/#/x' });
  for (const k of ['window', 'document', 'Event', 'location', 'localStorage', 'sessionStorage', 'MutationObserver']) { try { globalThis[k] = d2.window[k]; } catch { /* déjà défini */ } }
  const { barreListe } = await import('../src/js/selection.js');
  const z = d2.window.document.createElement('div'); z.innerHTML = barreListe(['2.1', '2.2'], 'essai', { type: 'mots', mots: ['سلم'] });
  assert.equal(z.querySelectorAll('.bouton-aide.ampoule').length, 1);
  assert.equal(ampoulesEnDouble(z).length, 0);
});
