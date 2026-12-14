// Règles des préférences d'affichage d'un compte (lot J, étape 2 : translittération « Aa ») : npm run test:regles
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
const pref = (extra = {}) => ({ translitMasquee: true, majLe: serverTimestamp(), ...extra });

test('titulaire : écrit, lit, change et efface ses préférences', async () => {
  const d = db('membre');
  await assertSucceeds(setDoc(doc(d, 'preferences/membre'), pref()));
  await assertSucceeds(getDoc(doc(d, 'preferences/membre')));
  await assertSucceeds(setDoc(doc(d, 'preferences/membre'), pref({ translitMasquee: false })));
  await assertSucceeds(deleteDoc(doc(d, 'preferences/membre')));
});

test('personne d\'autre ne les lit ni ne les écrit, admin compris', async () => {
  await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'preferences/membre'), { translitMasquee: true, majLe: Timestamp.now() }));
  const admin = env.authenticatedContext('admin', { email_verified: true, niveau: 3 }).firestore();
  for (const d of [db(null), db('autre'), admin]) {
    await assertFails(getDoc(doc(d, 'preferences/membre')));
    await assertFails(setDoc(doc(d, 'preferences/membre'), pref()));
    await assertFails(deleteDoc(doc(d, 'preferences/membre')));
  }
});

test('forme refusée : valeur non booléenne, champ inconnu, date du client', async () => {
  const d = db('membre');
  for (const extra of [{ translitMasquee: 'oui' }, { autre: 1 }, { majLe: Timestamp.now() }]) {
    await assertFails(setDoc(doc(d, 'preferences/membre'), pref(extra)));
  }
});
