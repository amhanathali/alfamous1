// Ménage de Storage (lot F de l'audit, constat S4, 14 déc. 2026) : chaque nuit, efface les dossiers de fichiers
// (notes, Biblio, livres de travail, articles) dont le document n'existe pas ou appartient à un autre, quand leur
// fichier le plus récent a plus de GARDE_JOURS jours. Règles dans menage-stockage-outils.js.
// Aussi appelé par scripts/menage-stockage.mjs (contrôle en lecture seule avant d'activer, ou ménage à la main).
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { dossiersAExaminer, estOrphelin } from './menage-stockage-outils.js';
import { utiliseParMembre } from './quota-outils.js';

const RACINES = ['notes/', 'biblio/', 'livres/', 'articles/'];

// effacer : false pour seulement lister. Rend [{ prefixe, fichiers }] des dossiers orphelins.
export async function menageStockage({ effacer = true, maintenant = Date.now(), bucket = getStorage().bucket(), db = getFirestore() } = {}) {
  const fichiers = [];
  for (const prefix of RACINES) {
    const [liste] = await bucket.getFiles({ prefix, autoPaginate: true });
    for (const f of liste) fichiers.push({ name: f.name, updated: f.metadata?.updated, size: Number(f.metadata?.size) || 0 });
  }
  const dossiers = dossiersAExaminer(fichiers, maintenant);
  const orphelins = [];
  for (let i = 0; i < dossiers.length; i += 100) {
    const lot = dossiers.slice(i, i + 100);
    const docs = await db.getAll(...lot.map((d) => db.doc(d.doc)));
    lot.forEach((d, j) => { if (estOrphelin(d, docs[j].exists ? docs[j].data() : null)) orphelins.push(d); });
  }
  const resultat = orphelins.map((d) => ({ prefixe: d.prefixe, fichiers: fichiers.filter((f) => f.name.startsWith(d.prefixe)).length }));
  if (effacer) for (const d of orphelins) await bucket.deleteFiles({ prefix: d.prefixe });
  // Espace par membre (quota-outils.js) : recalculé sur ce qui reste, après les effacements ; rattrape les écarts du compteur
  if (effacer) {
    const restants = fichiers.filter((f) => !orphelins.some((o) => f.name.startsWith(o.prefixe)));
    const parMembre = utiliseParMembre(restants);
    const uids = new Set([...parMembre.keys(), ...(await db.collection('stockage').get()).docs.map((d) => d.id)]);
    for (const uid of uids) {
      await db.doc(`stockage/${uid}`).set({ utilise: parMembre.get(uid) || 0, misAJourLe: new Date() }, { merge: true });
    }
  }
  return resultat;
}
