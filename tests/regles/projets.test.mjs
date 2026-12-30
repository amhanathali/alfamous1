// Règles des projets de recherche de l'Atelier (docs/MODELE-DONNEES.md) : npm run test:regles
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, runTransaction, updateDoc, deleteDoc, getDocs, query, where, orderBy, limit, collection, serverTimestamp, Timestamp, setLogLevel } from 'firebase/firestore';

setLogLevel('silent');

let env;
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-alfamous1-projets', // sa propre base : deux fichiers lancés ensemble ne se vident pas l'un l'autre (cause de l'échec du 26 déc.)
     firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8085 } });
});
after(async () => { await env?.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); });

const db = (uid, verifie = true) => (uid ? env.authenticatedContext(uid, { email_verified: verifie }) : env.unauthenticatedContext()).firestore();
const projet = (uid = 'membre', extra = {}) => ({
  auteurUid: uid, titre: 'سلم et جرم', question: { type: 'verset', texte: 'Interpréter le verset 68.35.' },
  recherches: [{ id: 'r1', type: 'racine', cle: 'croiser:سلم', racine: 'سلم', titre: 'Racine سلم', nb: 12, ajouteLe: 1 }], retirees: [],
  refs: { '68:35': { s: 'm', o: '', t: 1 } }, autoActif: {}, articles: {}, depot: null, cree: 1, metaT: 1, majLe: serverTimestamp(), ...extra,
});
const semer = (uid = 'membre', id = 'p1') => env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), `projets/${id}`), { ...projet(uid), majLe: Timestamp.now() }));

test('titulaire : crée, lit, met à jour, efface son projet', async () => {
  const d = db('membre');
  await assertSucceeds(setDoc(doc(d, 'projets/p1'), projet()));
  await assertSucceeds(getDoc(doc(d, 'projets/p1')));
  await assertSucceeds(updateDoc(doc(d, 'projets/p1'), { titre: 'Autre', majLe: serverTimestamp() }));
  await assertSucceeds(deleteDoc(doc(d, 'projets/p1')));
});

test('compte au courriel non vérifié : a aussi ses projets', async () => {
  await assertSucceeds(setDoc(doc(db('nv', false), 'projets/p1'), projet('nv')));
});

test('titulaire : liste ses projets (requête sur auteurUid), pas ceux des autres', async () => {
  await semer('membre', 'p1'); await semer('autre', 'p2');
  await assertSucceeds(getDocs(query(collection(db('membre'), 'projets'), where('auteurUid', '==', 'membre'))));
  await assertFails(getDocs(query(collection(db('membre'), 'projets'), where('auteurUid', '==', 'autre'))));
  await assertFails(getDocs(collection(db('membre'), 'projets')));
});

test('visiteur et autre membre : ne lisent, ne modifient ni n\'effacent le projet d\'un membre', async () => {
  await semer();
  for (const d of [db(null), db('autre')]) {
    await assertFails(getDoc(doc(d, 'projets/p1')));
    await assertFails(updateDoc(doc(d, 'projets/p1'), { titre: 'pris', majLe: serverTimestamp() }));
    await assertFails(deleteDoc(doc(d, 'projets/p1')));
  }
});

test('on ne crée pas un projet au nom d\'un autre, et on ne change pas son propriétaire', async () => {
  await assertFails(setDoc(doc(db('membre'), 'projets/p1'), projet('autre')));
  await semer();
  await assertFails(updateDoc(doc(db('membre'), 'projets/p1'), { auteurUid: 'autre', majLe: serverTimestamp() }));
});

test('champs inconnus, titre trop long, question fausse, majLe truquée : refusés', async () => {
  const d = db('membre');
  await assertFails(setDoc(doc(d, 'projets/a'), projet('membre', { partage: true })));
  await assertFails(setDoc(doc(d, 'projets/b'), projet('membre', { titre: 'x'.repeat(121) })));
  await assertFails(setDoc(doc(d, 'projets/c'), projet('membre', { titre: 5 })));
  await assertFails(setDoc(doc(d, 'projets/e'), projet('membre', { question: { type: 'bidon', texte: '' } })));
  await assertFails(setDoc(doc(d, 'projets/f'), projet('membre', { question: { type: 'libre', texte: 'x'.repeat(301) } })));
  await assertFails(setDoc(doc(d, 'projets/g'), projet('membre', { majLe: Timestamp.fromMillis(5) })));
  await assertFails(setDoc(doc(d, 'projets/h'), { auteurUid: 'membre', titre: 'sans question', majLe: serverTimestamp() }));
});

test('limites : 30 recherches, 2 000 entrées de versets, 200 articles ; au-delà, refusé', async () => {
  const d = db('membre');
  const rech = (n) => Array.from({ length: n }, (_, i) => ({ id: `r${i}`, type: 'texte', cle: `#/q/${i}`, q: `${i}`, titre: `${i}`, nb: 1, ajouteLe: i }));
  const refs = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${1 + (i % 114)}:${1 + Math.floor(i / 114)}`, { s: 'm', o: '', t: 1 }]));
  const arts = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`art-${i}`, { e: true, t: 1 }]));
  await assertSucceeds(setDoc(doc(d, 'projets/ok'), projet('membre', { recherches: rech(30), refs: refs(2000), articles: arts(200) })));
  await assertFails(setDoc(doc(d, 'projets/r'), projet('membre', { recherches: rech(31) })));
  await assertFails(setDoc(doc(d, 'projets/v'), projet('membre', { refs: refs(2001) })));
  await assertFails(setDoc(doc(d, 'projets/a'), projet('membre', { articles: arts(201) })));
});

// 27 déc. 2026 : « Mes commentaires » du dossier, gardés avec le projet (5 000 caractères au plus, titulaire seul).
test('mes commentaires : 5 000 caractères au plus, texte seulement, titulaire seul', async () => {
  const d = db('membre');
  await assertSucceeds(setDoc(doc(d, 'projets/ok'), projet('membre', { mesCommentaires: 'x'.repeat(5000), commentairesT: 12 })));
  await assertSucceeds(updateDoc(doc(d, 'projets/ok'), { mesCommentaires: 'Ce que je cherche', commentairesT: 13, majLe: serverTimestamp() }));
  await assertFails(setDoc(doc(d, 'projets/long'), projet('membre', { mesCommentaires: 'x'.repeat(5001), commentairesT: 1 })));
  await assertFails(setDoc(doc(d, 'projets/pas-texte'), projet('membre', { mesCommentaires: 5, commentairesT: 1 })));
  await assertFails(setDoc(doc(d, 'projets/pas-nombre'), projet('membre', { mesCommentaires: 'a', commentairesT: 'hier' })));
  await semer('membre', 'p9');
  await assertFails(updateDoc(doc(db('autre'), 'projets/p9'), { mesCommentaires: 'pris', commentairesT: 2, majLe: serverTimestamp() }));
  await assertFails(getDoc(doc(db('autre'), 'projets/p9')));
});

// Essai du 26 déc., point 1 : la vraie transaction de projets.js lit le projet (absent) puis le crée.
test('transaction de création : lire un projet absent, puis le créer (ce que fait l\'application)', async () => {
  const d = db('membre');
  await assertSucceeds(runTransaction(d, async (tr) => {
    const snap = await tr.get(doc(d, 'projets/neuf'));
    if (!snap.exists()) tr.set(doc(d, 'projets/neuf'), projet());
  }));
  await assertSucceeds(getDoc(doc(d, 'projets/neuf')));
  // et une deuxième fois : le projet existe, la transaction le lit et le met à jour
  await assertSucceeds(runTransaction(d, async (tr) => {
    const snap = await tr.get(doc(d, 'projets/neuf'));
    tr.set(doc(d, 'projets/neuf'), { ...projet(), titre: 'Mis à jour', majLe: serverTimestamp() });
    return snap.exists();
  }));
});

test('lire un projet absent : permis au membre connecté, refusé au visiteur ; un projet qui existe reste privé', async () => {
  await assertSucceeds(getDoc(doc(db('membre'), 'projets/absent')));
  await assertFails(getDoc(doc(db(null), 'projets/absent')));
  await semer();
  await assertFails(getDoc(doc(db('autre'), 'projets/p1')));
  await assertFails(getDocs(collection(db('autre'), 'projets')));
});

test('la question garde sa cible (verset ou racine) ; une cible trop longue est refusée', async () => {
  const d = db('membre');
  await assertSucceeds(setDoc(doc(d, 'projets/v'), projet('membre', { question: { type: 'verset', texte: 'Interpréter le verset 68.35.', ref: '68:35' } })));
  await assertSucceeds(setDoc(doc(d, 'projets/r'), projet('membre', { question: { type: 'racine', texte: 'Étudier سلم.', racine: 'سلم' } })));
  await assertFails(setDoc(doc(d, 'projets/x'), projet('membre', { question: { type: 'verset', texte: '', ref: '68:35:99999999' } })));
  await assertFails(setDoc(doc(d, 'projets/y'), projet('membre', { question: { type: 'verset', texte: '', autre: 1 } })));
});

test('supprimer un projet : le titulaire seul ; un projet absent se supprime sans erreur ; un autre membre ou un visiteur non', async () => {
  await semer();
  await assertFails(deleteDoc(doc(db('autre'), 'projets/p1')));
  await assertFails(deleteDoc(doc(db(null), 'projets/p1')));
  await assertSucceeds(deleteDoc(doc(db('membre'), 'projets/p1')));
  await assertSucceeds(deleteDoc(doc(db('membre'), 'projets/jamais-envoye')));
  await assertFails(deleteDoc(doc(db(null), 'projets/jamais-envoye')));
  // et il ne revient pas tout seul : plus rien à lire
  await assertSucceeds(getDoc(doc(db('membre'), 'projets/p1')).then((s) => { if (s.exists()) throw new Error('le projet existe encore'); }));
});

test('projet sans recherche (barre du bas, 30 déc. 2026) : un titre seul est accepté, sans recherche ni verset ; le titre garde sa limite', async () => {
  const d = db('membre');
  const vide = { auteurUid: 'membre', titre: 'La prière', question: { type: 'libre', texte: '' }, recherches: [], retirees: [], refs: {}, autoActif: {}, articles: {}, depot: null, cree: 1, metaT: 1, mesCommentaires: '', commentairesT: 0, majLe: serverTimestamp() };
  await assertSucceeds(setDoc(doc(d, 'projets/vide'), vide));
  await assertSucceeds(getDoc(doc(d, 'projets/vide')));
  await assertFails(setDoc(doc(d, 'projets/long'), { ...vide, titre: 'x'.repeat(121) }));
});

// ---------- Lot A (29 déc. 2026) : type, résultat, origine ; projets archivés ----------
const archive = (uid = 'membre', extra = {}) => { const { majLe, ...p } = projet(uid); return { ...p, archiveLe: serverTimestamp(), ...extra }; };

test('lot A : un projet sans type reste valide ; type, résultat et origine acceptés ; type inconnu refusé', async () => {
  const d = db('membre');
  await assertSucceeds(setDoc(doc(d, 'projets/p1'), projet()));
  await assertSucceeds(setDoc(doc(d, 'projets/p2'), projet('membre', { type: 'mot', origine: 'p1', resultat: { genre: 'verset', id: 'v1' } })));
  await assertFails(setDoc(doc(d, 'projets/p3'), projet('membre', { type: 'poeme' })));
  await assertFails(setDoc(doc(d, 'projets/p4'), projet('membre', { resultat: { genre: 'verset', id: 'v1', copie: 'texte' } })));
});

test('lot A : archiver, lire, lister par date, remettre en actif : le titulaire seul', async () => {
  await semer('membre', 'p1');
  const d = db('membre');
  await assertSucceeds(runTransaction(d, async (tr) => { await tr.get(doc(d, 'projets/p1')); tr.set(doc(d, 'projetsArchives/p1'), archive()); tr.delete(doc(d, 'projets/p1')); }));
  await assertSucceeds(getDoc(doc(d, 'projetsArchives/p1')));
  await assertSucceeds(getDocs(query(collection(d, 'projetsArchives'), where('auteurUid', '==', 'membre'), orderBy('archiveLe', 'desc'), limit(20))));
  const autre = db('autre');
  await assertFails(getDoc(doc(autre, 'projetsArchives/p1')));
  await assertFails(deleteDoc(doc(autre, 'projetsArchives/p1')));
  await assertFails(setDoc(doc(autre, 'projetsArchives/p9'), archive()));
  await assertFails(getDocs(query(collection(autre, 'projetsArchives'), where('auteurUid', '==', 'membre'))));
  await assertFails(getDoc(doc(db(null), 'projetsArchives/p1')));
  await assertSucceeds(runTransaction(d, async (tr) => { await tr.get(doc(d, 'projetsArchives/p1')); tr.set(doc(d, 'projets/p1'), projet()); tr.delete(doc(d, 'projetsArchives/p1')); }));
});

test('lot A : archive sans date ou avec un type inconnu refusée ; la date d’archivage ne change pas', async () => {
  const d = db('membre');
  const { archiveLe, ...sansDate } = archive();
  await assertFails(setDoc(doc(d, 'projetsArchives/p1'), sansDate));
  await assertFails(setDoc(doc(d, 'projetsArchives/p1'), archive('membre', { type: 'poeme' })));
  await assertSucceeds(setDoc(doc(d, 'projetsArchives/p1'), archive()));
  await assertSucceeds(updateDoc(doc(d, 'projetsArchives/p1'), { titre: 'Ajout venu d’un autre appareil' }));
  // Date ancienne posée hors règles : deux écritures qui se suivent reçoivent parfois la même heure serveur (émulateur
  // sous Windows), et « remplacer par la même date » est accepté à bon droit (échec intermittent du 30 déc. 2026).
  await env.withSecurityRulesDisabled((c) => updateDoc(doc(c.firestore(), 'projetsArchives/p1'), { archiveLe: Timestamp.fromMillis(1000) }));
  await assertFails(updateDoc(doc(d, 'projetsArchives/p1'), { archiveLe: serverTimestamp() }));
  await assertFails(updateDoc(doc(d, 'projetsArchives/p1'), { archiveLe: Timestamp.fromMillis(2000) }));
  await assertSucceeds(updateDoc(doc(d, 'projetsArchives/p1'), { titre: 'La date n’a pas bougé', archiveLe: Timestamp.fromMillis(1000) }));
});

test('lot C : éléments joints et contenu acceptés ; format inconnu, script trop long ou champ en trop refusés', async () => {
  const d = db('membre');
  const elements = { 'note:n1': { g: 'note', r: 'n1', n: 'Ma note', d: false, e: true, t: 1, j: 1 } };
  const contenu = { format: 'audio', script: 'Bonjour', t: 1 };
  await assertSucceeds(setDoc(doc(d, 'projets/pc'), { ...projet(), type: 'contenu', elements, contenu }));
  await assertFails(setDoc(doc(d, 'projets/pc'), { ...projet(), contenu: { ...contenu, format: 'pdf' } }));
  await assertSucceeds(setDoc(doc(d, 'projets/pc'), { ...projet(), type: 'contenu', contenu: { ...contenu, format: 'carrousel' } }));
  await assertSucceeds(setDoc(doc(d, 'projets/pd'), projet('membre', { type: 'verset', resultat: { genre: 'interpretation', id: 'i1', t: 5 } })));
  await assertFails(setDoc(doc(d, 'projets/pe'), projet('membre', { resultat: { genre: 'interpretation', id: 'i1', t: 'hier' } })));
  await assertFails(setDoc(doc(d, 'projets/pc'), { ...projet(), contenu: { ...contenu, script: 'x'.repeat(5001) } }));
  await assertFails(setDoc(doc(d, 'projets/pc'), { ...projet(), contenu: { ...contenu, autre: 1 } }));
  await assertFails(setDoc(doc(d, 'projets/pc'), { ...projet(), elements: Object.fromEntries(Array.from({ length: 101 }, (_, i) => [`article:a${i}`, {}])) }));
});
