// Règles des livres de travail (Biblio › Livres, 12 déc. 2026) : privés, 3 par membre, origine figée. npm run test:regles
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, collection, setDoc, updateDoc, deleteDoc, serverTimestamp, Timestamp, setLogLevel } from 'firebase/firestore';
import { ref, uploadBytes, getBytes } from 'firebase/storage';

setLogLevel('silent');

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-alfamous1',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8085 },
    storage: { rules: readFileSync('storage.rules', 'utf8'), host: '127.0.0.1', port: 9199 },
  });
});
after(async () => { await env?.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); await env.clearStorage(); });

const PROFILS = {
  membre: { uid: 'membre', nom: 'Membre Essai', email_verified: true },
  autre: { uid: 'autre', nom: 'Autre Membre', email_verified: true },
  nonVerifie: { uid: 'nv', nom: 'Non Vérifié', email_verified: false },
  admin: { uid: 'admin', nom: 'Admin Essai', email_verified: true, niveau: 3 },
};
const ctx = (p) => { if (!p) return env.unauthenticatedContext(); const { uid, ...j } = PROFILS[p]; return env.authenticatedContext(uid, j); };
const db = (p) => ctx(p).firestore();
const st = (p) => ctx(p).storage();
const T0 = Timestamp.fromDate(new Date('2026-11-01T12:00:00Z'));
const semer = (chemin, data) => env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), chemin), data));

const livre = (uid = 'membre', extra = {}) => ({
  uid, titre: 'Comment savoir Dieu', lieCoran: true, regles: '', niveau: 2, nbChapitres: 1,
  source: { chemin: `livres/${uid}/${uid}_1/source.docx`, nom: 'livre.docx', taille: 1000 },
  creeLe: serverTimestamp(), modifieLe: serverTimestamp(), ...extra,
});
const chapitre = (uid = 'membre', extra = {}) => ({
  uid, ordre: 0, titre: 'Introduction', titreOrigine: 'Introduction', type: 'chapitre', partie: null,
  origine: '<p>Texte</p>', travail: '<p>Texte</p>', statut: 'brut', mots: 1, modifieLe: serverTimestamp(), ...extra,
});

test('créer son livre : identifiant <uid>_1 à _3 seulement', async () => {
  await assertSucceeds(setDoc(doc(db('membre'), 'livresTravail/membre_1'), livre()));
  await assertSucceeds(setDoc(doc(db('membre'), 'livresTravail/membre_3'), livre()));
  await assertFails(setDoc(doc(db('membre'), 'livresTravail/membre_4'), livre()));
  await assertFails(setDoc(doc(db('membre'), 'livresTravail/autre_1'), livre()));
  await assertFails(setDoc(doc(db('membre'), 'livresTravail/x'), livre()));
});

test('courriel non vérifié ou visiteur : refusé', async () => {
  await assertFails(setDoc(doc(db('nonVerifie'), 'livresTravail/nv_1'), livre('nv')));
  await assertFails(setDoc(doc(db(), 'livresTravail/membre_1'), livre()));
});

test('champs contrôlés', async () => {
  await assertFails(setDoc(doc(db('membre'), 'livresTravail/membre_1'), livre('membre', { titre: '' })));
  await assertFails(setDoc(doc(db('membre'), 'livresTravail/membre_1'), livre('membre', { niveau: 3 })));
  await assertFails(setDoc(doc(db('membre'), 'livresTravail/membre_1'), livre('membre', { public: true })));
  await assertFails(setDoc(doc(db('membre'), 'livresTravail/membre_1'), livre('autre')));
});

test('privé : ni un autre membre ni un admin ne lisent', async () => {
  await semer('livresTravail/membre_1', { ...livre(), creeLe: T0, modifieLe: T0 });
  await semer('livresTravail/membre_1/chapitres/c001', { ...chapitre(), modifieLe: T0 });
  await assertSucceeds(getDoc(doc(db('membre'), 'livresTravail/membre_1')));
  await assertSucceeds(getDocs(collection(db('membre'), 'livresTravail/membre_1/chapitres')));
  await assertSucceeds(getDoc(doc(db('membre'), 'livresTravail/membre_2'))); // absent : lisible (vide), pour trouver une place libre
  await assertFails(getDoc(doc(db('autre'), 'livresTravail/membre_1')));
  await assertFails(getDoc(doc(db('admin'), 'livresTravail/membre_1')));
  await assertFails(getDocs(collection(db('admin'), 'livresTravail/membre_1/chapitres')));
});

test('chapitres : création, travail modifiable, origine figée', async () => {
  await semer('livresTravail/membre_1', { ...livre(), creeLe: T0, modifieLe: T0 });
  const r = doc(db('membre'), 'livresTravail/membre_1/chapitres/c001');
  await assertSucceeds(setDoc(r, chapitre()));
  await assertFails(setDoc(doc(db('membre'), 'livresTravail/membre_1/chapitres/x1'), chapitre()));
  await assertSucceeds(updateDoc(r, { travail: '<p>Texte revu</p>', statut: 'revision', modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(r, { origine: '<p>Autre</p>', modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(r, { titreOrigine: 'Autre', modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(r, { statut: 'publie', modifieLe: serverTimestamp() }));
  await assertFails(setDoc(doc(db('autre'), 'livresTravail/membre_1/chapitres/c002'), chapitre('autre')));
  await assertSucceeds(deleteDoc(r));
});

test('historique des versions : créé et lu par l\'auteur seul, jamais modifié', async () => {
  const chemin = 'livresTravail/membre_1/chapitres/c001/versions/v1';
  await assertSucceeds(setDoc(doc(db('membre'), chemin), { travail: '<p>a</p>', mots: 1, quand: serverTimestamp() }));
  await assertFails(updateDoc(doc(db('membre'), chemin), { travail: '<p>b</p>' }));
  await assertFails(getDoc(doc(db('autre'), chemin)));
  await assertSucceeds(getDoc(doc(db('membre'), chemin)));
});

test('Storage : fichier d\'origine et images, privés', async () => {
  const docx = new Uint8Array([80, 75, 3, 4]);
  await assertSucceeds(uploadBytes(ref(st('membre'), 'livres/membre/membre_1/source.docx'), docx, { contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
  await assertFails(uploadBytes(ref(st('membre'), 'livres/membre/membre_4/source.docx'), docx));
  await assertFails(uploadBytes(ref(st('autre'), 'livres/membre/membre_1/source.docx'), docx));
  await assertFails(uploadBytes(ref(st('membre'), 'livres/membre/membre_1/autre.docx'), docx));
  await assertSucceeds(getBytes(ref(st('membre'), 'livres/membre/membre_1/source.docx')));
  await assertFails(getBytes(ref(st('autre'), 'livres/membre/membre_1/source.docx')));
  await assertFails(getBytes(ref(st('admin'), 'livres/membre/membre_1/source.docx')));
  await assertSucceeds(uploadBytes(ref(st('membre'), 'livres/membre/membre_1/images/i1.png'), new Uint8Array([1]), { contentType: 'image/png' }));
  await assertFails(uploadBytes(ref(st('membre'), 'livres/membre/membre_1/images/i1.svg'), new Uint8Array([1]), { contentType: 'image/svg+xml' }));
});
