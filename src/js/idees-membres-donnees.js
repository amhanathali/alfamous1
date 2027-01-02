// Idées des membres (1er janv. 2027) : une fiche par idée, ideesMembres/{id}, à part du fichier des idées. Privée par défaut.
// ideesMembresQuota/{uid} { n, dernier } : le nombre d'idées du membre, écrit dans la même transaction (50 au plus).
import { firebase, lireDocs, lireDelai } from './firebase.js';
import { session } from './compte.js';
import { ideeMembre, rassemblerIdees, idIdeeMembre, MAX_IDEES_MEMBRE } from './idees-outils.js';

const PUBLIEES_MAX = 300; // lecture bornée : les plus récentes

// Une lecture par visite : les idées publiées, plus les miennes. Map id → idée, les plus récentes d'abord.
export async function lireIdeesMembres() {
  const { db, F } = await firebase();
  const col = F.collection(db, 'ideesMembres');
  // L'admin lit aussi les masquées (pour les réafficher), jamais les privées des autres.
  const filtres = [F.where('publiee', '==', true), ...(session.niveau >= 3 ? [] : [F.where('masquee', '==', false)])];
  const uid = session.utilisateur?.uid;
  const lire = (q) => lireDocs(q, 8000, { videPermis: true }).then((s) => s.docs.map((d) => ideeMembre(d.id, d.data())));
  const [publiees, miennes] = await Promise.all([
    lire(F.query(col, ...filtres, F.orderBy('cree', 'desc'), F.limit(PUBLIEES_MAX))),
    uid ? lire(F.query(col, F.where('auteurUid', '==', uid), F.limit(MAX_IDEES_MEMBRE))) : [],
  ]);
  return rassemblerIdees(publiees, miennes);
}

async function acces(id) {
  const { db, F } = await firebase();
  return { db, F, ref: F.doc(db, `ideesMembres/${id}`), quota: F.doc(db, `ideesMembresQuota/${session.utilisateur.uid}`) };
}

// champs : { titre, question, racines, refs }.
export async function creerIdee(champs) {
  const id = idIdeeMembre();
  const { db, F, ref, quota } = await acces(id);
  await lireDelai(F.runTransaction(db, async (tr) => {
    const q = await tr.get(quota);
    const n = q.exists() ? q.data().n : 0;
    if (n >= MAX_IDEES_MEMBRE) throw new Error(`tu as déjà ${MAX_IDEES_MEMBRE} idées ; supprimes-en une`);
    tr.set(quota, { n: n + 1, dernier: id });
    tr.set(ref, { ...champs, auteurUid: session.utilisateur.uid, auteurNom: session.nom, publiee: false, masquee: false, cree: F.serverTimestamp(), maj: F.serverTimestamp() });
  }), 20000);
  return id;
}

// changement : { titre, question, racines, refs } ou { publiee }. Comme un commentaire, une idée publiée garde la signature
// qu'elle a prise à sa publication : le nom (celui du jeton) n'est envoyé qu'en publiant.
export async function modifierIdee(id, changement) {
  const { F, ref } = await acces(id);
  await lireDelai(F.updateDoc(ref, { ...changement, ...(changement.publiee ? { auteurNom: session.nom } : {}), maj: F.serverTimestamp() }), 20000);
}

// L'admin masque ou réaffiche une idée publiée, sans la modifier.
export async function masquerIdee(id, masquee) {
  const { F, ref } = await acces(id);
  await lireDelai(F.updateDoc(ref, { masquee }), 20000);
}

export async function supprimerIdee(id) {
  const { db, F, ref, quota } = await acces(id);
  await lireDelai(F.runTransaction(db, async (tr) => {
    const q = await tr.get(quota);
    tr.set(quota, { n: (q.exists() ? q.data().n : 1) - 1, dernier: id });
    tr.delete(ref);
  }), 20000);
}
