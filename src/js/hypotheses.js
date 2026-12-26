// Hypothèses partagées : lecture et écriture dans Firestore (collection hypotheses, firestore.rules ; docs/MODELE-DONNEES.md).
// Réservé aux membres (niveau 1+). Une lecture bornée par racine ; l'écriture compte dans la limite de publications (limite.js).
import { firebase, avecDelai, lireDelai } from './firebase.js';
import { session } from './compte.js';
import { ajouterLimite } from './limite.js';
import { idHypothese, documentHypothese, paireTriee } from './hypotheses-outils.js';

const LIMITE_LECTURE = 400;
export const peutPartager = () => !!session.utilisateur && session.niveau >= 1;

// Hypothèses de tous les membres qui touchent la racine R (la paire contient R). Hors connexion ou non membre : liste vide.
export async function lireHypotheses(R) {
  if (!peutPartager()) return { liste: [], erreur: '' };
  try {
    const { db, F } = await firebase();
    const s = await lireDelai(F.getDocs(F.query(F.collection(db, 'hypotheses'), F.where('racines', 'array-contains', R), F.limit(LIMITE_LECTURE))), 8000);
    return { liste: s.docs.map((d) => ({ id: d.id, ...d.data() })), erreur: '' };
  } catch (e) { return { liste: [], erreur: e?.code === 'permission-denied' ? 'Les hypothèses des autres membres ne te sont pas ouvertes.' : 'Les hypothèses des autres membres n’ont pas pu être lues.' }; }
}

// Écrit (ou change) ma marque sur la paire, ou la retire quand marque est vide.
// existe : true / false si l'appelant sait si mon document est déjà au serveur ; null s'il l'ignore : on le demande au serveur
// (jamais de création en double, jamais de retrait d'un document absent : les règles refusent le retrait d'un document qui n'existe pas).
export async function ecrireHypothese(a, b, marque, existe = null) {
  if (!peutPartager()) throw new Error('Connecte-toi avec un compte membre pour partager une hypothèse.');
  const { db, F } = await firebase();
  const uid = session.utilisateur.uid; const ref = F.doc(db, `hypotheses/${idHypothese(uid, a, b)}`);
  if (existe === null) existe = (await lireDelai(F.getDocFromServer(ref), 8000)).exists();
  if (!marque) { if (existe) await avecDelai(F.deleteDoc(ref), 8000); return; }
  if (existe) { await avecDelai(F.updateDoc(ref, { marque, modifieLe: F.serverTimestamp() }), 8000); return; }
  // Création : compte dans la limite de publications, dans le même lot (comme un commentaire).
  const lot = F.writeBatch(db);
  lot.set(ref, { ...documentHypothese({ uid, nom: session.nom, a, b, marque }), creeLe: F.serverTimestamp(), modifieLe: F.serverTimestamp() });
  await ajouterLimite(lot, db, F, session);
  await avecDelai(lot.commit(), 8000);
}
export { paireTriee };
