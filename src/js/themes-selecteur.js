// Carte des thèmes : « Rechercher par thèmes », sous les boutons du champ (29 déc. 2026). Un bouton ouvre un volet en thème inverse (classe
// commune .historique, comme la liste sous le champ) : le filtre, le × et tous les thèmes en puces, groupés sous l'intertitre de leur grand thème (ordre de la table, puis ordre alphabétique), dans une liste qui défile.
// Puce en deux parties (29 déc. 2026) : le nom et le nombre de versets (choisit le thème) | l'ampoule de description (ne choisit rien, ne ferme rien).
// Toucher un thème appelle surChoix(code) : le champ en fait une étiquette et lance la recherche (themes-champ.js, ajouter). Échap et × ferment.
import { echapper } from './commentaires-format.js';
import { htmlNom, texteNom } from './themes-noms.js';
import { groupesThemes, filtrerGroupes, MESSAGE_AUCUN_THEME } from './themes-selecteur-outils.js';
import { ampouleGrand, ampouleTheme } from './themes-ampoules.js';

const nombre = (n) => n.toLocaleString('fr-CA');
const lu = (nom, n) => echapper(`${texteNom(nom)}, ${nombre(n)} ${n > 1 ? 'versets' : 'verset'}`);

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
  // Deux boutons frères dans une enveloppe (jamais l'un dans l'autre) ; sans description, l'ampoule rend '' et la puce n'a que sa partie gauche.
  const puce = (x) => `<span class="puce-theme puce-double"><button type="button" class="puce-nom" data-selecteur-theme="${echapper(x.code)}" aria-label="${lu(x.nom, x.versets)}">${htmlNom(x.nom)} <span class="puce-nb">${nombre(x.versets)}</span></button>${ampouleTheme(c, x.code)}</span>`;
  const groupe = (g) => `<div class="themes-volet-groupe" role="group" aria-labelledby="tv-g-${echapper(g.grand)}"><div class="themes-volet-entete"><h3 class="themes-volet-grand" id="tv-g-${echapper(g.grand)}" aria-label="${lu(g.nom, g.versets)}">${htmlNom(g.nom)} <span class="puce-nb">${nombre(g.versets)}</span></h3>${ampouleGrand(c, g.grand)}</div>
    <div class="themes-volet-puces">${g.themes.map(puce).join('')}</div></div>`;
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
  // Une description ouverte se ferme d'abord (aides.js reçoit l'Échap) ; l'Échap suivant ferme le volet.
  volet.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.getElementById('infobulle-champ')) { e.preventDefault(); e.stopPropagation(); fermer(); } });
  // Comme l'ampoule d'un champ : le filtre garde le focus, le clavier du téléphone ne se referme pas (un changement de taille fermerait la bulle).
  liste.addEventListener('mousedown', (e) => { if (e.target.closest('[data-ampoule]')) e.preventDefault(); });
  filtre.addEventListener('input', dessiner);
  liste.addEventListener('click', (e) => {
    const b = e.target.closest('[data-selecteur-theme]'); if (!b) return;
    regler(false); bouton.focus(); surChoix(b.dataset.selecteurTheme);
  });
  return { fermer };
}
