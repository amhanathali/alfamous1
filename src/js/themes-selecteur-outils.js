// Carte des thèmes : le sélecteur « Rechercher par thèmes » (calculs purs, testés par tests/themes-selecteur.test.mjs).
import { plierNom } from './themes-index.js';
import { nomGrand } from './themes-outils.js';
import { formesNom, sansArabe } from './themes-noms.js';

export const MESSAGE_AUCUN_THEME = 'Aucun thème. Essaie un autre mot.';

// Tous les thèmes de la carte, par ordre alphabétique du nom (accents et macrons rangés avec leur lettre) : [{ code, nom }].
export const themesAlphabetiques = (c) => Object.entries(c?.themes || {})
  .filter(([, t]) => t?.nom)
  .map(([code, t]) => ({ code, nom: t.nom }))
  .sort((a, b) => plierNom(sansArabe(a.nom)).localeCompare(plierNom(sansArabe(b.nom)), 'fr'));

const contient = (nom, q) => formesNom(nom).some((f) => plierNom(f).includes(q));
// Le filtre : une partie du nom (avec ou sans son arabe), accents et voyelles longues ignorés ; filtre vide = tous les thèmes.
export function filtrerThemes(liste, filtre) {
  const q = plierNom(filtre);
  return q ? liste.filter((x) => contient(x.nom, q)) : liste;
}

// Versets distincts d'un ou de plusieurs thèmes (réunion : un verset commun à deux thèmes n'est compté qu'une fois).
export function nbVersets(c, codes) {
  const refs = new Set();
  for (const code of codes) for (const ref of c?.refsTheme?.get(code) || []) refs.add(ref);
  return refs.size;
}

// Les thèmes groupés par grand thème (30 déc. 2026) : les grands thèmes dans l'ordre de la table « Rechercher par catégories de thèmes »
// (ordre des codes), sous chacun ses thèmes par ordre alphabétique : [{ grand, nom, versets, themes: [{ code, nom, versets }] }]. Un grand thème sans thème n'a pas de groupe.
// Les nombres sont calculés ici, une fois par carte : le filtre ne les recalcule pas (le grand thème garde son total).
export function groupesThemes(c) {
  const tous = themesAlphabetiques(c);
  return Object.keys(c?.grands || {}).sort()
    .map((g) => ({ grand: g, nom: nomGrand(c, g), themes: tous.filter((x) => c.themes[x.code].grand === g).map((x) => ({ ...x, versets: nbVersets(c, [x.code]) })) }))
    .map((g) => ({ ...g, versets: nbVersets(c, g.themes.map((x) => x.code)) }))
    .filter((g) => g.themes.length);
}

// Le filtre sur les groupes : un thème qui contient le texte garde son intertitre ; si le texte est dans le nom du grand thème, tout son groupe
// s'affiche ; les groupes vides disparaissent ; filtre vide = tout.
export function filtrerGroupes(groupes, filtre) {
  const q = plierNom(filtre);
  if (!q) return groupes;
  return groupes.map((g) => (contient(g.nom, q) ? g : { ...g, themes: filtrerThemes(g.themes, filtre) })).filter((g) => g.themes.length);
}
