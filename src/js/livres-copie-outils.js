// Copie locale d'un chapitre de livre en cours de modification (26 déc. 2026) : si Firestore ne répond pas (ou si la page
// est rechargée avant l'enregistrement, toutes les 30 s), le texte reste sur l'appareil et est proposé à la réouverture.
// Fonctions pures (le stockage est passé en paramètre) : testées par tests/livres-copie.test.mjs.
export const PREFIXE_COPIE = 'alfamousCopieChapitre:';
export const GARDE_COPIE_MS = 14 * 24 * 3600 * 1000;
export const cleCopie = (livreId, chapitreId) => `${PREFIXE_COPIE}${livreId}/${chapitreId}`;

// Rend true si la copie a été écrite ; false (stockage plein ou absent) : l'appelant le dit à l'écran.
export function ecrireCopie(stockage, cle, { travail, titre }, maintenant = Date.now()) {
  try { stockage.setItem(cle, JSON.stringify({ travail: String(travail), titre: String(titre ?? ''), t: maintenant })); return true; } catch { return false; }
}
export function lireCopie(stockage, cle, maintenant = Date.now()) {
  try {
    const brut = stockage.getItem(cle);
    if (!brut) return null;
    const d = JSON.parse(brut);
    if (typeof d?.travail !== 'string' || !Number.isFinite(d.t) || maintenant - d.t > GARDE_COPIE_MS) { stockage.removeItem(cle); return null; }
    return { travail: d.travail, titre: typeof d.titre === 'string' ? d.titre : '', t: d.t };
  } catch { return null; }
}
export function effacerCopie(stockage, cle) { try { stockage.removeItem(cle); } catch { /* rien */ } }

// La copie vaut d'être proposée si elle diffère du chapitre enregistré ET n'est pas plus ancienne que lui
// (modifieLe : millisecondes de la dernière écriture du chapitre, 0 si inconnue).
export function copieAProposer(copie, chapitre, modifieLe = 0) {
  if (!copie) return false;
  if (copie.travail === (chapitre.travail ?? '') && copie.titre === (chapitre.titre ?? '')) return false;
  return copie.t > modifieLe + 1000;
}
