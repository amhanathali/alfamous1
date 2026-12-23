// Règles de Biblio (docs/MODELE-DONNEES.md, docs/DROITS.md) : npm run test:regles
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { lotAvecLimite } from './limite.mjs';
import {
  doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp, Timestamp, setLogLevel,
  collection, query, where,
} from 'firebase/firestore';

import { ref, uploadString, getBytes } from 'firebase/storage';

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
beforeEach(async () => { await env.clearFirestore(); });

const PROFILS = {
  membre: { uid: 'membre', name: 'Membre Essai', nom: 'Membre Essai', email_verified: true },
  autre: { uid: 'autre', name: 'Autre Membre', nom: 'Autre Membre', email_verified: true },
  nonVerifie: { uid: 'nv', name: 'Non Vérifié', nom: 'Non Vérifié', email_verified: false },
  modo: { uid: 'modo', name: 'Modo Essai', nom: 'Modo Essai', email_verified: true, niveau: 2 },
  admin: { uid: 'admin', name: 'Admin Essai', nom: 'Admin Essai', email_verified: true, niveau: 3 },
};
const db = (p) => {
  if (!p) return env.unauthenticatedContext().firestore();
  const { uid, ...jeton } = PROFILS[p];
  return env.authenticatedContext(uid, jeton).firestore();
};
const semer = (chemin, data) => env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), chemin), data));

const T0 = Timestamp.fromDate(new Date('2026-11-01T12:00:00Z'));
const CONTENU = {
  titre: 'La patience dans le Coran', type: 'livre', auteurs: 'A. Auteur', langue: 'fr', annee: '2019',
  url: 'https://archive.org/details/essai', resume: 'r'.repeat(300), utilite: '', liens: ['2:153', 'r:صبر'],
};
const nouvelle = (p, extra = {}) => ({
  ...CONTENU, gratuit: true, statut: 'proposee', motifRefus: '', proposeParUid: PROFILS[p].uid, proposeParNom: PROFILS[p].name,
  valideParNom: '', valideLe: null, creeLe: serverTimestamp(), modifieLe: null, nbVersions: 1, ...extra,
});
const proposer = (p, id, data) => {
  const d = db(p);
  return lotAvecLimite(d, PROFILS[p].uid, (b) => b.set(doc(d, `biblio/${id}`), data));
};
// Fiche existante proposée par « membre ».
async function existante(id = 'b1', extra = {}) {
  const data = { ...nouvelle('membre'), creeLe: T0, ...extra };
  await semer(`biblio/${id}`, data);
  return data;
}
function modifier(p, id, avant, changements) {
  const d = db(p);
  const b = writeBatch(d);
  const ancien = Object.fromEntries(Object.keys(CONTENU).map((k) => [k, avant[k]]));
  b.set(doc(d, `biblio/${id}/versions/${avant.nbVersions}`), { ...ancien, le: avant.modifieLe ?? avant.creeLe });
  b.update(doc(d, `biblio/${id}`), { ...changements, modifieLe: serverTimestamp(), nbVersions: avant.nbVersions + 1 });
  return b.commit();
}
const decider = (p, id, statut, motifRefus = '') => updateDoc(doc(db(p), `biblio/${id}`),
  { statut, motifRefus, valideParNom: PROFILS[p].name, valideLe: serverTimestamp() });

// ---------- Lecture ----------
// Depuis le 13 déc. 2026 (contributions des membres) : une proposition en attente est lue par les membres connectés.
test('fiche publiée lue par tous ; proposée lue par les membres connectés, pas par les visiteurs', async () => {
  await existante('pub', { statut: 'publiee' });
  await existante('prop');
  for (const p of [null, 'autre', 'membre']) await assertSucceeds(getDoc(doc(db(p), 'biblio/pub')));
  for (const p of ['membre', 'autre', 'modo', 'admin']) await assertSucceeds(getDoc(doc(db(p), 'biblio/prop')));
  await assertFails(getDoc(doc(db(null), 'biblio/prop')));
});

test('requêtes : publiées pour tous, les siennes pour un membre, tout pour un modérateur', async () => {
  await existante('pub', { statut: 'publiee' });
  await existante('prop');
  await assertSucceeds(getDocs(query(collection(db(null), 'biblio'), where('statut', '==', 'publiee'))));
  await assertSucceeds(getDocs(query(collection(db('membre'), 'biblio'), where('proposeParUid', '==', 'membre'))));
  await assertSucceeds(getDocs(query(collection(db('modo'), 'biblio'), where('statut', '==', 'proposee'))));
  await assertSucceeds(getDocs(query(collection(db('autre'), 'biblio'), where('statut', '==', 'proposee'))));
  await assertFails(getDocs(query(collection(db(null), 'biblio'), where('statut', '==', 'proposee'))));
  await assertFails(getDocs(collection(db(null), 'biblio')));
});

// ---------- Proposer ----------
test('un membre vérifié propose (statut proposée, limite de fréquence) ; visiteur et non vérifié refusés', async () => {
  await assertSucceeds(proposer('membre', 'n1', nouvelle('membre')));
  await assertFails(setDoc(doc(db(null), 'biblio/n2'), nouvelle('membre')));
  await assertFails(proposer('nonVerifie', 'n3', nouvelle('nonVerifie')));
  // Sans la limite de fréquence dans le même lot
  await assertFails(setDoc(doc(db('membre'), 'biblio/n4'), nouvelle('membre')));
});

test('proposition invalide refusée : publiée d\'office, résumé court, http, gratuit non attesté, autre nom, type inconnu', async () => {
  const cas = [
    { statut: 'publiee' }, { resume: 'trop court' }, { url: 'http://archive.org/x' }, { gratuit: false },
    { proposeParNom: 'Quelqu\'un' }, { proposeParUid: 'autre' }, { type: 'film' }, { langue: 'de' },
    { liens: Array.from({ length: 21 }, (_, i) => `1:${i + 1}`) }, { valideParNom: 'Moi' }, { champ: 'en trop' },
  ];
  for (const [i, extra] of cas.entries()) await assertFails(proposer('membre', `x${i}`, nouvelle('membre', extra)));
});

test('résumé d\'une fiche proposée : 199 caractères refusés, 200 acceptés (seuil de 200 caractères)', async () => {
  const avant = await existante('s1');
  await assertFails(modifier('membre', 's1', avant, { resume: 'r'.repeat(199) }));
  await assertSucceeds(modifier('membre', 's1', avant, { resume: 'r'.repeat(200) }));
});

test('un membre propose un fichier (sans lien) : publiable par un modérateur ; fichier dans son dossier seulement', async () => {
  const f = (uid, id) => ({ chemin: `biblio/${uid}/${id}/a.pdf`, nom: 'a.pdf', type: 'application/pdf', taille: 10 });
  const uid = PROFILS.membre.uid;
  await assertSucceeds(proposer('membre', 'f1', nouvelle('membre', { url: '', resume: 'r'.repeat(200), fichier: f(uid, 'f1') })), 'proposition avec fichier');
  await assertFails(proposer('membre', 'f2', nouvelle('membre', { url: '', resume: 'r'.repeat(200), fichier: f('modo', 'f2') })), 'fichier d\'un autre');
  await assertFails(proposer('membre', 'f3', nouvelle('membre', { url: '', resume: 'r'.repeat(200), fichier: null })), 'ni lien ni fichier');
  await assertFails(proposer('membre', 'f4', nouvelle('membre', { url: '', resume: 'r'.repeat(199), fichier: f(uid, 'f4') })), 'résumé de 199 caractères');
  await assertSucceeds(proposer('membre', 'f5', nouvelle('membre', { url: '', statut: 'privee', resume: '', fichier: f(uid, 'f5') })), 'privée sans résumé');
  await assertSucceeds(decider('modo', 'f1', 'publiee'), 'le modérateur publie');
  await assertFails(decider('membre', 'f5', 'publiee'), 'le membre ne publie pas');
});

test('lien du fichier : écrit seulement à la publication, et seulement celui du fichier de la fiche', async () => {
  const f = { chemin: `biblio/${PROFILS.membre.uid}/l1/a.pdf`, nom: 'a.pdf', type: 'application/pdf', taille: 10 };
  await assertSucceeds(proposer('membre', 'l1', nouvelle('membre', { url: '', resume: 'r'.repeat(200), fichier: f })));
  const lien = (chemin) => `https://firebasestorage.googleapis.com/v0/b/demo-alfamous1.appspot.com/o/${encodeURIComponent(chemin)}?alt=media`;
  const publier = (url) => updateDoc(doc(db('modo'), 'biblio/l1'), {
    statut: 'publiee', motifRefus: '', valideParNom: PROFILS.modo.name, valideLe: serverTimestamp(), url,
  });
  await assertFails(publier('https://exemple.org/x'), 'autre lien');
  await assertFails(publier(lien('biblio/admin/l1/a.pdf')), 'fichier d\'un autre dossier');
  await assertSucceeds(publier(lien(f.chemin)), 'lien du fichier de la fiche, à la publication');
});

// ---------- Modifier ----------
test('la personne qui propose modifie sa fiche proposée ou refusée (redevient proposée), avec historique', async () => {
  const avant = await existante('b1');
  await assertSucceeds(modifier('membre', 'b1', avant, { titre: 'Nouveau titre' }));
  const refusee = await existante('b2', { statut: 'refusee', motifRefus: 'Résumé insuffisant' });
  await assertSucceeds(modifier('membre', 'b2', refusee, { resume: 's'.repeat(400), statut: 'proposee', motifRefus: '' }));
});

test('la personne qui propose ne modifie plus une fiche publiée ; un autre membre jamais ; sans historique refusé', async () => {
  const pub = await existante('b1', { statut: 'publiee' });
  await assertFails(modifier('membre', 'b1', pub, { titre: 'Changé' }));
  const prop = await existante('b2');
  await assertFails(modifier('autre', 'b2', prop, { titre: 'Changé' }));
  await assertFails(updateDoc(doc(db('membre'), 'biblio/b2'), { titre: 'Changé', modifieLe: serverTimestamp(), nbVersions: 2 }));
  // Se publier soi-même en modifiant
  await assertFails(modifier('membre', 'b2', prop, { titre: 'Changé', statut: 'publiee' }));
});

test('un modérateur modifie toute fiche (contenu seulement), avec historique', async () => {
  const pub = await existante('b1', { statut: 'publiee' });
  await assertSucceeds(modifier('modo', 'b1', pub, { resume: 'm'.repeat(350) }));
  const prop = await existante('b2');
  await assertFails(modifier('modo', 'b2', prop, { titre: 'X', proposeParNom: 'Modo Essai' }));
});

// ---------- Décisions ----------
test('un modérateur publie, refuse avec motif, masque, republie', async () => {
  await existante('b1');
  await assertSucceeds(decider('modo', 'b1', 'publiee'));
  await assertSucceeds(decider('modo', 'b1', 'masquee', 'Lien vers une copie non autorisée'));
  await assertSucceeds(decider('admin', 'b1', 'publiee'));
  await existante('b2');
  await assertSucceeds(decider('modo', 'b2', 'refusee', 'Résumé insuffisant'));
});

test('décisions refusées : membre, refus sans motif, masquer une proposée, autre nom de modérateur', async () => {
  await existante('b1');
  await assertFails(decider('autre', 'b1', 'publiee'), 'un autre membre');
  await assertFails(decider('modo', 'b1', 'refusee', ''));
  await assertFails(decider('modo', 'b1', 'masquee'));
  await assertFails(updateDoc(doc(db('modo'), 'biblio/b1'), { statut: 'publiee', motifRefus: '', valideParNom: 'Admin Essai', valideLe: serverTimestamp() }));
  await existante('b2', { statut: 'refusee', motifRefus: 'x' });
  await assertFails(decider('modo', 'b2', 'publiee'));
});

// ---------- Historique ----------
test('historique : lu comme la fiche ; version fabriquée refusée', async () => {
  const avant = await existante('b1', { statut: 'publiee' });
  await assertSucceeds(modifier('modo', 'b1', avant, { titre: 'Nouveau' }));
  await assertSucceeds(getDoc(doc(db(null), 'biblio/b1/versions/1')));
  await existante('b2');
  const d = db('membre');
  const b = writeBatch(d);
  b.set(doc(d, 'biblio/b2/versions/1'), { ...CONTENU, titre: 'Inventé', le: T0 });
  b.update(doc(d, 'biblio/b2'), { titre: 'Autre', modifieLe: serverTimestamp(), nbVersions: 2 });
  await assertFails(b.commit());
  await assertFails(getDoc(doc(db('autre'), 'biblio/b2/versions/1')));
});

// ---------- Signalements ----------
test('lien mort : un membre signale une fiche publiée ; les modérateurs lisent et effacent', async () => {
  await existante('b1', { statut: 'publiee' });
  const d = db('autre');
  await assertSucceeds(lotAvecLimite(d, 'autre', (b) => b.set(doc(d, 'biblio/b1/signalements/autre'), { nom: 'Autre Membre', le: serverTimestamp() })));
  await assertSucceeds(getDocs(collection(db('modo'), 'biblio/b1/signalements')));
  await assertFails(getDocs(collection(db('membre'), 'biblio/b1/signalements')));
  await assertSucceeds(deleteDoc(doc(db('modo'), 'biblio/b1/signalements/autre')));
  // Pour quelqu'un d'autre, ou sur une fiche non publiée
  await assertFails(lotAvecLimite(d, 'autre', (b) => b.set(doc(d, 'biblio/b1/signalements/membre'), { nom: 'Autre Membre', le: serverTimestamp() })));
  await existante('b2');
  const m = db('membre');
  await assertFails(lotAvecLimite(m, 'membre', (b) => b.set(doc(m, 'biblio/b2/signalements/membre'), { nom: 'Membre Essai', le: serverTimestamp() })));
});

// ---------- Supprimer ----------
test('suppression : la personne qui propose retire sa proposition (avec l\'historique) ; publiée : admin seulement', async () => {
  const avant = await existante('b1');
  await modifier('membre', 'b1', avant, { titre: 'V2' });
  const d = db('membre');
  const b = writeBatch(d);
  b.delete(doc(d, 'biblio/b1/versions/1'));
  b.delete(doc(d, 'biblio/b1'));
  await assertSucceeds(b.commit());
  await existante('b2', { statut: 'publiee' });
  await assertFails(deleteDoc(doc(db('membre'), 'biblio/b2')));
  await assertFails(deleteDoc(doc(db('modo'), 'biblio/b2')));
  await assertSucceeds(deleteDoc(doc(db('admin'), 'biblio/b2')));
});

// ---------- Fiches privées (11 déc. 2026) ----------
const st = (p) => { if (!p) return env.unauthenticatedContext().storage(); const { uid, ...j } = PROFILS[p]; return env.authenticatedContext(uid, j).storage(); };
const choisir = (p, id, statut) => updateDoc(doc(db(p), `biblio/${id}`), { statut, motifRefus: '' });

test('fiche privée : lue de son seul auteur (ni modérateur ni admin), résumé court permis, pas créée publiée', async () => {
  await assertSucceeds(proposer('membre', 'p1', nouvelle('membre', { statut: 'privee', resume: '', origine: 'proposee', fichier: null })));
  await assertSucceeds(getDoc(doc(db('membre'), 'biblio/p1')));
  for (const p of [null, 'autre', 'modo', 'admin']) await assertFails(getDoc(doc(db(p), 'biblio/p1')), String(p));
  await assertSucceeds(getDocs(query(collection(db('membre'), 'biblio'), where('proposeParUid', '==', 'membre'))));
  await assertFails(getDocs(query(collection(db('modo'), 'biblio'), where('statut', '==', 'privee'))));
  await assertFails(proposer('membre', 'p2', nouvelle('membre', { statut: 'publiee' })));
});

test('privée : un membre la propose (complète seulement), un modérateur ne publie que la sienne, retour en privé', async () => {
  await existante('p1', { statut: 'privee' });
  await existante('court', { statut: 'privee', resume: 'court' });
  await assertFails(choisir('membre', 'court', 'proposee'));
  await assertFails(decider('modo', 'p1', 'publiee'), 'fiche privée d\'un autre');
  await assertFails(decider('autre', 'p1', 'publiee'), 'un autre membre');
  await assertFails(decider('membre', 'court', 'publiee'), 'fiche incomplète : jamais publiée');
  await assertFails(choisir('autre', 'p1', 'proposee'));
  await assertSucceeds(choisir('membre', 'p1', 'proposee'));
  await assertFails(choisir('modo', 'p1', 'privee'), 'cacher la proposition d\'un autre');
  await assertSucceeds(choisir('membre', 'p1', 'privee'));
  // Publication directe par l'auteur membre (19 déc. 2026) : fiche complète seulement, sous son propre nom.
  await assertSucceeds(decider('membre', 'p1', 'publiee'));
  await assertSucceeds(getDoc(doc(db(null), 'biblio/p1')));
  await assertSucceeds(choisir('membre', 'p1', 'privee'));
  await existante('pub', { statut: 'publiee' });
  // Retrait par l'auteur (« Retirer de la Biblio ») : une fiche publiée revient en privé ; pas par un autre.
  await assertFails(choisir('autre', 'pub', 'privee'), 'fiche publiée, retirée par un autre membre');
  await assertFails(choisir('modo', 'pub', 'privee'), 'fiche publiée, retirée par un modérateur');
  await assertSucceeds(choisir('membre', 'pub', 'privee'));
  await existante('m1', { statut: 'privee', proposeParUid: 'modo', proposeParNom: 'Modo Essai' });
  await assertSucceeds(decider('modo', 'm1', 'publiee'));
  await assertSucceeds(choisir('modo', 'm1', 'privee'));
});

test('brouillon privé : enregistrement automatique sans version ; fiche publiée : toujours une version', async () => {
  const p1 = await existante('p1', { statut: 'privee', resume: 'court' });
  // Sans version, sans changer le compteur : permis pour un brouillon privé de son auteur
  await assertSucceeds(updateDoc(doc(db('membre'), 'biblio/p1'), { titre: 'Y', modifieLe: serverTimestamp() }));
  await existante('pub2', { statut: 'publiee' });
  await assertFails(updateDoc(doc(db('membre'), 'biblio/pub2'), { titre: 'Y', modifieLe: serverTimestamp() }), 'publiée sans version');
});

test('privée modifiée par son auteur, en restant privée ; jamais publiée au passage', async () => {
  const p1 = await existante('p1', { statut: 'privee', resume: 'court' });
  await assertFails(modifier('modo', 'p1', p1, { titre: 'X' }));
  await assertFails(modifier('membre', 'p1', p1, { titre: 'X', statut: 'publiee' }));
  await assertSucceeds(modifier('membre', 'p1', p1, { titre: 'X' }));
  await assertFails(getDoc(doc(db('modo'), 'biblio/p1/versions/1')));
});

test('créer (livre, audio, vidéo) : tout membre, fichier dans son dossier ; pas de site', async () => {
  const f = (uid, id) => ({ chemin: `biblio/${uid}/${id}/a.pdf`, nom: 'a.pdf', type: 'application/pdf', taille: 10 });
  const creee = (p, id, extra = {}) => nouvelle(p, { statut: 'privee', origine: 'creee', url: '', resume: '', fichier: f(PROFILS[p].uid, id), ...extra });
  await assertSucceeds(proposer('membre', 'c1', creee('membre', 'c1')), 'membre');
  await assertSucceeds(decider('membre', 'c1', 'publiee'), 'le membre publie sa création (fichier)');
  await assertFails(proposer('membre', 'c6', creee('membre', 'c6', { type: 'site' })), 'site, membre');
  await assertFails(proposer('modo', 'c2', creee('modo', 'c2', { type: 'site' })), 'site');
  await assertFails(proposer('modo', 'c3', creee('modo', 'c3', { fichier: f('admin', 'c3') })), 'dossier d\'un autre');
  await assertSucceeds(proposer('modo', 'c4', creee('modo', 'c4')));
  await assertSucceeds(decider('modo', 'c4', 'publiee'));
  await assertSucceeds(proposer('modo', 'c5', creee('modo', 'c5', { fichier: null })), 'vide, tant que privé');
  await assertFails(decider('modo', 'c5', 'publiee'), 'ni fichier ni lien');
});

test('Storage : fichier d\'une fiche lu de son auteur ; de tous une fois publiée', async () => {
  const envoyer = (p, chemin, type = 'application/pdf') => uploadString(ref(st(p), chemin), 'AAAA', 'base64', { contentType: type });
  await assertSucceeds(envoyer('membre', 'biblio/membre/s1/a.pdf'), 'membre : son propre dossier');
  await assertFails(envoyer('membre', 'biblio/modo/s1/a.pdf'), 'membre : dossier d\'un autre');
  await assertFails(envoyer(null, 'biblio/membre/s1/b.pdf'), 'visiteur');
  await assertFails(envoyer('modo', 'biblio/admin/s1/a.pdf'), 'dossier d\'un autre');
  await assertFails(envoyer('modo', 'biblio/modo/s1/a.html', 'text/html'), 'HTML');
  await assertFails(envoyer('modo', 'biblio/modo/s1/b.html', 'text/html; charset=utf-8'), 'HTML avec charset');
  await assertSucceeds(envoyer('modo', 'biblio/modo/s1/c.epub', 'application/epub+zip'));
  await assertSucceeds(envoyer('modo', 'biblio/modo/s1/a.pdf'));
  await existante('s1', { statut: 'privee', proposeParUid: 'modo', proposeParNom: 'Modo Essai' });
  const lire = (p) => getBytes(ref(st(p), 'biblio/modo/s1/a.pdf'));
  await assertSucceeds(lire('modo'));
  for (const p of [null, 'membre', 'admin']) await assertFails(lire(p), String(p));
  await existante('s1', { statut: 'publiee', proposeParUid: 'modo', proposeParNom: 'Modo Essai' });
  await assertSucceeds(lire(null));
});

test('Storage : plafond d\'espace d\'un membre (stockage/{uid}.max, 1 Gio par défaut)', async () => {
  const envoyer = (p, chemin) => uploadString(ref(st(p), chemin), 'AAAA', 'base64', { contentType: 'application/pdf' }); // 3 octets
  const uid = PROFILS.membre.uid;
  await semer(`stockage/${uid}`, { utilise: 0, max: 2 });
  await assertFails(envoyer('membre', `biblio/${uid}/q1/a.pdf`), 'au-delà du plafond');
  await semer(`stockage/${uid}`, { utilise: 0, max: 3 });
  await assertSucceeds(envoyer('membre', `biblio/${uid}/q1/a.pdf`), 'pile au plafond');
  await semer(`stockage/${uid}`, { utilise: 2, max: 3 });
  await assertFails(envoyer('membre', `biblio/${uid}/q2/b.pdf`), 'déjà utilisé');
  await semer(`stockage/${uid}`, { utilise: 0 });
  await assertSucceeds(envoyer('membre', `biblio/${uid}/q3/c.pdf`), 'sans plafond réglé : défaut 1 Gio');
});

// ---------- Fiche automatique d'un article (origine « auto », écrite par la fonction ficheArticle) ----------
const AUTO = {
  ...CONTENU, type: 'article', url: '', resume: 'Un résumé court.', gratuit: true, statut: 'publiee', motifRefus: '',
  proposeParUid: 'membre', proposeParNom: 'Membre Essai', valideParNom: 'Alfamous', valideLe: T0, creeLe: T0, modifieLe: null,
  nbVersions: 1, origine: 'auto', cible: '#/article/la-patience', articleId: 'a1', liens: [],
};

test('fiche automatique : lue par un visiteur', async () => {
  await semer('biblio/art_a1', AUTO);
  await assertSucceeds(getDoc(doc(db(null), 'biblio/art_a1')));
});

test('fiche automatique : ni son auteur, ni un modérateur ne la modifient ou la retirent', async () => {
  await semer('biblio/art_a1', AUTO);
  await assertFails(updateDoc(doc(db('membre'), 'biblio/art_a1'), { statut: 'privee', motifRefus: '' }));
  await assertFails(updateDoc(doc(db('modo'), 'biblio/art_a1'), { statut: 'masquee', motifRefus: '', valideParNom: 'Modo Essai', valideLe: serverTimestamp() }));
  await assertFails(updateDoc(doc(db('modo'), 'biblio/art_a1'), { titre: 'Autre titre', modifieLe: serverTimestamp(), nbVersions: 2 }));
  await assertFails(deleteDoc(doc(db('membre'), 'biblio/art_a1')));
});

test('fiche automatique : aucun client n\'en crée une', async () => {
  const d = db('membre');
  await assertFails(lotAvecLimite(d, 'membre', (b) => b.set(doc(d, 'biblio/art_x'), nouvelle('membre', { origine: 'auto' }))));
});

// ---------- Carrousel de l'Atelier de posts (22 déc. 2026, étape 1 : admin seulement) ----------
const page = (uid, id, n) => `biblio/${uid}/${id}/pages/p${n}.png`;
const carrousel = (p, id, n = 7, extra = {}) => nouvelle(p, {
  type: 'carrousel', url: '', resume: '', statut: 'privee', origine: 'creee',
  fichiers: Array.from({ length: n }, (_, i) => page(PROFILS[p].uid, id, i + 1)), ...extra,
});

test('carrousel : l\'admin range 1 à 10 images dans pages/ de sa fiche ; 11 images ou un autre dossier refusés', async () => {
  await assertSucceeds(proposer('admin', 'c1', carrousel('admin', 'c1')), '7 images');
  await assertSucceeds(proposer('admin', 'c2', carrousel('admin', 'c2', 10)), '10 images');
  await assertFails(proposer('admin', 'c3', carrousel('admin', 'c3', 11)), '11 images');
  await assertFails(proposer('admin', 'c4', carrousel('admin', 'c4', 3, { fichiers: [page('modo', 'c4', 1)] })), 'dossier d\'un autre');
  await assertFails(proposer('admin', 'c5', carrousel('admin', 'c5', 3, { fichiers: ['biblio/admin/c5/p1.png'] })), 'hors de pages/');
  await assertFails(proposer('admin', 'c6', carrousel('admin', 'c6', 3, { fichiers: [{ chemin: page('admin', 'c6', 1) }] })), 'pas un chemin');
  await assertFails(proposer('admin', 'c7', carrousel('admin', 'c7', 3, { fichiers: [page('admin', 'c7', 1), 'https://exemple.org/x.png'] })), 'lien externe');
  await assertFails(proposer('admin', 'c8', carrousel('admin', 'c8', 3, { fichier: { chemin: 'biblio/admin/c8/a.pdf', nom: 'a.pdf', type: 'application/pdf', taille: 10 } })), 'fichier et fichiers ensemble');
});

test('carrousel : un membre ou un modérateur n\'en crée pas ; « fichiers » refusé sur un autre type', async () => {
  await assertFails(proposer('membre', 'c9', carrousel('membre', 'c9')), 'membre');
  await assertFails(proposer('modo', 'c10', carrousel('modo', 'c10')), 'modérateur');
  await assertFails(proposer('admin', 'c11', carrousel('admin', 'c11', 3, { type: 'image' })), 'fichiers sur une fiche image');
});

test('carrousel : publié par son auteur sans lien ni résumé de 200 caractères, lu par un visiteur', async () => {
  await assertSucceeds(proposer('admin', 'c12', carrousel('admin', 'c12')));
  await assertFails(getDoc(doc(db(null), 'biblio/c12')), 'privé : pas de lecture publique');
  await assertSucceeds(updateDoc(doc(db('admin'), 'biblio/c12'), {
    statut: 'publiee', motifRefus: '', valideParNom: PROFILS.admin.name, valideLe: serverTimestamp(), url: '',
  }), 'publication');
  await assertSucceeds(getDoc(doc(db(null), 'biblio/c12')));
});

test('pages d\'un carrousel dans Storage : l\'admin seulement, images de 5 Mo au plus ; lecture publique une fois publié', async () => {
  const envoyer = (p, chemin, type = 'image/png') => uploadString(ref(st(p), chemin), 'AAAA', 'base64', { contentType: type });
  await assertSucceeds(envoyer('admin', 'biblio/admin/c13/pages/p1.png'), 'admin');
  await assertSucceeds(envoyer('admin', 'biblio/admin/c13/pages/p2.webp', 'image/webp'));
  await assertFails(envoyer('admin', 'biblio/admin/c13/pages/p3.pdf', 'application/pdf'), 'pas une image');
  await assertFails(envoyer('admin', 'biblio/admin/c13/pages/p4.gif', 'image/gif'), 'gif refusé');
  await assertFails(envoyer('membre', 'biblio/membre/c13/pages/p1.png'), 'membre');
  await assertFails(envoyer('modo', 'biblio/modo/c13/pages/p1.png'), 'modérateur');
  await assertFails(envoyer('admin', 'biblio/modo/c13/pages/p1.png'), 'dossier d\'un autre');
  await semer('biblio/c13', { ...carrousel('admin', 'c13'), creeLe: T0 });
  await assertFails(getBytes(ref(st(null), 'biblio/admin/c13/pages/p1.png')), 'privé : visiteur refusé');
  await assertSucceeds(getBytes(ref(st('admin'), 'biblio/admin/c13/pages/p1.png')), 'son auteur');
  await semer('biblio/c13', { ...carrousel('admin', 'c13'), creeLe: T0, statut: 'publiee' });
  await assertSucceeds(getBytes(ref(st(null), 'biblio/admin/c13/pages/p1.png')), 'publié : visiteur');
});

// ---------- Brouillons de l'Atelier de posts : ateliers/{uid}/posts/{id}, admin seul, chez soi ----------
const POST = (extra = {}) => ({
  titre: 'ʿabd', source: { type: 'article', ref: 'abd', texte: 'Texte' }, format: 'carrousel', modele: 'carte-brune',
  script: [{ t: 'couv', texte: 'Et si ?' }], corrections: 0, creeLe: serverTimestamp(), modifieLe: serverTimestamp(), ...extra,
});

test('atelier : brouillon lu et écrit par l\'admin chez lui ; membre, modérateur, visiteur et autre dossier refusés', async () => {
  await assertSucceeds(setDoc(doc(db('admin'), 'ateliers/admin/posts/a1'), POST()), 'admin');
  await assertSucceeds(getDoc(doc(db('admin'), 'ateliers/admin/posts/a1')));
  await assertFails(setDoc(doc(db('admin'), 'ateliers/modo/posts/a2'), POST()), 'chez un autre');
  for (const p of ['membre', 'modo']) {
    await assertFails(setDoc(doc(db(p), `ateliers/${PROFILS[p].uid}/posts/a3`), POST()), p);
    await assertFails(getDoc(doc(db(p), 'ateliers/admin/posts/a1')), `lecture ${p}`);
  }
  await assertFails(getDoc(doc(db(null), 'ateliers/admin/posts/a1')), 'visiteur');
});

test('atelier IA : le réglage, le plafond et les compteurs (atelierIA/…) sont fermés à tous les clients, admin compris ; seul le serveur les touche', async () => {
  for (const p of ['membre', 'modo', 'admin']) {
    for (const chemin of ['atelierIA/config', 'atelierIA/usage-2026-12', 'atelierIA/usage-2026-12/membres/membre']) {
      await assertFails(getDoc(doc(db(p), chemin)), `lecture ${p} ${chemin}`);
      await assertFails(setDoc(doc(db(p), chemin), { plafondUsd: 9999, ouvertMembres: true }), `écriture ${p} ${chemin}`);
    }
  }
  await assertFails(getDoc(doc(db(null), 'atelierIA/config')), 'visiteur');
});

test('atelier vidéo : l\'état d\'une vidéo est lu par son auteur admin seulement, écrit par personne côté navigateur ; atelierVideo/… fermé à tous', async () => {
  await env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), 'ateliers/admin/videos/v1'), { statut: 'en_cours', cout: 4.83 }); });
  await assertSucceeds(getDoc(doc(db('admin'), 'ateliers/admin/videos/v1')));
  for (const p of ['membre', 'modo']) await assertFails(getDoc(doc(db(p), 'ateliers/admin/videos/v1')), p);
  await assertFails(getDoc(doc(db(null), 'ateliers/admin/videos/v1')), 'visiteur');
  await assertFails(getDoc(doc(db('admin'), 'ateliers/modo/videos/v1')), 'chez un autre');
  for (const p of ['membre', 'modo', 'admin']) {
    await assertFails(setDoc(doc(db(p), `ateliers/${PROFILS[p].uid}/videos/v2`), { statut: 'prete', cout: 0 }), `écriture ${p}`);
    await assertFails(setDoc(doc(db(p), 'atelierVideo/config'), { plafondUsd: 9999, simule: false }), `config ${p}`);
    await assertFails(getDoc(doc(db(p), 'atelierVideo/usage-2026-12')), `usage ${p}`);
  }
  await assertFails(updateDoc(doc(db('admin'), 'ateliers/admin/videos/v1'), { cout: 0 }), 'remise à zéro du coût');
  await assertFails(deleteDoc(doc(db('admin'), 'ateliers/admin/videos/v1')), 'effacement');
});

test('atelier : bornes du brouillon (11 pages, modèle inconnu, champ en trop refusés) ; suppression par l\'admin', async () => {
  const ecrire = (id, extra) => setDoc(doc(db('admin'), `ateliers/admin/posts/${id}`), POST(extra));
  await assertFails(ecrire('b1', { script: Array.from({ length: 11 }, () => ({ t: 'texte', texte: 'x' })) }), '11 pages');
  await assertFails(ecrire('b2', { script: [] }), 'script vide');
  await assertFails(ecrire('b3', { modele: 'rouge' }), 'modèle inconnu');
  await assertFails(ecrire('b4', { format: 'video' }), 'format inconnu');
  await assertFails(ecrire('b5', { clé: 1 }), 'champ en trop');
  await assertSucceeds(ecrire('b6', {}));
  await assertSucceeds(deleteDoc(doc(db('admin'), 'ateliers/admin/posts/b6')));
});
