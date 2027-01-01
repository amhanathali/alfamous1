// Projets de recherche, lot 1 : calculs purs (src/js/projets-outils.js). Les règles Firestore : tests/regles/projets.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  projetVide, normaliserProjet, normaliserRecherche, ajouterRecherche, retirerRecherche, contientRecherche, etatDepuisProjet, appliquerEtat,
  fusionnerProjets, oublierTraces, chiffres, versetsGardes, demanderAvant, placeRestante, ecarterArticle, articlesEcartes, LIMITES, TRACE_JOURS,
  titrePropose, questionProposee, consigneDeQuestion,
} from '../src/js/projets-outils.js';

const T0 = 1_800_000_000_000;
const vide = () => projetVide({ titre: 'سلم et جرم', uid: 'u1', t: T0 });
const racine = { type: 'racine', racine: 'سلم', cle: 'croiser:سلم', nb: 12, etat: { mots: ['جرم'], voisins: 0 } };

test('projet vide : titre, question libre, rien d\'autre', () => {
  const p = vide();
  assert.equal(p.titre, 'سلم et جرم'); assert.deepEqual(p.question, { type: 'libre', texte: '' });
  assert.deepEqual([p.recherches, p.retirees, p.refs, p.autoActif, p.articles, p.depot], [[], [], {}, {}, {}, null]);
});

test('document abîmé : toujours un projet valide, les entrées fausses sont ignorées', () => {
  const p = normaliserProjet({ titre: 'x'.repeat(500), question: { type: 'bidon', texte: 5 }, refs: { '2:178': { s: 'm', t: 5 }, 'abc': { s: 'm' }, '3:1': { s: 'z' } }, recherches: [{ type: 'x' }, null, 4], articles: { 'a b': { e: true } } });
  assert.equal(p.titre.length, LIMITES.titre); assert.equal(p.question.type, 'libre'); assert.deepEqual(Object.keys(p.refs), ['2:178']);
  assert.deepEqual(p.recherches, []); assert.deepEqual(p.articles, {});
  assert.deepEqual(normaliserProjet(null).refs, {});
});

test('recherches : une clé ne compte qu\'une fois, la recherche est mise à jour, la 31e est refusée', () => {
  let p = vide();
  let r = ajouterRecherche(p, racine, T0); assert.ok(r.nouvelle); p = r.projet;
  assert.equal(p.recherches.length, 1); assert.equal(p.recherches[0].cle, 'croiser:سلم');
  r = ajouterRecherche(p, { ...racine, nb: 20, etat: { mots: ['جرم', 'جعل'] } }, T0 + 5); assert.ok(!r.nouvelle);
  assert.equal(r.projet.recherches.length, 1); assert.equal(r.projet.recherches[0].nb, 20); assert.equal(r.projet.recherches[0].ajouteLe, T0);
  assert.ok(contientRecherche(r.projet, 'croiser:سلم')); assert.ok(!contientRecherche(r.projet, 'croiser:جرم'));
  p = r.projet;
  for (let i = 0; i < LIMITES.recherches; i++) p = ajouterRecherche(p, { type: 'texte', q: `mot${i}`, cle: `#/q/mot${i}`, nb: 1 }, T0 + i).projet;
  assert.equal(p.recherches.length, LIMITES.recherches);
  assert.ok(ajouterRecherche(p, { type: 'texte', q: 'de trop', cle: '#/q/trop' }).plein);
});

test('recherche invalide : refusée (racine sans racine, verset sans référence, type inconnu)', () => {
  assert.equal(normaliserRecherche({ type: 'racine', cle: 'c' }), null);
  assert.equal(normaliserRecherche({ type: 'verset', ref: 'x', cle: 'c' }), null);
  assert.equal(normaliserRecherche({ type: 'inconnu', cle: 'c' }), null);
  assert.ok(ajouterRecherche(vide(), { type: 'verset', cle: 'c' }).invalide);
});

test('retirer une recherche : elle laisse une trace, l\'autre appareil ne la ramène pas', () => {
  const a = ajouterRecherche(vide(), racine, T0).projet;
  const sur = a.recherches[0].id;
  const b = retirerRecherche(a, sur);
  assert.deepEqual(b.recherches, []); assert.deepEqual(b.retirees, [sur]);
  const f = fusionnerProjets(b, a, { maintenant: T0 });
  assert.deepEqual(f.recherches, []);
});

test('sélection -> projet -> sélection : les statuts font l\'aller-retour', () => {
  const etat = { refs: { '68:35': { s: 'manuel', o: 'croiser:سلم' }, '6:125': { s: 'auto', o: 'croiser:سلم' }, '4:90': { s: 'ecarte', o: '' } }, autoActif: { 'croiser:سلم': true } };
  const p = appliquerEtat(vide(), etat, T0);
  assert.deepEqual(chiffres(p), { gardes: 2, ecartes: 1, manuels: 1, auto: 1, recherches: 0, articlesEcartes: 0 });
  assert.deepEqual(etatDepuisProjet(p), etat);
  assert.deepEqual(versetsGardes(p).sort(), ['6:125', '68:35'].sort());
});

test('même sélection : le projet ne change pas (même objet, l\'heure ne bouge pas, pas de boucle entre deux appareils)', () => {
  const etat = { refs: { '68:35': { s: 'manuel', o: 'x' } }, autoActif: {} };
  const p = appliquerEtat(vide(), etat, T0);
  assert.equal(appliquerEtat(p, etat, T0 + 999), p);
  assert.equal(p.refs['68:35'].t, T0);
});

test('verset retiré de la sélection : trace vide, puis oubliée après 30 jours', () => {
  const p = appliquerEtat(vide(), { refs: { '2:1': { s: 'manuel', o: '' } }, autoActif: {} }, T0);
  const q = appliquerEtat(p, { refs: {}, autoActif: {} }, T0 + 10);
  assert.deepEqual(q.refs['2:1'], { s: '', o: '', t: T0 + 10 });
  assert.deepEqual(versetsGardes(q), []); assert.deepEqual(etatDepuisProjet(q).refs, {});
  assert.ok(oublierTraces(q, T0 + 10 + 86400000).refs['2:1']);
  assert.equal(oublierTraces(q, T0 + 10 + (TRACE_JOURS + 1) * 86400000).refs['2:1'], undefined);
  // Un verset jamais choisi ne laisse pas de trace.
  assert.deepEqual(appliquerEtat(vide(), { refs: {}, autoActif: {} }, T0).refs, {});
});

test('deux appareils : verset par verset, le dernier changement l\'emporte, rien n\'est perdu', () => {
  const base = appliquerEtat(vide(), { refs: { '2:1': { s: 'manuel', o: '' }, '2:2': { s: 'manuel', o: '' } }, autoActif: {} }, T0);
  // A écarte 2:1 (+100). B écarte 2:2 (+200) et ajoute 2:3 (+200).
  const a = appliquerEtat(base, { refs: { '2:1': { s: 'ecarte', o: '' }, '2:2': { s: 'manuel', o: '' } }, autoActif: {} }, T0 + 100);
  const b = appliquerEtat(base, { refs: { '2:1': { s: 'manuel', o: '' }, '2:2': { s: 'ecarte', o: '' }, '2:3': { s: 'manuel', o: '' } }, autoActif: {} }, T0 + 200);
  const f1 = fusionnerProjets(a, b, { maintenant: T0 + 300 }); const f2 = fusionnerProjets(b, a, { maintenant: T0 + 300 });
  assert.deepEqual(f1.refs, f2.refs); // même résultat dans les deux sens
  assert.equal(f1.refs['2:1'].s, 'e'); // seul A l'a changé
  assert.equal(f1.refs['2:2'].s, 'e'); // seul B l'a changé
  assert.equal(f1.refs['2:3'].s, 'm'); // ajouté par B : rien de perdu
});

test('deux appareils, même verset changé des deux côtés : le plus récent l\'emporte ; à égalité, un verset gardé ne disparaît pas', () => {
  const base = appliquerEtat(vide(), { refs: { '2:1': { s: 'manuel', o: '' } }, autoActif: {} }, T0);
  const a = appliquerEtat(base, { refs: {}, autoActif: {} }, T0 + 100); // retiré à +100
  const b = appliquerEtat(base, { refs: { '2:1': { s: 'ecarte', o: '' } }, autoActif: {} }, T0 + 200); // écarté à +200
  assert.equal(fusionnerProjets(a, b, { maintenant: T0 + 300 }).refs['2:1'].s, 'e');
  const c = appliquerEtat(base, { refs: {}, autoActif: {} }, T0 + 200); // retiré à +200, en même temps que B
  assert.equal(fusionnerProjets(c, b, { maintenant: T0 + 300 }).refs['2:1'].s, 'e'); // à égalité, la trace de retrait cède
  assert.equal(fusionnerProjets(b, c, { maintenant: T0 + 300 }).refs['2:1'].s, 'e');
});

test('recherches de deux appareils : réunies, sans doublon ; titre et question du plus récent', () => {
  const a = { ...ajouterRecherche(vide(), racine, T0).projet, titre: 'A', metaT: T0 + 10 };
  const b = { ...ajouterRecherche(vide(), { type: 'texte', q: 'بشر', cle: '#/q/بشر', nb: 3 }, T0 + 1).projet, titre: 'B', metaT: T0 + 50 };
  const f = fusionnerProjets(a, b, { maintenant: T0 + 99 }); const g = fusionnerProjets(b, a, { maintenant: T0 + 99 });
  assert.deepEqual(f.recherches.map((r) => r.cle), ['croiser:سلم', '#/q/بشر']); assert.deepEqual(f.recherches, g.recherches);
  assert.equal(f.titre, 'B'); assert.equal(g.titre, 'B');
});

test('articles écartés : écarter, rétablir, fusion entre appareils', () => {
  let p = ecarterArticle(vide(), 'art-un', true, T0); p = ecarterArticle(p, 'art-deux', true, T0);
  assert.deepEqual(articlesEcartes(p).sort(), ['art-deux', 'art-un']);
  const q = ecarterArticle(p, 'art-un', false, T0 + 10);
  assert.deepEqual(articlesEcartes(q), ['art-deux']);
  assert.deepEqual(articlesEcartes(fusionnerProjets(p, q, { maintenant: T0 + 20 })), ['art-deux']);
  assert.equal(ecarterArticle(p, 'art-un', true, T0 + 5), p); // rien ne change
  assert.equal(ecarterArticle(p, 'a b', true), p); // identifiant invalide
});

test('limites : plus de 50 versets, on demande ; place restante ; question et titre d\'un nouveau projet', () => {
  assert.ok(!demanderAvant(50) && demanderAvant(51));
  assert.equal(placeRestante(vide()), LIMITES.refs);
  assert.equal(titrePropose(racine), 'Racine سلم croisée avec جرم');
  assert.deepEqual(questionProposee({ type: 'verset', ref: '68:35' }), { type: 'verset', texte: 'Interpréter le verset 68.35.', ref: '68:35' });
  assert.deepEqual(questionProposee(racine), { type: 'racine', texte: 'Étudier la racine سلم.', racine: 'سلم' });
  assert.equal(questionProposee(null).type, 'libre');
  assert.deepEqual(['verset', 'racine', 'libre'].map((type) => consigneDeQuestion({ type })), ['verset', 'etudier', 'etudier-mot']);
});

// ---------- Câblage (lot 1) ----------
import { readFileSync } from 'node:fs';
const lire = (f) => readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8');

test('câblage : le sélecteur est dans barreListe (même pour un seul verset) ; les trois écrans donnent leur recherche', () => {
  const s = lire('selection.js');
  assert.match(s, /export function barreListe\(refs, origine = origineCourante\(\), recherche = null\)/);
  assert.match(s, /refs\.length < 1\) return ''/); assert.match(s, /data-proj-zone/); assert.match(s, /const plusieurs = refs\.length > 1/);
  assert.match(lire('croiser.js'), /barreListe\(refsDe\(liste\), origine, \(\) => \(\{ type: 'racine'/);
  assert.match(lire('croiser-verset.js'), /barreListe\(refsDe\(c\), origine, \(\) => \(\{ type: 'verset'/);
  assert.match(lire('app.js'), /barreListe\(items\.map\(\(it\) => `\$\{it\.s\}:\$\{it\.v\}`\), undefined, rechercheDeLaPage\)/);
  assert.match(lire('app.js'), /initProjets\(\)/);
});

test('câblage : sans projet, selection.js ne change rien (les crochets sont facultatifs) ; la sélection n\'importe pas projets.js', () => {
  const s = lire('selection.js');
  assert.ok(!/from '\.\/projets\.js'/.test(s));
  assert.match(s, /projets && info\.recherche \? projets\.zone\(info\) : ''/); assert.match(s, /projets\?\.vider\(\) \|\| ''/); assert.doesNotMatch(s, /projets\?\.barre|#barre-copie/, 'la barre du bas (barre-projet.js) a pris le nom du projet');
});

test('câblage : projets.js — copie locale d\'abord, transaction qui fusionne, sélection gardée par projet, retour sans projet', () => {
  const p = lire('projets.js');
  assert.match(p, /ecrireCache\(courant\.id, projet\)/); assert.match(p, /F\.runTransaction\(db/); assert.match(p, /fusionnerProjets\(local, distant\)/);
  assert.match(p, /document\.addEventListener\('selection-changee'/);
  assert.match(p, /CLE_HORS_PROJET/); assert.match(p, /export function quitterProjet/);
  assert.match(p, /demanderAvant\(info\.refs\.length\)/); // plus de 50 versets : on demande
  assert.match(p, /Réessayer/); const fen = lire('projets-fenetres.js'); assert.match(fen, /Chargement de tes projets/); // états : chargement, erreur ; vide : « pas encore de projet »
  assert.match(fen, /Tu n\\'as pas encore de projet/);
  assert.ok(!/\balert\(|\bconfirm\(|\bprompt\(/.test(p));
});

test('câblage : les règles Firestore et le modèle de données parlent des projets', () => {
  assert.match(readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), /match \/projets\/\{id\}/);
  assert.match(readFileSync(new URL('../docs/MODELE-DONNEES.md', import.meta.url), 'utf8'), /projets\/\{id\}/);
  assert.match(readFileSync(new URL('../docs/DROITS.md', import.meta.url), 'utf8'), /projets/);
});

// ---------- Lot 2 : page du projet, source de l'Atelier, dossier ----------
import { recherchePrincipale, tailleEstimee, etatTaille, versetsMax, versetsGardesTries, versetsEcartes, TAILLE } from '../src/js/projets-outils.js';
import { versetsDuProjet } from '../src/js/depot-croise-outils.js';
import { indexerTexte } from '../src/js/croiser-outils.js';

const avecRecherches = (question, recherches) => ({ ...vide(), question, recherches: recherches.map((r, i) => ({ id: `r${i}`, cle: `c${i}`, titre: 't', nb: 1, ajouteLe: 1, ...r })) });

test('recherche principale : la question du projet décide (verset -> verset, racine -> racine, libre -> racine d\'abord)', () => {
  const rac = { type: 'racine', racine: 'سلم', etat: { mots: ['جرم'] } }; const ver = { type: 'verset', ref: '68:35', etat: { mots: ['سلم'] } };
  assert.equal(recherchePrincipale(avecRecherches({ type: 'verset', texte: '' }, [rac, ver])).type, 'verset');
  assert.equal(recherchePrincipale(avecRecherches({ type: 'racine', texte: '' }, [ver, rac])).type, 'racine');
  assert.equal(recherchePrincipale(avecRecherches({ type: 'libre', texte: '' }, [ver, rac])).type, 'racine');
  assert.equal(recherchePrincipale(avecRecherches({ type: 'verset', texte: '' }, [rac])).type, 'racine', 'sans verset croisé : la racine sert');
  assert.equal(recherchePrincipale(avecRecherches({ type: 'racine', texte: '' }, [{ type: 'texte', q: 'سلم' }])), null, 'une recherche de texte ne porte pas de croisement');
  assert.equal(recherchePrincipale(vide()), null);
});

test('taille : estimation, prévenue avant 40 000 caractères (127 versets de سلم dépassent presque la limite)', () => {
  assert.equal(tailleEstimee(0), TAILLE.base); assert.ok(tailleEstimee(10) > tailleEstimee(5));
  assert.equal(etatTaille(5).etat, 'ok');
  assert.equal(etatTaille(127).etat, 'proche', '127 versets : on prévient');
  assert.equal(etatTaille(versetsMax() + 1).etat, 'trop');
  assert.ok(etatTaille(versetsMax()).caracteres <= TAILLE.limite);
  assert.ok(versetsMax() > 100 && versetsMax() < 200);
});

test('versets gardés et écartés : dans l\'ordre du Coran', () => {
  let p = vide();
  p = appliquerEtat(p, { refs: { '68:35': { s: 'manuel', o: 'x' }, '2:255': { s: 'auto', o: 'x' }, '2:10': { s: 'ecarte', o: 'x' }, '114:1': { s: 'ecarte', o: 'x' } }, autoActif: {} }, T0);
  assert.deepEqual(versetsGardesTries(p), ['2:255', '68:35']);
  assert.deepEqual(versetsEcartes(p), ['2:10', '114:1']);
});

test('dossier de projet : un verset venu de deux recherches n\'est joint qu\'une fois, dans l\'ordre du Coran', () => {
  const T = new Map([[1, { versets: [{ v: 1, ar: 'a', racines: ['x'] }, { v: 2, ar: 'b', racines: ['x'] }, { v: 3, ar: 'c', racines: [] }] }], [2, { versets: [{ v: 1, ar: 'd', racines: [] }] }]]);
  const I = indexerTexte(T);
  const dedans = [{ ref: '1:2', ar: 'b', via: ['y'] }];
  const sortie = versetsDuProjet(I, dedans, ['2:1', '1:2', '1:3', '9:9'], ['1:1', '1:2']);
  assert.deepEqual(sortie.map((x) => x.ref), ['1:2', '1:3', '2:1'], 'pas de doublon, pas de verset inconnu, ordre du Coran');
  assert.equal(sortie.find((x) => x.ref === '1:3').ar, 'c');
});

test('câblage (lot 2) : route, page, source « Mes recherches » = projets, dossier réuni, contrôle gardé dans le projet', () => {
  const a = lire('app.js'); const s = lire('atelier-sources.js'); const d = lire('depot-croise.js'); const page = lire('projet-page.js'); const pr = lire('projets.js');
  assert.match(a, /\^#\\\/projet\\\//); assert.match(a, /routeProjet/);
  assert.match(readFileSync(new URL('../src/js/services.js', import.meta.url), 'utf8'), /\^#\\\/projet\\\//);
  assert.match(s, /listerProjets/); assert.match(lire('atelier-projets.js'), /data-atp-nouveau/); assert.match(s, /atelier:projet/); assert.match(s, /gardes/);
  assert.ok(!/entreesRecherches/.test(s), 'plus de liste de croisements de session : les projets la remplacent');
  assert.match(d, /gardes \?\? versetsChoisis\(\)/); assert.match(d, /dossierRacineProjet/); assert.match(d, /dossierVersetProjet/); assert.match(d, /memoriserDansProjet\(etat\.source\.depot\.projet/);
  assert.match(pr, /export function memoriserDepot/); assert.match(pr, /partagerDepot/); assert.match(readFileSync(new URL('../src/js/barre-projet.js', import.meta.url), 'utf8'), /#\/projet\/\$\{echapper\(c\.id\)\}/, 'la barre du bas ouvre la page du projet');
  // quatre états de la page : chargement, erreur avec Réessayer, vide, succès ; jamais d'alert/confirm/prompt
  assert.match(page, /Chargement du projet/); assert.match(page, /Réessayer/); assert.match(page, /Aucune recherche pour l.\\?'instant/); assert.match(page, /Aucun verset gardé/);
  assert.ok(!/\balert\(|\bconfirm\(|\bprompt\(/.test(page));
  assert.match(page, /proj-etales/); assert.match(page, /Afficher la suite/); // la page défile : 10 versets puis la suite, compteur, filtre
});
