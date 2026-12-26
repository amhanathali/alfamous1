// Brouillon local d'un champ d'écriture (20 déc. 2026) : branché par editeur.js sur les champs « texte » neufs.
// Garde ce qu'on écrit sur l'appareil (7 jours), le reprend si l'on revient sur la page, l'efface à la publication.
import { cleBrouillon, ecrireBrouillon, lireBrouillon, effacerBrouillon, ageBrouillon } from './brouillon-local.js';

const stockage = () => { try { return window.localStorage; } catch { return null; } };

// Champs suivis : zone d'écriture neuve (vide au départ), ou formulaire de commentaire / de réponse (déjà rempli par la
// copie en mémoire). Ni une modification d'un texte publié, ni Contact et la Biblio (qui gardent leurs propres brouillons).
export function champSuivi(champ) {
  if (champ.name !== 'texte' || /^message/.test(champ.dataset.aide || '')) return false;
  if (champ.closest('[data-com-edition], [data-edition-rep]')) return false;
  if (champ.dataset.brouillon === 'oui') return true; // page qui redessine le champ avec le texte déjà tapé (Atelier, 26 déc. 2026)
  return champ.value === '' || !!champ.closest('[data-com-form], #repondre');
}

export function brancherBrouillon(champ, boite) {
  const s = stockage();
  if (!s || !champSuivi(champ)) return;
  const cle = cleBrouillon(location.hash, champ.dataset.aide || champ.name);
  const bandeau = boite.querySelector('.ed-brouillon');
  const dire = (txt) => { bandeau.querySelector('[data-texte]').textContent = txt; bandeau.hidden = !txt; };

  if (champ.value === '') {
    const b = lireBrouillon(s, cle);
    if (b) {
      champ.value = b.texte;
      champ.dispatchEvent(new Event('editeur:base')); // point de départ de ↶
      champ.dispatchEvent(new Event('input', { bubbles: true })); // compteurs, copie en mémoire
      dire(`Brouillon repris (écrit ${ageBrouillon(b.le)}).`);
    }
  }
  bandeau.querySelector('[data-ed="brouillon-non"]').addEventListener('click', () => {
    effacerBrouillon(s, cle); champ.value = ''; champ.dispatchEvent(new Event('input', { bubbles: true })); dire(''); champ.focus();
  });

  let minuterie = null;
  // Le délai de 400 ms et la sortie de page n'écrivent que si le champ est encore dans la page : un champ retiré n'écrase
  // pas le brouillon de celui qui l'a remplacé.
  const garder = () => { clearTimeout(minuterie); if (!champ.isConnected) { retirer(); return; } ecrireBrouillon(s, cle, champ.value); };
  champ.addEventListener('input', () => {
    clearTimeout(minuterie); minuterie = setTimeout(garder, 400);
  });
  // Un champ retiré de la page (page redessinée) ne doit plus rien écrire : sinon, au rechargement, son ancien texte
  // remplacerait le brouillon du champ qui l'a remplacé (texte perdu, 26 déc. 2026). Ses écouteurs se retirent seuls.
  const surSortie = () => garder();
  const surVisibilite = () => { if (document.visibilityState === 'hidden') surSortie(); };
  const retirer = () => { window.removeEventListener('pagehide', surSortie); document.removeEventListener('visibilitychange', surVisibilite); };
  window.addEventListener('pagehide', surSortie);
  document.addEventListener('visibilitychange', surVisibilite);

  // Publication : le brouillon part dès que le champ est vide ou disparu (page redessinée) ; un échec le garde.
  champ.form?.addEventListener('submit', () => {
    clearTimeout(minuterie);
    const debut = Date.now();
    const verifier = () => {
      if (!champ.isConnected || champ.value === '') { effacerBrouillon(s, cle); return; }
      if (Date.now() - debut < 20000) setTimeout(verifier, 500);
    };
    setTimeout(verifier, 500);
  });
}
