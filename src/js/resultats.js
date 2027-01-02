// Page de résultats allégée (30 déc. 2026, maquette « page allégée et polices ») :
//  - carte d'un verset : une seule ligne de boutons ; Translit., Alfamous, Tanzil et « ••• » ouvrent leur bloc ;
//  - onglets sur une ligne qui défile ;
//  - options de recherche dans un volet (thème inverse), à gauche du champ, qui reste collé en haut.
import { ampouleTitre } from './aides-outils.js';

const trait = (d) => `<svg class="ico-pied" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${d}</svg>`;
const ICONES = {
  tr: trait('<path d="M3 18 8 6l5 12M5 14h6"/><circle cx="17.5" cy="15" r="3"/><path d="M20.500 12v6"/>'),
  int: trait('<path d="M4 5h16v11H10l-5 4v-4H4z"/>'),
  trad: trait('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.500c3 3 3 14 0 17M12 3.500c-3 3-3 14 0 17"/>'),
  mam: trait('<path d="M4 5h7v5H4zM13 5h7v5h-7zM4 14h7v5H4zM13 14h7v5h-7z"/>'),
  art: trait('<path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h5"/>'),
  themes: trait('<path d="M4 4h8l8 8-8 8-8-8z"/><circle cx="8.500" cy="8.500" r="1.200"/>'),
};
const NOMS = { tr: ['Translit.', 'Translittération'], int: ['Alfamous', 'Interprétations Alfamous'], trad: ['Tanzil', 'Interprétations Tanzil'], mam: ['Mots', 'Interprétation mot à mot'], art: ['Articles', 'Articles qui citent ce verset'], themes: ['Thèmes', 'Thèmes du verset'] };
const AIDE_PIED = `<p><b>▶</b> écoute le verset. Les autres boutons ouvrent leur texte sous le verset ; touche encore pour le refermer. Le nombre dit combien il y en a. Quand la place manque, le bouton montre son signe :</p><p>${Object.entries(NOMS).map(([q, [court, long]]) => `${ICONES[q]} <b>${court}</b> : ${long.toLowerCase()}`).join('<br>')}</p><p><b>•••</b> : apprendre à lire le verset, écrire ton interprétation, verset précédent et suivant, le choisir (un ✓ marque sa référence), le partager. Touche un mot arabe pour sa fiche.</p>`;
export const AIDE_RESULTAT = '<p>Les versets où se trouve ce que tu cherches. Les mots trouvés sont surlignés.</p><p>Les onglets changent la vue ; « Choisir… » sert à choisir des versets, pour les copier ou les garder dans un projet.</p><p><b>Ajouter à un projet</b>, sur la ligne de cette ampoule (membres), garde la recherche dans ton projet.</p>';

// ---------- Carte d'un verset ----------
export function piedVerset({ cle, ecouter, lienMam, ecrire, voisins, choisir, partager, mots = false }) {
  // Thèmes et Articles sont cachés tant qu'on ne sait pas s'il y en a (themes-lecture.js, articles-liens.js).
  const ouvre = (quoi, attrs = '') => `<button type="button" data-ouvre="${quoi}" aria-expanded="false" title="${NOMS[quoi][1]}"${attrs}>${ICONES[quoi]}<span class="lib">${NOMS[quoi][0]}</span><small></small></button>`;
  return `<div class="verset-pied">${ecouter}${ouvre('tr')}${ouvre('int')}${ouvre('trad')}${mots ? ouvre('mam') : ''}${ouvre('art', ' hidden')}${ouvre('themes', ' hidden')}<button type="button" data-ouvre="plus" aria-expanded="false" aria-label="Plus d’actions pour ${cle}" title="Plus d’actions">•••</button></div>
    <div class="verset-plus" hidden><a class="bouton-mam" href="${lienMam}"><span aria-hidden="true">🎓</span> Apprendre à le lire</a>${ecrire}${voisins}${choisir}${partager}${ampouleTitre('Les boutons d’un verset', AIDE_PIED)}</div>`;
}

// Le bouton d'une carte dont le bloc vient d'arriver (articles, thèmes) : son nombre, et il se montre.
export function annoncerAuPied(carte, quoi, n) {
  const b = carte?.querySelector(`.verset-pied [data-ouvre="${quoi}"]`);
  if (!b) return;
  b.querySelector('small').textContent = n;
  b.hidden = false;
}

// ---------- Une seule ligne ----------
// Les libellés tant qu'ils tiennent ; sinon le signe seul pour Mots, Articles et Thèmes, puis pour les autres ;
// en dernier recours (huit boutons sur un petit téléphone), la carte prend toute la largeur.
const debordeDe = (pied) => pied.scrollWidth > pied.clientWidth + 1;
// Toutes les cartes de la page prennent la même : celle que demande la plus chargée (31 déc. 2026).
export function ajusterPieds(pieds, deborde = debordeDe) {
  const cartes = pieds.map((p) => p.closest('.verset'));
  pieds.forEach((p) => p.classList.remove('icones-1', 'icones-2'));
  cartes.forEach((c) => c?.classList.remove('serre'));
  const trop = () => pieds.some((p) => p.clientWidth && deborde(p)); // carte dans un onglet caché : non mesurée, présentée comme les autres
  for (const [cibles, classe] of [[pieds, 'icones-1'], [pieds, 'icones-2'], [cartes, 'serre']]) {
    if (!trop()) return;
    cibles.forEach((e) => e?.classList.add(classe));
  }
}
function surveillerPieds(contenu) {
  if (typeof ResizeObserver !== 'function') return;
  let prevu = 0;
  const ajuster = () => { prevu ||= requestAnimationFrame(() => { prevu = 0; ajusterPieds([...contenu.querySelectorAll('.verset-pied')]); }); };
  const largeurs = new WeakMap();
  const taille = new ResizeObserver((entrees) => {
    for (const { target } of entrees) {
      const l = target.closest('.verset')?.parentElement?.clientWidth || 0; // la carte « serre » change sa propre largeur : on suit la liste
      if (largeurs.get(target) !== l) { largeurs.set(target, l); ajuster(); }
    }
  });
  // Cartes ajoutées ou retirées, nombres écrits, boutons qui se montrent.
  const concerne = (n) => n.nodeType === 1 && (n.matches('.verset-pied') || !!n.querySelector('.verset-pied'));
  new MutationObserver((changes) => {
    contenu.querySelectorAll('.verset-pied:not([data-suivi])').forEach((p) => { p.dataset.suivi = '1'; taille.observe(p); });
    if (changes.some((m) => (m.target.nodeType === 1 ? m.target : m.target.parentElement)?.closest('.verset-pied') || [...m.addedNodes, ...m.removedNodes].some(concerne))) ajuster();
  }).observe(contenu, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  document.fonts?.ready.then(ajuster);
}

const BLOCS = { tr: '.sec-tr', int: '.rangee-int', trad: '.rangee-trad', mam: '.sec-mam', art: '.ligne-articles', themes: '.verset-theme' };
const estOuvert = (b) => !!b && (b.tagName === 'DETAILS' ? b.open : !b.hidden);
// Le bouton dit l'état de son bloc, quelle que soit la façon de l'ouvrir (titre touché, recherche qui le déplie).
function majPied(carte) {
  for (const [quoi, sel] of Object.entries(BLOCS)) {
    carte.querySelector(`.verset-pied [data-ouvre="${quoi}"]`)?.setAttribute('aria-expanded', String(estOuvert(carte.querySelector(sel))));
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
    if (bloc.tagName === 'DETAILS') bloc.open = !bloc.open; else bloc.hidden = !bloc.hidden;
    majPied(carte);
  });
  contenu.addEventListener('toggle', (e) => { const c = e.target.closest?.('.verset'); if (c) majPied(c); }, true);
  contenu.addEventListener('keydown', (e) => {
    const menu = e.key === 'Escape' && e.target.closest('.verset')?.querySelector('.verset-plus:not([hidden])');
    if (!menu) return;
    const b = menu.parentElement.querySelector('[data-ouvre="plus"]');
    menu.hidden = true; b.setAttribute('aria-expanded', 'false'); b.focus();
  });
  surveillerPieds(contenu);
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
  const cases = volet.querySelector('.barre-recherche');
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
    // Les deux cases : sous le champ sur les résultats, dans le volet ailleurs.
    if (oui) form.insertBefore(cases, volet); else volet.insertBefore(cases, volet.querySelector('.rangee-bas'));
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
