// Atelier d'interprétation, lot 3 : consignes pour l'IA (fonctions pures, textes de départ, garde-fous de l'écran).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONSIGNES_DEPART } from '../scripts/lib/consignes-depart.mjs';
import { CONSIGNES_V2 } from '../scripts/lib/consignes-depart-v2.mjs';
import { classer, tacheConseillee, emplacementsDe, remplir, valeursConsignes, assemblerConsignes, joindre, pagesPublication, AUCUNE, EMPLACEMENTS, LIMITE_CONSIGNE, SEPARATEUR_DOSSIER } from '../src/js/consignes-outils.js';
import { elementsActifs, assembler, LIMITES_DOSSIER } from '../src/js/atelier-dossier-outils.js';

test('textes de départ : neuf consignes (version 5.1 et « contenu »), genres valides, ordres et identifiants uniques, taille permise', () => {
  assert.equal(CONSIGNES_DEPART.length, 9);
  assert.equal(new Set(CONSIGNES_DEPART.map((c) => c.id)).size, 9);
  assert.equal(new Set(CONSIGNES_DEPART.map((c) => c.ordre)).size, 9);
  for (const c of CONSIGNES_DEPART) {
    assert.match(c.id, /^[a-z0-9_-]{1,40}$/);
    assert.ok(['commune', 'tache', 'ajout'].includes(c.genre), c.id);
    assert.ok(c.titre.length >= 1 && c.titre.length <= 120 && c.description.length <= 300, c.id);
    assert.ok(Number.isInteger(c.ordre) && c.ordre >= 0 && c.ordre <= 100, c.id);
    assert.ok(c.texte.length >= 1 && c.texte.length <= LIMITE_CONSIGNE, `${c.id} : ${c.texte.length}`);
  }
  assert.equal(CONSIGNES_DEPART.filter((c) => c.genre === 'commune').length, 1);
});

test('textes de départ : seuls les emplacements {choix} {titre} {pages} existent, et tous se remplissent', () => {
  for (const c of CONSIGNES_DEPART) {
    for (const e of emplacementsDe(c.texte)) assert.ok(EMPLACEMENTS.includes(e), `${c.id} : {${e}}`);
    assert.ok(!/\{[^}]*\}/.test(remplir(c.texte, {})), c.id);
  }
});

test('classer : actives seulement, par ordre, rangées par genre', () => {
  const l = classer([{ id: 'b', genre: 'tache', ordre: 2, texte: 'x' }, { id: 'a', genre: 'tache', ordre: 1, texte: 'x' }, { id: 'c', genre: 'commune', ordre: 0, texte: 'x' },
    { id: 'd', genre: 'ajout', ordre: 5, texte: 'x', actif: false }, { id: 'e', genre: 'ajout', ordre: 6, texte: 'x' }, null, { id: 'f', genre: 'tache' }]);
  assert.deepEqual(l.taches.map((t) => t.id), ['a', 'b']);
  assert.deepEqual(l.communes.map((t) => t.id), ['c']);
  assert.deepEqual(l.ajouts.map((t) => t.id), ['e']);
  assert.deepEqual(classer(undefined), { communes: [], taches: [], ajouts: [] });
});

test('tâche conseillée : article → réviser, racines → étudier, versets seuls → verset, sinon rien', () => {
  const taches = classer(CONSIGNES_DEPART).taches;
  assert.equal(tacheConseillee({ sourceArticle: true, racines: 2 }, taches), 'reviser');
  assert.equal(tacheConseillee({ racines: 1, versets: 3 }, taches), 'etudier-mot', 'racines écrites ou collées : dossier complet');
  assert.equal(tacheConseillee({ racines: 1, versets: 3, croisement: true }, taches), 'etudier', 'croisement de mots : étudier par croisement');
  assert.equal(tacheConseillee({ racines: 1 }, taches.filter((t) => t.id !== 'etudier-mot')), 'etudier', 'sans la tâche « mot ou racine » : celle du croisement');
  assert.equal(tacheConseillee({ versets: 1 }, taches), 'verset');
  assert.equal(tacheConseillee({}, taches), '');
  assert.equal(tacheConseillee({ racines: 1 }, [{ id: 'verset' }]), '', 'tâche retirée par l\'admin : pas de conseil');
});

test('assemblage : règles communes, tâche, ajouts cochés ; vide si aucune consigne', () => {
  const liste = CONSIGNES_DEPART.map((c) => ({ ...c, actif: true }));
  const valeurs = valeursConsignes({ tache: 'etudier', texte: 'Titre\nCorps', racines: ['عبد', 'قول'], versets: ['2:178'], origine: 'https://alfamous.ca/' });
  assert.equal(valeurs.choix, 'عبد قول');
  const t = assemblerConsignes({ liste, tache: 'etudier', ajouts: [], valeurs });
  assert.ok(t.startsWith(liste[0].texte.slice(0, 40)) && t.includes('عبد قول') && !/\{[^}]*\}/.test(t));
  assert.ok(!t.includes(liste.find((c) => c.id === 'publier').texte.slice(0, 60)));
  const p = assemblerConsignes({ liste, tache: 'etudier', ajouts: ['publier'], valeurs });
  assert.ok(p.length > t.length && p.includes('https://alfamous.ca/#/lexique'));
  assert.equal(assemblerConsignes({ liste, tache: AUCUNE, valeurs }), '');
  assert.equal(assemblerConsignes({ liste, tache: '', valeurs }), '');
  assert.equal(assemblerConsignes({ liste, tache: 'inconnue', valeurs }), '');
  assert.equal(valeursConsignes({ tache: 'verset', texte: 'T', versets: ['2:178', '2:179'] }).choix, '2:178 2:179');
  assert.equal(valeursConsignes({ tache: 'reviser', texte: 'Mon article\nSuite' }).choix, 'Mon article');
  assert.equal(remplir('a {choix} b', {}), 'a (non précisé) b');
  const pp = pagesPublication('https://x.ca/', { verset: '2.178', racine: 'عبد' });
  assert.ok(pp.includes('https://x.ca/#/tafsir/2:178') && pp.includes('https://x.ca/#/lexique/عبد') && !pp.includes('#/q/'));
  assert.ok(pagesPublication('https://x.ca', {}).includes('#/lexique/<racine en arabe>'), 'sans exemple : un modèle à compléter');
  assert.equal(valeursConsignes({ tache: 'etudier', texte: 'T', racines: ['عبد'], versets: ['2:178'], origine: 'https://x.ca' }).pages, pagesPublication('https://x.ca', { verset: '2:178', racine: 'عبد' }));
});

test('joindre : consignes puis séparateur puis dossier ; le dossier seul sans consigne', () => {
  assert.equal(joindre('', 'DOSSIER'), 'DOSSIER');
  const j = joindre('REGLES', 'DOSSIER');
  assert.ok(j.indexOf('REGLES') < j.indexOf(SEPARATEUR_DOSSIER) && j.indexOf(SEPARATEUR_DOSSIER) < j.indexOf('DOSSIER', 8));
});


test('éléments repérés actifs : versets, racines (aussi celles des mots), mots inconnus, mots-clés', () => {
  const e = elementsActifs([
    { type: 'verset', ok: true, refs: ['2:178', '2:179'] }, { type: 'verset', ok: true, refs: ['2:178'], retire: true },
    { type: 'racine', ok: true, cle: 'عبد' }, { type: 'mot', ok: true, racine: 'قول', cle: 'قالوا' }, { type: 'racine', ok: true, cle: 'علم', retire: true },
    { type: 'mot', inconnu: true, cle: 'xyz' }, { type: 'mot-cle', ok: true, cle: '#sabr' }]);
  assert.deepEqual(e.versets, ['2:178', '2:179']);
  assert.deepEqual(e.racines.sort(), ['عبد', 'قول'].sort());
  assert.deepEqual(e.mots, ['xyz']);
  assert.deepEqual(e.motsCles, ['#sabr']);
});

test('texte à étudier : gardé en entier jusqu\'au seuil de sécurité, qui le dit s\'il coupe', () => {
  const long = 'م'.repeat(LIMITES_DOSSIER.texteSource + 500);
  const base = { titre: 'T', texte: long, date: '1/1/2027', reperes: { mots: [], motsCles: [] }, incomplets: [], versets: [], racines: [], articles: [], commentaires: [], mesCommentaires: '' };
  assert.ok(assembler(base).includes('texte coupé'));
  assert.ok(!assembler({ ...base, texte: 'م'.repeat(20000) }).includes('texte coupé'), 'un long article tient en entier (plus de format Court)');
});

test('écran des consignes : champs nommés, ampoule, aucune boîte du navigateur, quatre états', () => {
  const src = readFileSync(new URL('../src/js/consignes.js', import.meta.url), 'utf8');
  assert.ok(!/\b(alert|confirm|prompt)\s*\(/.test(src.replace(/\/\/.*$/gm, '')));
  assert.match(src, /name="consigne-tache"/);
  assert.match(src, /name="consigne-ajout-/);
  assert.match(src, /ampouleTitre/);
  assert.match(src, /Réessayer/);
  assert.match(src, /Continuer sans consigne/);
  assert.match(src, /collection\(db, 'consignes'\)/);
});

import { decouper, remplacerConsignes, LIGNE_DOSSIER } from '../src/js/consignes-outils.js';
import { JSDOM } from 'jsdom';

test('champ unique : découper et remplacer seulement la partie au-dessus de la ligne', () => {
  const champ = joindre('CONSIGNES A', 'DOSSIER');
  assert.deepEqual(decouper(champ), { haut: 'CONSIGNES A', dossier: 'DOSSIER', separe: true });
  assert.deepEqual(decouper('DOSSIER'), { haut: '', dossier: 'DOSSIER', separe: false });
  // intacte : remplacée sans question, le dossier ne bouge pas
  let r = remplacerConsignes(champ, 'CONSIGNES A', 'CONSIGNES B');
  assert.equal(r.texte, joindre('CONSIGNES B', 'DOSSIER')); assert.ok(r.change && !r.conflit);
  // modifiée par le membre : conflit
  r = remplacerConsignes(champ.replace('CONSIGNES A', 'MES CONSIGNES'), 'CONSIGNES A', 'CONSIGNES B');
  assert.ok(r.conflit);
  // dossier modifié seulement : pas de conflit, dossier conservé
  r = remplacerConsignes(joindre('CONSIGNES A', 'DOSSIER corrigé'), 'CONSIGNES A', 'CONSIGNES B');
  assert.ok(!r.conflit && r.texte.endsWith('DOSSIER corrigé'));
  // « aucune consigne » : le dossier part seul ; puis une tâche s'ajoute au-dessus
  assert.equal(remplacerConsignes(champ, 'CONSIGNES A', '').texte, 'DOSSIER');
  r = remplacerConsignes('DOSSIER', '', 'CONSIGNES B');
  assert.equal(r.texte, `CONSIGNES B${LIGNE_DOSSIER}DOSSIER`); assert.ok(!r.conflit);
  // rien ne change : pas de question
  assert.ok(!remplacerConsignes(champ, 'CONSIGNES A', 'CONSIGNES A').change);
  // ligne de séparation retirée par le membre : on demande avant
  assert.ok(remplacerConsignes('DOSSIER sans ligne', 'CONSIGNES A', 'CONSIGNES B').conflit);
});

test('chargement des consignes : deux zones successives pendant la même lecture, la zone à l\'écran est dessinée', async () => {
  const dom = new JSDOM('<!doctype html><body><div id="c"></div></body>', { url: 'https://alfamous-essai.web.app/#/atelier' });
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, location: dom.window.location, localStorage: dom.window.localStorage });
  const { consignesInitial, brancherConsignes, consignesHtml } = await import('../src/js/consignes.js');
  const etat = { texte: '', source: { type: 'texte' }, dossier: { reperes: [], format: 'court' }, consignes: consignesInitial() };
  const zone = () => { const z = document.createElement('div'); z.innerHTML = consignesHtml(etat); document.body.appendChild(z); return z; };
  let finir; const lecture = () => new Promise((ok) => { finir = () => ok(CONSIGNES_DEPART.map((c) => ({ ...c, actif: true }))); });
  const z1 = zone(); const p1 = brancherConsignes(z1, etat, lecture);
  assert.equal(etat.consignes.etat, 'charge');
  z1.remove(); // la page est redessinée : la première zone est retirée
  const z2 = zone(); const p2 = brancherConsignes(z2, etat, lecture);
  assert.match(z2.textContent, /Chargement des consignes/);
  finir(); await Promise.all([p1, p2]);
  assert.equal(etat.consignes.etat, 'pret');
  assert.ok(z2.querySelector('select[name="consigne-tache"]'), 'la liste s\'affiche dans la zone actuelle');
  assert.ok(!/Chargement des consignes/.test(z2.textContent));
});

import { planifier } from '../scripts/lib/consignes-miseajour.mjs';
import { CONSIGNES_V1 } from '../scripts/lib/consignes-depart-v1.mjs';

test('version 2 : les six consignes ont changé, sans nouvel emplacement, et lisent les adresses d\'Alfamous', () => {
  assert.equal(CONSIGNES_V1.length, 6);
  for (const c of CONSIGNES_V2) {
    const v1 = CONSIGNES_V1.find((x) => x.id === c.id);
    assert.ok(v1, c.id); assert.notEqual(v1.texte, c.texte, `${c.id} change`);
    assert.deepEqual([c.genre, c.ordre, c.titre], [v1.genre, v1.ordre, v1.titre]);
  }
  const commune = CONSIGNES_V2.find((c) => c.id === 'commune').texte;
  assert.ok(commune.includes('=== DOSSIER ===') && commune.includes('https://alfamous.ca/articles/') && commune.includes('aucun abonnement'));
});

test('version 5.1 : négation, famille unique, sens non convenu, référence jamais numéro ; deux tâches « étudier » distinctes', () => {
  const par = (id) => CONSIGNES_DEPART.find((c) => c.id === id);
  const e = par('etudier').texte;
  for (const x of ['Attention à la négation', 'jamais dans les deux', 'pas par sa traduction courante', 'pas de sens unique trouvé', 'Cite tous les versets communs annoncés', 'jamais son numéro dans le dossier']) assert.ok(e.includes(x), x);
  assert.notEqual(par('etudier').titre, par('etudier-mot').titre);
  assert.ok(par('etudier-mot').texte.includes('STATUT : à valider') && par('etudier-mot').texte.includes('FAMILLES : range chaque verset annoncé'));
  assert.equal(valeursConsignes({ tache: 'etudier-mot', texte: 'T', racines: ['عبد'] }).choix, 'عبد');
});

test('version 5 : protocole strict, croisement et épreuve, mêmes adresses publiques', () => {
  const par = (id) => CONSIGNES_DEPART.find((c) => c.id === id);
  const commune = par('commune').texte;
  for (const x of ['PHASE 1. CONTRÔLE DES DONNÉES', '[CONTRÔLE]', 'CODE DE FIN', 'PREUVES DE LECTURE', 'FIN DU DOSSIER', 'https://alfamous.ca/articles/', 'aucun autre outil']) assert.ok(commune.includes(x), x);
  assert.ok(par('etudier').texte.includes('[LEXIQUE عبد]') && par('etudier').texte.includes('STATUT : provisoire') && par('etudier').texte.includes('BASE :'));
  assert.ok(par('eprouver').texte.includes('[ÉPREUVE عبد]') && par('eprouver').genre === 'tache');
  for (const id of ['etudier', 'eprouver']) assert.equal(valeursConsignes({ tache: id, texte: 'T', racines: ['سلم'] }).choix, 'سلم');
  assert.equal(valeursConsignes({ tache: 'reviser', texte: 'Mon article' }).titre, 'Mon article');
  assert.ok(par('reviser').texte.includes('« {titre} »'));
});

test('mise à jour des consignes : jamais d\'écrasement d\'une consigne ou d\'une note modifiée', () => {
  const v1 = 'ancien'; const v2 = 'nouveau';
  const p = (existante, noteTexte) => planifier({ existante, noteTexte, precedent: v1, nouveau: v2 }).action;
  // Plusieurs versions déjà posées par le script : une consigne en version 2 (texte de la v2) passe à la v5 si personne n'y a touché.
  const q = (existante, noteTexte) => planifier({ existante, noteTexte, precedents: [{ texte: 'v1', versionMax: 1 }, { texte: 'v2', versionMax: 2 }], nouveau: 'v5' }).action;
  assert.equal(q({ texte: 'v2', version: 2 }), 'mettre');
  assert.equal(q({ texte: 'v2', version: 1 }), 'mettre', 'créée directement en v2');
  assert.equal(q({ texte: 'v1', version: 1 }), 'mettre');
  assert.equal(q({ texte: 'v2', version: 3 }), 'garder', 'l\'admin a publié depuis');
  assert.equal(q({ texte: 'v2', version: 2, noteId: 'n' }, 'v2 retouchée'), 'garder', 'note Skill_ modifiée');
  assert.equal(q({ texte: 'v2', version: 2, noteId: 'n' }, 'v2'), 'mettre');
  assert.equal(p(null), 'creer');
  assert.equal(p({ texte: v2, version: 2 }), 'a-jour');
  assert.equal(p({ texte: v1, version: 1 }), 'mettre');
  assert.equal(p({ texte: v1, version: 1, noteId: 'n' }, v1), 'mettre');
  assert.equal(p({ texte: v1, version: 1, noteId: 'n' }, null), 'mettre', 'note introuvable : rien à protéger');
  assert.equal(p({ texte: v1, version: 1, noteId: 'n' }, 'ancien modifié par l\'admin'), 'garder');
  assert.equal(p({ texte: 'modifié', version: 1 }), 'garder');
  assert.equal(p({ texte: v1, version: 3 }), 'garder', 'une version publiée depuis par l\'admin');
  assert.equal(p({ texte: v1 + '\n', version: 1 }), 'mettre', 'espaces de fin sans importance');
});

test('« à la place de 2:178 » : la consigne « verset » installée avant est mise à jour, pas prise pour une retouche', async () => {
  const { CONSIGNES_V60 } = await import('../scripts/lib/consignes-depart-v60.mjs');
  const { CONSIGNES_DEPART } = await import('../scripts/lib/consignes-depart.mjs');
  const { planifier } = await import('../scripts/lib/consignes-miseajour.mjs');
  const nouveau = CONSIGNES_DEPART.find((c) => c.id === 'verset').texte;
  assert.ok(nouveau.includes('à la place de 2:178.') && !nouveau.includes('2.178'));
  const avant = CONSIGNES_V60[0].texte;
  assert.equal(planifier({ existante: { texte: avant, version: 42 }, precedents: [{ texte: avant, versionMax: 44 }], nouveau }).action, 'mettre');
});
