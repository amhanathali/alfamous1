// Carte des thèmes : le sélecteur « Rechercher par thèmes » (calculs purs, testés par tests/themes-selecteur.test.mjs).
import { plierNom } from './themes-index.js';
import { nomGrand } from './themes-outils.js';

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

// Les thèmes groupés par grand thème (30 déc. 2026) : les grands thèmes dans l'ordre de la table « Rechercher par catégories de thèmes »
// (ordre des codes), sous chacun ses thèmes par ordre alphabétique : [{ grand, nom, themes: [{ code, nom }] }]. Un grand thème sans thème n'a pas de groupe.
export function groupesThemes(c) {
  const tous = themesAlphabetiques(c);
  return Object.keys(c?.grands || {}).sort()
    .map((g) => ({ grand: g, nom: nomGrand(c, g), themes: tous.filter((x) => c.themes[x.code].grand === g) }))
    .filter((g) => g.themes.length);
}

// Le filtre sur les groupes : un thème qui contient le texte garde son intertitre ; si le texte est dans le nom du grand thème, tout son groupe
// s'affiche ; les groupes vides disparaissent ; filtre vide = tout.
export function filtrerGroupes(groupes, filtre) {
  const q = plierNom(filtre);
  if (!q) return groupes;
  return groupes.map((g) => (plierNom(g.nom).includes(q) ? g : { ...g, themes: filtrerThemes(g.themes, filtre) })).filter((g) => g.themes.length);
}
