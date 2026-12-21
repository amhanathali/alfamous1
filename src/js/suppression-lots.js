// Suppression d'un contenu et de ce qu'il contient, par paquets (lot G de l'audit, 21 déc. 2026). Firestore refuse un
// envoi de plus de 500 écritures : une discussion très suivie ne pouvait plus être supprimée. Les éléments rattachés
// partent d'abord, le contenu en dernier : interrompue, la suppression se relance et ne laisse pas d'orphelins.
export const PAR_LOT = 450;

// rattaches : références à effacer d'abord ; finals : à effacer ensemble, dans le dernier envoi (le contenu, son adresse).
export function decouper(rattaches, finals = [], taille = PAR_LOT) {
  if (finals.length > taille) throw new Error('Trop de documents à effacer ensemble.');
  const lots = [];
  for (let i = 0; i < rattaches.length; i += taille) lots.push(rattaches.slice(i, i + taille));
  const dernier = lots.at(-1);
  if (dernier && dernier.length + finals.length <= taille) dernier.push(...finals);
  else if (finals.length) lots.push([...finals]);
  return lots;
}

export async function supprimerEnLots(db, F, rattaches, finals = [], attendre = (p) => p) {
  for (const refs of decouper(rattaches, finals)) {
    const lot = F.writeBatch(db);
    for (const ref of refs) lot.delete(ref);
    await attendre(lot.commit());
  }
}
