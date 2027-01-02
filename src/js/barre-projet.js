// Barre du bas (30 déc. 2026, maquette docs/maquettes/barre-projet.html) : toujours visible, trois boutons.
//   [projet ▾]  le projet en cours, ou « Aucun projet » (membres seulement) ; ouvre le sélecteur : « + Nouveau projet », les projets, « Aucun projet ».
//   [Aperçu · n]  seulement s'il y a des versets choisis, avec ou sans projet : les versets exacts, chacun retirable, puis Copier, « Ouvrir le projet » (dans un projet) ou « Ajouter à un projet… », Vider.
//   [loupe …]  la seule loupe de l'application : cinq pages au plus, jamais la page ouverte (liste : services.js).
// Surfaces temporaires : une seule, « volet », en thème inverse (classe commune .historique), avec ×, Échap, clic ailleurs et 44 px. « Nouveau projet » ne se ferme pas au clic ailleurs (on y écrit), et le clavier à l'écran ne ferme aucun volet.
// Cachée quand le clavier est ouvert (le nôtre, ou celui de l'appareil). Calculs : barre-projet-outils.js (purs, testés).
import { session, surChangement } from './compte.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { bdiArabe } from './arabe-isole.js';
import { avis } from './avis.js';
import { premierPlan } from './superposition.js';
import { groupesLoupe } from './services.js';
import { versetsChoisis, lireVersetsChoisis, retirerVerset, ouvrirOptionsCopie, demanderVider, copierVersets, messageCopie } from './selection.js';
import { projetCourant, listerProjets, projetsDeCetAppareil, entrerProjet, quitterProjet, phraseProjet, ajouterChoisisAProjet, voirArchives } from './projets.js';
import { monterNouveauProjet } from './projet-nouveau.js';
import { AIDE_TYPES } from './projets-types.js';
import { racinesDejaLues } from './recherche-refs.js';
import { articleDe } from './projets-article-outils.js';
import { ajouterAuContexte } from './projets-article.js';
import { ampouleTitre } from './aides-outils.js';
import { allerVers } from './autres-recherche.js';
import { fermerSiOrphelin } from './clavier.js';
import { titreProjet, SEUIL_FILTRE, libelleProjet, libelleApercu, titreApercu, filtrerProjets, trierProjets, clavierOuvert, adresseApresChoix } from './barre-projet-outils.js';

const $ = (s) => document.querySelector(s);
const SVG_MENU = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/></svg>';
const membre = () => !!session.utilisateur;
let barre = null; let volet = null; let ouvert = null; let declencheur = null; let versets = [];

const tete = (titre, aide = '') => `<div class="bp-tete"><h2 class="bp-titre-volet">${titre}</h2>${aide}<button type="button" class="historique-fermer" data-bp-fermer aria-label="Fermer" title="Fermer">×</button></div>`;
const nbChoisis = () => versets.length;

// ---------- La barre ----------
function majBarre() {
  if (!barre) return;
  const c = projetCourant(); const m = membre();
  barre.querySelector('[data-bp="projets"]').hidden = !m;
  barre.querySelector('.bp-label').hidden = !m || !!c;
  barre.classList.toggle('bp-dans', !!c);
  barre.querySelector('[data-bp-quitter]').hidden = !c;
  barre.querySelector('[data-bp-prefixe]').hidden = !c;
  barre.querySelector('[data-bp-nom]').textContent = libelleProjet(c?.projet);
  const a = barre.querySelector('[data-bp="apercu"]'); a.hidden = !nbChoisis(); a.textContent = libelleApercu(nbChoisis());
  if (ouvert === 'apercu' && !nbChoisis()) fermer(false);
  else if (ouvert === 'apercu') vueApercu();
  else if (ouvert === 'projets' && !m) fermer(false);
}

// ---------- Le volet ----------
function ouvrir(nom, bouton) {
  ouvert = nom; declencheur = bouton;
  volet.hidden = false; premierPlan(volet, barre);
  barre.querySelectorAll('[data-bp]').forEach((b) => b.setAttribute('aria-expanded', String(b.dataset.bp === nom || (nom === 'nouveau' && b.dataset.bp === 'projets'))));
  ({ projets: vueProjets, nouveau: vueNouveau, apercu: vueApercu, loupe: vueLoupe })[nom]();
  fermerSiOrphelin();
}
function fermer(rendreLeFocus = true) {
  if (!ouvert) return;
  const d = declencheur; ouvert = null; volet.hidden = true; volet.innerHTML = '';
  fermerSiOrphelin();
  barre.querySelectorAll('[data-bp]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
  if (rendreLeFocus && d?.isConnected && !d.hidden) d.focus();
}

// ---------- Projets : « + Nouveau projet », les projets, « Aucun projet », la page du projet ----------
let projets = []; let filtre = '';
const ligneProjet = ({ id, projet }, courant) => `<li><button type="button" class="bp-ligne" data-bp-projet="${echapper(id)}"${courant === id ? ' aria-current="true"' : ''}>
  <span aria-hidden="true">🗂</span><span class="bp-ligne-corps"><span class="bp-ligne-nom">${bdiArabe(echapper(titreProjet(projet)))}</span><small class="discret">${echapper(phraseProjet(projet))}</small></span>${courant === id ? '<span aria-hidden="true">✓</span>' : ''}</button></li>`;
function listeProjets(etat = 'ok') {
  const zone = volet.querySelector('[data-bp-projets]'); if (!zone) return;
  const courant = projetCourant()?.id; const vus = filtrerProjets(projets, filtre);
  zone.innerHTML = etat === 'chargement' ? '<li class="aide" role="status">Je cherche tes projets…</li>'
    : etat === 'erreur' ? '<li class="message erreur" role="alert">Je n’ai pas pu lire tes projets. <button type="button" class="lien-bouton" data-bp-reessayer>Réessayer</button></li>'
    : vus.length ? vus.map((x) => ligneProjet(x, courant)).join('')
    : `<li class="aide" role="status">${projets.length ? 'Aucun projet ne correspond. Essaie un autre mot.' : 'Aucun projet pour l’instant. Crée-en un avec « Nouveau projet ».'}</li>`;
}
function vueProjets() {
  const c = projetCourant(); filtre = '';
  projets = trierProjets(projetsDeCetAppareil());
  volet.innerHTML = `${tete('Projets', ampouleTitre('Types de projet', AIDE_TYPES))}
    <button type="button" class="btn bp-nouveau" data-bp-nouveau>+ Nouveau projet</button>
    <input type="search" class="bp-filtre" data-bp-filtre placeholder="Filtrer les projets" aria-label="Filtrer les projets" autocomplete="off" spellcheck="false"${projets.length > SEUIL_FILTRE ? '' : ' hidden'}>
    <ul class="bp-liste" data-bp-projets></ul>
    <button type="button" class="bp-ligne bp-aucun" data-bp-aucun${c ? '' : ' aria-current="true"'}><span class="bp-ligne-nom">Aucun projet</span>${c ? '' : '<span aria-hidden="true">✓</span>'}</button>
    ${c ? `<a class="bp-page" href="#/projet/${echapper(c.id)}" data-bp-page>Ouvrir la page du projet</a>` : ''}
    <a class="bp-page" href="#/atelier?projets" data-bp-page>Tous mes projets</a>
    <button type="button" class="lien-bouton bp-archives" data-bp-archives>Projets archivés</button>`;
  listeProjets(projets.length ? 'ok' : 'chargement');
  chargerProjets();
}
// Les copies de cet appareil s'affichent tout de suite ; la lecture du serveur complète (ou dit l'échec s'il n'y a rien à montrer).
async function chargerProjets() {
  try {
    const { liste } = await listerProjets(); if (ouvert !== 'projets') return;
    projets = liste; volet.querySelector('[data-bp-filtre]').hidden = projets.length <= SEUIL_FILTRE; listeProjets();
  } catch { if (ouvert === 'projets') listeProjets(projets.length ? 'ok' : 'erreur'); }
}

// Depuis la page d'un projet, choisir un autre projet y entre et ouvre sa page ; ailleurs, on y entre sans changer de page.
async function choisirProjet(id) {
  if (projetCourant()?.id !== id && !(await entrerProjet(id))) return; // choisir un projet dans la barre : on y entre
  const adresse = adresseApresChoix(location.hash, id);
  if (adresse) location.hash = adresse;
}

// ---------- Nouveau projet : le formulaire commun avec « Mes projets » (projet-nouveau.js) ----------
function vueNouveau() {
  volet.innerHTML = tete('Nouveau projet');
  monterNouveauProjet(volet, {
    sortie: 'data-bp-retour', classeChamp: 'bp-champ', classeBas: 'bp-actions', quitter: () => fermer(false), apresDepart: () => {},
    cree: async (id, titre) => { fermer(false); await choisirProjet(id); avis(`Projet « ${titre} » créé : tu travailles dedans.`); },
  });
}

// ---------- Aperçu : les versets exacts ----------
async function vueApercu() {
  const n = nbChoisis(); const jeton = ++vueApercu.jeton; const c = projetCourant();
  volet.innerHTML = `${tete(titreApercu(n, c ? bdiArabe(echapper(titreProjet(c.projet))) : ''))}<p class="aide" role="status">Je lis les versets…</p>`;
  let liste;
  try { liste = await lireVersetsChoisis(); } catch (e) {
    if (ouvert !== 'apercu' || jeton !== vueApercu.jeton) return;
    volet.innerHTML = `${tete(titreApercu(n, c ? bdiArabe(echapper(titreProjet(c.projet))) : ''))}<p class="message erreur" role="alert">Je n’ai pas pu lire les versets : ${echapper(messageErreur(e))} <button type="button" class="lien-bouton" data-bp-reessayer>Réessayer</button></p>`; return;
  }
  if (ouvert !== 'apercu' || jeton !== vueApercu.jeton) return;
  // Dans un projet, « × » écarte et « Vider » retire : on le dit avant d'agir (ampoule, libellé du bouton, fenêtre de « Vider »).
  const aide = c ? ampouleTitre('Versets du projet', '<p>« × » écarte le verset du projet : il passe dans les « Versets écartés » de la page du projet, d’où tu peux le remettre. « Retirer du projet… » retire tous ses versets, après confirmation, ou te laisse seulement le quitter ; les recherches et tes commentaires restent.</p>') : '';
  const retirer = (ref) => (c ? `Écarter le verset ${ref} du projet` : `Retirer le verset ${ref}`);
  volet.innerHTML = `${tete(titreApercu(liste.length, c ? bdiArabe(echapper(titreProjet(c.projet))) : ''), aide)}
    <div class="bp-versets" data-bp-versets>${liste.map((x) => `<div class="bp-verset"><p><b>${x.ref}</b> <bdi class="ar" lang="ar">${echapper(x.ar)}</bdi>${x.trad ? `<br><span class="discret">${echapper(x.trad)}</span>` : ''}</p>
      <button type="button" class="bp-retirer" data-bp-retirer="${echapper(x.ref)}" aria-label="${retirer(x.ref)}" title="${c ? 'Écarter du projet' : 'Retirer'}">×</button></div>`).join('')}</div>
    <div class="bp-actions"><button type="button" class="btn principal" data-bp-copier>Copier</button>
      ${articleDe(c?.projet) ? '<button type="button" class="btn" data-bp-contexte>Ajouter au contexte de l’article</button>' : ''}
      ${c ? `<a class="btn" href="#/projet/${echapper(c.id)}" data-bp-page>Ouvrir le projet</a>` : membre() ? '<button type="button" class="btn" data-bp-ajouter>Ajouter à un projet…</button>' : ''}
      <button type="button" class="btn bp-vider" data-bp-vider>${c ? 'Retirer du projet…' : 'Vider'}</button></div>
    <p><button type="button" class="lien-bouton" data-bp-options>Options de copie</button></p>`;
}
vueApercu.jeton = 0;

// ---------- Le volet « Aller vers » : les rubriques du menu ☰ utiles à un projet ; la page ouverte est marquée ----------
function vueLoupe() {
  const carte = /^#\/themes/.test(location.hash); // depuis la carte, « Recherche » ramène à la recherche principale
  const lien = (s) => (carte && s.adr === '#/'
    ? '<a class="bp-lien" href="#/" data-bp-vers="principale"><span aria-hidden="true">🔎</span><span>Recherche principale</span></a>'
    : `<a class="bp-lien" href="${s.adr}" data-bp-vers="${s.adr}"${s.ouverte ? ' aria-current="page"' : ''}><span aria-hidden="true">${s.ico}</span><span>${s.titre}</span></a>`);
  // Projet en cours : sa page en tête, sur une seule ligne.
  const c = projetCourant();
  const monProjet = c ? `<a class="bp-page bp-mon-projet" href="#/projet/${encodeURIComponent(c.id)}" data-bp-page><span aria-hidden="true">🗂</span><span class="bp-ligne-nom">Mon projet : ${bdiArabe(echapper(titreProjet(c.projet)))}</span></a>` : '';
  // Ce qui est créé par ces deux boutons rejoint ce projet à l'enregistrement (projets-joindre.js).
  const creer = c && session.niveau >= 1 ? `<div class="bp-creer"><a class="btn" href="#/note/nouvelle?joindre=${encodeURIComponent(c.id)}" data-bp-page>+ Nouvelle note</a><a class="btn" href="#/biblio/proposer?joindre=${encodeURIComponent(c.id)}" data-bp-page>+ Nouvelle ressource</a></div>` : '';
  volet.innerHTML = `${tete('Aller vers')}<nav class="bp-liens" aria-label="Aller vers">${monProjet}${creer}${groupesLoupe(location.hash, session.niveau || 0)
    .map((g) => `<h3 class="bp-rubrique">${g.nom}</h3><div class="bp-grille">${g.pages.map(lien).join('')}</div>`).join('')}</nav>`;
}

// ---------- Mise en route ----------
function brancher() {
  barre.addEventListener('click', (e) => {
    if (e.target.closest('[data-bp-quitter]')) { fermer(false); quitterProjet(); return; }
    const b = e.target.closest('[data-bp]'); if (!b) return;
    if (ouvert === b.dataset.bp) fermer(); else ouvrir(b.dataset.bp, b);
  });
  document.addEventListener('click', (e) => {
    if (!ouvert) return;
    const x = e.target.closest('[data-bp-fermer]'); if (x) { fermer(); return; }
    if (!e.target.closest('#volet-projet, #barre-projet, dialog, .infobulle, .clavier-ar')) { if (ouvert !== 'nouveau') fermer(false); return; }
    const v = e.target.closest('#volet-projet'); if (!v) return;
    const t = e.target.closest('button, a'); if (!t) return;
    const d = t.dataset;
    if ('bpNouveau' in d) ouvrir('nouveau', declencheur);
    else if ('bpArchives' in d) { fermer(false); voirArchives(); }
    else if ('bpRetour' in d) ouvrir('projets', declencheur);
    else if (d.bpProjet) { const id = d.bpProjet; fermer(); choisirProjet(id); }
    else if ('bpAucun' in d) { fermer(); quitterProjet(); }
    else if ('bpPage' in d) fermer(false);
    else if ('bpReessayer' in d) { if (ouvert === 'apercu') vueApercu(); else { listeProjets('chargement'); chargerProjets(); } }
    else if (d.bpRetirer) { const c = projetCourant(); retirerVerset(d.bpRetirer); if (c) avis(`Verset ${d.bpRetirer} écarté du projet. Tu peux le remettre sur la page du projet.`); }
    else if ('bpAjouter' in d) { fermer(false); ajouterChoisisAProjet(); }
    else if ('bpContexte' in d) { t.disabled = true; ajouterAuContexte(articleDe(projetCourant()?.projet), { versets: nbChoisis() ? versetsChoisis() : [] }).finally(() => { t.disabled = false; }); }
    else if ('bpCopier' in d) { t.disabled = true; copierVersets().then((r) => avis(messageCopie(r))).finally(() => { t.disabled = false; }); }
    else if ('bpOptions' in d) { fermer(false); ouvrirOptionsCopie(); }
    else if ('bpVider' in d) { fermer(false); demanderVider(); }
    else if (d.bpVers) { e.preventDefault(); fermer(false); if (!t.hasAttribute('aria-current')) allerVers(d.bpVers); }
  });
  volet.addEventListener('input', (e) => { if (e.target.matches('[data-bp-filtre]')) { filtre = e.target.value; listeProjets(); } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ouvert && !document.querySelector('.infobulle')) { e.stopPropagation(); fermer(); } }, true);
  window.addEventListener('hashchange', () => fermer(false));
  // Le clavier de l'appareil : la barre disparaît (iPhone : la vue visible rétrécit ; ailleurs : un champ a le focus sur un écran tactile).
  const vv = window.visualViewport; const champ = (el) => el?.matches?.('input:not([type=checkbox]):not([type=radio]):not([type=button]), textarea, [contenteditable="true"]');
  let focus = false;
  const majClavier = () => {
    const natif = (vv && clavierOuvert(window.innerHeight, vv.height)) || (focus && matchMedia('(pointer: coarse)').matches);
    document.body.classList.toggle('clavier-natif', !!natif);
    if (vv) document.documentElement.style.setProperty('--vv-haut', `${Math.round(vv.offsetTop)}px`);
  };
  vv?.addEventListener('resize', majClavier); vv?.addEventListener('scroll', majClavier);
  document.addEventListener('focusin', (e) => { focus = champ(e.target); majClavier(); });
  document.addEventListener('focusout', () => { focus = false; setTimeout(majClavier, 150); });
  document.addEventListener('selection-changee', () => { versets = versetsChoisis(); majBarre(); });
  document.addEventListener('projet-change', majBarre);
  surChangement(majBarre);
}

export function initBarreProjet() {
  document.body.insertAdjacentHTML('beforeend', `<nav id="barre-projet" class="barre-projet" aria-label="Projet en cours">
    <span class="bp-label" id="bp-label" hidden>Ajouts vers :</span>
    <button type="button" class="bp-btn bp-projet" data-bp="projets" aria-haspopup="dialog" aria-expanded="false" aria-labelledby="bp-label bp-nom" title="Mes projets" hidden><span class="bp-noms" id="bp-nom"><small class="bp-prefixe" data-bp-prefixe hidden>Tu travailles dans</small><span class="bp-nom" data-bp-nom>aucun projet</span></span><span aria-hidden="true">▾</span></button>
    <button type="button" class="bp-btn bp-quitter" data-bp-quitter title="Garder le projet, mais ne plus y ajouter tes choix" hidden>Quitter</button>
    <button type="button" class="bp-btn bp-apercu" data-bp="apercu" aria-haspopup="dialog" aria-expanded="false" hidden></button>
    <button type="button" class="bp-btn bp-loupe" data-bp="loupe" aria-haspopup="dialog" aria-expanded="false" title="Aller vers une autre page" aria-label="Aller vers une autre page">${SVG_MENU}<span aria-hidden="true">…</span></button>
  </nav>
  <section id="volet-projet" class="historique barre-volet" aria-live="polite" hidden></section>`);
  barre = $('#barre-projet'); volet = $('#volet-projet');
  document.body.classList.add('avec-barre');
  versets = versetsChoisis(); // les références seulement : la barre ne sait que combien, les textes ne sont lus qu'à l'ouverture de l'aperçu
  brancher(); majBarre();
}
