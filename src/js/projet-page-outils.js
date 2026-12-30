// Page d'un projet : les morceaux calculés sans navigateur (tests/projets-types.test.mjs).
import { echapper } from './commentaires-format.js';
import { bdiArabe } from './arabe-isole.js';

// Une ligne de « Recherches ». Le titre est isolé (mot arabe) à l'écran ; dans un attribut il reste du texte, sans balise.
export function ligneRecherche({ id, titre, lien = '', nb = 0 }) {
  const brut = echapper(titre); const vu = bdiArabe(brut);
  return `<li>${lien ? `<a href="${echapper(lien)}">${vu}</a>` : vu} <span class="discret">${nb} ${nb > 1 ? 'versets' : 'verset'}</span> <button type="button" class="lien-bouton" data-proj-retirer="${echapper(id)}" title="Retirer cette recherche du projet" aria-label="Retirer la recherche ${brut}">Retirer</button></li>`;
}
