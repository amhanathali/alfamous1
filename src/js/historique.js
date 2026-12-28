// Historique des recherches (phase 3) : liste sous le champ de recherche.
// - Visiteur : gardé dans ce navigateur seulement.
// - Connecté : synchronisé sur toutes ses machines (décision de l'auteur, 23 nov. 2026) dans le document
//   privé historiques/{uid} (lu et écrit par son seul titulaire ; firestore.rules), fusionné avec la copie locale.
// 50 recherches au plus, la plus récente en premier ; puis les clés du lexique et les racines du Coran (suggestions-outils.js).
// Toucher une ligne remplit le champ sans rien lancer (28 déc. 2026).
// Chaque recherche récente se retire seule (× ou touche Suppr, 6 déc. 2026) ; « Effacer » les retire toutes.
// Liste courte (cinq lignes environ, puis défilement) avec un × de fermeture en haut à droite (21 déc. 2026).
import { firebase, avecDelai } from './firebase.js';
import { session, surChangement } from './compte.js';
import { echapper } from './commentaires-format.js';
import { estArabe } from './arabe.js';
import { fusionnerHistoriques, sansRetirees } from './historique-outils.js';
import { suggererCles, insererTexte, recentesPour } from './suggestions-outils.js';

const $ = (s) => document.querySelector(s);
let liste = []; // [{ q, t }] — t = millisecondes
let retirees = []; // [{ q, t }] — recherches retirées, t = moment du retrait (historique-outils.js)
let proprietaire = null; // uid ou 'visiteur'
let attente = null; // minuterie d'envoi
let derniereLecture = 0;
let clesLexique = async () => [];
let racinesCles = async () => []; // racines du Coran (racines.json), chargées à la première saisie
let racinesListe = null;
let racinesSet = null;
let avantSession = []; // recherches faites avant que le compte soit connu (chargement de la page)

const cleLocale = () => `historique:${proprietaire || 'visiteur'}`;
const cleRetirees = () => `historique-retirees:${proprietaire || 'visiteur'}`;
function lireLocal(cle = cleLocale()) {
  try { const l = JSON.parse(localStorage.getItem(cle) || '[]'); return Array.isArray(l) ? l : []; } catch { return []; }
}
function ecrireLocal() {
  try { localStorage.setItem(cleLocale(), JSON.stringify(liste)); localStorage.setItem(cleRetirees(), JSON.stringify(retirees)); } catch { /* navigation privée */ }
}

// Lire le document distant, fusionner, réécrire s'il manque quelque chose d'un côté ou de l'autre. Les recherches
// retirées (sur cette machine ou une autre) sont fusionnées aussi, puis ôtées de la liste.
async function synchroniser() {
  const uid = session.utilisateur?.uid;
  if (!uid || uid !== proprietaire) return;
  try {
    const { db, F } = await firebase();
    const ref = F.doc(db, `historiques/${uid}`);
    await avecDelai(F.runTransaction(db, async (tr) => {
      const snap = await tr.get(ref);
      const distant = snap.exists() ? snap.data().recherches || [] : [];
      const retDistant = snap.exists() ? snap.data().retirees || [] : [];
      const ret = fusionnerHistoriques(retirees, retDistant);
      const fusion = sansRetirees(fusionnerHistoriques(liste, distant), ret);
      if (uid !== proprietaire) return;
      liste = fusion;
      retirees = ret;
      if (JSON.stringify(fusion) !== JSON.stringify(distant) || JSON.stringify(ret) !== JSON.stringify(retDistant)) {
        tr.set(ref, { recherches: fusion, retirees: ret, majLe: F.serverTimestamp() });
      }
    }));
    derniereLecture = Date.now();
    ecrireLocal();
  } catch (e) { console.warn('Historique non synchronisé :', e?.code || e); }
}

const programmer = () => { clearTimeout(attente); attente = setTimeout(synchroniser, 1500); };

// Dernières recherches (accueil d'un membre : « Reprendre », lot J).
export const recherchesRecentes = (n = 2) => liste.slice(0, n).map((x) => x.q);

export function noterRecherche(q) {
  q = String(q || '').trim().slice(0, 200);
  if (!q) return;
  const item = { q, t: Date.now() };
  if (!session.pret) avantSession.push(item);
  liste = fusionnerHistoriques([item], liste);
  ecrireLocal();
  if (session.utilisateur) programmer();
}

function changerProprietaire() {
  const uid = session.utilisateur?.uid || 'visiteur';
  if (uid === proprietaire) return;
  proprietaire = uid;
  retirees = fusionnerHistoriques(lireLocal(cleRetirees()));
  liste = sansRetirees(fusionnerHistoriques(avantSession, lireLocal()), retirees);
  avantSession = [];
  derniereLecture = 0;
  if (uid !== 'visiteur') synchroniser();
}

// ---------- Liste sous le champ ----------
let actif = -1;
let inseree = false; // l'événement « input » vient d'une ligne insérée : pas de nouvelle liste
let tape = false; // à l'arrivée dans un champ qui contient déjà du texte : toutes les recherches récentes ; ensuite, filtrées par la saisie

async function racinesDuCoran() {
  if (!racinesListe) {
    try { racinesListe = await racinesCles(); racinesSet = new Set(racinesListe); } catch { return []; }
  }
  return racinesListe;
}

async function dessiner() {
  if (ferme) return;
  const zone = $('#historique');
  const champ = $('#requete');
  // Champ vide : aucune liste (22 déc. 2026). Elle s'ouvre dès qu'il y a un caractère, une espace comprise (toutes les récentes).
  if (!champ.value) { zone.hidden = true; actif = -1; return; }
  const brute = champ.value;
  // Rien de tapé (champ déjà rempli à l'arrivée) : les récentes s'ajoutent à la fin. Sinon : liste du terme en cours.
  const curseur = tape ? (champ.selectionStart ?? brute.length) : null;
  let sug = null;
  let racines = [];
  try { racines = await racinesDuCoran(); } catch { /* racines indisponibles */ }
  if (tape && brute.trim()) {
    try { sug = suggererCles(await clesLexique(), brute, curseur, { racines }); } catch { /* lexique indisponible */ }
  }
  if (ferme || (tape && champ.value !== brute) || document.activeElement !== champ) return; // saisie changée entre-temps
  const recentes = recentesPour(liste.map((x) => x.q), brute, curseur, { racinesConnues: racinesSet });
  const lexique = sug?.cles || [];
  const rac = sug?.racines || [];
  const attr = (v) => (v == null ? '' : ` data-debut="${v.debut}" data-fin="${v.fin}"`);
  const ligne = (q2, href, note, genre, v, retirable = false) => `<div class="historique-ligne"><a href="${href}" data-historique="${echapper(q2)}" data-genre="${genre}"${attr(v)} role="option"><span dir="ltr" class="${estArabe(q2) ? 'police-ar' : ''}">${echapper(q2)}</span><small>${note}</small></a>${retirable
    ? `<button type="button" class="historique-retirer" data-historique-retirer="${echapper(q2)}" aria-label="Retirer « ${echapper(q2)} » des recherches récentes" title="Retirer de la liste">×</button>` : ''}</div>`;
  const note = session.utilisateur ? 'toutes vos machines' : 'ce navigateur';
  // En-tête fixe (titre, « Effacer », × de fermeture) ; seules les lignes défilent.
  const titre = recentes.length ? 'Recherches récentes <button type="button" data-historique-effacer>Effacer</button>' : lexique.length ? 'Lexique' : 'Racines du Coran';
  const lignes = recentes.map((x) => ligne(x.q, `#/q/${encodeURIComponent(x.q)}`, note, 'recente', x.debut == null ? null : x, true)).join('')
    + (lexique.length ? `${recentes.length ? '<h4>Lexique</h4>' : ''}${lexique.map((k) => ligne(k, `#/lexique/${encodeURIComponent(k)}`, 'lexique', 'lexique', sug)).join('')}` : '')
    + (rac.length ? `${recentes.length || lexique.length ? '<h4>Racines du Coran</h4>' : ''}${rac.map((k) => ligne(k, `#/q/${encodeURIComponent(`r:${k}`)}`, 'racine du Coran', 'racine', sug)).join('')}` : '');
  zone.innerHTML = lignes ? `<div class="historique-tete"><h4>${titre}</h4><button type="button" class="historique-fermer" data-historique-fermer aria-label="Fermer la liste" title="Fermer">×</button></div>
    <div class="historique-defile">${lignes}</div>` : '';
  zone.hidden = !zone.innerHTML;
  actif = -1;
}

// Toucher une ligne (ou ↓ puis Entrée) remplit le champ : jamais de recherche lancée, adresse inchangée, clavier ouvert.
// Terme commencé : la ligne prend sa place, le reste est gardé. Sinon elle s'ajoute à la fin (avec une espace si nécessaire).
function inserer(lien) {
  const champ = $('#requete');
  const debut = lien.dataset.debut === undefined ? null : Number(lien.dataset.debut);
  const fin = lien.dataset.fin === undefined ? null : Number(lien.dataset.fin);
  const { valeur, curseur } = insererTexte(champ.value, debut, fin, lien.dataset.historique);
  champ.value = valeur;
  champ.focus();
  champ.setSelectionRange(curseur, curseur);
  inseree = true;
  champ.dispatchEvent(new Event('input', { bubbles: true }));
  inseree = false;
  congedier();
}

function fermer() { $('#historique').hidden = true; actif = -1; }
// Fermée à la demande (× ou Échap) : ne pas la rouvrir avant une nouvelle saisie ou un nouveau toucher du champ.
let ferme = false;
function congedier() { ferme = true; fermer(); }
function rouvrir() { ferme = false; dessiner(); }

// Retirer des recherches récentes (une, ou toutes avec « Effacer ») ; synchronisé sur toutes les machines du membre.
function retirer(qs) {
  const t = Date.now();
  retirees = fusionnerHistoriques(qs.map((q) => ({ q, t })), retirees);
  liste = sansRetirees(liste, retirees);
  ecrireLocal();
  if (session.utilisateur) { clearTimeout(attente); synchroniser(); }
}

function deplacer(sens) {
  const items = [...$('#historique').querySelectorAll('a')];
  if (!items.length) return;
  actif = (actif + sens + items.length) % items.length;
  items.forEach((a, i) => a.classList.toggle('actif', i === actif));
  items[actif].scrollIntoView({ block: 'nearest' });
}

export function initHistorique({ lexique, racines } = {}) {
  if (lexique) clesLexique = lexique;
  if (racines) racinesCles = racines;
  const champ = $('#requete');
  champ.insertAdjacentHTML('afterend', '<div id="historique" class="historique" role="listbox" hidden></div>');
  champ.setAttribute('aria-controls', 'historique');
  champ.addEventListener('focus', () => {
    tape = false;
    ferme = false;
    // Une autre machine a pu ajouter des recherches : relecture au plus une fois par minute.
    if (session.utilisateur && Date.now() - derniereLecture > 60000) synchroniser().then(dessiner);
    dessiner();
  });
  champ.addEventListener('input', () => { if (inseree) return; tape = true; rouvrir(); });
  champ.addEventListener('click', () => { if ($('#historique').hidden) rouvrir(); });
  champ.addEventListener('blur', () => setTimeout(fermer, 150));
  champ.addEventListener('keydown', (e) => {
    if ($('#historique').hidden) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); deplacer(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); deplacer(-1); }
    else if (e.key === 'Escape') { congedier(); }
    else if (e.key === 'Delete' && actif >= 0) {
      // Suppr sur une recherche récente surlignée : la retirer (comme ×)
      const b = $('#historique').querySelectorAll('a')[actif]?.parentElement.querySelector('[data-historique-retirer]');
      if (b) { e.preventDefault(); const garde = actif; retirer([b.dataset.historiqueRetirer]); dessiner().then(() => { const n = $('#historique').querySelectorAll('a').length; if (n) deplacer(Math.min(garde, n - 1) + 1); }); }
    }
    else if (e.key === 'Enter' && actif >= 0) {
      e.preventDefault();
      const a = $('#historique').querySelectorAll('a')[actif];
      inserer(a);
    }
  });
  $('#historique').addEventListener('mousedown', (e) => e.preventDefault()); // garder le champ actif
  $('#historique').addEventListener('click', (e) => {
    if (e.target.closest('[data-historique-effacer]')) { retirer(liste.map((x) => x.q)); dessiner(); return; }
    if (e.target.closest('[data-historique-fermer]')) { congedier(); return; }
    const r = e.target.closest('[data-historique-retirer]');
    if (r) { e.preventDefault(); retirer([r.dataset.historiqueRetirer]); dessiner(); return; }
    const lien = e.target.closest('a');
    if (lien) { e.preventDefault(); inserer(lien); }
  });
  changerProprietaire();
  surChangement(changerProprietaire);
}

// Toutes les recherches récentes, la plus récente d'abord (la fenêtre « Nouveau projet » de l'Atelier les propose : mêmes données que la liste du champ).
export const toutesLesRecherches = () => liste.map((x) => x.q);
