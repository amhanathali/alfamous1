// Règles des consignes de l'Atelier d'interprétation (docs/MODELE-DONNEES.md) : npm run test:regles
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, deleteDoc, writeBatch, serverTimestamp, Timestamp, setLogLevel } from 'firebase/firestore';

setLogLevel('silent');

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-alfamous1',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8085 },
  });
});
after(async () => { await env?.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); });

const ctx = (uid, niveau = 1, verifie = true) => (uid ? env.authenticatedContext(uid, { email_verified: verifie, niveau }) : env.unauthenticatedContext());
const db = (uid, niveau, verifie) => ctx(uid, niveau, verifie).firestore();
const consigne = (extra = {}) => ({ titre: 'Étudier', description: 'Un mot.', genre: 'tache', ordre: 1, actif: true, texte: 'TÂCHE : étudier', version: 1, majLe: serverTimestamp(), majPar: 'admin', ...extra });
const semer = (extra = {}) => env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'consignes/etudier'), { ...consigne(extra), majLe: Timestamp.now() }));

test('un membre connecté lit les consignes ; un visiteur ou un courriel non vérifié ne les lit pas', async () => {
  await semer();
  await assertSucceeds(getDoc(doc(db('m', 1), 'consignes/etudier')));
  await assertFails(getDoc(doc(db(null), 'consignes/etudier')));
  await assertFails(getDoc(doc(db('nv', 1, false), 'consignes/etudier')));
});

test('seul l\'admin crée une consigne (version 1, champs exacts)', async () => {
  for (const n of [1, 2]) await assertFails(setDoc(doc(db('m', n), 'consignes/etudier'), consigne({ majPar: 'm' })));
  await assertSucceeds(setDoc(doc(db('admin', 3), 'consignes/etudier'), consigne({ majPar: 'admin' })));
});

test('une consigne mal formée est refusée', async () => {
  const d = db('admin', 3);
  const m = { majPar: 'admin' };
  await assertFails(setDoc(doc(d, 'consignes/a'), consigne({ ...m, genre: 'autre' })));
  await assertFails(setDoc(doc(d, 'consignes/a'), consigne({ ...m, texte: 'x'.repeat(10001) })));
  await assertFails(setDoc(doc(d, 'consignes/a'), consigne({ ...m, texte: '' })));
  await assertFails(setDoc(doc(d, 'consignes/a'), consigne({ ...m, version: 2 })));
  await assertFails(setDoc(doc(d, 'consignes/a'), consigne({ ...m, majPar: 'quelquun' })));
  await assertFails(setDoc(doc(d, 'consignes/a'), consigne({ ...m, intrus: 1 })));
  await assertFails(setDoc(doc(d, 'consignes/Mauvais Id'), consigne(m)));
  await assertSucceeds(setDoc(doc(d, 'consignes/a'), consigne({ ...m, noteId: 'abc123' })));
});

test('modifier : version +1, ancien texte gardé dans versions/{n} dans le même lot, avec la raison', async () => {
  await semer({ majPar: 'admin' });
  const d = db('admin', 3);
  const lot = () => writeBatch(d);
  // sans l'ancienne version : refusé
  let b = lot(); b.set(doc(d, 'consignes/etudier'), consigne({ version: 2, texte: 'nouveau', majPar: 'admin' }));
  await assertFails(b.commit());
  // avec l'ancienne version, bonne raison : accepté
  b = lot();
  b.set(doc(d, 'consignes/etudier'), consigne({ version: 2, texte: 'nouveau', majPar: 'admin' }));
  b.set(doc(d, 'consignes/etudier/versions/1'), { texte: 'TÂCHE : étudier', le: serverTimestamp(), raison: 'Plus clair', par: 'admin' });
  await assertSucceeds(b.commit());
  // l'ancien texte doit être le vrai
  b = lot();
  b.set(doc(d, 'consignes/etudier'), consigne({ version: 3, texte: 'encore', majPar: 'admin' }));
  b.set(doc(d, 'consignes/etudier/versions/2'), { texte: 'FAUX', le: serverTimestamp(), raison: 'x', par: 'admin' });
  await assertFails(b.commit());
  // saut de version : refusé
  b = lot();
  b.set(doc(d, 'consignes/etudier'), consigne({ version: 5, texte: 'saut', majPar: 'admin' }));
  b.set(doc(d, 'consignes/etudier/versions/2'), { texte: 'nouveau', le: serverTimestamp(), raison: 'x', par: 'admin' });
  await assertFails(b.commit());
});

test('un membre ne modifie rien ; personne ne supprime ; les versions ne sont lisibles que de l\'admin', async () => {
  await semer({ majPar: 'admin' });
  await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'consignes/etudier/versions/1'), { texte: 'ancien', le: Timestamp.now(), raison: 'x', par: 'admin' }));
  const m = db('m', 2);
  const b = writeBatch(m);
  b.set(doc(m, 'consignes/etudier'), consigne({ version: 2, texte: 'pirate', majPar: 'm' }));
  b.set(doc(m, 'consignes/etudier/versions/1'), { texte: 'TÂCHE : étudier', le: serverTimestamp(), raison: 'x', par: 'm' });
  await assertFails(b.commit());
  await assertFails(deleteDoc(doc(db('admin', 3), 'consignes/etudier')));
  await assertFails(getDoc(doc(db('m', 2), 'consignes/etudier/versions/1')));
  await assertSucceeds(getDoc(doc(db('admin', 3), 'consignes/etudier/versions/1')));
});

test('hors de l\'Atelier : genre « texte » et un endroit connu, sinon refusé ; modification avec versions', async () => {
  const d = db('admin', 3);
  const m = { majPar: 'admin', genre: 'texte', endroit: 'note' };
  await assertFails(setDoc(doc(d, 'consignes/a'), consigne({ majPar: 'admin', genre: 'texte' })));
  await assertFails(setDoc(doc(d, 'consignes/a'), consigne({ ...m, genre: 'tache' })));
  await assertFails(setDoc(doc(d, 'consignes/a'), consigne({ ...m, endroit: 'atelier' })));
  await assertSucceeds(setDoc(doc(d, 'consignes/a'), consigne(m)));
  const b = writeBatch(d);
  b.set(doc(d, 'consignes/a'), consigne({ ...m, version: 2, texte: 'nouveau' }));
  b.set(doc(d, 'consignes/a/versions/1'), { texte: 'TÂCHE : étudier', le: serverTimestamp(), raison: 'Plus clair', par: 'admin' });
  await assertSucceeds(b.commit());
});

test('aucun changement sans version, même par l\'admin', async () => {
  await semer({ majPar: 'admin' });
  await assertFails(setDoc(doc(db('admin', 3), 'consignes/etudier'), { noteId: 'abc123' }, { merge: true }));
  await assertFails(setDoc(doc(db('admin', 3), 'consignes/etudier'), { actif: false }, { merge: true }));
});

test('5.8 : un texte de 10 000 caractères passe (la partie commune dépasse 8 000), 10 001 non', async () => {
  await assertSucceeds(setDoc(doc(db('admin', 3), 'consignes/etudier'), consigne({ texte: 'x'.repeat(10000) })));
  await env.clearFirestore();
  await assertFails(setDoc(doc(db('admin', 3), 'consignes/etudier'), consigne({ texte: 'x'.repeat(10001) })));
});
