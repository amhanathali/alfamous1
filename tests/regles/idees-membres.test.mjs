// Idées des membres : privées par défaut, publiées pour tous, masquables par l'admin ; 50 par membre.
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp, collection, query, where, orderBy, limit } from 'firebase/firestore';

let env;
before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-alfamous1', firestore: { rules: readFileSync('firestore.rules', 'utf8') } }); });
after(async () => { await env.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); });

const db = (uid, niveau = 1) => (uid ? env.authenticatedContext(uid, { email_verified: true, niveau, nom: `Nom ${uid}` }) : env.unauthenticatedContext()).firestore();
const ID = 'M1800000000000-1234';
const fiche = (uid, plus = {}) => ({ auteurUid: uid, auteurNom: `Nom ${uid}`, titre: 'Une idée', question: 'Pourquoi ?', racines: ['سلم'], refs: ['2.16'], publiee: false, masquee: false, cree: serverTimestamp(), maj: serverTimestamp(), ...plus });

function creer(uid, { id = ID, n = 1, plus = {}, compte = true, niveau = 1 } = {}) {
  const d = db(uid, niveau); const lot = writeBatch(d);
  if (compte) lot.set(doc(d, `ideesMembresQuota/${uid}`), { n, dernier: id });
  lot.set(doc(d, `ideesMembres/${id}`), fiche(uid, plus));
  return lot.commit();
}
const lire = (uid, niveau = 1) => getDoc(doc(db(uid, niveau), `ideesMembres/${ID}`));
const changer = (uid, niveau, champs) => updateDoc(doc(db(uid, niveau), `ideesMembres/${ID}`), champs);
const auteur = (champs) => changer('a', 1, { auteurNom: 'Nom a', ...champs, maj: serverTimestamp() });

test('création : un membre, en privé, avec le compte ; jamais publiée d’emblée ni au nom d’un autre', async () => {
  await assertFails(creer('a', { compte: false }));
  await assertFails(creer('a', { n: 5 }));
  await assertFails(creer('a', { plus: { publiee: true } }));
  await assertFails(creer('a', { plus: { auteurNom: 'Un autre' } }));
  await assertFails(creer('a', { plus: { auteurUid: 'b' } }));
  await assertFails(creer('a', { niveau: 0 }));
  await assertFails(creer('a', { id: 'A1' }));
  await assertSucceeds(creer('a'));
  await assertFails(creer('a', { id: 'M1800000000000-5678', n: 1 })); // le compte doit monter d’une unité
});

test('privée : son auteur seul la lit, l’admin compris ne la lit pas', async () => {
  await creer('a');
  await assertSucceeds(lire('a'));
  await assertFails(lire(null));
  await assertFails(lire('b'));
  await assertFails(lire('admin', 3));
  await assertFails(changer('admin', 3, { masquee: true }));
});

test('publiée : lue par tous ; seul l’auteur la modifie ; masquée : auteur et admin seulement, sans démasquage par l’auteur', async () => {
  await creer('a');
  await assertSucceeds(auteur({ publiee: true }));
  await assertSucceeds(lire(null));
  await assertSucceeds(lire('b'));
  await assertFails(changer('b', 1, { titre: 'x' }));
  await assertFails(changer('b', 1, { masquee: true }));
  await assertFails(changer('admin', 3, { titre: 'x' }));
  await assertSucceeds(changer('admin', 3, { masquee: true }));
  await assertFails(lire(null));
  await assertFails(lire('b'));
  await assertSucceeds(lire('a'));
  await assertSucceeds(lire('admin', 3));
  await assertFails(auteur({ masquee: false }));
  await assertSucceeds(auteur({ publiee: false }));
  await assertFails(lire('admin', 3));
  await assertSucceeds(auteur({ publiee: true }));
  await assertFails(lire(null)); // toujours masquée
  await assertSucceeds(changer('admin', 3, { masquee: false }));
  await assertSucceeds(lire(null));
});

test('les listes : chacun ne demande que ce qu’il a le droit de lire', async () => {
  await creer('a');
  const col = (uid, niveau) => collection(db(uid, niveau), 'ideesMembres');
  await assertSucceeds(getDocs(query(col(null), where('publiee', '==', true), where('masquee', '==', false), orderBy('cree', 'desc'), limit(300))));
  await assertFails(getDocs(query(col(null), where('publiee', '==', true))));
  await assertSucceeds(getDocs(query(col('admin', 3), where('publiee', '==', true), orderBy('cree', 'desc'), limit(300))));
  await assertFails(getDocs(col('admin', 3)));
  await assertSucceeds(getDocs(query(col('a'), where('auteurUid', '==', 'a'), limit(50))));
  await assertFails(getDocs(query(col('b'), where('auteurUid', '==', 'a'))));
});

test('suppression : par l’auteur, avec le compte ; le compte ne se baisse pas seul', async () => {
  await creer('a');
  const d = db('a');
  await assertFails(deleteDoc(doc(d, `ideesMembres/${ID}`)));
  await assertFails(setDoc(doc(d, 'ideesMembresQuota/a'), { n: 0, dernier: ID }));
  await assertFails(getDoc(doc(db('b'), 'ideesMembresQuota/a')));
  const lot = writeBatch(d);
  lot.set(doc(d, 'ideesMembresQuota/a'), { n: 0, dernier: ID });
  lot.delete(doc(d, `ideesMembres/${ID}`));
  await assertSucceeds(lot.commit());
});

test('les listes ne contiennent que des textes courts', async () => {
  for (const plus of [{ racines: [1] }, { racines: [{ a: 1 }] }, { racines: ['x'.repeat(21)] }, { refs: [2.16] },
    { refs: ['x'] }, { refs: ['2.16', '1'.repeat(12)] }, { refs: [null] }]) await assertFails(creer('a', { plus }));
  await assertSucceeds(creer('a', { plus: { racines: Array(10).fill('سلم'), refs: Array(40).fill('114.100-286') } })); // les plus longues listes passent
});

test('signature : prise à la publication, gardée ensuite comme pour un commentaire', async () => {
  await creer('a');
  const renomme = env.authenticatedContext('a', { email_verified: true, niveau: 1, nom: 'Nouveau' }).firestore();
  const maj = (champs) => updateDoc(doc(renomme, `ideesMembres/${ID}`), { ...champs, maj: serverTimestamp() });
  await assertFails(maj({ publiee: true })); // publier : sous le nom du moment
  await assertSucceeds(maj({ publiee: true, auteurNom: 'Nouveau' }));
  await assertSucceeds(changer('a', 1, { titre: 'Retouche', maj: serverTimestamp() })); // le nom publié reste
  await assertFails(auteur({ titre: 'Autre' })); // le nom ne change pas après coup
});

test('50 idées au plus', async () => {
  await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'ideesMembresQuota/a'), { n: 50, dernier: 'x' }));
  await assertFails(creer('a', { n: 51 }));
});
