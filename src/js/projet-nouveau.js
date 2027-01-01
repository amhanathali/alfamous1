// « Nouveau projet » (lot D, 1er janv. 2027) : un seul formulaire pour la barre du bas et « Mes projets ». Titre, type,
// « Partir d'une recherche récente », Annuler, Créer. Chaque écran fournit sa surface et ce qui suit la création.
import { session } from './compte.js';
import { messageErreur } from './commentaires-format.js';
import { ampouleTitre } from './aides-outils.js';
import { choixTypeHtml, AIDE_TYPES } from './projets-types.js';
import { verifierTitre } from './barre-projet-outils.js';
import { creerProjet, nouveauProjetFenetre } from './projets.js';

// sortie : attribut qui ferme la surface ; quitter() la ferme avant la recherche de départ ; cree(id, titre) : la suite.
export function monterNouveauProjet(zone, { type = 'exploration', sortie, classeChamp = '', classeBas, quitter, cree, apresDepart }) {
  zone.insertAdjacentHTML('beforeend', `<form data-nouveau-projet>
      <label>Titre<input name="titre" maxlength="120" autocomplete="off" dir="auto" data-aide="non"${classeChamp ? ` class="${classeChamp}"` : ''}></label>
      <div class="proj-types-bloc">${choixTypeHtml(type, { article: session.niveau >= 1 })}${ampouleTitre('Types de projet', AIDE_TYPES)}</div>
      <p class="form-msg" role="alert" data-np-msg></p>
      <p><button type="button" class="lien-bouton" data-np-depart>Partir d’une recherche récente</button></p>
      <div class="${classeBas}"><button type="button" class="btn" ${sortie}>Annuler</button><button type="submit" class="btn principal">Créer</button></div></form>`);
  const form = zone.querySelector('[data-nouveau-projet]');
  form.querySelector('[data-np-depart]').addEventListener('click', () => { quitter(); nouveauProjetFenetre(apresDepart); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = verifierTitre(form.titre.value); const msg = form.querySelector('[data-np-msg]');
    if (r.erreur) { msg.textContent = r.erreur; form.titre.focus(); return; }
    const bouton = form.querySelector('[type="submit"]'); bouton.disabled = true; msg.textContent = '';
    try {
      const id = await creerProjet({ titre: r.titre, type: form.querySelector('[name=type]:checked')?.value });
      if (!id) { bouton.disabled = false; return; } // creerProjet a déjà dit pourquoi (limite atteinte)
      await cree(id, r.titre);
    } catch (err) { bouton.disabled = false; msg.textContent = `Je n’ai pas pu créer le projet : ${messageErreur(err)}`; }
  });
  form.titre.focus();
}
