// Suppressions par l'admin, EXACTEMENT comme les pages (audit, lot A, 13 déc. 2026) : mêmes lectures en liste, puis
// même lot. Les tests de règles de chaque collection écrivent leurs propres lots ; ceux-ci rejouent le client, pour
// qu'une lecture refusée (comme prive/ des témoignages, bug du 13 déc.) soit vue avant l'essai.
// Chaque fonction cite le code qu'elle rejoue : à tenir à jour avec lui. npm run test:regles
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds } from '@firebase/rules-unit-testing';
import {
  doc, getDoc, setDoc, getDocs, getDocsFromServer, collection, query, where, writeBatch, Timestamp, setLogLevel,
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

const admin = () => env.authenticatedContext('admin', { name: 'Admin Essai', nom: 'Admin Essai', email_verified: true, niveau: 3 }).firestore();
const semer = (chemin, data) => env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), chemin), data));
const T0 = Timestamp.fromDate(new Date('2026-11-01T12:00:00Z'));
const TEXTE = 'Un texte d\'essai assez long pour passer toutes les limites de longueur des règles.';
const SIGNAL = { motif: 'Essai', le: T0 };

async function restants(chemins) {
  let r = [];
  await env.withSecurityRulesDisabled(async (c) => {
    r = (await Promise.all(chemins.map((ch) => getDoc(doc(c.firestore(), ch)).then((s) => (s.exists() ? ch : null))))).filter(Boolean);
  });
  if (r.length) throw new Error(`documents restants : ${r.join(', ')}`);
}

// commentaires.js supprimer(id) et interpretations.js supprimer(id) : versions, signalements, prive lus en liste.
async function supprimerCommeCommentaires(d, col, id) {
  const lot = writeBatch(d);
  for (const sous of ['versions', 'signalements', 'prive']) {
    (await getDocs(collection(d, `${col}/${id}/${sous}`))).docs.forEach((x) => lot.delete(x.ref));
  }
  lot.delete(doc(d, `${col}/${id}`));
  await lot.commit();
}

// notes.js supprimerNote(id) : réponses et leurs sous-collections, sous-collections de la note, atelier/contexte nommé.
async function supprimerCommeNotes(d, id) {
  const lot = writeBatch(d);
  const reponses = await getDocs(collection(d, `notes/${id}/reponses`));
  for (const r of reponses.docs) {
    for (const sous of ['versions', 'prive', 'signalements']) {
      (await getDocs(collection(d, `notes/${id}/reponses/${r.id}/${sous}`))).docs.forEach((x) => lot.delete(x.ref));
    }
    lot.delete(r.ref);
  }
  for (const sous of ['versions', 'prive', 'signalements']) {
    (await getDocs(collection(d, `notes/${id}/${sous}`))).docs.forEach((x) => lot.delete(x.ref));
  }
  lot.delete(doc(d, `notes/${id}/atelier/contexte`));
  lot.delete(doc(d, `notes/${id}`));
  await lot.commit();
}

// articles.js supprimerArticle(id) : commentaires de l'article (un par un), versions et atelier lus en liste, adresse.
async function supprimerCommeArticles(d, id) {
  const art = (await getDoc(doc(d, `articles/${id}`))).data();
  const coms = await getDocs(query(collection(d, 'commentaires'), where('type', '==', 'article'), where('cle', '==', id)));
  for (const c of coms.docs) await supprimerCommeCommentaires(d, 'commentaires', c.id);
  const lot = writeBatch(d);
  for (const sous of ['versions', 'atelier']) {
    (await getDocs(collection(d, `articles/${id}/${sous}`))).docs.forEach((x) => lot.delete(x.ref));
  }
  if (art.slug) lot.delete(doc(d, `slugs/${art.slug}`));
  lot.delete(doc(d, `articles/${id}`));
  await lot.commit();
}

// biblio.js supprimerFiche(r) (admin) : versions et signalements lus en liste.
async function supprimerCommeBiblio(d, id) {
  const lot = writeBatch(d);
  (await getDocs(collection(d, `biblio/${id}/versions`))).docs.forEach((x) => lot.delete(x.ref));
  (await getDocs(collection(d, `biblio/${id}/signalements`))).docs.forEach((x) => lot.delete(x.ref));
  lot.delete(doc(d, `biblio/${id}`));
  await lot.commit();
}

// contact.js supprimerMessage (admin) : signalements, prive, auteurMessage lus en liste ; réponses déjà chargées.
async function supprimerCommeContact(d, id) {
  const base = `messages/${id}`;
  const reps = (await getDocsFromServer(collection(d, `${base}/reponsesMessage`))).docs.map((x) => ({ id: x.id, ...x.data() }));
  const lot = writeBatch(d);
  const listes = await Promise.all(['signalements', 'prive', 'auteurMessage'].map((c) => getDocsFromServer(collection(d, `${base}/${c}`))));
  listes.forEach((s) => s.docs.forEach((x) => lot.delete(x.ref)));
  for (const r of reps) {
    lot.delete(doc(d, `${base}/reponsesMessage/${r.id}`));
    if (r.masque) lot.delete(doc(d, `${base}/reponsesMessage/${r.id}/prive/texte`));
  }
  lot.delete(doc(d, base));
  await lot.commit();
}

const masque = { par: 'modo', parNom: 'Modo Essai', le: T0 };

for (const col of ['commentaires', 'interpretations']) {
  test(`admin, comme la page : ${col} masqué, avec historique, signalement et texte mis à part`, async () => {
    const data = col === 'commentaires'
      ? { type: 'lexique', cle: 'صبر', auteurUid: 'membre', auteurNom: 'Membre', texte: '', creeLe: T0, modifieLe: T0, nbVersions: 2, masque }
      : { cle: '2:153', auteurUid: 'membre', auteurNom: 'Membre', texte: '', creeLe: T0, modifieLe: T0, nbVersions: 2, masque };
    await semer(`${col}/c1`, data);
    await semer(`${col}/c1/versions/1`, { texte: TEXTE, le: T0 });
    await semer(`${col}/c1/signalements/autre`, SIGNAL);
    await semer(`${col}/c1/prive/texte`, { texte: TEXTE });
    await assertSucceeds(supprimerCommeCommentaires(admin(), col, 'c1'));
    await restants(['', '/versions/1', '/signalements/autre', '/prive/texte'].map((x) => `${col}/c1${x}`));
  });
}

test('admin, comme la page : fil publié avec réponse masquée, note privée d\'un membre avec Contexte', async () => {
  const fil = { auteurUid: 'membre', auteurNom: 'Membre', titre: 'Fil', texte: TEXTE, lien: null, publie: true, attente: false,
    creeLe: T0, modifieLe: T0, publieLe: T0, activiteLe: T0, nbReponses: 1, nbReponsesAutrui: 1, nbVersions: 2, masque: null };
  await semer('notes/f1', fil);
  await semer('notes/f1/versions/1', { titre: 'Fil', texte: TEXTE, le: T0 });
  await semer('notes/f1/signalements/autre', SIGNAL);
  await semer('notes/f1/reponses/1', { auteurUid: 'autre', auteurNom: 'Autre', texte: '', creeLe: T0, modifieLe: T0, nbVersions: 2, masque });
  await semer('notes/f1/reponses/1/versions/1', { texte: TEXTE, le: T0 });
  await semer('notes/f1/reponses/1/prive/texte', { texte: TEXTE });
  await semer('notes/f1/reponses/1/signalements/membre', SIGNAL);
  await semer('notes/n1', { ...fil, publie: false, publieLe: null, attente: null, nbReponses: 0, nbReponsesAutrui: 0, nbVersions: 1 });
  await semer('notes/n1/atelier/contexte', { versets: [] });
  await assertSucceeds(supprimerCommeNotes(admin(), 'f1'));
  await assertSucceeds(supprimerCommeNotes(admin(), 'n1'));
  await restants(['notes/f1', 'notes/f1/versions/1', 'notes/f1/signalements/autre', 'notes/f1/reponses/1',
    'notes/f1/reponses/1/versions/1', 'notes/f1/reponses/1/prive/texte', 'notes/f1/reponses/1/signalements/membre',
    'notes/n1', 'notes/n1/atelier/contexte']);
});

test('admin, comme la page : article publié d\'un autre (commentaire, version, atelier, adresse) et brouillon d\'un autre', async () => {
  const art = { titre: 'Article', slug: 'article-essai', statut: 'publie', auteurUid: 'modo', auteurNom: 'Modo', corps: '<p>x</p>', nbVersions: 1 };
  await semer('articles/a1', art);
  await semer('articles/a1/versions/1', { titre: 'Article', corps: '<p>x</p>', le: T0 });
  await semer('articles/a1/atelier/brouillon', { corps: '<p>x</p>' });
  await semer('slugs/article-essai', { id: 'a1' });
  await semer('commentaires/k1', { type: 'article', cle: 'a1', auteurUid: 'membre', auteurNom: 'Membre', texte: TEXTE, creeLe: T0, modifieLe: null, nbVersions: 1, masque: null });
  await semer('articles/a2', { ...art, slug: null, statut: 'brouillon' });
  await semer('articles/a2/atelier/brouillon', { corps: '' });
  await assertSucceeds(supprimerCommeArticles(admin(), 'a1'));
  await assertSucceeds(supprimerCommeArticles(admin(), 'a2'));
  await restants(['articles/a1', 'articles/a1/versions/1', 'articles/a1/atelier/brouillon', 'slugs/article-essai', 'commentaires/k1',
    'articles/a2', 'articles/a2/atelier/brouillon']);
});

// Fiche privée d'un autre : l'admin ne la lit pas (décision du 11 déc. 2026), elle ne lui est donc jamais proposée.
test('admin, comme la page : fiches Biblio publiée (signalée, historique) et refusée', async () => {
  const fiche = (statut) => ({ titre: 'Fiche', statut, proposeParUid: 'membre', proposeParNom: 'Membre', nbVersions: 2 });
  for (const [id, statut] of [['b1', 'publiee'], ['b2', 'refusee']]) {
    await semer(`biblio/${id}`, fiche(statut));
    await semer(`biblio/${id}/versions/1`, { titre: 'Ancien', le: T0 });
  }
  await semer('biblio/b1/signalements/autre', SIGNAL);
  for (const id of ['b1', 'b2']) await assertSucceeds(supprimerCommeBiblio(admin(), id));
  await restants(['b1', 'b1/versions/1', 'b1/signalements/autre', 'b2', 'b2/versions/1'].map((x) => `biblio/${x}`));
});

test('admin, comme la page : message Contact anonyme, signalé, masqué, avec réponse masquée', async () => {
  await semer('messages/m1', { a: 1, auteurUid: null, auteurNom: '', anonyme: true, objet: 'Objet', texte: '', nbReponses: 1,
    numDerniere: 1, masque, creeLe: T0, activiteLe: T0 });
  await semer('messages/m1/auteurMessage/membre', { uid: 'membre', nom: 'Membre' });
  await semer('messages/m1/signalements/autre', SIGNAL);
  await semer('messages/m1/prive/texte', { texte: TEXTE });
  await semer('messages/m1/reponsesMessage/1', { auteurUid: 'modo', auteurNom: 'Modo', anonyme: false, texte: '', masque, creeLe: T0 });
  await semer('messages/m1/reponsesMessage/1/prive/texte', { texte: TEXTE });
  await assertSucceeds(supprimerCommeContact(admin(), 'm1'));
  await restants(['', '/auteurMessage/membre', '/signalements/autre', '/prive/texte', '/reponsesMessage/1', '/reponsesMessage/1/prive/texte']
    .map((x) => `messages/m1${x}`));
});
