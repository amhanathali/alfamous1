// Page « Idées de projets » : lecture et écriture de ideesProjets/page (une seule fiche, ≈ 300 Ko) et lecture de
// ideesProjets/compte. Une lecture de chaque par visite ; écriture en transaction, avec la ligne du journal dans le même lot.
import { firebase, lireDoc, lireDelai } from './firebase.js';
import { session } from './compte.js';

let memoire = null; // { fiche, horsLigne }
export const oublierIdees = () => { memoire = null; };

export async function lireIdees({ forcer = false } = {}) {
  if (memoire && !forcer && !memoire.horsLigne) return memoire;
  const { db, F } = await firebase();
  const d = await lireDoc(F.doc(db, 'ideesProjets/page'));
  memoire = { fiche: d.exists() ? d.data() : null, horsLigne: d.horsLigne };
  return memoire;
}

// { idée: nombre de membres } ; {} si la lecture échoue (la page se lit sans ces nombres).
export async function lireComptes() {
  try {
    const { db, F } = await firebase();
    const d = await lireDoc(F.doc(db, 'ideesProjets/compte'));
    return (d.exists() && d.data().n) || {};
  } catch { return {}; }
}

// calcul(fiche) -> { fiche (nouvelle), cible, genre, avant, apres } : relit la version actuelle, puis écrit fiche et journal.
async function ecrire(calcul) {
  const { db, F } = await firebase(); const ref = F.doc(db, 'ideesProjets/page');
  const uid = session.utilisateur.uid; let ecrite = null;
  await lireDelai(F.runTransaction(db, async (tr) => {
    const cur = await tr.get(ref);
    const actuelle = cur.exists() ? cur.data() : null;
    const x = calcul(actuelle);
    const version = (actuelle?.version || 0) + 1;
    ecrite = { ...x.fiche, version, majPar: uid };
    tr.set(ref, { ...ecrite, majLe: F.serverTimestamp() });
    tr.set(F.doc(db, `ideesProjets/page/journal/${version}`), { genre: x.genre, cible: x.cible, avant: x.avant, apres: x.apres, par: uid, le: F.serverTimestamp() });
  }), 20000);
  memoire = { fiche: ecrite, horsLigne: false };
  return ecrite;
}

export const installerIdees = (fiche) => ecrire(() => ({ fiche, genre: 'installation', cible: 'page', avant: {}, apres: {} }));

// idee : null pour supprimer. Rend ce qu'il y avait avant (pour annuler), ou null si l'idée n'existait pas.
export async function ecrireIdee(id, idee, genre) {
  let avant = null;
  await ecrire((actuelle) => {
    avant = actuelle.idees[id] || null;
    const idees = { ...actuelle.idees };
    if (idee) idees[id] = idee; else delete idees[id];
    const fiche = { ...actuelle, idees }; delete fiche.majLe;
    return { fiche, genre: genre || (!idee ? 'suppression' : avant ? 'modification' : 'ajout'), cible: id, avant: avant || {}, apres: idee || {} };
  });
  return avant;
}
