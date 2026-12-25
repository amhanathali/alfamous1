// Règles des propositions de modification d'un article (lot 5b) : npm run test:regles
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import {
  doc, getDoc, getDocs, collection, query, where, setDoc, updateDoc, deleteDoc, writeBatch,
  serverTimestamp, Timestamp, setLogLevel,
} from 'firebase/firestore';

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

// auteur = auteur de l'article (niveau 1) ; membre = celui qui propose ; autre = un troisième membre.
const PROFILS = {
  auteur: { uid: 'auteur', name: 'Amha', nom: 'Amha', email_verified: true },
  membre: { uid: 'membre', name: 'Sam', nom: 'Sam', email_verified: true },
  autre: { uid: 'autre', name: 'Lina', nom: 'Lina', email_verified: true },
  nonVerifie: { uid: 'nv', name: 'Nora', nom: 'Nora', email_verified: false },
  modo: { uid: 'modo', name: 'Modo', nom: 'Modo', email_verified: true, niveau: 2 },
  admin: { uid: 'admin', name: 'Admin', nom: 'Admin', email_verified: true, niveau: 3 },
};
const db = (p) => {
  if (!p) return env.unauthenticatedContext().firestore();
  const { uid, ...jeton } = PROFILS[p];
  return env.authenticatedContext(uid, jeton).firestore();
};
const T0 = Timestamp.fromDate(new Date('2026-11-01T12:00:00Z'));
const semer = (chemin, data) => env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), chemin), data));
async function lire(chemin) {
  let d;
  await env.withSecurityRulesDisabled(async (c) => { d = (await getDoc(doc(c.firestore(), chemin))).data(); });
  return d;
}

const article = (extra = {}) => ({
  titre: 'Ṣabr', famille: 'racines', libelles: [], resume: 'Résumé', image: null, corps: '<p>Texte de l’auteur</p>',
  versets: [], sourates: [], racines: [], lexique: [], sources: [], liens: [],
  slug: 'sabr', statut: 'publie', auteurUid: 'auteur', auteurNom: 'Amha', creeLe: T0, modifieLe: T0,
  publieLe: T0, republieLe: null, nbVersions: 2, ...extra,
});
const ID = 'a1_membre';
const proposition = (p = 'membre', extra = {}) => ({
  article: 'a1', articleTitre: 'Ṣabr', articleSlug: 'sabr', articleAuteurUid: 'auteur',
  parUid: PROFILS[p].uid, parNom: PROFILS[p].name, titre: 'Ṣabr, la patience', corps: '<p>Texte corrigé</p>',
  pourquoi: 'Une faute à corriger.', baseVersions: 2, statut: 'attente', motif: null,
  creeLe: serverTimestamp(), decideLe: null, decidePar: null, decideParNom: null, ...extra,
});
const semee = (extra = {}) => semer(`propositions/${ID}`, { ...proposition('membre'), creeLe: T0, ...extra });
const refus = (motif = 'Je garde ma formulation.') => ({
  statut: 'refusee', motif, decideLe: serverTimestamp(), decidePar: 'auteur', decideParNom: 'Amha',
});

// Acceptation : l'article est mis à jour, la version enregistrée, la proposition acceptée (un lot), puis le crédit.
function lotAcceptation(p, { corps = '<p>Texte corrigé</p>', avecArticle = true } = {}) {
  const d = db(p); const b = writeBatch(d);
  if (avecArticle) {
    b.update(doc(d, 'articles/a1'), {
      titre: 'Ṣabr, la patience', corps, statut: 'publie', modifieLe: serverTimestamp(), republieLe: serverTimestamp(), nbVersions: 3,
    });
    b.set(doc(d, 'articles/a1/versions/3'), {
      titre: 'Ṣabr, la patience', corps, resume: 'Résumé', famille: 'racines', libelles: [],
      le: serverTimestamp(), parUid: PROFILS[p].uid, parNom: PROFILS[p].name, publiee: true,
    });
  }
  b.update(doc(d, `propositions/${ID}`), {
    statut: 'acceptee', motif: null, decideLe: serverTimestamp(), decidePar: PROFILS[p].uid, decideParNom: PROFILS[p].name,
  });
  return b.commit();
}
const credit = (p = 'auteur') => setDoc(doc(db(p), 'articles/a1/credits/c1'), {
  proposition: ID, parUid: 'membre', parNom: 'Sam', le: serverTimestamp(),
});

test('Créer : un membre vérifié propose pour l’article publié d’un autre', async () => {
  await semer('articles/a1', article());
  await assertSucceeds(setDoc(doc(db('membre'), `propositions/${ID}`), proposition('membre')));
});

test('Créer : refusé au visiteur, au courriel non vérifié, sur son propre article, sur un article non publié', async () => {
  await semer('articles/a1', article());
  await semer('articles/mien', article({ auteurUid: 'membre', auteurNom: 'Sam' }));
  await semer('articles/br', article({ statut: 'brouillon', slug: null }));
  await assertFails(setDoc(doc(db(null), `propositions/${ID}`), proposition('membre')), 'visiteur');
  await assertFails(setDoc(doc(db('nonVerifie'), 'propositions/a1_nv'), proposition('nonVerifie')), 'courriel non vérifié');
  await assertFails(setDoc(doc(db('membre'), 'propositions/mien_membre'),
    proposition('membre', { article: 'mien', articleAuteurUid: 'membre' })), 'son propre article');
  await assertFails(setDoc(doc(db('membre'), 'propositions/br_membre'),
    proposition('membre', { article: 'br', articleSlug: null })), 'article non publié');
});

test('Créer : identifiant, signature, motif obligatoire, tailles et champs inconnus', async () => {
  await semer('articles/a1', article());
  const essayer = (extra, id = ID, p = 'membre') => setDoc(doc(db(p), `propositions/${id}`), proposition(p, extra));
  await assertFails(essayer({}, 'a1_autre'), 'identifiant d’un autre');
  await assertFails(essayer({ parUid: 'autre' }), 'signée d’un autre');
  await assertFails(essayer({ parNom: 'Quelqu’un' }), 'autre nom');
  await assertFails(essayer({ pourquoi: '' }), 'motif vide');
  await assertFails(essayer({ pourquoi: 'x'.repeat(501) }), 'motif trop long');
  await assertFails(essayer({ titre: '' }), 'titre vide');
  await assertFails(essayer({ titre: 'x'.repeat(201) }), 'titre trop long');
  await assertFails(essayer({ corps: '' }), 'texte vide');
  await assertFails(essayer({ statut: 'acceptee' }), 'déjà acceptée');
  await assertFails(essayer({ articleAuteurUid: 'membre' }), 'faux auteur de l’article');
  await assertFails(essayer({ articleSlug: 'autre' }), 'fausse adresse');
  await assertFails(essayer({ baseVersions: 9 }), 'version d’avenir');
  await assertFails(essayer({ creeLe: T0 }), 'date choisie');
  await assertFails(essayer({ extra: 1 }), 'champ inconnu');
});

test('Lire : le proposeur, l’auteur de l’article et l’admin ; pas les autres ni les modérateurs', async () => {
  await semee();
  for (const p of ['membre', 'auteur', 'admin']) await assertSucceeds(getDoc(doc(db(p), `propositions/${ID}`)), p);
  for (const p of [null, 'autre', 'modo', 'nonVerifie']) await assertFails(getDoc(doc(db(p), `propositions/${ID}`)), String(p));
  await assertSucceeds(getDocs(query(collection(db('membre'), 'propositions'), where('parUid', '==', 'membre'))));
  await assertSucceeds(getDocs(query(collection(db('auteur'), 'propositions'),
    where('article', '==', 'a1'), where('articleAuteurUid', '==', 'auteur'), where('statut', '==', 'attente'))));
  await assertFails(getDocs(collection(db('membre'), 'propositions')), 'liste complète');
});

test('Retirer : le proposeur tant qu’elle attend ; pas un autre ; pas après la décision', async () => {
  await semee();
  await assertFails(deleteDoc(doc(db('autre'), `propositions/${ID}`)));
  await assertFails(deleteDoc(doc(db('auteur'), `propositions/${ID}`)), 'l’auteur refuse au lieu d’effacer');
  await assertSucceeds(deleteDoc(doc(db('membre'), `propositions/${ID}`)));
  await semee({ statut: 'refusee', motif: 'Non', decideLe: T0, decidePar: 'auteur', decideParNom: 'Amha' });
  await assertFails(deleteDoc(doc(db('membre'), `propositions/${ID}`)), 'décidée');
});

test('Refuser : l’auteur ou l’admin, avec un motif ; pas un autre membre ni un modérateur', async () => {
  await semer('articles/a1', article());
  await semee();
  const ref = (p) => doc(db(p), `propositions/${ID}`);
  const d = (extra = {}) => ({ ...refus(), ...extra });
  await assertFails(updateDoc(ref('autre'), d({ decidePar: 'autre', decideParNom: 'Lina' })), 'autre membre');
  await assertFails(updateDoc(ref('modo'), d({ decidePar: 'modo', decideParNom: 'Modo' })), 'modérateur');
  await assertFails(updateDoc(ref('membre'), d({ decidePar: 'membre', decideParNom: 'Sam' })), 'le proposeur lui-même');
  await assertFails(updateDoc(ref('auteur'), d({ motif: '' })), 'motif vide');
  await assertFails(updateDoc(ref('auteur'), d({ motif: null })), 'motif absent');
  await assertFails(updateDoc(ref('auteur'), d({ decidePar: 'admin' })), 'décision signée d’un autre');
  await assertFails(updateDoc(ref('auteur'), d({ titre: 'Autre titre' })), 'texte modifié');
  await assertSucceeds(updateDoc(ref('auteur'), d()));
  await assertFails(updateDoc(ref('auteur'), d({ motif: 'Autre' })), 'déjà décidée');
});

test('Refuser : l’admin décide à la place de l’auteur', async () => {
  await semee();
  await assertSucceeds(updateDoc(doc(db('admin'), `propositions/${ID}`), { ...refus(), decidePar: 'admin', decideParNom: 'Admin' }));
});

test('Accepter : l’article est mis à jour dans le même lot (version + 1, titre de la proposition)', async () => {
  await semer('articles/a1', article());
  await semee();
  await assertFails(lotAcceptation('auteur', { avecArticle: false }), 'sans mise à jour de l’article');
  await assertFails(lotAcceptation('autre'), 'autre membre');
  await assertFails(lotAcceptation('modo'), 'modérateur');
  await assertSucceeds(lotAcceptation('auteur'));
  const a = await lire('articles/a1');
  assert.ok(a.corps === '<p>Texte corrigé</p>' && a.nbVersions === 3);
  assert.ok((await lire(`propositions/${ID}`)).statut === 'acceptee');
});



test('Crédit : écrit par l’auteur après l’acceptation, lu par tous (visiteur compris)', async () => {
  await semer('articles/a1', article());
  await semee();
  await assertFails(credit('auteur'), 'avant l’acceptation');
  await assertSucceeds(lotAcceptation('auteur'));
  await assertFails(credit('membre'), 'le proposeur ne s’attribue pas de crédit');
  await assertFails(setDoc(doc(db('auteur'), 'articles/a1/credits/c2'), { proposition: ID, parUid: 'membre', parNom: 'Autre nom', le: serverTimestamp() }), 'nom différent');
  await assertSucceeds(credit('auteur'));
  for (const p of [null, 'membre', 'autre']) await assertSucceeds(getDocs(collection(db(p), 'articles/a1/credits')), String(p));
});

test('Proposer de nouveau : après une décision, la nouvelle remplace l’ancienne ; jamais pendant l’attente', async () => {
  await semer('articles/a1', article());
  await semee();
  await assertFails(setDoc(doc(db('membre'), `propositions/${ID}`), proposition('membre')), 'une est déjà en attente');
  await semee({ statut: 'refusee', motif: 'Non', decideLe: T0, decidePar: 'auteur', decideParNom: 'Amha' });
  await assertSucceeds(setDoc(doc(db('membre'), `propositions/${ID}`), proposition('membre')));
  assert.ok((await lire(`propositions/${ID}`)).statut === 'attente');
});

test('Accepter : le lot complet de l’application (article, version, proposition, crédit, brouillon de travail) passe en une requête', async () => {
  await semer('articles/a1', article());
  await semer('articles/a1/atelier/brouillon', {
    titre: 'Ṣabr', famille: 'racines', libelles: [], resume: 'Résumé', image: null, corps: '<p>Texte de l’auteur</p>',
    contexte: {}, majLe: T0, majPar: 'auteur',
  });
  await semee();
  const d = db('auteur'); const b = writeBatch(d);
  b.update(doc(d, 'articles/a1'), {
    titre: 'Ṣabr, la patience', corps: '<p>Texte corrigé</p>', statut: 'publie', modifieLe: serverTimestamp(), republieLe: serverTimestamp(), nbVersions: 3,
  });
  b.set(doc(d, 'articles/a1/versions/3'), {
    titre: 'Ṣabr, la patience', corps: '<p>Texte corrigé</p>', resume: 'Résumé', famille: 'racines', libelles: [],
    le: serverTimestamp(), parUid: 'auteur', parNom: 'Amha', publiee: true,
  });
  b.update(doc(d, 'articles/a1/atelier/brouillon'), { titre: 'Ṣabr, la patience', corps: '<p>Texte corrigé</p>', majLe: serverTimestamp(), majPar: 'auteur' });
  b.update(doc(d, `propositions/${ID}`), { statut: 'acceptee', motif: null, decideLe: serverTimestamp(), decidePar: 'auteur', decideParNom: 'Amha' });
  b.set(doc(d, 'articles/a1/credits/c1'), { proposition: ID, parUid: 'membre', parNom: 'Sam', le: serverTimestamp() });
  await assertSucceeds(b.commit());
});
