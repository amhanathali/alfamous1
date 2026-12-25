// Copie locale d'un chapitre de livre : écran (voir livres-copie-outils.js). Branchée par livres.js sur le chapitre ouvert.
import { cleCopie, ecrireCopie, lireCopie, effacerCopie, copieAProposer } from './livres-copie-outils.js';
import { avis } from './avis.js';

const stockage = () => { try { return window.localStorage; } catch { return null; } };

// form : formulaire du chapitre ; ed : éditeur riche (poser) ; lireForm() : { travail, titre } ; change() : modifié depuis le
// dernier enregistrement ; modifieLe : ms de la dernière écriture du chapitre. Rend { effacer } (appelé après un enregistrement).
export function equiperCopieChapitre({ form, ed, livre, c, lireForm, change, modifieLe = 0 }) {
  const s = stockage();
  if (!s) return { effacer() {} };
  const cle = cleCopie(livre.id, c.id);
  let dit = false;
  const garder = () => {
    if (!form.isConnected) return;
    if (!change()) { effacerCopie(s, cle); return; }
    const d = lireForm();
    if (!ecrireCopie(s, cle, d) && !dit) { dit = true; avis('Cette copie du chapitre n’a pas pu être gardée sur l’appareil (stockage plein) : enregistre bientôt.', { duree: 10000 }); }
  };
  let minuterie = null;
  form.addEventListener('input', () => { clearTimeout(minuterie); minuterie = setTimeout(garder, 1500); });
  // À la sortie (rechargement, onglet masqué) : tout de suite. Un chapitre retiré de la page n'écrit plus rien et retire ses écouteurs.
  const surSortie = () => { if (!form.isConnected) { retirer(); return; } clearTimeout(minuterie); garder(); };
  const surVisibilite = () => { if (document.visibilityState === 'hidden') surSortie(); };
  const retirer = () => { clearTimeout(minuterie); window.removeEventListener('pagehide', surSortie); document.removeEventListener('visibilitychange', surVisibilite); };
  window.addEventListener('pagehide', surSortie);
  document.addEventListener('visibilitychange', surVisibilite);

  // Copie plus récente que le chapitre enregistré : proposée en haut du formulaire.
  const copie = lireCopie(s, cle);
  if (copieAProposer(copie, c, modifieLe)) {
    const b = document.createElement('div');
    b.className = 'bandeau-local'; b.setAttribute('role', 'status');
    b.innerHTML = `Une copie de ce chapitre, plus récente que celui qui est enregistré (${new Date(copie.t).toLocaleString('fr-CA')}), est gardée sur cet appareil. <button class="btn" type="button" data-copie="reprendre">La reprendre</button> <button class="lien-bouton" type="button" data-copie="ignorer">L’ignorer</button>`;
    form.prepend(b);
    b.addEventListener('click', (e) => {
      const a = e.target.closest('[data-copie]'); if (!a) return;
      if (a.dataset.copie === 'reprendre') {
        ed.poser(copie.travail);
        if (form.titre) form.titre.value = copie.titre || form.titre.value;
        form.dispatchEvent(new Event('input', { bubbles: true })); // l'enregistrement automatique reprend
        avis('Copie reprise : elle s’enregistrera toute seule, ou touche « Enregistrer ».');
      } else effacerCopie(s, cle);
      b.remove();
    });
  }
  return { effacer: () => { clearTimeout(minuterie); effacerCopie(s, cle); } };
}
