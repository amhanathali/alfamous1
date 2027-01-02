// Premier plan des bulles (infobulles, clavier à l'écran, liste des mentions…), demande de l'auteur (2 déc. 2026).
// Deux règles :
//  1. Une fenêtre modale (<dialog> ouvert par showModal) est placée par le navigateur dans une couche à part, au-dessus
//     de tout z-index, et rend le reste de la page inactif. Une bulle liée à un champ de la fenêtre (ou ouverte pendant
//     qu'une fenêtre est ouverte) se place donc DANS cette fenêtre.
//     Safari sur iPhone coupe au bord de la fenêtre (elle défile) une bulle « fixed » placée dedans : le clavier arabe y était
//     invisible (1er janv. 2027). Une telle bulle passe donc dans la couche supérieure (popover manuel) : plus rien ne la coupe,
//     et elle reste dans la fenêtre, donc active. La dernière montrée est devant.
//  2. Pas de z-index fixe par bulle : un compteur zmax, augmenté de 1 à chaque bulle mise au premier plan (règle de
//     l'ancienne application) ; la dernière ouverte passe devant les autres.
let zmax = 1000;

// Conteneur d'une bulle : la fenêtre ouverte qui contient l'élément de référence, sinon la dernière fenêtre ouverte,
// sinon la page.
export function hote(reference) {
  const fenetre = reference?.closest?.('dialog[open]');
  if (fenetre) return fenetre;
  const ouvertes = typeof document !== 'undefined' ? [...document.querySelectorAll('dialog[open]')] : [];
  return ouvertes.at(-1) ?? document.body;
}

// Met la bulle au premier plan : dans le bon conteneur, au-dessus des bulles déjà ouvertes. Renvoie la bulle.
export function premierPlan(bulle, reference) {
  const h = hote(reference);
  if (bulle.parentElement !== h) h.append(bulle);
  bulle.style.zIndex = String(++zmax);
  hisser(bulle, h.tagName === 'DIALOG');
  return bulle;
}

// Seulement dans une fenêtre, et pour une bulle « fixed » : ailleurs, rien ne change.
function hisser(bulle, dansFenetre) {
  redescendre(bulle);
  if (!dansFenetre || !bulle.showPopover || getComputedStyle(bulle).position !== 'fixed') return;
  bulle.setAttribute('popover', 'manual');
  bulle.showPopover();
}

// Bulle fermée ou rendue à la page : elle redevient un élément ordinaire.
export function redescendre(bulle) {
  if (!bulle.hasAttribute?.('popover')) return;
  if (bulle.matches(':popover-open')) bulle.hidePopover();
  bulle.removeAttribute('popover');
}

export const zActuel = () => zmax;
