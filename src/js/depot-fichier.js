// Zone de dépôt d'un fichier, commune (Biblio, Atelier de posts) : glisser-déposer, « Choisir un fichier », « Retirer ».
// Extraite de biblio.js le 23 déc. 2026 (deuxième usage). Le champ <input type="file"> garde son nom : le formulaire qui
// l'emploie le lit comme avant ; ici on ne fait que le brancher.
import { echapper } from './commentaires-format.js';

// html : texte fixe de l'application (jamais une donnée saisie). nom : name du champ ; accept : formats acceptés.
export function htmlDepot({ nom = 'fichier', accept = '', titre = 'Dépose un fichier ici', aide = '' } = {}) {
  return `<div class="depot" data-depot>
    <strong>${titre}</strong><br>
    ou <label class="btn depot-choisir">Choisir un fichier<input type="file" name="${echapper(nom)}"${accept ? ` accept="${echapper(accept)}"` : ''} class="sr-seul"></label>
    <div class="aide">${aide}</div>
    <p class="fichier-ok" data-fichier-ok hidden>✓ <span data-nom></span> <button class="lien-bouton" type="button" data-retirer>Retirer</button></p>
  </div>`;
}

// Branche la zone : surChange() est appelée après un choix, un dépôt ou « Retirer » (l'input porte alors le fichier, ou rien).
// Renvoie { afficher(fichier) } pour montrer ou cacher le nom du fichier choisi.
export function brancherDepot(depot, surChange) {
  const input = depot.querySelector('input[type="file"]');
  const afficher = (f) => {
    depot.querySelector('[data-fichier-ok]').hidden = !f;
    depot.querySelector('[data-nom]').textContent = f ? f.name : '';
  };
  input.addEventListener('change', () => surChange(input.files[0] || null));
  depot.querySelector('[data-retirer]').addEventListener('click', () => { input.value = ''; surChange(null); });
  // Glisser-déposer : le fichier déposé remplace celui de l'input, puis le même traitement que « Choisir »
  depot.addEventListener('dragenter', (e) => { e.preventDefault(); depot.classList.add('survol'); });
  depot.addEventListener('dragover', (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; depot.classList.add('survol'); });
  depot.addEventListener('dragleave', (e) => { if (!depot.contains(e.relatedTarget)) depot.classList.remove('survol'); });
  depot.addEventListener('drop', (e) => {
    e.preventDefault();
    depot.classList.remove('survol');
    if (!e.dataTransfer.files?.[0]) return;
    input.files = e.dataTransfer.files;
    input.dispatchEvent(new Event('change'));
  });
  return { afficher, input };
}
