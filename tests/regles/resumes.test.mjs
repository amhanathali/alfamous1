// Règles des documents résumés (resumes/annuaire) : npm run test:regles
import { test, before, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, setLogLevel } from 'firebase/firestore';

setLogLevel('silent');

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-alfamous1',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8085 },
  });
});
after(async () => { await env?.cleanup(); });

test('annuaire : lisible de tous, écrit par le serveur seulement ; rien d\'autre sous resumes', async () => {
  const visiteur = env.unauthenticatedContext().firestore();
  const admin = env.authenticatedContext('a', { email_verified: true, niveau: 3 }).firestore();
  await assertSucceeds(getDoc(doc(visiteur, 'resumes/annuaire')));
  await assertFails(setDoc(doc(admin, 'resumes/annuaire'), { noms: {} }));
  await assertFails(getDoc(doc(visiteur, 'resumes/autre')));
});
