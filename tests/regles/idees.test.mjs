// Page « Idées de projets » : lecture ouverte, écriture par l'admin avec version et journal ; le compteur n'est écrit par personne.
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, writeBatch, serverTimestamp } from 'firebase/firestore';

let env;
before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-alfamous1', firestore: { rules: readFileSync('firestore.rules', 'utf8') } }); });
after(async () => { await env.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); });

const db = (uid, niveau) => (uid ? env.authenticatedContext(uid, { email_verified: true, niveau }) : env.unauthenticatedContext()).firestore();
const fiche = (uid, version) => ({ intro: 'i', chapeau: 'c', ouverture: [], comment: [], rubriques: [{ n: 1, titre: 't' }], idees: {}, version, majLe: serverTimestamp(), majPar: uid });
function ecrire(uid, niveau, version) {
  const d = db(uid, niveau); const lot = writeBatch(d);
  lot.set(doc(d, 'ideesProjets/page'), fiche(uid, version));
  lot.set(doc(d, `ideesProjets/page/journal/${version}`), { genre: 'installation', cible: 'page', avant: {}, apres: {}, par: uid, le: serverTimestamp() });
  return lot.commit();
}

test('l’admin installe puis corrige ; les autres lisent sans écrire', async () => {
  await assertFails(ecrire('membre', 1, 1));
  await assertFails(ecrire('modo', 2, 1));
  await assertSucceeds(ecrire('admin', 3, 1));
  await assertSucceeds(ecrire('admin', 3, 2));
  await assertFails(ecrire('admin', 3, 4)); // version sautée
  await assertFails(setDoc(doc(db('admin', 3), 'ideesProjets/page'), fiche('admin', 3))); // sans journal
  await assertSucceeds(getDoc(doc(db(null), 'ideesProjets/page')));
  await assertFails(getDoc(doc(db('membre', 1), 'ideesProjets/page/journal/1')));
});

test('le compteur est lu par tous et écrit par personne depuis le site', async () => {
  await assertSucceeds(getDoc(doc(db(null), 'ideesProjets/compte')));
  for (const [uid, n] of [['membre', 1], ['admin', 3]]) await assertFails(setDoc(doc(db(uid, n), 'ideesProjets/compte'), { n: { O1: 99 } }));
});

test('un projet peut porter l’identifiant de son idée, pas autre chose', async () => {
  const projet = (idee) => ({ auteurUid: 'membre', titre: 't', question: { type: 'libre', texte: 'q' }, recherches: [], refs: {}, idee, majLe: serverTimestamp() });
  await assertSucceeds(setDoc(doc(db('membre', 1), 'projets/abcdefgh'), projet('A1-1')));
  await assertFails(setDoc(doc(db('membre', 1), 'projets/abcdefgi'), projet('n’importe quoi')));
});
