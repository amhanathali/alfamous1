// Carte des thèmes : petits gestes de navigation sans redessiner la page (DOM). Un envoi (Chercher, Croiser, Comparer) ne remplace
// ni le formulaire ni ses champs : seule la zone du résultat change, l'adresse est mise à jour sans relancer le routeur.
import { analyserRequete } from './recherche.js';
import { echapper } from './commentaires-format.js';

// Met l'adresse à jour (retour arrière possible) sans déclencher « hashchange » : la page ne se redessine pas.
export function pousserAdresse(hash) {
  if (location.hash === hash) return;
  history.pushState(history.state, '', `${location.pathname}${location.search}${hash}`);
}
const reduit = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
// Le bas de l'en-tête fixe (≈ 125 px à 390 px : barre, fil d'Ariane) : un résultat amené plus haut aurait sa première ligne cachée.
export const basEntete = () => Math.ceil(document.querySelector('.entete')?.getBoundingClientRect().bottom || 0);
// Amène le résultat sous les yeux, juste sous l'en-tête, s'il est hors de l'écran ou caché par l'en-tête.
export function amener(el) {
  if (!el?.isConnected) return;
  const haut = basEntete() + 8; const r = el.getBoundingClientRect();
  if (r.top > window.innerHeight * 0.6 || r.top < haut) window.scrollTo({ top: Math.max(0, window.scrollY + r.top - haut), behavior: reduit() ? 'auto' : 'smooth' });
}
// Un champ de texte : étiquette reliée par for/id (le champ n'est pas dans le <label>), bouton « Effacer » qui vide sans clavier.
export function champEffacable({ id, nom, libelle, valeur = '', arabe = false, placeholder = '', aide = '' }) {
  return `<label for="${id}">${libelle}${aide}</label><div class="themes-champ"><input id="${id}" name="${nom}" value="${echapper(valeur)}" autocomplete="off" enterkeyhint="go"${arabe ? ' lang="ar"' : ''} placeholder="${echapper(placeholder)}">
    <button type="button" class="btn themes-effacer" data-effacer="${id}" aria-label="Effacer ce champ" title="Effacer ce champ">Effacer</button></div>`;
}
export function brancherEffacer(racine) {
  racine.addEventListener('click', (e) => { const b = e.target.closest('[data-effacer]'); if (!b) return; const i = racine.querySelector(`#${b.dataset.effacer}`); if (i) { i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); i.focus(); } });
}
// Un verset, une plage, une série ou une sourate ne se croisent pas : on les propose à « Chercher » (null si c'est autre chose).
export function genreDeReference(q) {
  const a = analyserRequete(String(q || '').trim());
  if (a.type === 'versets') return a.de === a.a ? 'verset' : 'plage';
  return a.type === 'serie' ? 'serie' : a.type === 'sourate' ? 'sourate' : null;
}
export const LIBELLE_VOIR = { verset: 'Voir ce verset dans la carte', plage: 'Voir ces versets dans la carte', serie: 'Voir ces versets dans la carte', sourate: 'Voir cette sourate dans la carte' };
