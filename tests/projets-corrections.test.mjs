// Corrections de l'essai du 26 déc. 2026 (page Notion « Atelier : projets de recherche… », points 1 à 9) : un test par point,
// avec le cas réel : projet « verset 68.35 », recherches « سلم جرم », « r:جرم », « m:مسلمين », croisement du verset, 5.2 écarté.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { indexerTexte, versetsDe } from '../src/js/croiser-outils.js';
import { croiserVerset } from '../src/js/croiser-verset-outils.js';
import { assemblerVerset, dossierVersetProjet, dossierRacineProjet, classerArticlesProjet, demandeArticlesProjet } from '../src/js/depot-croise-outils.js';
import { croiserRacine } from '../src/js/croiser-outils.js';
import { couvertureMotsDecisifs, controlesDepot } from '../src/js/retour-controle-outils.js';
import {
  genreErreurEnvoi, lireCible, questionDuFormulaire, questionProposee, normaliserProjet, projetVide, recherchePrincipale, ajouterRecherche,
  versetsApportesSeuls, retirerRecherche, appliquerEtat, versetsGardesTries, versetsEcartes,
} from '../src/js/projets-outils.js';
import { CONSIGNES_DEPART } from '../scripts/lib/consignes-depart.mjs';

const T = new Map();
for (let s = 1; s <= 114; s++) T.set(s, JSON.parse(readFileSync(new URL(`../donnees/texte/${String(s).padStart(3, '0')}.json`, import.meta.url), 'utf8')));
const I = indexerTexte(T);
const src = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const MOTS = ['سلم', 'جرم'];
const ECARTES = ['5:2'];
const calcul = croiserVerset(I, '68:35', MOTS);
const racinesDe = (ref) => I.liste[I.pos.get(ref)].racines;
// Ce que le projet « 68.35 » garde : le croisement du verset, tous les versets de جرم et de سلم (les autres recherches), sans 5.2.
const gardes = [...new Set([...calcul.versets.map((x) => x.ref), ...versetsDe(I, 'جرم').map((i) => I.liste[i].ref), ...versetsDe(I, 'سلم').map((i) => I.liste[i].ref)])]
  .filter((r) => !ECARTES.includes(r)).sort((a, b) => I.pos.get(a) - I.pos.get(b));
const fabriquer = (pr, extra = {}) => assemblerVerset({
  date: 'x', allege: true, ref: '68:35', mots: MOTS.map((m) => ({ mot: m, total: versetsDe(I, m).length, rare: false })), versets: pr.versets, nbAutres: pr.nbAutres,
  contexte: pr.contexte, proches: pr.proches, endroits: pr.endroits, endroitsTotal: pr.endroitsTotal, uniques: calcul.uniques || [], voisins: calcul.voisins, lexiques: [],
  interpretations: null, articles: null, paires: calcul.paires || [], mesCommentaires: '', code: 'ABC-1234', preuves: [1], incomplets: [], ...extra,
});
const refDans = (texte, ref) => new RegExp(`(?<![\\d.])${ref.replace(':', '\\.')}(?!\\d)`).test(texte);
const projetReel = () => {
  let p = projetVide({ titre: 'Essai : verset 68.35', question: { type: 'verset', texte: 'Interpréter le verset 68.35.', ref: '68:35' }, uid: 'u', t: 1 });
  for (const [cle, r] of [['croiser:سلم', { type: 'racine', racine: 'سلم', etat: { mots: ['جرم'] } }], ['r:جرم', { type: 'texte', q: 'r:جرم' }], ['m:مسلمين', { type: 'texte', q: 'm:مسلمين' }], ['croiserV:68:35', { type: 'verset', ref: '68:35', etat: { mots: MOTS } }]]) p = ajouterRecherche(p, { ...r, cle, nb: 1 }, 5).projet;
  return p;
};

test('point 1 : la règle laisse lire un projet absent (la transaction de création), et le test de règles lance la vraie transaction', () => {
  const r = src('firestore.rules');
  assert.match(r, /allow get: if request\.auth != null && \(resource == null \|\| resource\.data\.auteurUid == request\.auth\.uid\)/);
  assert.match(r, /allow list: if request\.auth != null && resource\.data\.auteurUid == request\.auth\.uid/);
  const t = src('tests/regles/projets.test.mjs');
  assert.match(t, /runTransaction/); assert.match(t, /tr\.get\(doc\(d, 'projets\/neuf'\)\)/);
});

test('point 2 : un refus de Firestore n\'est pas « hors ligne » ; le refus se dit et propose Réessayer', () => {
  assert.equal(genreErreurEnvoi({ code: 'permission-denied' }, true), 'refus');
  assert.equal(genreErreurEnvoi({ code: 'unavailable' }, true), 'attente');
  assert.equal(genreErreurEnvoi({ code: 'permission-denied' }, false), 'attente', 'sans réseau, on attend');
  assert.equal(genreErreurEnvoi(new Error('x'), true), 'autre');
  const p = src('src/js/projets.js');
  assert.match(p, /genreErreurEnvoi\(e, navigator\.onLine\) === 'attente'/); assert.match(p, /texte: 'Réessayer'/);
  assert.match(src('src/js/avis.js'), /action: act = null/);
});

test('point 3 : « interpréter un verset » garde son verset, « étudier une racine » sa racine ; la cible est demandée', () => {
  assert.deepEqual(lireCible('verset', '68.35'), { ref: '68:35' }); assert.deepEqual(lireCible('verset', ' 68 : 35 '), { ref: '68:35' });
  assert.ok(lireCible('verset', 'soixante').erreur); assert.ok(lireCible('verset', '115.1').erreur); assert.ok(lireCible('verset', '').erreur);
  assert.deepEqual(lireCible('racine', 'سَلْم'), { racine: 'سلم' }); assert.ok(lireCible('racine', 'salam').erreur);
  assert.deepEqual(lireCible('libre', ''), {});
  assert.deepEqual(questionDuFormulaire({ type: 'verset', texte: 'Interpréter.', cible: '68.35' }).question, { type: 'verset', texte: 'Interpréter.', ref: '68:35' });
  assert.ok(questionDuFormulaire({ type: 'verset', texte: 'x', cible: '' }).erreur, 'sans verset, pas de projet « verset »');
  assert.deepEqual(questionDuFormulaire({ type: 'libre', texte: 'x' }).question, { type: 'libre', texte: 'x' });
  // la recherche ne donne qu'un verset (68.35) : on propose de l'interpréter
  assert.deepEqual(questionProposee({ type: 'texte', q: 'سلم جرم', cle: 'c' }, '68:35'), { type: 'verset', texte: 'Interpréter le verset 68.35.', ref: '68:35' });
  assert.equal(questionProposee({ type: 'texte', q: 'x' }, '').type, 'libre');
  // la cible survit à l'enregistrement et décide du dossier
  const p = projetReel();
  assert.equal(normaliserProjet(JSON.parse(JSON.stringify(p))).question.ref, '68:35');
  assert.equal(recherchePrincipale(p).type, 'verset'); assert.equal(recherchePrincipale(p).ref, '68:35');
  const vide = projetVide({ question: { type: 'verset', texte: '', ref: '68:35' } });
  assert.deepEqual([recherchePrincipale(vide).type, recherchePrincipale(vide).ref, recherchePrincipale(vide).synthetique], ['verset', '68:35', true], 'sans recherche de ce verset : le verset seul');
  assert.equal(recherchePrincipale(projetVide({ question: { type: 'racine', racine: 'سلم' } })).racine, 'سلم');
  // 27 déc. 2026 : la question ne se tape plus ; la recherche de départ la donne (tests/projets-depart.test.mjs).
  assert.match(src('src/js/projets-fenetres.js'), /questionDeRecherche\(d, connues, info\.refs\.length === 1/);
});

test('point 4 : les chiffres de l\'inventaire sont comptés sur TOUS les versets joints, « via » est écrit partout', () => {
  const pr = dossierVersetProjet(I, calcul, gardes, ECARTES, MOTS);
  for (const v of pr.versets) for (const m of MOTS) assert.equal(v.via.includes(m), racinesDe(v.ref).includes(m), `${v.ref} / ${m}`);
  assert.ok(pr.nbAutres > 0, 'des versets viennent des autres recherches');
  const texte = fabriquer(pr);
  for (const m of MOTS) {
    const reel = pr.versets.filter((v) => racinesDe(v.ref).includes(m)).length;
    const dit = new RegExp(`${m} : dans (\\d+) des (\\d+) versets joints`).exec(texte);
    assert.ok(dit, `ligne de ${m}`); assert.equal(Number(dit[1]), reel, `${m} : le dossier doit dire ${reel}`); assert.equal(Number(dit[2]), pr.versets.length);
  }
  // un verset venu d'une autre recherche porte ses mots (cas réel : un verset de جرم qui n'est pas dans le croisement)
  const autre = pr.versets.find((v) => !calcul.versets.some((x) => x.ref === v.ref) && racinesDe(v.ref).includes('جرم'));
  assert.ok(autre && autre.via.includes('جرم'));
  // « N versets croisés » : combien sont croisés, combien viennent des autres recherches
  const j = /Versets joints : [\d\s  ]+versets?, dont le verset étudié ; ([\d\s  ]+) versets? croisés?[^,]*, et ([\d\s  ]+) versets? venus? des recherches du projet/.exec(texte);
  assert.ok(j, 'la ligne dit combien viennent des autres recherches');
  assert.equal(Number(j[1].replace(/\D/g, '')) + Number(j[2].replace(/\D/g, '')) + 1, pr.versets.length); assert.equal(Number(j[2].replace(/\D/g, '')), pr.nbAutres);
  // racine : même règle (via partout, nombre venu des autres recherches)
  const cr = croiserRacine(I, 'سلم', ['جرم'], {});
  const rr = dossierRacineProjet(I, cr, gardes, ECARTES, ['جرم']);
  assert.ok(rr.versets.every((v) => v.via.includes('جرم') === racinesDe(v.ref).includes('جرم')));
  assert.equal(rr.nbAutres, rr.versets.length - cr.versets.filter((x) => gardes.includes(x.ref)).length);
});

test('point 5 : un verset écarté (5.2) n\'apparaît nulle part ; un endroit qui perd un verset n\'est plus annoncé', () => {
  const pr = dossierVersetProjet(I, calcul, gardes, ECARTES, MOTS);
  assert.ok(!refDans(fabriquer(pr), '5:2'), '5.2 ne doit figurer ni parmi les versets joints, ni à proximité, ni en contexte');
  // cas fabriqué : 5.2 serait à proximité et dans un endroit
  const fab = { ...calcul, endroits: [{ mots: MOTS, refs: ['5:1', '5:2', '5:3'], libelle: '5.1-3', ecart: 1, pos: 1 }, { mots: MOTS, refs: ['9:9', '9:10'], libelle: '9.9-10', ecart: 1, pos: 2 }], endroitsTotal: 2, contexte: [...calcul.contexte, { ref: '5:2', ar: 'ar5-2' }] };
  const x = dossierVersetProjet(I, fab, gardes, ECARTES, MOTS);
  assert.deepEqual(x.endroits.map((e) => e.libelle), ['9.9-10'], 'l\'endroit 5.1-3 perd 5.2 : il n\'est plus annoncé');
  assert.ok(!x.proches.some((p) => ['5:1', '5:2', '5:3'].includes(p.ref)) && !x.contexte.some((c) => c.ref === '5:2'));
  assert.ok(!/5\.1-3/.test(fabriquer(x)));
  // le verset étudié reste, même s'il est écarté
  const e = dossierVersetProjet(I, calcul, gardes, ['68:35', '5:2'], MOTS);
  assert.equal(e.versets[0].ref, '68:35');
  // racine : un voisin écarté n'est pas joint
  const cr = croiserRacine(I, 'سلم', ['جرم'], { voisins: 1 });
  const voisin = cr.versets.flatMap((v) => v.voisins)[0];
  if (voisin) assert.ok(!dossierRacineProjet(I, cr, gardes, [voisin.ref], ['جرم']).versets.some((v) => v.voisins.some((n) => n.ref === voisin.ref)));
});

test('point 6 : aucun texte répété (versets joints, contexte, à proximité) ; la phrase des proches est juste', () => {
  const pr = dossierVersetProjet(I, calcul, gardes, ECARTES, MOTS);
  const texte = fabriquer(pr);
  const joints = pr.versets.map((v) => v.ref);
  for (const r of [...pr.proches.map((p) => p.ref), ...pr.contexte.map((c) => c.ref)]) assert.ok(!joints.includes(r), `${r} est déjà joint`);
  const titres = [...texte.matchAll(/^#### n° \d+ — (\d+\.\d+)/gm)].map((m) => m[1]);
  assert.equal(new Set(titres).size, titres.length, 'pas deux fois le même verset joint');
  for (const m of texte.matchAll(/(?:À proximité|Contexte), non compté : (\d+\.\d+)/g)) assert.ok(!titres.includes(m[1]), `${m[1]} répété`);
  // les cinq versets du cas réel (joints ET proches avant la correction) : joints d'abord, pas répétés à proximité
  const fab = { ...calcul, endroits: [{ mots: MOTS, refs: ['6:55', '10:82', '10:84'], libelle: 'x', ecart: 1, pos: 3 }], endroitsTotal: 1 };
  const x = dossierVersetProjet(I, fab, [...gardes, '6:55', '10:82', '10:84'], ECARTES, MOTS);
  assert.ok(!x.proches.some((p) => ['6:55', '10:82', '10:84'].includes(p.ref)));
  assert.ok(!/ni croisés ni du contexte/.test(fabriquer(x)), 'l\'ancienne phrase fausse a disparu');
});

test('point 7 : retirer une recherche demande pour les versets que seule elle a apportés ; ceux cochés à la main restent', () => {
  let p = projetReel();
  p = appliquerEtat(p, { refs: { '1:1': { s: 'auto', o: 'm:مسلمين' }, '1:2': { s: 'auto', o: 'm:مسلمين' }, '1:3': { s: 'manuel', o: 'm:مسلمين' }, '2:2': { s: 'auto', o: 'r:جرم' }, '5:2': { s: 'ecarte', o: 'm:مسلمين' } }, autoActif: {} }, 9);
  assert.deepEqual(versetsApportesSeuls(p, 'm:مسلمين', new Set()).sort(), ['1:1', '1:2']);
  assert.deepEqual(versetsApportesSeuls(p, 'm:مسلمين', new Set(['1:2'])), ['1:1'], 'un verset que les autres recherches redonnent reste');
  assert.deepEqual(versetsApportesSeuls(p, 'croiser:سلم', new Set()), [], 'rien qui ne vienne que d\'elle : on ne demande rien');
  const id = p.recherches.find((r) => r.cle === 'm:مسلمين').id;
  const sans = retirerRecherche(p, id);
  assert.equal(sans.recherches.length, p.recherches.length - 1); assert.equal(Object.keys(sans.refs).length, Object.keys(p.refs).length, 'retirer la recherche seule ne touche pas aux versets');
  assert.deepEqual(versetsEcartes(p), ['5:2'], 'un écarté reste écarté');
  const page = src('src/js/projet-page.js'); assert.match(page, /Retirer aussi les/); assert.match(page, /versetsDeLaRecherche/);
  assert.match(src('src/js/projets.js'), /avecVersets/);
});

test('point 8 : la page du projet montre la liste d\'articles du dossier (6), pas tous ceux qui citent un verset gardé (20)', () => {
  const p = projetReel(); const princ = recherchePrincipale(p);
  const art = (i, extra) => ({ id: `a${i}`, titre: `Article ${i}`, adresse: `#/article/${i}`, racines: [], versets: [], ...extra });
  const tous = [
    ...[0, 1, 2].map((i) => art(i, { versets: ['68:35'] })), // citent le verset étudié
    ...[3, 4, 5].map((i) => art(i, { racines: ['جرم'] })), // étudient un mot décisif
    ...Array.from({ length: 14 }, (_, i) => art(10 + i, { versets: ['5:8'] })), // citent seulement un autre verset gardé
  ];
  const r = classerArticlesProjet(princ, tous);
  assert.equal(r.liste.length, 6); assert.equal(r.autres, 14);
  assert.deepEqual(demandeArticlesProjet(princ, gardes), { racines: MOTS, refs: ['68:35'] }, 'mêmes mots et même verset que le dossier');
  const page = src('src/js/projet-page.js'); assert.match(page, /articlesDuDossier/); assert.ok(!/articlesLies/.test(page), 'une seule source de la liste');
  assert.match(src('src/js/depot-croise.js'), /classerArticlesProjet\(p, await articlesLies\(demandeArticlesProjet\(p, versetsGardesTries\(projet\)\)\)\)/);
});

test('point 9 : MOTS DÉCISIFS = le nombre total et 3 à 6 références ; le contrôle accepte cela et refuse une ligne sans le nombre', () => {
  const verset = CONSIGNES_DEPART.find((c) => c.id === 'verset').texte;
  assert.match(verset, /le nombre de versets joints qui le contiennent \(le total de l'inventaire\), puis les 3 à 6 références les plus parlantes, pas la liste entière/);
  const joints = ['68:35', ...Array.from({ length: 11 }, (_, i) => `${i + 2}:1`)];
  const racines = { سلم: joints.slice(0, 9), جرم: ['2:1', '3:1'] }; const versetsDe2 = (m) => racines[m] || null;
  const bloc = (ligne) => `[VERSET 68.35]\nMOTS DÉCISIFS :\n${ligne}\nAPPUIS : x\n[FIN]`;
  // 9 versets joints contiennent سلم : « 9 versets » et 3 références suffisent
  assert.deepEqual(couvertureMotsDecisifs(bloc('- سلم (slm) : paix ; dans 9 versets joints, surtout 68.35, 2.1, 3.1'), joints, versetsDe2), []);
  // sans le nombre : signalé, avec le total attendu
  const sans = couvertureMotsDecisifs(bloc('- سلم (slm) : paix ; surtout 68.35, 2.1, 3.1'), joints, versetsDe2);
  assert.equal(sans.length, 1); assert.equal(sans[0].total, 9); assert.equal(sans[0].nombreDit, false);
  // le nombre, mais une seule référence : signalé
  assert.equal(couvertureMotsDecisifs(bloc('- سلم (slm) : paix ; 9 versets joints, 68.35'), joints, versetsDe2).length, 1);
  // 2 versets seulement : tous cités, comme avant
  assert.equal(couvertureMotsDecisifs(bloc('- جرم (jrm) : x ; 2.1'), joints, versetsDe2)[0].manquants[0], '3:1');
  const n = controlesDepot({ type: 'VERSET', corps: bloc('- سلم (slm) : paix ; surtout 68.35, 2.1, 3.1') }, { genre: 'verset', refs: joints, racine: '68:35', versetsDeRacine: versetsDe2 }).find((y) => /MOTS DÉCISIFS/.test(y.texte));
  assert.match(n.texte, /le nombre total manque \(9 versets joints/); assert.match(n.renvoi, /pas la liste entière/);
  // le bloc reste dans 4 000 caractères : 90 versets, une ligne courte par mot
  assert.ok(bloc('- سلم (slm) : paix ; dans 64 versets joints, surtout 68.35, 2.1, 3.1, 4.1').length < 4000);
});

// ---------- Les trois dernières corrections (essai des corrections, 26 déc. 2026) ----------
import { normaliserQuestion, decisionSynchro } from '../src/js/projets-outils.js';
import { moduleDePerime, HTML_NOUVELLE_VERSION } from '../src/js/module-perime-outils.js';

test('dernière 1 : modifier la question garde le verset, puis la racine', () => {
  const avant = { type: 'verset', texte: 'Interpréter le verset 68.35.', ref: '68:35' };
  const apres = questionDuFormulaire({ type: 'verset', texte: 'Nouvelle phrase', cible: '68.35' }).question;
  assert.deepEqual(normaliserQuestion(apres), { type: 'verset', texte: 'Nouvelle phrase', ref: '68:35' }, 'le verset survit à « Enregistrer »');
  const racine = questionDuFormulaire({ type: 'racine', texte: 'Étudier', cible: 'سلم' }).question;
  assert.deepEqual(normaliserQuestion(racine), { type: 'racine', texte: 'Étudier', racine: 'سلم' });
  // changer de type : l'ancienne cible ne reste pas
  assert.deepEqual(normaliserQuestion({ ...avant, type: 'libre' }), { type: 'libre', texte: avant.texte });
  assert.deepEqual(normaliserQuestion({ ...avant, type: 'racine' }), { type: 'racine', texte: avant.texte });
  // le projet enregistré, relu : la cible est toujours là (la page ne redemande pas « Quelle cible ? »)
  const p = projetVide({ question: avant, uid: 'u', t: 1 });
  assert.equal(normaliserProjet({ ...p, question: normaliserQuestion(apres) }).question.ref, '68:35');
  const s = src('src/js/projets.js'); assert.match(s, /export function renommerProjet\(\{ titre \}\)/, 'renommer ne touche que le titre : la question (verset, racine) reste intacte');
  assert.ok(!/question: question \? \{ type: question\.type/.test(s), 'renommerProjet ne reconstruit plus { type, texte } seulement');
});

test('dernière 2 : une erreur de module après une mise en ligne devient « Nouvelle version d\'Alfamous » + Recharger', () => {
  assert.ok(moduleDePerime(new SyntaxError("The requested module './depot-croise.js' does not provide an export named 'articlesDuDossier'")));
  assert.ok(moduleDePerime(new TypeError('Failed to fetch dynamically imported module: https://alfamous.ca/js/projet-page.js')));
  assert.ok(moduleDePerime(new TypeError('error loading dynamically imported module')));
  assert.ok(moduleDePerime(new TypeError('Importing a module script failed.')));
  assert.ok(!moduleDePerime(new Error('permission-denied')) && !moduleDePerime(null) && !moduleDePerime(new Error('Pas de connexion')));
  assert.match(HTML_NOUVELLE_VERSION, /Nouvelle version d'Alfamous/); assert.match(HTML_NOUVELLE_VERSION, /data-recharger/); assert.match(HTML_NOUVELLE_VERSION, /gardé/);
  const a = src('src/js/app.js'); assert.match(a, /if \(moduleDePerime\(e\)\) \{ message\(HTML_NOUVELLE_VERSION\)/); assert.match(a, /location\.reload\(\)/);
});

test('dernière 3 : supprimer un projet — confirmation, règle delete du titulaire seul, et aucune autre copie ne le recrée', () => {
  // un appareil qui a déjà vu le projet dans Firebase ne le recrée pas s'il a disparu ; un projet neuf est créé
  assert.equal(decisionSynchro({ distant: null, envoye: false }), 'creer');
  assert.equal(decisionSynchro({ distant: null, envoye: true }), 'supprime-ailleurs');
  assert.equal(decisionSynchro({ distant: { titre: 'x' }, envoye: true }), 'fusionner');
  assert.equal(decisionSynchro({ distant: { titre: 'x' }, envoye: false }), 'fusionner');
  const s = src('src/js/projets.js');
  assert.match(s, /decisionSynchro\(\{ distant, envoye: estEnvoye\(id\), archive \}\)/); assert.match(s, /sort = 'supprimé'; return; \} \/\/ on ne le recrée pas/);
  assert.match(s, /oublierLocal\(id\)/); assert.match(s, /F\.deleteDoc\(F\.doc\(db, `projets\/\$\{id\}`\)\)/);
  assert.match(s, /par\.has\(id\) \|\| !estEnvoye\(id\) \|\| sales\.has\(id\)\) continue;/, 'la liste oublie un projet supprimé ailleurs');
  // la page : bouton à l'écart, confirmation (jamais confirm()), ce qui se perd est dit
  const page = src('src/js/projet-page.js') + src('src/js/projets-etape.js');
  assert.match(page, /data-proj-supprimer/); assert.match(page, /Supprimer ce projet \?/); assert.match(page, /Cela ne se défait pas/); assert.match(page, /danger-plein/); assert.match(page, /data-fermer>Annuler/);
  assert.ok(!/\bconfirm\(/.test(page));
  assert.match(src('firestore.rules'), /allow delete: if request\.auth != null && \(resource == null \|\| resource\.data\.auteurUid == request\.auth\.uid\)/);
  assert.match(src('tests/regles/projets.test.mjs'), /supprimer un projet/);
});

// ---------- « À corriger après » (dernier essai du 26 déc. 2026) ----------
import { racineSeule, racinesDuProjet, tacheDeProjet } from '../src/js/projets-outils.js';
import { analyserRequete } from '../src/js/recherche.js';

test('après 1 : une recherche « r:ظلل » (une seule racine) propose « Étudier une racine » avec cette racine', () => {
  assert.equal(racineSeule({ type: 'texte', q: 'r:ظلل' }), 'ظلل'); assert.equal(racineSeule({ type: 'texte', q: ' racine : ظَلل ' }), 'ظلل');
  assert.equal(racineSeule({ type: 'texte', q: 'r:سلم جرم' }), '', 'deux racines : pas une seule'); assert.equal(racineSeule({ type: 'texte', q: 'سلم' }), ''); assert.equal(racineSeule({ type: 'racine', racine: 'سلم' }), '');
  assert.deepEqual(questionProposee({ type: 'texte', q: 'r:ظلل', cle: 'c' }, ''), { type: 'racine', texte: 'Étudier la racine ظلل.', racine: 'ظلل' });
  assert.equal(questionProposee({ type: 'texte', q: 'm:مسلمين' }, '').type, 'libre', 'un mot : question libre comme avant');
  assert.equal(questionProposee({ type: 'texte', q: 'r:ظلل' }, '68:35').type, 'racine', 'la racine seule passe avant un verset unique');
});

test('après 2 : un projet sans croisement ne reçoit jamais « un bloc par verset » ; une racine -> étudier un mot, sinon le membre choisit', () => {
  const projet = (qs) => qs.reduce((p, q) => ajouterRecherche(p, { type: 'texte', q, cle: q, nb: 31 }, 5).projet, projetVide({ question: { type: 'libre', texte: '' }, uid: 'u', t: 1 }));
  assert.deepEqual(racinesDuProjet(projet(['r:ظلل', 'm:مسلمين'])), ['ظلل']);
  assert.deepEqual(tacheDeProjet(projet(['r:ظلل'])), { tache: 'etudier-mot', racine: 'ظلل' });
  assert.equal(tacheDeProjet(projet(['r:ظلل', 'r:سلم'])).racine, 'ظلل', 'la recherche de départ décide : en ajouter d\'autres ne change rien (27 déc. 2026)');
  assert.deepEqual(tacheDeProjet(projet(['r:سلم جرم'])), { tache: 'choisir', racine: '', genre: 'racines', nbRacines: 0 }, 'deux racines dans la recherche de départ : le membre choisit');
  assert.deepEqual(tacheDeProjet(projet(['m:مسلمين'])), { tache: 'etudier-mot', racine: '' }, 'un mot : étudier un mot ou une racine (27 déc. 2026)');
  const c = src('src/js/consignes.js') + src('src/js/consignes-outils.js');
  assert.match(c, /if \(etat\.source\?\.tacheProjet\) return etat\.source\.tacheProjet === 'choisir' \? '' : ok\(etat\.source\.tacheProjet\)/, 'la tâche proposée suit la tâche du projet');
  assert.match(c, /const conseillee = tacheProposee\(etat, taches\)/, 'la liste du membre et la consigne envoyée partagent une seule fonction');
  assert.match(c, /etat\.source\?\.racineProjet \? \[etat\.source\.racineProjet\]/);
  const s = src('src/js/atelier-sources.js'); assert.match(s, /tacheDeProjet\(projet, connues\)/); assert.match(s, /msg\(etat\.source\.phraseTache \|\| TEXTE_CHOISIR_TACHE\)/);
});

test('après 3 : la cause de l\'échec des règles est connue — le script officiel est séquentiel, et le fichier des projets a sa propre base', () => {
  const pkg = JSON.parse(src('package.json'));
  assert.match(pkg.scripts['test:regles'], /--test-concurrency=1/, 'les fichiers de règles partagent l\'émulateur : jamais en parallèle');
  assert.match(src('tests/regles/projets.test.mjs'), /projectId: 'demo-alfamous1-projets'/);
  assert.match(src('tests/regles/projets.test.mjs'), /on ne crée pas un projet au nom d.{1,2}un autre/); // la règle de sécurité reste testée
});

test('après 4 : « r:سلم + r:جرم » et « r:سلم r:جرم » sont lus comme deux racines', () => {
  for (const q of ['r:سلم + r:جرم', 'r:سلم r:جرم', 'r:سلم جرم', 'r:سلم + جرم']) assert.deepEqual(analyserRequete(q), { type: 'racines', termes: ['سلم', 'جرم'] }, q);
  assert.deepEqual(analyserRequete('m:مسلمين + m:سلم'), { type: 'mots', termes: ['مسلمين', 'سلم'], langue: 'ar' });
  assert.deepEqual(analyserRequete('r:رحم'), { type: 'racines', termes: ['رحم'] });
  assert.equal(analyserRequete('2:255').type, 'versets');
});
