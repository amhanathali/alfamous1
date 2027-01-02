// Consignes 5.8 (30 déc. 2026) : page témoin, ligne « ACCÈS WEB » de la fiche, dossier qui se suffit.
import { CONSIGNES_V59 } from '../scripts/lib/consignes-depart-v59.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { genererCodeTemoin, lireCodeTemoin, codePlausible, pageTemoin, ADRESSE_TEMOIN } from '../src/js/temoin-outils.js';
import { verifierAcces, controlesDepot, PHRASE_PAGES_FERMEES } from '../src/js/retour-controle-outils.js';
import { assembler, assemblerAllege } from '../src/js/atelier-dossier-outils.js';
import { croisementManquant, lienCroisement, signatureCroisement, phraseAutreTache, PHRASE_RIEN_A_CROISER } from '../src/js/atelier-croisement-outils.js';
import { valeursConsignes, assemblerConsignes, emplacementsDe } from '../src/js/consignes-outils.js';
import { insererBloc } from '../src/js/projets-elements-outils.js';
import { CONSIGNES_DEPART } from '../scripts/lib/consignes-depart.mjs';
import { CONSIGNES_5_7 } from '../scripts/lib/consignes-depart-5-7.mjs';
import { planifier } from '../scripts/lib/consignes-miseajour.mjs';

const src = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const par = (l, id) => l.find((c) => c.id === id).texte;
const CODE = genererCodeTemoin(() => 0.3);
const fiche = (acces, pages = 'aucune') => `CODE DE FIN : ABC-1234\nPREUVES DE LECTURE : aucune\n${acces === null ? '' : `ACCÈS WEB : ${acces}\n`}PAGES OUVERTES SUR LE WEB : ${pages}\nMANQUE : rien\nDÉCISION : COMPLET`;
const textes = (notes) => notes.map((n) => n.texte).join(' | ');

test('page témoin : code au format ACCES-ABCD-0000, neuf à chaque fois, reconnu ; la page est une phrase sans script', () => {
  const codes = new Set(Array.from({ length: 50 }, () => genererCodeTemoin()));
  assert.ok(codes.size > 45);
  for (const c of codes) { assert.match(c, /^ACCES-[A-Z]{4}-\d{4}$/); assert.ok(codePlausible(c)); }
  assert.equal(codePlausible(`${CODE.slice(0, -4)}${String((Number(CODE.slice(-4)) + 1) % 10000).padStart(4, '0')}`), false);
  assert.equal(lireCodeTemoin(pageTemoin(CODE)), CODE);
  assert.ok(!/[<>]/.test(pageTemoin(CODE)));
});

test('en ligne : /acces-ia.txt écrit à chaque construction, servi en text/plain sans cache, jamais gardé par le service worker', () => {
  assert.match(src('scripts/construire.mjs'), /join\(DIST, 'acces-ia\.txt'\), pageTemoin\(genererCodeTemoin\(\)\)/);
  const h = JSON.parse(src('firebase.json')).hosting;
  const e = Object.fromEntries(h.headers.find((x) => x.source === '/acces-ia.txt').headers.map((x) => [x.key, x.value]));
  assert.equal(e['Content-Type'], 'text/plain; charset=utf-8'); assert.equal(e['Cache-Control'], 'no-store');
  assert.ok(!(h.rewrites || []).some((r) => r.destination === '/index.html'), 'aucune réécriture ne doit avaler le fichier');
  assert.match(src('src/sw.js'), /url\.pathname === '\/acces-ia\.txt'\) return/);
});

test('ACCÈS WEB : les quatre états', () => {
  assert.deepEqual(verifierAcces(fiche(`PROUVÉ : ${CODE}`), CODE).map((n) => n.niveau), ['ok']);
  for (const etat of ['PAS D\'OUTIL : je ne peux ouvrir aucune page', 'PAS D’OUTIL', 'ÉCHEC : erreur 403', 'ILLISIBLE : je ne vois pas de code']) {
    assert.deepEqual(verifierAcces(fiche(etat), CODE), [{ niveau: 'avert', texte: PHRASE_PAGES_FERMEES }], etat);
  }
});

test('ACCÈS WEB : fiche ancienne lue sans remarque ; code d\'une publication précédente ; faux code ; PROUVÉ sans code', () => {
  assert.deepEqual(verifierAcces(fiche(null, 'https://alfamous.ca/donnees/texte/068.json'), CODE), []);
  const ancien = genererCodeTemoin(() => 0.7);
  const a = verifierAcces(fiche(`PROUVÉ : ${ancien}`), CODE);
  assert.equal(a[0].niveau, 'ok'); assert.match(a[0].texte, /ancienne copie/);
  const faux = verifierAcces(fiche('PROUVÉ : ACCES-ZZZZ-0000', 'https://alfamous.ca/articles/'), CODE);
  assert.match(textes(faux), /inventé/); assert.match(textes(faux), /n'est pas prouvé/);
  assert.match(textes(verifierAcces(fiche('PROUVÉ'), CODE)), /sans donner le code/);
});

test('ACCÈS WEB : des pages dites ouvertes sans preuve avertissent ; la fiche sans dépôt est quand même contrôlée', () => {
  const notes = controlesDepot({ type: 'CONTRÔLE', corps: fiche('PAS D\'OUTIL', 'https://alfamous.ca/#/lexique/عبد') }, null, { temoin: CODE });
  assert.match(textes(notes), /Dossier d'origine introuvable/); assert.match(textes(notes), /n'a pas pu ouvrir/); assert.match(textes(notes), /n'est pas prouvé/);
});

test('le code de la page témoin n\'est pas pris pour le code de fin du dossier', () => {
  const corps = `ACCÈS WEB : PROUVÉ : ${CODE}`;
  assert.equal(/(?<![A-Z-])[A-Z]{3}-\d{4}/.exec(corps), null);
});

test('consignes 5.8 : essai d\'accès avant « PHASE 1 », fiche à jour, verset sans croisement ; moins de 2 000 caractères de plus', () => {
  const c = par(CONSIGNES_V59, 'commune');
  assert.ok(c.indexOf('ACCÈS AUX PAGES') > 0 && c.indexOf('ACCÈS AUX PAGES') < c.indexOf('PHASE 1.'));
  assert.match(c, /ACCÈS WEB : \(un des quatre états\)\nPAGES OUVERTES SUR LE WEB : \(seulement celles dont tu as lu le texte/);
  assert.match(c, /N'exige aucun abonnement ni aucun autre outil : coller le texte suffit toujours\./);
  assert.ok(!/Ne me demande aucun abonnement/.test(c));
  assert.match(par(CONSIGNES_V59, 'verset'), /Si le dossier n'a aucun verset croisé, la décision est INCOMPLET/);
  const ajout = CONSIGNES_V59.reduce((n, x) => n + x.texte.length - par(CONSIGNES_5_7, x.id).length, 0);
  assert.ok(ajout > 0 && ajout < 2000, String(ajout));
  for (const id of ['etudier', 'etudier-mot', 'eprouver', 'reviser', 'ecrire', 'contenu', 'publier']) assert.equal(par(CONSIGNES_V59, id), par(CONSIGNES_5_7, id), id);
});

test('{temoin} : l\'adresse de la page témoin du site en cours, dans toutes les tâches ; jamais le code', () => {
  assert.deepEqual(emplacementsDe(par(CONSIGNES_DEPART, 'commune')), ['temoin']);
  const liste = CONSIGNES_DEPART.map((c) => ({ ...c, actif: true }));
  for (const t of liste.filter((c) => c.genre === 'tache')) {
    const texte = assemblerConsignes({ liste, tache: t.id, valeurs: valeursConsignes({ tache: t.id, texte: 'x', origine: 'https://alfamous.ca/' }) });
    assert.ok(texte.includes(`ouvre https://alfamous.ca${ADRESSE_TEMOIN}.`), t.id);
    assert.equal(lireCodeTemoin(texte), '', t.id);
  }
});

test('5.8 : installation et retour à la 5.7, sans écraser une consigne modifiée', () => {
  const v57 = par(CONSIGNES_5_7, 'commune'); const v58 = par(CONSIGNES_DEPART, 'commune');
  const precedents = [{ texte: v57, versionMax: 20 }];
  assert.equal(planifier({ existante: { texte: v57, version: 12 }, precedents, nouveau: v58 }).action, 'mettre');
  assert.equal(planifier({ existante: { texte: 'modifiée', version: 12 }, precedents, nouveau: v58 }).action, 'garder');
  assert.equal(planifier({ existante: { texte: v58, version: 13 }, precedents: [{ texte: v58, versionMax: Infinity }], nouveau: v57 }).action, 'mettre');
  const s = src('scripts/installer-consignes.mjs');
  assert.match(s, /\[CONSIGNES_5_7, 20\]/); assert.match(s, /--version 5\.7|'--version'/);
});

const base = { titre: 'T', texte: '68.35', date: 'd', reperes: {}, versets: [{ ref: '68:35', ar: 'أ', tr: 'a' }], racines: [] };

test('verset : le lexique de ses racines, « aucune entrée » quand il n\'y en a pas', () => {
  const t = assembler({ ...base, lexiquesVersets: [{ racine: 'سلم', defs: [{ auteurNom: 'A', date: 'd', texte: 'un sens' }] }, { racine: 'جرم', defs: [] }] });
  assert.match(t, /## Lexique[^\n]*\n\n### سلم\n[^\n]*\n- A, d : un sens\n\n### جرم\n[^\n]*\naucune entrée/);
  assert.ok(!/## Lexique/.test(assembler(base)));
});

test('texte des articles hors croisement : seulement si la case est cochée ; premier retiré si le dossier est trop long', () => {
  const d = { ...base, articles: [{ titre: 'Art', resume: 'r', adresse: 'u', texte: 'CORPS '.repeat(100) }] };
  assert.ok(!assembler(d).includes('CORPS'));
  assert.ok(assembler({ ...d, textesArticles: true }).includes('CORPS'));
  const r = assemblerAllege({ ...d, textesArticles: true }, 600);
  assert.ok(!r.texte.includes('CORPS')); assert.match(r.retires[0], /textes des articles/);
  assert.match(src('src/js/atelier-dossier.js'), /ajoute \$\{nombreFr\(d\.tailleArticles\)\} caractères/);
});

const etat = (depot, reperes = [{ type: 'verset', ok: true, refs: ['68:35'] }], extra = {}) => ({ texte: '68.35', source: { type: 'recherches', ref: 'projet:p1', depot }, dossier: { reperes }, consignes: { tache: 'verset' }, ...extra });

test('verset sans croisement : dit avant la copie, avec la page où croiser ; accepté une fois pour ce texte', () => {
  const e = etat(null);
  assert.equal(croisementManquant(e, 'verset'), 'verset');
  assert.equal(lienCroisement('verset', e), '#/tafsir/68:35');
  assert.equal(croisementManquant(etat({ verset: '68:35', etat: { mots: [] } }), 'verset'), 'verset');
  assert.equal(croisementManquant(etat({ verset: '68:35', etat: { mots: ['سلم'] } }), 'verset'), '');
  assert.equal(croisementManquant(e, 'contenu'), ''); assert.equal(croisementManquant(e, 'etudier-mot'), '');
  e.sansCroisement = signatureCroisement(e);
  assert.equal(croisementManquant(e, 'verset'), '');
  e.texte = '2.185'; assert.equal(croisementManquant(e, 'verset'), 'verset');
});

test('tâche différente de celle conseillée pour le projet : une phrase ; rien sinon', () => {
  const source = { ref: 'projet:p1', conseil: { id: 'contenu', libelle: 'Préparer un contenu' } };
  assert.equal(phraseAutreTache(source, 'verset'), 'Pour ce projet, la tâche conseillée est « Préparer un contenu ».');
  assert.equal(phraseAutreTache(source, 'contenu'), '');
  assert.equal(phraseAutreTache({ ...source, ref: 'note:n1' }, 'verset'), '');
});

test('le bloc « CONTENU À PRÉPARER » ne part qu\'avec la tâche « Préparer un contenu » ; « Et maintenant ? » dit quoi coller', () => {
  assert.match(src('src/js/projets-elements.js'), /contenu \? blocContenu\(projetCourant\(\)\?\.projet\) : ''/);
  assert.match(src('src/js/atelier-dossier.js'), /blocDuProjet\(manques, \{ contenu: tacheEffective\(etat\) === 'contenu' \}\)/);
  assert.match(src('src/js/atelier-dossier.js'), /Si ton IA dit qu’elle ne peut pas ouvrir une page, colle-lui le texte de cette page\./);
  assert.equal(insererBloc('A\nFIN DU DOSSIER', ''), 'A\nFIN DU DOSSIER');
});

test('essai d\'usage de la 221 : preuve non demandée acceptée ; en phase 1 tout va dans la fiche', () => {
  const c = par(CONSIGNES_DEPART, 'commune');
  assert.match(c, /« aucune demandée » si le dossier n'en demande pas/);
  assert.match(c, /Une preuve non demandée ne rend jamais le dossier INCOMPLET\./);
  assert.match(c, /En phase 1, écris-le dans la fiche \(MANQUE et DÉCISION\), pas dans ces trois lignes\./);
  const notes = controlesDepot({ type: 'CONTRÔLE', corps: 'CODE DE FIN : ABC-1234\nPREUVES DE LECTURE : aucune demandée\nDÉCISION : COMPLET' }, { code: 'ABC-1234', preuves: [], nbVersets: 1 });
  assert.deepEqual(notes.map((n) => n.niveau), ['ok']);
});

test('essai d\'usage de la 221 : repérage avant la fenêtre ; sans verset ni racine, on ne propose pas de croiser ; ordre des gestes', () => {
  const s = src('src/js/atelier-dossier.js');
  assert.ok(s.indexOf('await repererTexte(etat); dessinerR(); } catch') < s.indexOf('const manque = croisementManquant('));
  assert.ok(s.indexOf('ne peut pas ouvrir une page') < s.indexOf('<li>${dernier}</li>'));
  assert.equal(lienCroisement('verset', etat(null, [])), ''); assert.equal(lienCroisement('etudier', etat(null, [])), '');
  for (const p of Object.values(PHRASE_RIEN_A_CROISER)) assert.ok(!/crois[e]s? (les|des) mots/i.test(p), p);
  assert.match(src('src/js/atelier-croisement.js'), /lien \? PHRASE_SANS_CROISEMENT : PHRASE_RIEN_A_CROISER/);
});
