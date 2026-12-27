// Carte des thèmes : ce que l'installation écrirait, sans rien écrire (testé par tests/themes-installer.test.mjs).
// Relançable : une sourate déjà corrigée par l'auteur est montrée, jamais écrasée ; seul ce qui manque est ajouté.
import { lireFichierCarte, verifierLigne } from '../../src/js/themes-outils.js';

export const SOURATES_LUES = ['2', '11', '36']; // lues en entier par claude.ai ; les autres : seul le début de chaque verset
export const relusDeDepart = () => Object.fromEntries(Array.from({ length: 114 }, (_, i) => [String(i + 1), SOURATES_LUES.includes(String(i + 1)) ? 'lu' : 'debut']));

// depart : texte du fichier de départ ; actuelle : la fiche en service (ou null) ; versetsParSourate : { '1': 7, … }
export function planInstaller(depart, actuelle, versetsParSourate) {
  const lu = lireFichierCarte(depart); const erreurs = [...lu.erreurs];
  const codes = new Set(Object.keys(lu.themes));
  for (const [s, ligne] of Object.entries(lu.sourates)) erreurs.push(...verifierLigne(ligne, versetsParSourate[s], codes).map((e) => `Sourate ${s} : ${e}`));
  if (erreurs.length) return { erreurs };
  if (!actuelle) {
    return { erreurs, action: 'creer', carte: { grands: lu.grands, themes: lu.themes, sourates: lu.sourates, versets: lu.versets, relu: relusDeDepart() },
      ajouts: { grands: Object.keys(lu.grands).length, themes: Object.keys(lu.themes).length, sourates: Object.keys(lu.sourates).length }, gardees: [] };
  }
  // Relance : seul ce qui manque est ajouté ; ce qui existe déjà et diffère est montré, jamais remplacé.
  const ajouts = { grands: {}, themes: {}, sourates: {}, relu: {} }; const gardees = [];
  for (const [k, v] of Object.entries(lu.grands)) if (!(k in actuelle.grands)) ajouts.grands[k] = v;
  for (const [k, v] of Object.entries(lu.themes)) if (!(k in actuelle.themes)) ajouts.themes[k] = v;
  const departRelu = relusDeDepart();
  for (const [s, l] of Object.entries(lu.sourates)) {
    if (!(s in actuelle.sourates)) { ajouts.sourates[s] = l; if (!(s in actuelle.relu)) ajouts.relu[s] = departRelu[s]; }
    else if (actuelle.sourates[s] !== l) gardees.push(s);
  }
  const n = Object.values(ajouts).reduce((t, x) => t + Object.keys(x).length, 0);
  return { erreurs, action: n ? 'completer' : 'a-jour', ajouts, gardees, n };
}
