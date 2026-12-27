// Carte des thèmes : lecture et écriture de la fiche carteThemes/carte (une seule fiche, ≈ 20 Ko).
// Lecture : une par visite (gardée en mémoire). Écriture : en transaction, avec la ligne du journal dans le même lot ;
// si la version a changé entre-temps (deux onglets), rien n'est écrit : la page relit, dit ce qui a changé et garde la saisie.
import { firebase, lireDoc, lireDelai } from './firebase.js';
import { session } from './compte.js';
import * as D from './donnees.js';
import { construireCarte } from './themes-outils.js';
import { ligneJournal, verifierCarte, delta, appliquer } from './themes-corriger-outils.js';

let memoire = null; // { data, carte (construite), horsLigne }
export const carteEnMemoire = () => memoire;
export const oublierCarte = () => { memoire = null; };

export async function lireCarte({ forcer = false } = {}) {
  if (memoire && !forcer) return memoire;
  const { db, F } = await firebase();
  const d = await lireDoc(F.doc(db, 'carteThemes/carte'));
  if (!d.exists()) throw Object.assign(new Error('La carte des thèmes n\'est pas encore installée.'), { code: 'carte-absente' });
  return rangerCarte(d.data(), d.horsLigne);
}
function rangerCarte(data, horsLigne = false) {
  const net = { ...data }; delete net.majLe;
  memoire = { data: net, carte: construireCarte(net), horsLigne };
  return memoire;
}

let nbVersets = null;
export async function versetsParSourate() {
  if (!nbVersets) nbVersets = Object.fromEntries((await D.sourates()).map((s) => [String(s.n), s.versets]));
  return nbVersets;
}

// Écrit une correction. nouvelle : la fiche entière après le geste ; info : { genre, cible, raison }.
// Rend { ok: true } ou { conflit: true, quoi } (la fiche a changé ailleurs) ou { erreurs } (le découpage est fautif : rien n'est écrit).
export async function ecrireCorrection(attendue, nouvelle, info) {
  const erreurs = verifierCarte(nouvelle, await versetsParSourate());
  if (erreurs.length) return { erreurs };
  const { db, F } = await firebase(); const ref = F.doc(db, 'carteThemes/carte');
  const uid = session.utilisateur.uid;
  let conflit = null;
  await lireDelai(F.runTransaction(db, async (tx) => {
    const cur = await tx.get(ref); const actuelle = cur.data();
    if (actuelle.version !== attendue.data.version) { conflit = actuelle; return; } // la version est dans la fiche : carteEnMemoire() rend { data, carte, horsLigne }
    const version = actuelle.version + 1;
    const net = { ...attendue.data }; delete net.majLe;
    const journal = { ...ligneJournal(info, attendue.data, nouvelle, uid), le: F.serverTimestamp() };
    tx.set(ref, { grands: nouvelle.grands, themes: nouvelle.themes, sourates: nouvelle.sourates, versets: nouvelle.versets, relu: nouvelle.relu, version, majLe: F.serverTimestamp(), majPar: uid });
    tx.set(F.doc(db, `carteThemes/carte/journal/${version}`), journal);
  }), 15000);
  if (conflit) {
    const avant = attendue.data; const apres = rangerCarte(conflit);
    return { conflit: true, quoi: delta(avant, apres.data), version: conflit.version };
  }
  rangerCarte({ ...nouvelle, version: attendue.data.version + 1 });
  return { ok: true, version: attendue.data.version + 1 };
}

// Le journal (admin) : les plus récentes d'abord, par tranches.
export async function lireJournal(max = 30) {
  const { db, F } = await firebase();
  const q = F.query(F.collection(db, 'carteThemes/carte/journal'), F.orderBy('le', 'desc'), F.limit(max));
  return (await lireDelai(F.getDocs(q))).docs.map((x) => ({ version: Number(x.id), ...x.data(), le: x.data().le?.toDate?.() || null }));
}
// Rend la fiche telle qu'elle était avant une ligne du journal (la suite de la correction : ecrireCorrection).
export const sansLigne = (data, ligne) => appliquer(data, ligne.avant);
