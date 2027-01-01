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
import { fusionnerHistoriques, sansRetirees } from './historique-outils.js';
import { suggererCles, recentesPour } from './suggestions-outils.js';
import { creerListeChamp } from './liste-champ.js';
import { nomsDeLaCarte, composesDeLaCarte } from './themes-index.js';
import { htmlNom, sansArabe } from './themes-noms.js';
import { echapper } from './commentaires-format.js';
import { bdiArabe } from './arabe-isole.js';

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
let composantListe = null;

const cleLocale = () => `historique:${proprietaire || 'visiteur'}`;
const cleRetirees = () => `historique-retirees:${proprietaire || 'visiteur'}`;
function lireLocal(cle = cleLocale()) {
  try { const l = JSON.parse(localStorage.getItem(cle) || '[]'); return Array.isArray(l) ? l : []; } catch { return []; }
}
// L'accueil redessine « Reprendre » quand la liste change (synchronisation arrivée après lui, retrait, changement de compte).
const annoncer = () => document.dispatchEvent(new Event('historique-change'));
function ecrireLocal() {
  try { localStorage.setItem(cleLocale(), JSON.stringify(liste)); localStorage.setItem(cleRetirees(), JSON.stringify(retirees)); } catch { /* navigation privée */ }
  annoncer();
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
  annoncer();
  if (uid !== 'visiteur') synchroniser();
}

// ---------- Liste sous le champ (composant : liste-champ.js) ----------
async function racinesDuCoran() {
  if (!racinesListe) {
    try { racinesListe = await racinesCles(); racinesSet = new Set(racinesListe); } catch { return []; }
  }
  return racinesListe;
}

// Noms des thèmes et grands thèmes de la carte : lus à la première saisie, une fois par visite (ouverte aux visiteurs) ; si la
// lecture échoue, le champ marche sans les thèmes.
let nomsCarte = null;
async function themesDeLaCarte() {
  if (!nomsCarte) {
    nomsCarte = (async () => {
      try { const { carteLisible } = await import('./themes-lecture.js'); const c = await carteLisible(); return c ? nomsDeLaCarte(c) : { themes: [], grands: [] }; } catch { return { themes: [], grands: [] }; }
    })();
  }
  return nomsCarte;
}

// Clés du lexique et noms de thèmes : ceux de plusieurs mots comptent pour un seul terme (pas deux fois le même terme).
async function composesDuChamp() {
  const [k, t] = await Promise.all([clesLexique().catch(() => []), themesDeLaCarte()]);
  return [...k, ...composesDeLaCarte(t)];
}

// Ce que la liste affiche : recherches récentes, clés du lexique, racines du Coran, puis thèmes (28 déc. 2026).
async function fournir({ brute, curseur }) {
  let sug = null;
  const racines = await racinesDuCoran().catch(() => []);
  if (curseur != null && brute.trim()) {
    try { const t = await themesDeLaCarte(); sug = suggererCles(await clesLexique(), brute, curseur, { racines, themes: t.themes, grands: t.grands, racinesConnues: racinesSet }); } catch { /* lexique indisponible */ }
  }
  const lignes = (cles, note2) => (cles || []).map((k) => ({ texte: k, note: note2, debut: sug.debut, fin: sug.fin, href: `#/lexique/${encodeURIComponent(k)}` }));
  // Un thème : la ligne montre le nom entier, le champ reçoit le nom sans l'arabe.
  const nomsChoisis = (noms, note2) => (noms || []).map((n) => ({ ...lignes([sansArabe(n)], note2)[0], html: htmlNom(n) }));
  const recentes = groupeRecentes(brute, curseur);
  const groupes = [
    recentes,
    { titre: 'Lexique', genre: 'lexique', lignes: lignes(sug?.cles, 'lexique') },
    { titre: 'Racines du Coran', genre: 'racine', lignes: lignes(sug?.racines, 'racine du Coran').map((l) => ({ ...l, href: `#/q/${encodeURIComponent(`r:${l.texte}`)}` })) },
    { titre: 'Thèmes de la carte', genre: 'theme', lignes: nomsChoisis(sug?.themes, 'thème') },
    { titre: 'Grands thèmes', genre: 'grand', lignes: nomsChoisis(sug?.grands, 'grand thème') },
  ];
  return { effacer: !!recentes.lignes.length, groupes };
}

// Le groupe « Recherches récentes » de la liste : mêmes règles dans le champ principal et dans celui de la carte (themes-champ.js).
// Une recherche lancée dans la carte n'entre pas dans cet historique (pour l'instant).
export function groupeRecentes(brute, curseur, racinesConnues = racinesSet) {
  const note = session.utilisateur ? 'tous tes appareils' : 'ce navigateur';
  const recentes = recentesPour(liste.map((x) => x.q), brute, curseur, { racinesConnues });
  return { titre: 'Recherches récentes', genre: 'recente', lignes: recentes.map((x) => ({ texte: x.q, ...(libelleRecherche(x.q) !== x.q && { html: bdiArabe(echapper(libelleRecherche(x.q))) }), note, debut: x.debut, fin: x.fin, retirable: true, href: `#/q/${encodeURIComponent(x.q)}` })) };
}
// À l'écran, « r:سلم » se lit « Racine سلم » ; la requête lancée et le champ ne changent pas.
export const libelleRecherche = (q) => (/^r:./.test(q) ? `Racine ${q.slice(2).trim()}` : q);
export const retirerRecherches = (qs) => retirer(qs);
export const ouvrirRecentes = () => composantListe?.ouvrirRecentes();
export const retirerToutes = () => retirer(liste.map((x) => x.q));

// Retirer des recherches récentes (une, ou toutes avec « Effacer ») ; synchronisé sur toutes les machines du membre.
function retirer(qs) {
  const t = Date.now();
  retirees = fusionnerHistoriques(qs.map((q) => ({ q, t })), retirees);
  liste = sansRetirees(liste, retirees);
  ecrireLocal();
  if (session.utilisateur) { clearTimeout(attente); synchroniser(); }
}

export function initHistorique({ lexique, racines } = {}) {
  if (lexique) clesLexique = lexique;
  if (racines) racinesCles = racines;
  const champ = $('#requete');
  champ.insertAdjacentHTML('afterend', '<div id="historique" class="historique" role="listbox" hidden></div>');
  const contigus = $('#contigus');
  const composant = composantListe = creerListeChamp({ champ, zone: $('#historique'), fournir, surRetirer: (q) => retirer([q]), surEffacer: () => retirer(liste.map((x) => x.q)),
    composes: composesDuChamp,
    garderTout: () => !!contigus?.checked && !contigus.disabled });
  // Une autre machine a pu ajouter des recherches : relecture au plus une fois par minute, à l'arrivée dans le champ.
  champ.addEventListener('focus', () => { if (session.utilisateur && Date.now() - derniereLecture > 60000) synchroniser().then(composant.dessiner); });
  changerProprietaire();
  surChangement(changerProprietaire);
}

// Toutes les recherches récentes, la plus récente d'abord (la fenêtre « Nouveau projet » de l'Atelier les propose : mêmes données que la liste du champ).
export const toutesLesRecherches = () => liste.map((x) => x.q);
