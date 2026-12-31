// Page de résultats allégée (30 déc. 2026, maquette « page allégée et polices ») :
//  - carte d'un verset : une seule ligne de boutons ; Translit., Alfamous, Tanzil et « ••• » ouvrent leur bloc ;
//  - onglets sur une ligne qui défile ;
//  - options de recherche dans un volet (thème inverse), à gauche du champ, qui reste collé en haut.
import { ampouleTitre } from './aides-outils.js';

const AIDE_PIED = '<p><b>▶</b> écoute le verset. <b>Translit.</b>, <b>Alfamous</b> et <b>Tanzil</b> ouvrent leur texte sous le verset ; touche encore pour le refermer. Le nombre dit combien il y en a.</p><p><b>•••</b> : mot à mot, écrire ton interprétation, verset précédent et suivant, choisir ce verset (un ✓ marque sa référence), partager. Touche un mot arabe pour sa fiche.</p>';
export const AIDE_RESULTAT = '<p>Les versets où se trouve ce que tu cherches. Les mots trouvés sont surlignés.</p><p>Les onglets changent la vue ; « Choisir… » garde des versets pour les copier ou les ajouter à un projet.</p>';

// ---------- Carte d'un verset ----------
export function piedVerset({ cle, ecouter, lienMam, ecrire, voisins, choisir, partager }) {
  const ouvre = (quoi, texte, extra = '') => `<button type="button" data-ouvre="${quoi}" aria-expanded="false"${extra}>${texte}</button>`;
  return `<div class="verset-pied">${ecouter}${ouvre('tr', 'Translit.')}${ouvre('int', 'Alfamous <small></small>')}${ouvre('trad', 'Tanzil <small></small>')}${ouvre('plus', '•••', ` aria-label="Plus d’actions pour ${cle}" title="Plus d’actions"`)}</div>
    <div class="verset-plus" hidden><a class="bouton-mam" href="${lienMam}">Mot à mot</a>${ecrire}${voisins}${choisir}${partager}${ampouleTitre('Les boutons d’un verset', AIDE_PIED)}</div>`;
}

const BLOCS = { tr: '.sec-tr', int: '.rangee-int', trad: '.rangee-trad' };
// Le bouton dit l'état de son bloc, quelle que soit la façon de l'ouvrir (titre touché, recherche qui le déplie).
function majPied(carte) {
  for (const [quoi, sel] of Object.entries(BLOCS)) {
    carte.querySelector(`.verset-pied [data-ouvre="${quoi}"]`)?.setAttribute('aria-expanded', String(!!carte.querySelector(sel)?.open));
  }
}

// ---------- Onglets ----------
// liste : [{ id, nom, nb?, cache? }] ; les panneaux sont des éléments .onglet d'identifiant « o-<id> ».
export const ongletsHtml = (liste) => `<div class="onglets" role="tablist">${liste.map((o, i) => `<button type="button" role="tab" data-onglet="${o.id}" aria-selected="${!i}"${i ? '' : ' class="actif"'}${o.cache ? ' hidden' : ''}>${o.nom}${o.nb === undefined ? '' : ` <small>${o.nb}</small>`}</button>`).join('')}</div>`;
// En tête d'un onglet : son ampoule, à la place d'une phrase d'explication.
export const teteOnglet = (titre, aide) => `<p class="tete-onglet">${ampouleTitre(titre, aide)}</p>`;

export function brancherOnglets(zone) {
  zone.querySelectorAll('[data-onglet]').forEach((b) => b.addEventListener('click', () => {
    zone.querySelectorAll('[data-onglet]').forEach((x) => { x.classList.toggle('actif', x === b); x.setAttribute('aria-selected', String(x === b)); });
    zone.querySelectorAll('.onglet').forEach((o) => { o.hidden = o.id !== `o-${b.dataset.onglet}`; });
  }));
}

// ---------- Volet des options de recherche ----------
export function initPageResultats(contenu) {
  contenu.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ouvre]');
    if (!b) return;
    const carte = b.closest('.verset');
    if (b.dataset.ouvre === 'plus') {
      const menu = carte.querySelector('.verset-plus');
      menu.hidden = !menu.hidden;
      b.setAttribute('aria-expanded', String(!menu.hidden));
      return;
    }
    const bloc = carte.querySelector(BLOCS[b.dataset.ouvre]);
    if (!bloc) return; // rangée pas encore prête (verset hors de l'écran)
    bloc.open = !bloc.open;
    majPied(carte);
  });
  contenu.addEventListener('toggle', (e) => { const c = e.target.closest?.('.verset'); if (c) majPied(c); }, true);
  contenu.addEventListener('keydown', (e) => {
    const menu = e.key === 'Escape' && e.target.closest('.verset')?.querySelector('.verset-plus:not([hidden])');
    if (!menu) return;
    const b = menu.parentElement.querySelector('[data-ouvre="plus"]');
    menu.hidden = true; b.setAttribute('aria-expanded', 'false'); b.focus();
  });
  initVolet();
}

function initVolet() {
  const html = document.documentElement;
  const form = document.getElementById('formulaire');
  const bouton = document.getElementById('bouton-options');
  const volet = document.getElementById('volet-recherche');
  const entete = form?.closest('.entete');
  if (!form || !bouton || !volet || !entete) return;
  const champ = form.querySelector('.champ');
  const outils = volet.querySelector('.volet-outils');
  const surResultats = () => html.dataset.vue === 'lecture' && !html.hasAttribute('data-accueil') && !html.hasAttribute('data-filtre-lexique');

  function ouvrir(oui) {
    form.classList.toggle('volet-ouvert', oui);
    bouton.setAttribute('aria-expanded', String(oui));
    // L'ampoule du champ et le bouton du clavier (posés par aides.js et clavier.js) passent dans le volet, puis reviennent.
    const dehors = oui ? champ : outils;
    for (const x of dehors.querySelectorAll(':scope > .bouton-aide, :scope > .bouton-clavier')) (oui ? outils : champ).append(x);
  }
  // Le champ reste collé en haut ; la ligne du menu, au-dessus, défile.
  const coller = () => { entete.style.top = surResultats() ? `-${Math.max(0, form.closest('.recherche-ciel').offsetTop - 4)}px` : ''; };
  function regler() {
    const oui = surResultats();
    html.classList.toggle('page-resultats', oui);
    volet.classList.toggle('volet-inverse', oui);
    ouvrir(false);
    coller();
  }
  bouton.addEventListener('click', () => ouvrir(!form.classList.contains('volet-ouvert')));
  volet.querySelector('.volet-fermer').addEventListener('click', () => { ouvrir(false); bouton.focus(); });
  form.addEventListener('keydown', (e) => { if (e.key === 'Escape' && form.classList.contains('volet-ouvert')) { ouvrir(false); bouton.focus(); } });
  form.addEventListener('submit', () => ouvrir(false));
  window.addEventListener('hashchange', () => ouvrir(false));
  window.addEventListener('resize', coller);
  new MutationObserver(regler).observe(html, { attributes: true, attributeFilter: ['data-vue', 'data-accueil', 'data-filtre-lexique'] });
  regler();
}
