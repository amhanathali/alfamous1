// Contributions des membres vérifiés (maquette docs/maquettes/contributions-membres.html, validée le 13 déc. 2026) :
// Articles ouverts au niveau 1, ajouts en attente lus par les membres connectés mais pas par les visiteurs, acceptation
// ou refus motivé par un modérateur ; Biblio : propositions lues par les membres. npm run test:regles
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { lotAvecLimite } from './limite.mjs';
import {
  doc, getDoc, getDocs, collection, query, where, orderBy, setDoc, updateDoc, writeBatch, serverTimestamp, Timestamp, setLogLevel,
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
};
const ctx = (p) => {
  if (!p) return env.unauthenticatedContext();
  const { uid, ...jeton } = PROFILS[p];
  return env.authenticatedContext(uid, jeton);
};
const db = (p) => ctx(p).firestore();
const T0 = Timestamp.fromDate(new Date('2026-11-01T12:00:00Z'));
const semer = (chemin, data) => env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), chemin), data));
async function lire(chemin) {
  let d;
  await env.withSecurityRulesDisabled(async (c) => { d = (await getDoc(doc(c.firestore(), chemin))).data(); });
  return d;
}
const decision = (p) => ({ par: PROFILS[p].uid, parNom: PROFILS[p].name, le: serverTimestamp() });
const refus = (p, motif = 'Texte protégé : merci de le résumer.') => ({ motif, ...decision(p) });

// ---------- Notes : fils du forum ----------
const fil = (extra = {}) => ({
  auteurUid: 'membre', auteurNom: 'Membre Essai', titre: 'Question', texte: 'Sur la racine ḥ-m-d',
  lien: null, publie: true, creeLe: T0, modifieLe: T0, publieLe: T0, activiteLe: T0,
  nbReponses: 0, nbReponsesAutrui: 0, nbVersions: 1, masque: null, attente: true, ...extra,
});
const nouveauFil = (p, extra = {}) => ({
  auteurUid: PROFILS[p].uid, auteurNom: PROFILS[p].name, titre: 'Question', texte: 'Ma question', lien: null, publie: true,
  creeLe: serverTimestamp(), modifieLe: serverTimestamp(), activiteLe: serverTimestamp(), publieLe: serverTimestamp(),
  nbReponses: 0, nbReponsesAutrui: 0, nbVersions: 1, masque: null, ...extra,
});
const creerNote = (p, id, data) => { const d = db(p); return lotAvecLimite(d, PROFILS[p].uid, (b) => b.set(doc(d, `notes/${id}`), data)); };

test('notes : un fil publié (membre ou modérateur) est lu tout de suite, jamais en attente (19 déc. 2026)', async () => {
  await assertSucceeds(creerNote('membre', 'n1', nouveauFil('membre', { attente: false })));
  await assertFails(creerNote('membre', 'n2', nouveauFil('membre', { attente: true })));
  await assertFails(creerNote('membre', 'n3', nouveauFil('membre')));
  await assertSucceeds(creerNote('modo', 'n4', nouveauFil('modo', { attente: false })));
  await assertFails(creerNote('modo', 'n5', nouveauFil('modo', { attente: true })));
  // Note privée : pas d'attente.
  await assertSucceeds(creerNote('membre', 'n6', nouveauFil('membre', { publie: false, publieLe: null, titre: '' })));
  await assertFails(creerNote('membre', 'n7', nouveauFil('membre', { publie: false, publieLe: null, attente: true })));
  // Ni validation ni refus à la création.
  await assertFails(creerNote('modo', 'n8', nouveauFil('modo', { attente: false, validation: decision('modo') })));
});

test('notes : publier une note privée la publie tout de suite (membre)', async () => {
  await semer('notes/p1', fil({ publie: false, publieLe: null, attente: false }));
  const pub = (attente) => updateDoc(doc(db('membre'), 'notes/p1'), {
    publie: true, publieLe: serverTimestamp(), activiteLe: serverTimestamp(), modifieLe: serverTimestamp(), attente,
  });
  await assertFails(pub(true));
  await assertSucceeds(pub(false));
});

test('notes : fil en attente lu par son auteur et les membres connectés, pas par les visiteurs', async () => {
  await semer('notes/a', fil());
  await semer('notes/b', fil({ attente: false }));
  await assertSucceeds(getDoc(doc(db('autre'), 'notes/a')));
  await assertSucceeds(getDoc(doc(db('membre'), 'notes/a')));
  await assertFails(getDoc(doc(db(null), 'notes/a')));
  await assertFails(getDoc(doc(db('nonVerifie'), 'notes/a')));
  await assertSucceeds(getDoc(doc(db(null), 'notes/b')));
  // Requêtes : le visiteur filtre attente == false ; sans ce filtre, refusé.
  await assertSucceeds(getDocs(query(collection(db(null), 'notes'), where('publie', '==', true), where('attente', '==', false))));
  await assertFails(getDocs(query(collection(db(null), 'notes'), where('publie', '==', true))));
  await assertSucceeds(getDocs(query(collection(db('autre'), 'notes'), where('publie', '==', true))));
  // Réponses d'un fil en attente : pas pour les visiteurs.
  await semer('notes/a/reponses/1', { auteurUid: 'autre', auteurNom: 'Autre Membre', texte: 'Oui', creeLe: T0, modifieLe: null, nbVersions: 1, masque: null });
  await assertFails(getDoc(doc(db(null), 'notes/a/reponses/1')));
  await assertSucceeds(getDoc(doc(db('autre'), 'notes/a/reponses/1')));
});

test('notes : accepter ou refuser, modérateurs seulement', async () => {
  await semer('notes/a', fil());
  await assertFails(updateDoc(doc(db('autre'), 'notes/a'), { attente: false, validation: decision('autre') }));
  await assertFails(updateDoc(doc(db('membre'), 'notes/a'), { attente: false, validation: decision('membre') }));
  await assertFails(updateDoc(doc(db('modo'), 'notes/a'), { attente: false })); // sans trace de la décision
  await assertSucceeds(updateDoc(doc(db('modo'), 'notes/a'), { attente: false, validation: decision('modo') }));
  assert.equal((await lire('notes/a')).attente, false);
  await assertSucceeds(getDoc(doc(db(null), 'notes/a')));

  await semer('notes/r', fil());
  await assertFails(updateDoc(doc(db('modo'), 'notes/r'), { publie: false, publieLe: null, attente: false, refus: refus('modo', '') }));
  await assertSucceeds(updateDoc(doc(db('modo'), 'notes/r'), { publie: false, publieLe: null, attente: false, refus: refus('modo') }));
  // L'auteur corrige et republie : le refus est effacé, le fil est publié tout de suite.
  await assertFails(updateDoc(doc(db('membre'), 'notes/r'), {
    publie: true, publieLe: serverTimestamp(), activiteLe: serverTimestamp(), modifieLe: serverTimestamp(), attente: false,
  }));
  await assertSucceeds(updateDoc(doc(db('membre'), 'notes/r'), {
    publie: true, publieLe: serverTimestamp(), activiteLe: serverTimestamp(), modifieLe: serverTimestamp(), attente: false, refus: null,
  }));
  // Un fil déjà accepté ne se refuse plus (le modérateur le masque).
  await semer('notes/ok', fil({ attente: false }));
  await assertFails(updateDoc(doc(db('modo'), 'notes/ok'), { publie: false, publieLe: null, attente: false, refus: refus('modo') }));
});

test('notes : modifier un fil accepté ne le remet pas en attente', async () => {
  await semer('notes/ok', fil({ attente: false }));
  const d = db('membre'); const b = writeBatch(d);
  b.set(doc(d, 'notes/ok/versions/1'), { titre: 'Question', texte: 'Sur la racine ḥ-m-d', lien: null, le: T0 });
  b.update(doc(d, 'notes/ok'), { texte: 'Corrigé', modifieLe: serverTimestamp(), nbVersions: 2 });
  await assertSucceeds(b.commit());
  assert.equal((await lire('notes/ok')).attente, false);
});

// ---------- Articles ----------
const contenu = (extra = {}) => ({
  titre: 'Le mot ṣabr', famille: 'racines', libelles: [], resume: 'Résumé', image: null, corps: '<p>Texte</p>',
  versets: [], sourates: [], racines: [], lexique: [], sources: [], liens: [], ...extra,
});
const brouillon = (p = 'membre', extra = {}) => ({
  ...contenu(), slug: null, statut: 'brouillon', auteurUid: PROFILS[p].uid, auteurNom: PROFILS[p].name,
  creeLe: T0, modifieLe: T0, publieLe: null, republieLe: null, nbVersions: 0, ...extra,
});
const enAttente = (extra = {}) => brouillon('membre', { statut: 'attente', slug: 'le-mot-sabr', publieLe: T0, nbVersions: 1, ...extra });
function lotPublier(p, id, avant, statut, { slug = 'le-mot-sabr', sansRefus = false } = {}) {
  const d = db(p); const b = writeBatch(d);
  const n = avant.nbVersions + 1;
  const premiere = avant.slug == null;
  const c = contenu({ titre: 'Le mot ṣabr (publié)' });
  b.update(doc(d, `articles/${id}`), {
    ...c, statut, modifieLe: serverTimestamp(), nbVersions: n,
    ...(premiere ? { slug, publieLe: serverTimestamp() } : { republieLe: serverTimestamp() }),
    ...(sansRefus ? { refus: null } : {}),
  });
  b.set(doc(d, `articles/${id}/versions/${n}`), {
    titre: c.titre, corps: c.corps, resume: c.resume, famille: c.famille, libelles: c.libelles,
    le: serverTimestamp(), parUid: PROFILS[p].uid, parNom: PROFILS[p].name, publiee: true,
  });
  if (premiere) b.set(doc(d, `slugs/${slug}`), { article: id });
  return b.commit();
}

test('articles : un membre vérifié crée un brouillon ; pas un compte non vérifié', async () => {
  const nouveau = (p) => ({
    ...contenu({ titre: '' }), slug: null, statut: 'brouillon', auteurUid: PROFILS[p].uid, auteurNom: PROFILS[p].name,
    creeLe: serverTimestamp(), modifieLe: serverTimestamp(), publieLe: null, republieLe: null, nbVersions: 0,
  });
  await assertSucceeds(setDoc(doc(db('membre'), 'articles/m1'), nouveau('membre')));
  await assertFails(setDoc(doc(db('nonVerifie'), 'articles/nv1'), nouveau('nonVerifie')));
  // Un membre ne lit pas le brouillon d'un autre.
  await assertFails(getDoc(doc(db('autre'), 'articles/m1')));
});

test('articles : la première publication (membre ou modérateur) est publiée tout de suite, jamais en attente', async () => {
  await semer('articles/m', brouillon('membre'));
  await assertFails(lotPublier('membre', 'm', brouillon('membre'), 'attente'));
  await assertSucceeds(lotPublier('membre', 'm', brouillon('membre'), 'publie'));
  await semer('articles/d', brouillon('modo'));
  await assertFails(lotPublier('modo', 'd', brouillon('modo'), 'attente', { slug: 'modo-1' }));
  await assertSucceeds(lotPublier('modo', 'd', brouillon('modo'), 'publie', { slug: 'modo-1' }));
});

test('articles : en attente, lu par les membres connectés, pas par les visiteurs', async () => {
  await semer('articles/a', enAttente());
  await assertSucceeds(getDoc(doc(db('autre'), 'articles/a')));
  await assertFails(getDoc(doc(db(null), 'articles/a')));
  await assertSucceeds(getDocs(query(collection(db('autre'), 'articles'), where('statut', 'in', ['publie', 'attente']))));
  await assertFails(getDocs(query(collection(db(null), 'articles'), where('statut', 'in', ['publie', 'attente']))));
  await assertSucceeds(getDocs(query(collection(db(null), 'articles'), where('statut', '==', 'publie'))));
});

test('articles : republier un ancien article en attente le publie ; un article accepté reste publié', async () => {
  await semer('articles/a', enAttente());
  await assertFails(lotPublier('membre', 'a', enAttente(), 'attente'));
  await assertSucceeds(lotPublier('membre', 'a', enAttente(), 'publie'));
  const accepte = enAttente({ statut: 'publie' });
  await semer('articles/b', accepte);
  await assertSucceeds(lotPublier('membre', 'b', accepte, 'publie'));
});

test('articles : accepter ou refuser (motif), modérateurs seulement ; l\'auteur republie après un refus', async () => {
  await semer('articles/a', enAttente());
  await assertFails(updateDoc(doc(db('membre'), 'articles/a'), { statut: 'publie', validation: decision('membre') }));
  await assertSucceeds(updateDoc(doc(db('modo'), 'articles/a'), { statut: 'publie', validation: decision('modo') }));
  await assertSucceeds(getDoc(doc(db(null), 'articles/a')));

  await semer('articles/r', enAttente({ slug: 'autre-adresse' }));
  await assertFails(updateDoc(doc(db('autre'), 'articles/r'), { statut: 'retire', refus: refus('autre') }));
  await assertSucceeds(updateDoc(doc(db('modo'), 'articles/r'), { statut: 'retire', refus: refus('modo') }));
  const refuse = await lire('articles/r');
  await assertFails(lotPublier('membre', 'r', refuse, 'publie'));
  await assertSucceeds(lotPublier('membre', 'r', refuse, 'publie', { sansRefus: true }));
});

test('articles : un membre commente un article en attente', async () => {
  await semer('articles/a', enAttente());
  const d = db('autre');
  await assertSucceeds(lotAvecLimite(d, 'autre', (b) => b.set(doc(d, 'commentaires/c1'), {
    type: 'article', cle: 'a', texte: 'Merci', auteurUid: 'autre', auteurNom: 'Autre Membre',
    creeLe: serverTimestamp(), modifieLe: null, nbVersions: 1, masque: null,
  })));
});

test('articles : images envoyées par l\'auteur membre (niveau 1)', async () => {
  await semer('articles/a', brouillon('membre'));
  const IMG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  await assertSucceeds(uploadString(ref(ctx('membre').storage(), 'articles/a/images/x.png'), IMG, 'base64', { contentType: 'image/png' }));
  await assertFails(uploadString(ref(ctx('autre').storage(), 'articles/a/images/y.png'), IMG, 'base64', { contentType: 'image/png' }));
});

// ---------- Biblio ----------
test('biblio : une proposition en attente est lue par les membres connectés, pas par les visiteurs', async () => {
  await semer('biblio/b', {
    titre: 'Les Berbères et l\'islam', type: 'livre', auteurs: 'X', langue: 'fr', annee: '2020', url: '', resume: 'Résumé',
    utilite: '', liens: [], gratuit: true, statut: 'proposee', motifRefus: '', proposeParUid: 'membre', proposeParNom: 'Membre Essai',
    valideParNom: '', valideLe: null, creeLe: T0, modifieLe: null, nbVersions: 1,
  });
  await assertSucceeds(getDoc(doc(db('autre'), 'biblio/b')));
  await assertFails(getDoc(doc(db(null), 'biblio/b')));
  await assertSucceeds(getDocs(query(collection(db('autre'), 'biblio'), where('statut', 'in', ['publiee', 'proposee']))));
  await assertFails(getDocs(query(collection(db(null), 'biblio'), where('statut', 'in', ['publiee', 'proposee']))));
});

// ---------- Masquer, signaler (19 déc. 2026) ----------
test('articles : le modérateur masque et démasque ; un article masqué n\'est lu que de son auteur et des modérateurs', async () => {
  await semer('articles/p', enAttente({ statut: 'publie' }));
  await assertFails(updateDoc(doc(db('autre'), 'articles/p'), { statut: 'masque', modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(doc(db('membre'), 'articles/p'), { statut: 'masque', modifieLe: serverTimestamp() }));
  await assertSucceeds(updateDoc(doc(db('modo'), 'articles/p'), { statut: 'masque', modifieLe: serverTimestamp() }));
  await assertFails(getDoc(doc(db(null), 'articles/p')));
  await assertFails(getDoc(doc(db('autre'), 'articles/p')));
  await assertSucceeds(getDoc(doc(db('modo'), 'articles/p')));
  await assertSucceeds(getDoc(doc(db('membre'), 'articles/p')));
  await assertSucceeds(updateDoc(doc(db('modo'), 'articles/p'), { statut: 'publie', modifieLe: serverTimestamp() }));
  await assertSucceeds(getDoc(doc(db(null), 'articles/p')));
  // Le modérateur ne touche à rien d'autre : ni le titre, ni le retrait.
  await assertFails(updateDoc(doc(db('modo'), 'articles/p'), { titre: 'Autre', modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(doc(db('modo'), 'articles/p'), { statut: 'retire', modifieLe: serverTimestamp() }));
});

test('articles : tout membre signale un article publié (une fois, pas le sien) ; les modérateurs lisent', async () => {
  await semer('articles/p', enAttente({ statut: 'publie' }));
  const signal = (p, id = 'p') => { const d = db(p); return lotAvecLimite(d, PROFILS[p].uid, (b) => b.set(doc(d, `articles/${id}/signalements/${PROFILS[p].uid}`), { motif: 'signalé', le: serverTimestamp() })); };
  await assertSucceeds(signal('autre'));
  await assertFails(signal('membre')); // son propre article
  await assertFails(setDoc(doc(db(null), 'articles/p/signalements/x'), { motif: 'x', le: serverTimestamp() }));
  await assertSucceeds(getDoc(doc(db('modo'), 'articles/p/signalements/' + PROFILS.autre.uid)));
  await assertFails(getDoc(doc(db('autre'), 'articles/p/signalements/' + PROFILS.membre.uid)));
});
