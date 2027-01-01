// Les demandes de l'application (lot F, 1er janv. 2027) : jamais une boîte du navigateur. Leur propre fenêtre, posée
// par-dessus celle qui est déjà ouverte (qui garde son contenu et sa saisie). ×, « Annuler » et Échap ne font rien.
import { echapper } from './commentaires-format.js';
import { bdiArabe } from './arabe-isole.js';

function demander({ titre, corps = '', action, danger = false }, valeur) {
  return new Promise((fini) => {
    const d = document.createElement('dialog');
    d.className = 'fenetre fenetre-confirmer';
    d.innerHTML = `<button type="button" class="fermer" data-non aria-label="Fermer">×</button><h2>${bdiArabe(echapper(titre))}</h2>
      <form method="dialog">${corps}<div class="fenetre-bas"><button type="button" class="btn" data-non>Annuler</button><button class="btn principal${danger ? ' danger-plein' : ''}">${echapper(action)}</button></div></form>`;
    let reponse = null;
    d.addEventListener('click', (e) => { if (e.target.closest('[data-non]')) d.close(); });
    d.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); e.stopPropagation(); reponse = valeur(d); d.close(); });
    d.addEventListener('close', () => { d.remove(); fini(reponse); }, { once: true });
    document.body.append(d);
    d.showModal();
    // Saisie : dans le champ ; confirmation : sur « Annuler », pour qu'Entrée ne détruise rien.
    d.querySelector('input, .fenetre-bas [data-non]').focus();
  });
}

// true seulement si on confirme.
export const confirmer = async ({ titre, texte = '', action = 'Supprimer', danger = true }) =>
  (await demander({ titre, action, danger, corps: texte ? `<p>${bdiArabe(echapper(texte))}</p>` : '' }, () => true)) === true;

// Le texte saisi, ou null si on renonce.
export const demanderTexte = ({ titre, libelle, action = 'Ajouter', type = 'text' }) =>
  demander({ titre, action, corps: `<label>${echapper(libelle)}<input type="${type}" inputmode="${type === 'url' ? 'url' : 'text'}" autocomplete="off" required></label>` }, (d) => d.querySelector('input').value.trim());
