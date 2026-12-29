// Carte des thèmes : le sélecteur « Rechercher par thèmes » (calculs purs, testés par tests/themes-selecteur.test.mjs).
import { plierNom } from './themes-index.js';

export const MESSAGE_AUCUN_THEME = 'Aucun thème. Essaie un autre mot.';

// Tous les thèmes de la carte, par ordre alphabétique du nom (accents et macrons rangés avec leur lettre) : [{ code, nom }].
export const themesAlphabetiques = (c) => Object.entries(c?.themes || {})
  .filter(([, t]) => t?.nom)
  .map(([code, t]) => ({ code, nom: t.nom }))
  .sort((a, b) => plierNom(a.nom).localeCompare(plierNom(b.nom), 'fr'));

// Le filtre : une partie du nom, accents et voyelles longues ignorés ; filtre vide = tous les thèmes.
export function filtrerThemes(liste, filtre) {
  const q = plierNom(filtre);
  return q ? liste.filter((x) => plierNom(x.nom).includes(q)) : liste;
}
