// Mots de liaison du Coran (pronoms, prépositions, relatifs, négations…) : dans le dossier de l'Atelier d'interprétation,
// ils sont classés à part des amis significatifs. Rien n'est retiré : un bloc séparé les garde consultables.
// Règle (24 déc. 2026, décidée avec l'auteur), sur la clé exacte de donnees/racines.json, la chedda comptant pour une
// lettre doublée (ربب a donc 3 lettres et reste significative) :
//   1. une racine de 1 ou 2 lettres est un mot de liaison ;
//   2. sauf les lettres isolées de début de sourate et les courtes racines qui portent un sens (listes ci-dessous) ;
//   3. plus une courte liste de mots de 3 lettres ou plus que le critère de longueur ne voit pas.
// Fonctions pures : tests/mots-liaison.test.mjs.

// Lettres isolées en tête de certaines sourates : pas des mots de liaison.
export const LETTRES_ISOLEES = ['ص', 'ق', 'ن', 'حم', 'طس', 'طه', 'يس', 'كهيعص'];

// Racines courtes qui portent un sens : restent significatives (à corriger ici si l'auteur le décide).
export const COURTES_SIGNIFIANTES = ['دم', 'كل', 'ذو', 'أي', 'كم', 'بل', 'هل'];

// Mots de 3 lettres ou plus qui sont des mots de liaison (relatifs, démonstratifs, prépositions, pronoms).
export const LONGUES_LIAISON = ['إلى', 'إلا', 'على', 'إذا', 'الذي', 'الذين', 'أيها', 'أنتم', 'كذلك', 'ماذا', 'هؤلاء', 'أولأ'];

const lettres = (racine) => [...String(racine)].length;
const isolees = new Set(LETTRES_ISOLEES);
const signifiantes = new Set(COURTES_SIGNIFIANTES);
const longues = new Set(LONGUES_LIAISON);

export function estLiaison(racine) {
  const r = String(racine || '');
  if (!r) return false;
  if (longues.has(r)) return true;
  if (isolees.has(r) || signifiantes.has(r)) return false;
  return lettres(r) <= 2;
}

// Sépare une liste d'amis [{ racine, … }] en { significatifs, liaison }, l'ordre étant gardé.
export function separerLiaison(liste) {
  const significatifs = []; const liaison = [];
  for (const x of liste) (estLiaison(x.racine) ? liaison : significatifs).push(x);
  return { significatifs, liaison };
}
