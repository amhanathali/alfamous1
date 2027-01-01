// Carte des thèmes : une liste de versets (carte compacte commune, carte-verset.js), la barre commune (choisir, copier, garder dans un projet : selection.js),
// un cadre qui défile, le compteur « affichés / total » et « Afficher la suite » (rien n'est chargé d'un coup).
import { echapper, messageErreur } from './commentaires-format.js';
import { barreListe } from './selection.js';
import { cartesCompactes } from './carte-verset.js';

const PAS = 40;
const nb = (n) => n.toLocaleString('fr-CA');

// recherche : de quoi refaire la recherche dans un projet (objet) ; sans elle, « Ajouter à un projet » n'est pas proposé.
export function listeVersets(zone, refs, { origine, recherche = null, titre = 'Versets' }) {
  if (!refs.length) { zone.innerHTML = '<p class="aide">Aucun verset.</p>'; return; }
  zone.innerHTML = `${barreListe(refs, origine, recherche)}
    <p class="discret" data-liste-compte role="status"></p>
    <div class="croiser-cadre" tabindex="0" aria-label="${echapper(titre)}" data-liste-cadre></div>
    <p class="message erreur" data-liste-erreur role="alert" hidden></p>
    <p><button type="button" class="btn" data-liste-plus hidden>Afficher la suite</button></p>`;
  const cadre = zone.querySelector('[data-liste-cadre]'); const compte = zone.querySelector('[data-liste-compte]');
  const plus = zone.querySelector('[data-liste-plus]'); const erreur = zone.querySelector('[data-liste-erreur]');
  let n = 0; let enCours = null;
  const suite = () => { if (n >= refs.length) return Promise.resolve(); enCours ||= lireSuite().finally(() => { enCours = null; }); return enCours; };
  // « Écouter » suit cette liste : charger la suite jusqu'au verset demandé.
  cadre.listeEcoute = { refs, montrer: async (ref) => { const i = refs.indexOf(ref); while (n <= i) { const avant = n; await suite(); if (n === avant) break; } } };
  async function lireSuite() {
    plus.disabled = true; erreur.hidden = true;
    const lot = refs.slice(n, n + PAS);
    try {
      cadre.insertAdjacentHTML('beforeend', await cartesCompactes(lot));
      n += lot.length;
    } catch (e) { erreur.textContent = `Je n’ai pas pu lire ces versets : ${messageErreur(e)} Touche « Afficher la suite » pour réessayer.`; erreur.hidden = false; }
    plus.disabled = false;
    compte.textContent = `${nb(n)} affichés / ${nb(refs.length)} au total`;
    plus.hidden = n >= refs.length;
  }
  plus.addEventListener('click', suite);
  suite();
}
