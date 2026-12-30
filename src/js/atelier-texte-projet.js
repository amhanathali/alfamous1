// Atelier : le texte qu'un projet a mis dans « Le texte à étudier » (29 déc. 2026). Un projet supprimé ne doit pas y laisser son
// titre et ses versets — sauf si le membre a modifié le texte. On garde ce qui a été mis, pour le comparer au moment de la suppression.
import { cleBrouillon, effacerBrouillon, lireBrouillon, TAILLE_MAX } from './brouillon-local.js';

const CLE = 'atelier:texte-projet';
const cle = () => cleBrouillon('#/atelier', 'atelier-source');

export function noterTexteDeProjet(projet, texte) {
  try { if (projet) localStorage.setItem(CLE, JSON.stringify({ projet, texte })); else localStorage.removeItem(CLE); } catch { /* stockage plein ou absent */ }
}
// Appelé quand un projet est supprimé, ici ou sur un autre appareil. L'Atelier, s'il est chargé, l'apprend par « atelier-vider-texte ».
export function texteDuProjetEfface(id) {
  try {
    const n = JSON.parse(localStorage.getItem(CLE) || 'null');
    if (!n || n.projet !== id) return;
    localStorage.removeItem(CLE);
    const brouillon = lireBrouillon(localStorage, cle());
    if (brouillon?.texte === n.texte.slice(0, TAILLE_MAX)) effacerBrouillon(localStorage, cle());
    document.dispatchEvent(new CustomEvent('atelier-vider-texte', { detail: { texte: n.texte } }));
  } catch { /* sans stockage local : rien à effacer */ }
}
