// Carte des thèmes : le résultat d'une recherche qui contient un thème ou un grand thème, en liste simple (lot 2 ter, 28 déc. 2026).
// Calculs purs (testés par tests/themes-resultat.test.mjs) : un seul modèle pour un thème, un grand thème ou un croisement.
import { refEcran } from './references.js';
import { croiserThemes, nomGrand } from './themes-outils.js';
import { plages, nbVersets, grouperParSourate, requeteEnvoi, themesFiltres, nomContient } from './themes-table-outils.js';
import { nomPassage, pluriel } from './themes-textes.js';

export const PAS_LIGNES = 50; // passages montrés d'un coup

// Les passages (dans l'ordre du Coran) qui contiennent des versets qui conviennent. Seuls ces versets sont gardés et comptés.
// codes : thèmes cherchés ; grands : grands thèmes cherchés ; refs : seulement parmi ces versets (un verset, une sourate, une racine…).
// Chaque ligne : le passage, ses versets, son nom (le passage entier, ou les plages gardées), le thème du passage qui vient d'un grand
// thème cherché (nommes) et ses autres thèmes (autres), jamais le thème cherché lui-même.
export function construireResultat(c, { codes = [], grands = [], refs = null }) {
  const trouves = croiserThemes(c, codes, refs, grands); const cherches = new Set(codes);
  const lignes = trouves.map(({ passage: p, refs: r }) => {
    const union = [];
    for (const ref of r) { const [s, v] = ref.split(':').map(Number); for (const t of c.themesDe(s, v)) if (!union.includes(t)) union.push(t); }
    const nommes = grands.length ? union.filter((t) => !cherches.has(t) && grands.includes(c.themes[t]?.grand)) : [];
    const autres = union.filter((t) => !cherches.has(t) && !nommes.includes(t));
    const entier = r.length === nbVersets(p);
    return { passage: p, s: p.s, refs: r, nom: entier ? nomPassage(p) : refEcran(plages(r)).split(' ').join(' · '), nommes, autres };
  });
  const toutes = lignes.flatMap((l) => l.refs);
  const codesGrands = [...new Set([...codes.map((k) => c.themes[k]?.grand), ...grands])].filter(Boolean); const grandsEntete = codesGrands.map((g) => nomGrand(c, g));
  return { lignes, sourates: grouperParSourate(lignes, (l) => l.s), refs: toutes, nbVersets: toutes.length, nbPassages: lignes.length,
    grandsEntete, codesGrands, nomsThemes: codes.map((k) => c.themes[k]?.nom || k), nomsGrands: grands.map((g) => nomGrand(c, g)) };
}
export const phraseTotal = (m) => `${pluriel(m.nbVersets, 'verset')} dans ${pluriel(m.nbPassages, 'passage')}`;
// Le bouton d'en-tête : la requête envoyée à la recherche principale, ou null si c'est trop (la liste de la page prend le relais).
export const envoiResultat = (m) => requeteEnvoi(m.refs);

// Une partie de nom lancée sans être choisie (« jour ») : les thèmes dont le nom, puis la description, la contiennent.
// Rien pour une saisie trop courte ou faite de chiffres (un verset, une sourate, une page).
export function themesContenant(c, texte) {
  const t = String(texte || '').trim();
  if (t.length < 2 || /^[\d\s.:\-,+p]+$/i.test(t)) return [];
  const l = themesFiltres(c, t);
  return [...l.filter((k) => nomContient(c, k, t)), ...l.filter((k) => !nomContient(c, k, t))]; // les noms d'abord
}
