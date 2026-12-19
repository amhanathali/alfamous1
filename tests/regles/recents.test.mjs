// Règles des commandes récentes du menu ☰ (recents/{uid}, 19 déc. 2026) : npm run test:regles
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, deleteDoc, serverTimestamp, Timestamp, setLogLevel } from 'firebase/firestore';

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

const db = (uid) => (uid ? env.authenticatedContext(uid, { email_verified: true }) : env.unauthenticatedContext()).firestore();
const recents = (extra = {}) => ({ liste: [{ a: '#/notes', t: 1 }], majLe: serverTimestamp(), ...extra });

test('titulaire : écrit, lit, change et efface ses récents', async () => {
  const d = db('membre');
  await assertSucceeds(setDoc(doc(d, 'recents/membre'), recents()));
  await assertSucceeds(getDoc(doc(d, 'recents/membre')));
  await assertSucceeds(setDoc(doc(d, 'recents/membre'), recents({ liste: [] })));
  await assertSucceeds(deleteDoc(doc(d, 'recents/membre')));
});

test('personne d\'autre ne les lit ni ne les écrit, admin compris', async () => {
  await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'recents/membre'), { liste: [], majLe: Timestamp.now() }));
  const admin = env.authenticatedContext('admin', { email_verified: true, niveau: 3 }).firestore();
  for (const d of [db(null), db('autre'), admin]) {
    await assertFails(getDoc(doc(d, 'recents/membre')));
    await assertFails(setDoc(doc(d, 'recents/membre'), recents()));
    await assertFails(deleteDoc(doc(d, 'recents/membre')));
  }
});

test('forme refusée : plus de 20 entrées, liste absente, champ inconnu, date du client', async () => {
  const d = db('membre');
  const trop = Array.from({ length: 21 }, (_, i) => ({ a: `#/x${i}`, t: i }));
  for (const extra of [{ liste: trop }, { liste: 'x' }, { autre: 1 }, { majLe: Timestamp.now() }]) {
    await assertFails(setDoc(doc(d, 'recents/membre'), recents(extra)));
  }
});
