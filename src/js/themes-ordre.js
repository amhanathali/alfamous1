// Carte des thèmes : une réponse lente n'écrase jamais la suivante. Un seul compteur pour toutes les vues (verset, sourate, recherche,
// critères, Parcourir, Comparer) : chaque vue démarre avec `demarrer()` et vérifie `ok()` après chaque attente avant d'écrire.
export function creerOrdre() {
  let n = 0;
  return { demarrer() { const mien = ++n; return () => mien === n; } };
}
