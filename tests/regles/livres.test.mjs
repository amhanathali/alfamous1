// Règles des livres de travail (Biblio › Livres, 12 déc. 2026) : privés, 3 par membre, origine figée ; remarques ancrées
// (maquette docs/maquettes/livres-remarques.html). npm run test:regles
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, collection, setDoc, updateDoc, deleteDoc, serverTimestamp, Timestamp, setLogLevel, writeBatch } from 'firebase/firestore';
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
  // Lot C des types de projet : le livre porte l'identifiant de son projet (texte court), rien d'autre.
  await assertSucceeds(setDoc(doc(db('membre'), 'livresTravail/membre_2'), { ...livre(), projet: 'abc123' }));
  await assertFails(setDoc(doc(db('membre'), 'livresTravail/membre_2'), { ...livre(), projet: 'x'.repeat(65) }));
  await assertFails(setDoc(doc(db('membre'), 'livresTravail/membre_2'), { ...livre(), projet: 3 }));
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

test('section coupée : l\'origine peut seulement raccourcir', async () => {
  await semer('livresTravail/membre_1', { ...livre(), creeLe: T0, modifieLe: T0 });
  await semer('livresTravail/membre_1/chapitres/c001', { ...chapitre('membre', { origine: '<p>Un</p><p>Deux</p>' }), modifieLe: T0 });
  const r = doc(db('membre'), 'livresTravail/membre_1/chapitres/c001');
  await assertFails(updateDoc(r, { origine: '<p>Un</p><p>Deux</p><p>Trois</p>', modifieLe: serverTimestamp() }));
  await assertSucceeds(updateDoc(r, { origine: '<p>Un</p>', travail: '<p>Un</p>', ordre: 1, modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(r, { origine: '<p>Deux</p>', modifieLe: serverTimestamp() })); // même longueur : refusé
});

test('texte d\'un autre auteur : sous-titre et oeuvre', async () => {
  const ok = livre('membre', { sousTitre: 'pour bien conduire sa raison', oeuvre: { auteur: 'René Descartes', edition: 'Hachette, 1856', domainePublic: true } });
  await assertSucceeds(setDoc(doc(db('membre'), 'livresTravail/membre_1'), ok));
  await assertSucceeds(setDoc(doc(db('membre'), 'livresTravail/membre_2'), livre('membre', { oeuvre: null })));
  await assertFails(setDoc(doc(db('membre'), 'livresTravail/membre_3'), livre('membre', { sousTitre: 'x'.repeat(301) })));
  await assertFails(setDoc(doc(db('membre'), 'livresTravail/membre_3'), livre('membre', { oeuvre: { auteur: 'X', edition: '', domainePublic: 'oui' } })));
  await assertFails(setDoc(doc(db('membre'), 'livresTravail/membre_3'), livre('membre', { oeuvre: { auteur: 'X', edition: '', domainePublic: true, public: true } })));
});

test('mots douteux : compteur du chapitre, mots gardés du livre', async () => {
  await semer('livresTravail/membre_1', { ...livre(), creeLe: T0, modifieLe: T0 });
  const r = doc(db('membre'), 'livresTravail/membre_1/chapitres/c001');
  await assertSucceeds(setDoc(r, chapitre('membre', { douteux: 4 })));
  await assertSucceeds(updateDoc(r, { douteux: 0, modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(r, { douteux: -1, modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(r, { douteux: 'trois', modifieLe: serverTimestamp() }));
  // Pages retrouvées d'un livre importé avant que le PDF soit gardé : liste à côté de l'Origine (qui reste figée).
  await assertSucceeds(updateDoc(r, { sources: ['14|0.1,0.2,0.9,0.5', ''], modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(r, { sources: Array(3001).fill('1'), modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(r, { sources: '14', modifieLe: serverTimestamp() }));
  const l = doc(db('membre'), 'livresTravail/membre_1');
  await assertSucceeds(updateDoc(l, { motsGardes: ['chokr', 'kofr'], modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(l, { motsGardes: Array(3001).fill('m'), modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(l, { motsGardes: 'chokr', modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(doc(db('autre'), 'livresTravail/membre_1'), { motsGardes: ['x'], modifieLe: serverTimestamp() }));
});

test('hors texte et fiche de publication', async () => {
  await semer('livresTravail/membre_1', { ...livre(), creeLe: T0, modifieLe: T0 });
  const r = doc(db('membre'), 'livresTravail/membre_1/chapitres/c001');
  await assertSucceeds(setDoc(r, chapitre('membre', { type: 'horstexte', titre: 'Mots clés' })));
  await assertSucceeds(updateDoc(r, { type: 'chapitre', modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(r, { type: 'couverture', modifieLe: serverTimestamp() }));
  const l = doc(db('membre'), 'livresTravail/membre_1');
  const fiche = { motsCles: ['Dieu', 'raison'], presentation: 'Un livre.', categories: ['Religion', '', ''], isbn: { broche: '978-2-00', relie: '', numerique: '' }, limites: { cases: 7, caracteres: 50, presentation: 4000, categories: 3 } };
  await assertSucceeds(updateDoc(l, { fiche, modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(l, { fiche: { ...fiche, prix: 10 }, modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(l, { fiche: { ...fiche, presentation: 'x'.repeat(10001) }, modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(l, { fiche: { ...fiche, motsCles: Array(21).fill('m') }, modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(l, { fiche: { ...fiche, isbn: { broche: '9'.repeat(31) } }, modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(l, { fiche: { ...fiche, isbn: { audio: '1' } }, modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(doc(db('autre'), 'livresTravail/membre_1'), { fiche, modifieLe: serverTimestamp() }));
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
  // PDF gardé pour la page source : application/pdf seulement, privé.
  const pdf = new Uint8Array([37, 80, 68, 70]);
  await assertSucceeds(uploadBytes(ref(st('membre'), 'livres/membre/membre_1/source.pdf'), pdf, { contentType: 'application/pdf' }));
  await assertFails(uploadBytes(ref(st('membre'), 'livres/membre/membre_1/source.pdf'), pdf, { contentType: 'text/html' }));
  await assertFails(uploadBytes(ref(st('autre'), 'livres/membre/membre_1/source.pdf'), pdf, { contentType: 'application/pdf' }));
  await assertSucceeds(getBytes(ref(st('membre'), 'livres/membre/membre_1/source.pdf')));
  await assertFails(getBytes(ref(st('autre'), 'livres/membre/membre_1/source.pdf')));
});

test('livre : PDF gardé (chemin dans son dossier, taille, pages)', async () => {
  const pdf = { chemin: 'livres/membre/membre_1/source.pdf', taille: 2900000, pages: 120 };
  await assertSucceeds(setDoc(doc(db('membre'), 'livresTravail/membre_1'), livre('membre', { pdf })));
  await assertFails(setDoc(doc(db('membre'), 'livresTravail/membre_2'), livre('membre', { pdf: { ...pdf, chemin: 'livres/autre/autre_1/source.pdf' } })));
  await assertFails(setDoc(doc(db('membre'), 'livresTravail/membre_2'), livre('membre', { pdf: { ...pdf, url: 'x' } })));
  await assertFails(setDoc(doc(db('membre'), 'livresTravail/membre_2'), livre('membre', { pdf: { ...pdf, pages: 'cent' } })));
});

const remarque = (extra = {}) => ({
  uid: 'membre', numero: 1, ancre: { citation: 'Texte', avant: '', apres: '', bloc: 0 }, texte: 'Trop vague ?', par: 'membre',
  nom: 'Membre Essai', statut: 'ouverte', reponses: [], resoluLe: null, creeLe: serverTimestamp(), modifieLe: serverTimestamp(), ...extra,
});

test('remarques : créées, répondues, résolues par l\'auteur seul ; compteurs du chapitre et du livre', async () => {
  await semer('livresTravail/membre_1', { ...livre(), creeLe: T0, modifieLe: T0 });
  await semer('livresTravail/membre_1/chapitres/c001', { ...chapitre(), modifieLe: T0 });
  const base = 'livresTravail/membre_1/chapitres/c001/remarques';
  // En une fois, comme l'application : remarque + compteurs.
  const d = db('membre');
  const lot = writeBatch(d);
  lot.set(doc(d, `${base}/r1`), remarque());
  lot.update(doc(d, 'livresTravail/membre_1/chapitres/c001'), { remarquesOuvertes: 1, remarquesN: 1, modifieLe: serverTimestamp() });
  lot.update(doc(d, 'livresTravail/membre_1'), { remarquesOuvertes: 1, modifieLe: serverTimestamp() });
  await assertSucceeds(lot.commit());
  const r = doc(d, `${base}/r1`);
  await assertSucceeds(updateDoc(r, { reponses: [{ par: 'claude', nom: 'Claude', via: 'Dossier pour IA', texte: 'Préciser.', quand: Timestamp.now() }], modifieLe: serverTimestamp() }));
  await assertSucceeds(updateDoc(r, { statut: 'resolue', resoluLe: Timestamp.now(), modifieLe: serverTimestamp() }));
  await assertSucceeds(getDocs(collection(d, base)));
  // Ni un autre membre ni un admin.
  await assertFails(getDoc(doc(db('autre'), `${base}/r1`)));
  await assertFails(getDoc(doc(db('admin'), `${base}/r1`)));
  await assertFails(setDoc(doc(db('autre'), `${base}/r2`), remarque({ uid: 'autre' })));
  await assertFails(updateDoc(doc(db('admin'), `${base}/r1`), { texte: 'x', modifieLe: serverTimestamp() }));
  await assertSucceeds(deleteDoc(r));
});

test('remarques : champs contrôlés, numéro et date de création figés', async () => {
  const base = 'livresTravail/membre_1/chapitres/c001/remarques';
  const r = doc(db('membre'), `${base}/r1`);
  await assertFails(setDoc(r, remarque({ texte: '' })));
  await assertFails(setDoc(r, remarque({ texte: 'x'.repeat(4001) })));
  await assertFails(setDoc(r, remarque({ ancre: { citation: '', avant: '', apres: '', bloc: 0 } })));
  await assertFails(setDoc(r, remarque({ ancre: { citation: 'a', avant: 'x'.repeat(41), apres: '', bloc: 0 } })));
  await assertFails(setDoc(r, remarque({ statut: 'publiee' })));
  await assertFails(setDoc(r, remarque({ par: 'admin' })));
  await assertFails(setDoc(r, remarque({ numero: 0 })));
  await assertFails(setDoc(r, remarque({ public: true })));
  await assertFails(setDoc(r, remarque({ type: 'autre' })));
  await assertSucceeds(setDoc(doc(db('membre'), `${base}/rc`), remarque({ par: 'claude', nom: 'Claude', type: 'question' })));
  await assertSucceeds(setDoc(r, remarque({ par: 'word', nom: 'Relecteur', dateOrigine: Date.UTC(2026, 11, 1) })));
  await assertFails(updateDoc(r, { numero: 2, modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(r, { creeLe: T0, modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(r, { texte: 'sans date' }));
  // Compteurs : entiers positifs seulement.
  await semer('livresTravail/membre_1', { ...livre(), creeLe: T0, modifieLe: T0 });
  await semer('livresTravail/membre_1/chapitres/c001', { ...chapitre(), modifieLe: T0 });
  await assertFails(updateDoc(doc(db('membre'), 'livresTravail/membre_1/chapitres/c001'), { remarquesOuvertes: -1, modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(doc(db('membre'), 'livresTravail/membre_1'), { remarquesOuvertes: 'trois', modifieLe: serverTimestamp() }));
});

test('section coupée avec remarques : une seule écriture (remarque déplacée avec sa date de création)', async () => {
  await semer('livresTravail/membre_1', { ...livre(), creeLe: T0, modifieLe: T0 });
  await semer('livresTravail/membre_1/chapitres/c001', { ...chapitre('membre', { origine: '<p>Un</p><p>Deux</p>', travail: '<p>Un</p><p>Deux</p>', remarquesN: 1, remarquesOuvertes: 1 }), modifieLe: T0 });
  await semer('livresTravail/membre_1/chapitres/c001/remarques/r1', { ...remarque(), creeLe: T0, modifieLe: T0 });
  const d = db('membre');
  const lot = writeBatch(d);
  lot.set(doc(d, 'livresTravail/membre_1/chapitres/c002'), chapitre('membre', { ordre: 0, titre: 'Avertissement', titreOrigine: 'Avertissement', type: 'liminaire', origine: '<p>Un</p>', travail: '<p>Un</p>', remarquesN: 1, remarquesOuvertes: 1 }));
  lot.update(doc(d, 'livresTravail/membre_1/chapitres/c001'), { ordre: 1, origine: '<p>Deux</p>', travail: '<p>Deux</p>', remarquesOuvertes: 0, modifieLe: serverTimestamp() });
  lot.set(doc(d, 'livresTravail/membre_1/chapitres/c002/remarques/r9'), { ...remarque(), creeLe: T0, modifieLe: serverTimestamp() });
  lot.delete(doc(d, 'livresTravail/membre_1/chapitres/c001/remarques/r1'));
  lot.update(doc(d, 'livresTravail/membre_1'), { nbChapitres: 2, modifieLe: serverTimestamp() });
  await assertSucceeds(lot.commit());
  // Date de création dans le futur : refusée.
  await assertFails(setDoc(doc(d, 'livresTravail/membre_1/chapitres/c002/remarques/r10'), { ...remarque(), creeLe: Timestamp.fromDate(new Date(Date.now() + 864e5)) }));
  // Écriture refusée (ici : titre vide) : rien n'est écrit, la section d'origine garde son texte.
  const l2 = writeBatch(d);
  l2.update(doc(d, 'livresTravail/membre_1/chapitres/c001'), { origine: '', travail: '', modifieLe: serverTimestamp() });
  l2.set(doc(d, 'livresTravail/membre_1/chapitres/c003'), chapitre('membre', { titre: '' }));
  await assertFails(l2.commit());
  let reste = null;
  await env.withSecurityRulesDisabled(async (c) => { reste = (await getDoc(doc(c.firestore(), 'livresTravail/membre_1/chapitres/c001'))).data(); });
  if (reste?.travail !== '<p>Deux</p>') throw new Error('écriture partielle');
});

test('section sans Origine : elle en reçoit une une fois, reprise d\'une autre section', async () => {
  await semer('livresTravail/membre_1/chapitres/c001', { ...chapitre('membre', { origine: '<p>Intro</p><p>Avertissement</p>' }), modifieLe: T0 });
  await semer('livresTravail/membre_1/chapitres/c002', { ...chapitre('membre', { ordre: 1, titre: 'Avertissement', titreOrigine: '', origine: '', travail: '<p>Avertissement</p>' }), modifieLe: T0 });
  const d = db('membre');
  const lot = writeBatch(d);
  lot.update(doc(d, 'livresTravail/membre_1/chapitres/c002'), { origine: '<p>Avertissement</p>', sources: [''], modifieLe: serverTimestamp() });
  lot.update(doc(d, 'livresTravail/membre_1/chapitres/c001'), { origine: '<p>Intro</p>', sources: [''], modifieLe: serverTimestamp() });
  await assertSucceeds(lot.commit());
  // Ensuite, elle est figée comme les autres (seulement raccourcir).
  await assertFails(updateDoc(doc(d, 'livresTravail/membre_1/chapitres/c002'), { origine: '<p>Avertissement long</p>', modifieLe: serverTimestamp() }));
});
