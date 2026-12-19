// Commandes récentes du menu ☰ (19 déc. 2026) : gardées sur l'appareil et, pour un membre connecté, synchronisées sur
// toutes ses machines dans le document privé recents/{uid} (lu et écrit par son seul titulaire ; firestore.rules),
// comme l'historique des recherches. Fusion : la dernière ouverture de chaque page l'emporte (services.js).
import { firebase, avecDelai } from './firebase.js';
import { session } from './compte.js';
import { noterRecent, fusionnerRecents, normaliserRecents } from './services.js';

let liste = [];
let proprietaire; // uid, ou null pour un visiteur ; undefined = pas encore lu
let minuterie = null;
let surMaj = () => {};

const cle = () => `menuRecents:${proprietaire || 'visiteur'}`;
function lireLocal() {
  try { return normaliserRecents(JSON.parse(localStorage.getItem(cle()) || '[]')); } catch { return []; }
}
function ecrireLocal() { try { localStorage.setItem(cle(), JSON.stringify(liste)); } catch { /* navigation privée */ } }

// À appeler quand le menu est redessiné : suit le changement de compte et lance la première synchronisation.
function aligner() {
  const uid = session.utilisateur?.uid || null;
  if (uid === proprietaire) return;
  proprietaire = uid;
  liste = lireLocal();
  if (uid) synchroniser();
}

export function recentsActuels() { aligner(); return liste; }

// Fonction rappelée quand la copie du compte change la liste (le menu se redessine).
export function surMajRecents(f) { surMaj = f; }

export function noterPage(hash) {
  aligner();
  const mis = noterRecent(liste, hash, session.niveau);
  if (JSON.stringify(mis) === JSON.stringify(liste)) return liste;
  liste = mis;
  ecrireLocal();
  if (proprietaire) { clearTimeout(minuterie); minuterie = setTimeout(synchroniser, 4000); }
  return liste;
}

async function synchroniser() {
  const uid = session.utilisateur?.uid;
  if (!uid || uid !== proprietaire) return;
  try {
    const { db, F } = await firebase();
    const ref = F.doc(db, `recents/${uid}`);
    const avant = JSON.stringify(liste);
    await avecDelai(F.runTransaction(db, async (tr) => {
      const snap = await tr.get(ref);
      const distant = snap.exists() ? snap.data().liste || [] : [];
      const fusion = fusionnerRecents(liste, distant);
      if (uid !== proprietaire) return;
      liste = fusion;
      if (JSON.stringify(fusion) !== JSON.stringify(normaliserRecents(distant))) tr.set(ref, { liste: fusion, majLe: F.serverTimestamp() });
    }));
    ecrireLocal();
    if (JSON.stringify(liste) !== avant) surMaj();
  } catch { /* hors ligne ou refus : la copie de l'appareil reste, nouvel essai à la prochaine page */ }
}

// En quittant la page ou en passant à une autre application : envoi tout de suite.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && proprietaire) { clearTimeout(minuterie); synchroniser(); } });
