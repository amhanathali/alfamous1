// Rappels du passage entre la recherche principale et la carte des thèmes (28 déc. 2026) : jamais de renvoi automatique, une seule
// commande, dans le menu « loupe … » des deux champs. Ces phrases la rappellent quand une recherche ne donne rien.
import { echapper } from './commentaires-format.js';
import { htmlNom } from './themes-noms.js';

// Carte : rien trouvé, ou saisie que la carte ne prend pas en charge (« p 50 »).
export const rappelPrincipale = (q) => `<p class="aide">Ce n’est peut-être pas pour la carte : la recherche principale (loupe <b>…</b> › Recherche principale) cherche « ${echapper(q)} » dans le Coran, les interprétations et le lexique.</p>`;

// Recherche principale : rien trouvé, et la saisie contient un nom de thème. Ajoute le rappel sous le message « Aucun verset… ».
export async function rappelCarte(zone, saisie) {
  try {
    const q = String(saisie || '').trim(); if (!q || !zone?.isConnected) return;
    const { carteLisible } = await import('./themes-lecture.js'); const c = await carteLisible(); if (!c) return;
    const { decouperSaisie } = await import('./themes-index.js');
    const { criteres } = decouperSaisie(c, q);
    if (!criteres.length || !zone.isConnected) return;
    zone.insertAdjacentHTML('beforeend', `<p class="aide">« ${htmlNom(criteres.map((x) => x.texte).join(' · '))} » est un nom de thème de la carte : la recherche principale ne connaît pas les thèmes. Ouvre la carte avec la loupe <b>…</b> › Carte des thèmes.</p>`);
  } catch { /* le rappel est facultatif */ }
}
