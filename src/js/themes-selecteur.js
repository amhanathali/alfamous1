// Carte des thèmes : « Rechercher par thèmes », sous les boutons du champ (29 déc. 2026). Un bouton ouvre un volet en thème inverse (classe
// commune .historique, comme la liste sous le champ) : le filtre, le × et tous les thèmes en puces, groupés sous l'intertitre de leur grand thème (ordre de la table, puis ordre alphabétique), dans une liste qui défile.
// Toucher un thème appelle surChoix(code) : le champ en fait une étiquette et lance la recherche (themes-champ.js, ajouter). Échap et × ferment.
import { echapper } from './commentaires-format.js';
import { groupesThemes, filtrerGroupes, MESSAGE_AUCUN_THEME } from './themes-selecteur-outils.js';

export const htmlSelecteur = () => `<div class="themes-selecteur" data-themes-selecteur>
  <div class="themes-selecteur-tete"><button type="button" class="themes-selecteur-ouvrir" data-selecteur-ouvrir aria-expanded="false" aria-controls="themes-volet"><span>Rechercher par thèmes</span><span aria-hidden="true">▾</span></button></div>
  <div class="historique themes-volet" id="themes-volet" data-selecteur-volet hidden>
    <div class="themes-volet-tete"><input type="search" class="themes-volet-filtre" data-selecteur-filtre placeholder="Filtrer les thèmes" aria-label="Filtrer les thèmes" autocomplete="off" spellcheck="false" enterkeyhint="search">
      <button type="button" class="historique-fermer" data-selecteur-fermer aria-label="Fermer la liste des thèmes" title="Fermer">×</button></div>
    <div class="themes-volet-liste" data-selecteur-liste role="group" aria-label="Thèmes de la carte"></div>
  </div>
</div>`;

// racine : l'élément qui contient htmlSelecteur() ; c : la carte ; surChoix(code) : le champ prend le thème.
export function brancherSelecteur(racine, c, { surChoix }) {
  const bouton = racine.querySelector('[data-selecteur-ouvrir]'); const volet = racine.querySelector('[data-selecteur-volet]');
  const filtre = racine.querySelector('[data-selecteur-filtre]'); const liste = racine.querySelector('[data-selecteur-liste]');
  const tous = groupesThemes(c);
  const groupe = (g) => `<div class="themes-volet-groupe" role="group" aria-labelledby="tv-g-${echapper(g.grand)}"><h3 class="themes-volet-grand" id="tv-g-${echapper(g.grand)}">${echapper(g.nom)}</h3>
    <div class="themes-volet-puces">${g.themes.map((x) => `<button type="button" class="puce-theme" data-selecteur-theme="${echapper(x.code)}">${echapper(x.nom)}</button>`).join('')}</div></div>`;
  const dessiner = () => {
    const l = filtrerGroupes(tous, filtre.value);
    liste.innerHTML = l.length ? l.map(groupe).join('')
      : `<p class="themes-volet-vide" role="status">${MESSAGE_AUCUN_THEME}</p>`;
  };
  const regler = (ouvert) => {
    volet.hidden = !ouvert; bouton.setAttribute('aria-expanded', String(ouvert));
    if (ouvert) { dessiner(); if (matchMedia('(pointer: fine)').matches) filtre.focus(); } else { filtre.value = ''; }
  };
  const fermer = () => { if (volet.hidden) return; regler(false); bouton.focus(); };
  bouton.addEventListener('click', () => (volet.hidden ? regler(true) : fermer()));
  racine.querySelector('[data-selecteur-fermer]').addEventListener('click', fermer);
  volet.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fermer(); } });
  filtre.addEventListener('input', dessiner);
  liste.addEventListener('click', (e) => {
    const b = e.target.closest('[data-selecteur-theme]'); if (!b) return;
    regler(false); bouton.focus(); surChoix(b.dataset.selecteurTheme);
  });
  return { fermer };
}
