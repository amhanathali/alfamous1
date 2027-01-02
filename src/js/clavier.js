// Clavier arabe (et latin) à l'écran.
// Une icône collée à chaque champ de saisie de texte (champs texte, zones de texte, éditeur d'article)
// ouvre un clavier arabe compact, fixe, ancré en bas de l'écran (il ne se déplace plus : 22 déc. 2026).
// Pages : lettres (arabes en ordre alphabétique, ou latines) ; chiffres, ponctuation et symboles. Comme sur iPhone, un
// toucher écrit la touche et un appui long ouvre ses variantes (hamzas, voyelles, formes latines à plusieurs lettres ;
// 2 janv. 2027). Le bouton « abc / أبج » change d'alphabet ; le bouton de conversion translittère le champ (ou la sélection) depuis l'alphabet du clavier vers
// l'autre, puis le clavier passe à cet autre alphabet (translitteration.js). Ancrage, position et alphabet sont gardés
// dans le navigateur. Tant qu'il est ouvert, le clavier du système est masqué (inputmode="none" sur le champ) ;
// à la fermeture, l'attribut d'avant est remis et le champ reprend le focus, ce qui ramène le clavier du système.
// Les champs sont décorés par champs.js (MutationObserver) : appeler equiperClavier(champ) suffit.

const ICONE = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M8 14h8"/></svg>';
import { sensDuTexte } from './arabe.js';
import { arabeVersLatin, latinVersArabe, lettrePour } from './translitteration.js';
import { premierPlan, redescendre } from './superposition.js';
import { creerHistorique } from './historique-saisie.js';


// Page des lettres arabes : ordre alphabétique (hijāʾī), de droite à gauche, lettres de même forme côte à côte ;
// la fatha (et les autres voyelles en appui long) en tête, la shadda à la fin.
export const RANGEES = [
  ['\u064E', 'ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ'],
  ['د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض'],
  ['ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل'],
  ['م', 'ن', 'ه', 'و', 'ي', '\u0651'],
];
// Page des lettres latines (translittération) : QWERTY en minuscules, lettres accentuées et signes de la table.
export const LATIN = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', 'à', 'â'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'ç', 'î', 'ô'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm', 'ā', 'ẗ', 'ʾ', 'ã', '#'],
];
// Page « chiffres et symboles » (de gauche à droite) : chiffres, signes, ponctuation arabe. Pas de chiffres arabes
// (9 déc. 2026) : ceux d'un autre clavier ou d'un texte collé deviennent 0-9 (chiffres.js).
export const SYMBOLES = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='],
  ['(', ')', '[', ']', '{', '}', '<', '>', '|', '\\', '/', '*'],
  [':', ';', '.', ',', '!', '?', '"', "'", '_', '+', '@', '#'],
  ['،', '؛', '؟', '«', '»', '…', '·', '%', '٪', '&', '~', '^'],
  ['$', '`', '–', '—', '’', '“', '”', '°', '€', '§', '×', '÷'],
];
// Variantes ouvertes par un appui long sur la touche.
export const VARIANTES = {
  '\u064E': ['\u064F', '\u0650', '\u064B', '\u064C', '\u064D', '\u0652', '\u0651', '\u0670', 'ـ'],
  'ا': ['أ', 'إ', 'آ', 'ء', 'ئ', 'ؤ', 'ٱ'],
  'ه': ['ة'],
  'ي': ['ى', 'ئ'],
  'و': ['ؤ'],
  'ل': ['لا', 'لأ', 'لإ', 'لآ'],
  t: ['th', 'tt'], d: ['dh', 'ddh'], k: ['kh'], c: ['ch'], g: ['gh'], h: ['hh'], s: ['ss'], z: ['zz'],
};
// Noms lus par les lecteurs d'écran pour les signes seuls.
const NOMS = {
  '\u064E': 'fatha', '\u064F': 'damma', '\u0650': 'kasra', '\u064B': 'fathatan', '\u064C': 'dammatan', '\u064D': 'kasratan',
  '\u0651': 'shadda', '\u0652': 'soukoun', '\u0670': 'alif suscrit', 'ـ': 'trait d’allongement',
};
const PAGES = { arabe: RANGEES, latin: LATIN, symboles: SYMBOLES };
const LIBELLES = { arabe: ['أبج', 'Lettres arabes'], latin: ['abc', 'Lettres latines (translittération)'], symboles: ['123', 'Chiffres et symboles'] };
const ALPHABETS = ['arabe', 'latin'];
const MARQUE = /^[ً-ْٰ]$/; // voyelles et signes : montrés portés par un trait (le cercle ◌ les masque sur iPhone)
const montrer = (c) => (MARQUE.test(c) ? `ـ${c}` : c);
const APPUI_LONG = 400; // ms

const TYPES_TEXTE = ['text', 'search'];
const editable = (el) => el.isContentEditable || el.getAttribute?.('contenteditable') === 'true';

// Champs qui reçoivent l'icône : tous les champs texte (pas courriel, mot de passe, nombre…), les zones de texte
// éditables et l'éditeur d'article. Exclus : lecteur audio (références seulement), code HTML et Dossier pour IA
// (spellcheck="false" sur une zone de texte), data-sans-clavier.
export function accepteClavier(el) {
  if (!el?.closest || el.closest('.lecteur, .clavier-ar, [hidden]') || el.hasAttribute('data-sans-clavier')) return false; // un champ masqué (lui ou son enveloppe) n'a ni clavier ni ampoule : ils seraient visibles seuls
  if (el.tagName === 'TEXTAREA') return !el.readOnly && el.getAttribute('spellcheck') !== 'false';
  if (el.tagName === 'INPUT') return TYPES_TEXTE.includes(el.type) && !el.readOnly && !el.hidden;
  return el.getAttribute('contenteditable') === 'true';
}

// Insère du texte à la place de la sélection (respecte maxlength) ; renvoie false si rien n'a changé.
export function inserer(champ, texte) {
  if (editable(champ)) return document.execCommand('insertText', false, texte);
  const debut = champ.selectionStart ?? champ.value.length;
  const fin = champ.selectionEnd ?? debut;
  if (champ.maxLength > 0 && champ.value.length - (fin - debut) + texte.length > champ.maxLength) return false;
  champ.setRangeText(texte, debut, fin, 'end');
  champ.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
}

// Efface la sélection, sinon le caractère avant le curseur.
export function effacerArriere(champ) {
  if (editable(champ)) return document.execCommand('delete');
  let debut = champ.selectionStart ?? champ.value.length;
  const fin = champ.selectionEnd ?? debut;
  if (debut === fin) { if (!debut) return false; debut -= 1; }
  champ.setRangeText('', debut, fin, 'end');
  champ.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
}

// Déplace le curseur d'un cran (10 déc. 2026 : flèches du clavier, glissement sur la barre d'espace). sens : 'gauche',
// 'droite' (sens visuel, texte arabe compris), 'haut' ou 'bas'. Le navigateur sait le faire (Selection.modify) ; là où il
// ne le fait pas dans un champ (Firefox), on calcule gauche et droite d'après la lettre voisine.
const PAS = { gauche: ['left', 'character'], droite: ['right', 'character'], haut: ['backward', 'line'], bas: ['forward', 'line'] };
const DIACRITIQUE = /[\u0300-\u036f\u064b-\u065f\u0670\u06d6-\u06ed\udc00-\udfff]/; // pas d'arrêt devant : signe ou 2e moitié
let navigateurSait = false;
export function deplacerCurseur(champ, sens) {
  const sel = champ.ownerDocument.getSelection();
  const riche = editable(champ);
  if (sel?.modify) {
    const avant = riche ? null : champ.selectionStart;
    sel.modify('move', ...PAS[sens]);
    if (riche) return;
    if (champ.selectionStart !== avant) navigateurSait = true;
    if (navigateurSait) return;
  }
  if (riche || sens === 'haut' || sens === 'bas') return;
  const t = champ.value;
  const [d, f] = [champ.selectionStart ?? t.length, champ.selectionEnd ?? t.length];
  const avancer = (langueTexte(t.slice(Math.max(0, d - 1), f + 1)) ?? langueTexte(t)) === 'arabe' ? 'gauche' : 'droite';
  let p = sens === avancer ? f : d;
  if (d === f) {
    const pas = sens === avancer ? 1 : -1;
    do p += pas; while (p > 0 && p < t.length && DIACRITIQUE.test(t[p]));
    p = Math.max(0, Math.min(p, t.length));
  }
  champ.setSelectionRange(p, p);
}

// Annuler, rétablir, effacer tout le champ (barre du haut du clavier, 9 déc. 2026). Trois cas :
//  - champ de l'éditeur commun (editeur.js) : son historique (champ._historique), le même que sa barre ;
//  - éditeur mis en forme (Notes, Articles ; editeur-riche.js) : le sien aussi (zone._historique) ;
//  - autre champ : un historique tenu ici, depuis le premier usage du clavier dans ce champ.
const historiques = new WeakMap();
function historiqueDe(champ) {
  if (champ._historique) return champ._historique;
  if (editable(champ)) return null;
  if (!historiques.has(champ)) suivreHistorique(champ, creerHistorique(champ.value));
  return historiques.get(champ);
}
// Champ redessiné à chaque frappe : le nouveau champ reprend l'historique de l'ancien.
function suivreHistorique(champ, histo) {
  let applique = false;
  const appliquer = (etat) => {
    if (!etat) return;
    applique = true;
    champ.value = etat.v;
    champ.setSelectionRange?.(etat.c, etat.c);
    champ.dispatchEvent(new Event('input', { bubbles: true }));
    applique = false;
  };
  const recaler = () => { if (champ.value !== histo.actuel()) histo.rebaser(champ.value); }; // changé par la page
  champ.addEventListener('focus', recaler);
  champ.addEventListener('input', (e) => {
    if (!applique) histo.noter(champ.value, champ.selectionEnd ?? champ.value.length, { regrouper: /^(insertText|insertComposition|delete)/.test(e.inputType || '') });
    majOutils();
  });
  historiques.set(champ, {
    histo,
    annuler() { recaler(); appliquer(histo.annuler()); },
    retablir() { recaler(); appliquer(histo.retablir()); },
    effacer() {
      if (!champ.value) return;
      champ.value = '';
      champ.dispatchEvent(new Event('input', { bubbles: true }));
    },
    peutAnnuler: histo.peutAnnuler,
    peutRetablir: histo.peutRetablir,
  });
}
const HISTORIQUE = {
  annuler: (c) => { const h = historiqueDe(c); if (h) h.annuler(); else document.execCommand('undo'); },
  retablir: (c) => { const h = historiqueDe(c); if (h) h.retablir(); else document.execCommand('redo'); },
  vider: (c) => {
    const h = historiqueDe(c);
    if (h) { h.effacer(); return; }
    document.execCommand('selectAll');
    document.execCommand('delete');
  },
};
// Boutons grisés (sans « disabled » : un bouton désactivé ferait perdre le focus au champ).
function majOutils() {
  if (!panneau || panneau.hidden || !cible) return;
  const h = historiqueDe(cible);
  const griser = (action, oui) => panneau.querySelector(`[data-action="${action}"]`).setAttribute('aria-disabled', String(!!oui));
  griser('annuler', h && !h.peutAnnuler());
  griser('retablir', h && !h.peutRetablir());
  griser('vider', h && (h.vide ? h.vide() : !cible.value));
}

// Préférences d'affichage (par navigateur) : alphabet du clavier.
const pref = {
  lire(cle) { try { return JSON.parse(localStorage.getItem(cle)); } catch { return null; } },
  ecrire(cle, v) { try { localStorage.setItem(cle, JSON.stringify(v)); } catch { /* navigation privée */ } },
};

let panneau = null;
let cible = null; // champ relié au clavier ouvert
let modeAvant = null; // valeur d'inputmode avant l'ouverture (null = absent)
let page = 'arabe';
let alphabet = 'arabe'; // page des lettres : 'arabe' ou 'latin'

// Majuscules du clavier latin (10 déc. 2026) : ⇧ vaut pour la lettre suivante ; deux appuis rapprochés les verrouillent (⇪).
const TOUCHE_MAJ = '<button type="button" tabindex="-1" data-action="maj" class="clavier-maj"></button>';
let majuscules = 0; // 0 : minuscules, 1 : lettre suivante, 2 : verrouillées
let dernierMaj = 0;
export const enMajuscule = (c) => c.charAt(0).toLocaleUpperCase('fr') + c.slice(1); // « th » → « Th »
function reglerMaj(n) {
  majuscules = n;
  const b = panneau.querySelector('[data-action="maj"]');
  etiqueter(b, n === 2 ? '⇪' : '⇧', ['Majuscule (deux appuis : verrouiller)', 'Majuscule pour la lettre suivante', 'Majuscules verrouillées'][n]);
  b.setAttribute('aria-pressed', String(n > 0));
  for (const t of panneau.querySelectorAll('[data-page="latin"] [data-touche]')) t.firstChild.data = n ? enMajuscule(t.dataset.touche) : t.dataset.touche;
}
function appuyerMaj() {
  const rapide = Date.now() - dernierMaj < 400;
  dernierMaj = Date.now();
  reglerMaj(majuscules === 1 && rapide ? 2 : majuscules ? 0 : 1);
}

const boutonDe = (champ) => champ?._boutonClavier || null;

const echapper = (c) => c.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
// Page latine : la lettre arabe obtenue à la conversion est rappelée en petit sur la touche.
const rappel = (c) => { const ar = lettrePour(c); return ar ? `<small lang="ar">${montrer(ar)}</small>` : ''; };

function touche(c, latin = false) {
  const plus = !!VARIANTES[c];
  const classes = [MARQUE.test(c) && 'marque', plus && 'a-variantes'].filter(Boolean).join(' ');
  const nom = `${echapper(NOMS[c] || c)}${plus ? ' (autres formes : appui long)' : ''}`;
  return `<button type="button" tabindex="-1" data-touche="${echapper(c)}" aria-label="${nom}"${plus ? ' aria-haspopup="true" aria-expanded="false"' : ''}${classes ? ` class="${classes}"` : ''}>${echapper(montrer(c))}${latin ? rappel(c) : ''}</button>`;
}

// ---------- Variantes (appui long) ----------
let variantes = null; // { fenetre, touche } : la fenêtre ouverte et la touche qui l'a ouverte
function fermerVariantes() {
  if (!variantes) return;
  variantes.fenetre.remove();
  variantes.touche.setAttribute('aria-expanded', 'false');
  variantes = null;
}
// La fenêtre est placée au-dessus de la touche, sans sortir de l'écran (elle passe à la ligne). Elle reste dans le
// panneau : même thème, même couche supérieure quand le clavier est dans une fenêtre modale.
function ouvrirVariantes(bouton) {
  if (variantes?.touche === bouton) return;
  fermerVariantes();
  const latin = !!bouton.closest('[data-page="latin"]');
  const fenetre = document.createElement('div');
  fenetre.className = `clavier-variantes${latin ? ' latin' : ''}`;
  fenetre.setAttribute('role', 'group');
  fenetre.setAttribute('aria-label', `Autres formes de ${NOMS[bouton.dataset.touche] || bouton.dataset.touche}`);
  fenetre.innerHTML = VARIANTES[bouton.dataset.touche].map((v) => {
    const vu = latin && majuscules ? enMajuscule(v) : v;
    return `<button type="button" tabindex="-1" data-touche="${v}" aria-label="${NOMS[v] || vu}">${montrer(vu)}${latin ? rappel(v) : ''}</button>`;
  }).join('');
  panneau.append(fenetre);
  const r = bouton.getBoundingClientRect();
  const l = fenetre.offsetWidth;
  fenetre.style.left = `${Math.max(4, Math.min(r.left + r.width / 2 - l / 2, (document.documentElement.clientWidth || window.innerWidth) - l - 4))}px`;
  fenetre.style.top = `${Math.max(4, r.top - fenetre.offsetHeight - 6)}px`;
  bouton.setAttribute('aria-expanded', 'true');
  variantes = { fenetre, touche: bouton };
}

// Écrit la touche (ou la variante) dans le champ.
function ecrire(b) {
  if (document.activeElement !== cible) cible.focus({ preventScroll: true });
  const latin = !!b.closest('[data-page="latin"], .clavier-variantes.latin');
  const texte = majuscules && latin ? enMajuscule(b.dataset.touche) : b.dataset.touche;
  fermerVariantes();
  // Un écran peut prendre la touche à sa charge en annulant l'événement (clavier parlant : la fiche de la lettre).
  const Ev = cible.ownerDocument.defaultView.CustomEvent; // celui de la page du champ (jsdom compris)
  const ev = new Ev('clavier-touche', { detail: { texte }, cancelable: true });
  if (cible.dispatchEvent(ev)) inserer(cible, texte);
  if (majuscules === 1 && texte !== b.dataset.touche) reglerMaj(0);
}

// Toucher bref : la touche (événement « click »). Appui long : les variantes ; on glisse puis on relâche sur l'une
// d'elles, ou on la touche ensuite. Le menu contextuel (clic droit, touche Menu, Maj+F10) les ouvre aussi.
function brancherVariantes() {
  let appui = null; // { id, bouton, minuterie, long }
  const sous = (e) => {
    const b = document.elementFromPoint?.(e.clientX, e.clientY)?.closest('.clavier-variantes button') ?? null;
    for (const x of variantes?.fenetre.children ?? []) x.classList.toggle('vise', x === b);
    return b;
  };
  const oublier = () => { if (appui) clearTimeout(appui.minuterie); appui = null; };
  panneau.addEventListener('pointerdown', (e) => {
    oublier();
    const bouton = e.target.closest('.a-variantes');
    if (!bouton || e.button > 0) return;
    const a = { id: e.pointerId, bouton, long: false };
    a.minuterie = setTimeout(() => {
      if (!cible || panneau.hidden) return;
      a.long = true;
      try { bouton.setPointerCapture?.(a.id); } catch { /* pointeur déjà relâché */ }
      ouvrirVariantes(bouton);
    }, APPUI_LONG);
    appui = a;
  });
  window.addEventListener('pointermove', (e) => { if (appui?.long && appui.id === e.pointerId) sous(e); }, true);
  const finir = (e) => {
    if (appui?.id !== e.pointerId) return;
    const { long } = appui;
    oublier();
    if (!long) return;
    avalerClic = true; // le clic qui suit un appui long n'écrit pas la touche de départ
    setTimeout(() => { avalerClic = false; }, 300);
    const choisi = e.type === 'pointerup' && sous(e);
    if (choisi && cible) ecrire(choisi);
  };
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, finir, true);
  // Toucher ailleurs ferme la fenêtre.
  document.addEventListener('pointerdown', (e) => { if (variantes && !variantes.fenetre.contains(e.target)) fermerVariantes(); }, true);
  document.addEventListener('keydown', (e) => {
    if (!variantes || e.key !== 'Escape') return;
    e.preventDefault(); e.stopPropagation(); // Échap ferme d'abord les variantes, pas la fenêtre qui porte le champ
    fermerVariantes();
  }, true);
  // Appui long sur iPhone et Android : ni sélection de texte ni menu du système.
  panneau.addEventListener('selectstart', (e) => e.preventDefault());
  panneau.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const bouton = e.target.closest('.a-variantes');
    if (bouton && cible) ouvrirVariantes(bouton);
  });
  window.addEventListener('resize', fermerVariantes);
}

// Mot qui touche la position pos (curseur dedans, au début ou à la fin) : suite de caractères sans espace.
// Renvoie [début, fin], ou null si le curseur n'est collé à aucun mot.
export function bornesMot(texte, pos) {
  let debut = pos;
  let fin = pos;
  while (debut > 0 && !/\s/.test(texte[debut - 1])) debut -= 1;
  while (fin < texte.length && !/\s/.test(texte[fin])) fin += 1;
  return debut < fin ? [debut, fin] : null;
}

// Langue d'un texte : 'arabe' ou 'latin' selon les lettres les plus nombreuses (null : aucune lettre).
const LETTRE_AR = /[ء-يٱ-ۓ]/gu;
const LETTRE_LAT = /[a-zà-ɏḀ-ỿʾʿʔ]/giu;
export function langueTexte(texte) {
  const ar = (String(texte).match(LETTRE_AR) || []).length;
  const lat = (String(texte).match(LETTRE_LAT) || []).length;
  if (!ar && !lat) return null;
  return ar > lat ? 'arabe' : 'latin';
}

// Texte visé dans le champ : la sélection ; sans sélection, le seul mot qui touche le curseur. Jamais tout le champ :
// le texte peut mêler arabe, latin et français. Renvoie { texte, remplacer(nouveau) } ou null.
export function texteVise(champ) {
  if (editable(champ)) {
    const sel = champ.ownerDocument.getSelection();
    if (!sel?.rangeCount || !champ.contains(sel.anchorNode)) return null;
    let r = sel.getRangeAt(0);
    if (r.collapsed) {
      // Curseur entre deux éléments : on prend le nœud de texte qui le touche.
      let noeud = r.startContainer;
      let pos = r.startOffset;
      if (noeud.nodeType !== 3) {
        const avantN = noeud.childNodes[pos - 1];
        const apresN = noeud.childNodes[pos];
        if (avantN?.nodeType === 3) { noeud = avantN; pos = avantN.data.length; } else if (apresN?.nodeType === 3) { noeud = apresN; pos = 0; } else return null;
      }
      const b = bornesMot(noeud.data, pos);
      if (!b) return null;
      r = champ.ownerDocument.createRange();
      r.setStart(noeud, b[0]);
      r.setEnd(noeud, b[1]);
    }
    const texte = r.toString();
    if (!texte) return null;
    return {
      texte,
      remplacer(nouveau) { sel.removeAllRanges(); sel.addRange(r); return document.execCommand('insertText', false, nouveau); },
    };
  }
  let debut = champ.selectionStart ?? champ.value.length;
  let fin = champ.selectionEnd ?? debut;
  if (debut === fin) {
    const b = bornesMot(champ.value, debut);
    if (!b) return null;
    [debut, fin] = b;
  }
  return {
    texte: champ.value.slice(debut, fin),
    remplacer(nouveau) {
      if (champ.maxLength > 0 && champ.value.length - (fin - debut) + nouveau.length > champ.maxLength) return false;
      champ.setRangeText(nouveau, debut, fin, 'end');
      champ.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    },
  };
}

// Translittère le texte visé dans l'autre alphabet que le sien (sa langue est détectée : arabe → latin,
// latin ou français → arabe). Renvoie la langue du résultat ('arabe' ou 'latin'), ou null si rien n'a changé.
export function convertir(champ) {
  const vise = texteVise(champ);
  const langue = vise && langueTexte(vise.texte);
  if (!langue) return null;
  const apres = langue === 'arabe' ? arabeVersLatin(vise.texte) : latinVersArabe(vise.texte);
  if (apres === vise.texte || !vise.remplacer(apres)) return null;
  return autre(langue);
}

function creerPanneau() {
  panneau = document.createElement('div');
  panneau.className = 'clavier-ar';
  panneau.setAttribute('role', 'group');
  panneau.setAttribute('aria-label', 'Clavier arabe');
  panneau.hidden = true;
  panneau.innerHTML = `<div class="clavier-titre">
      <span class="clavier-nom">Clavier arabe</span>
      <span class="clavier-outils">
        <button type="button" tabindex="-1" data-action="annuler" class="clavier-outil" title="Annuler" aria-label="Annuler">↶</button>
        <button type="button" tabindex="-1" data-action="retablir" class="clavier-outil" title="Rétablir" aria-label="Rétablir">↷</button>
        <button type="button" tabindex="-1" data-action="vider" class="clavier-outil" title="Effacer tout le champ (↶ pour annuler)" aria-label="Effacer tout le champ">🗑</button>
      </span>
      <button type="button" tabindex="-1" data-action="fermer" class="clavier-outil clavier-fermer" title="Fermer le clavier arabe (retour au clavier du système)" aria-label="Fermer le clavier arabe">×</button>
    </div>
    <div class="clavier-rangees">
      ${Object.entries(PAGES).map(([nom, rangees]) => `<div class="clavier-page ${nom}" data-page="${nom}"${nom === 'arabe' ? ' lang="ar"' : ''}>${rangees.map((r, i) => `<div class="clavier-rangee">${nom === 'latin' && i === 2 ? TOUCHE_MAJ : ''}${r.map((c) => touche(c, nom === 'latin')).join('')}</div>`).join('')}</div>`).join('')}
      <div class="clavier-rangee clavier-bas">
        <button type="button" tabindex="-1" data-action="page" data-vers="symboles" class="clavier-page-bouton"></button>
        <button type="button" tabindex="-1" data-action="alphabet" class="clavier-page-bouton"></button>
        <button type="button" tabindex="-1" data-action="convertir" class="clavier-convertir"></button>
        <button type="button" tabindex="-1" data-touche=":" title="Deux-points (verset 2:255)">:</button>
        <button type="button" tabindex="-1" data-touche="@" title="Arobase (mentionner un membre)">@</button>
        <button type="button" tabindex="-1" data-touche="+" title="Terme suivant (recherche)">+</button>
        <button type="button" tabindex="-1" data-action="arriere" title="Effacer" aria-label="Effacer">⌫</button>
        <button type="button" tabindex="-1" data-action="entree" title="Entrée" aria-label="Entrée">↵</button>
      </div>
      <div class="clavier-rangee clavier-bas clavier-espace">
        <button type="button" tabindex="-1" data-fleche="gauche" title="Curseur à gauche" aria-label="Curseur à gauche">←</button>
        <button type="button" tabindex="-1" data-fleche="haut" title="Ligne au-dessus" aria-label="Curseur à la ligne au-dessus">↑</button>
        <button type="button" tabindex="-1" data-touche=" " title="Espace ; glisser pour déplacer le curseur" aria-label="Espace (glisser pour déplacer le curseur)">‹ espace ›</button>
        <button type="button" tabindex="-1" data-fleche="bas" title="Ligne au-dessous" aria-label="Curseur à la ligne au-dessous">↓</button>
        <button type="button" tabindex="-1" data-fleche="droite" title="Curseur à droite" aria-label="Curseur à droite">→</button>
      </div></div>`;
  // Garder le focus dans le champ pendant la frappe.
  panneau.addEventListener('mousedown', (e) => e.preventDefault());
  panneau.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !cible) return;
    if (avalerClic) { avalerClic = false; return; } // fin d'un glissement ou d'un appui long : pas une frappe
    if (!b.closest('.clavier-variantes')) fermerVariantes();
    if (!cible.isConnected) {
      // Champ redessiné sans que le focus ait été vu passer : on reprend le champ actif qui l'a remplacé.
      const actif = document.activeElement;
      if (actif && actif !== document.body && accepteClavier(actif) && !actif.disabled) suivre(actif);
      else { fermer(false); return; }
    }
    if (b.dataset.action === 'fermer') { fermer(true); return; }
    if (b.dataset.action === 'page') { changerPage(page === b.dataset.vers ? alphabet : b.dataset.vers); return; }
    if (b.dataset.action === 'maj') { appuyerMaj(); return; }
    if (b.dataset.action === 'alphabet') { changerAlphabet(autre(alphabet), true, true); return; }
    if (document.activeElement !== cible) cible.focus({ preventScroll: true });
    if (b.dataset.fleche) { deplacerCurseur(cible, b.dataset.fleche); return; }
    if (HISTORIQUE[b.dataset.action]) { if (b.getAttribute('aria-disabled') !== 'true') HISTORIQUE[b.dataset.action](cible); majOutils(); return; }
    // Après conversion, le clavier passe à la langue du mot converti.
    if (b.dataset.action === 'convertir') { const l = convertir(cible); if (l) changerAlphabet(l, false); return; }
    if (b.dataset.touche != null) { ecrire(b);
    } else if (b.dataset.action === 'arriere') effacerArriere(cible);
    else if (b.dataset.action === 'entree') entree(cible);
  });
  brancherCurseur();
  brancherVariantes();
  window.addEventListener('resize', majMarge);
  // Le clavier suit la langue du mot visé par le curseur (déplacement, clic, frappe).
  for (const type of ['selectionchange', 'input', 'keyup', 'pointerup']) document.addEventListener(type, planifierSuivi, true);
  document.body.append(panneau);
  const choisi = pref.lire('clavierAlphabet');
  changerAlphabet(ALPHABETS.includes(choisi) ? choisi : 'arabe', false, true);
}

const autre = (a) => (a === 'arabe' ? 'latin' : 'arabe');

// Suivi de la langue du mot au curseur : regroupé (un seul calcul par série d'évènements).
let suiviPrevu = false;
function planifierSuivi() {
  if (suiviPrevu || !panneau || panneau.hidden || !cible) return;
  suiviPrevu = true;
  setTimeout(() => { suiviPrevu = false; suivreLangue(); majOutils(); }, 0);
}
export function suivreLangue() {
  if (!panneau || panneau.hidden || !cible || glisse || variantes || document.activeElement !== cible) return;
  const vise = texteVise(cible);
  const langue = vise && langueTexte(vise.texte);
  if (langue && langue !== alphabet) changerAlphabet(langue, false);
}
const etiqueter = (b, texte, titre) => { b.textContent = texte; b.title = titre; b.setAttribute('aria-label', titre); };

// Pages : chacun des deux boutons du bas mène à sa page, ou ramène aux lettres (de l'alphabet choisi) si l'on y est déjà.
function changerPage(nom) {
  fermerVariantes();
  page = nom;
  reglerMaj(nom === 'latin' ? majuscules : 0);
  for (const p of panneau.querySelectorAll('[data-page]')) p.hidden = p.dataset.page !== nom;
  for (const b of panneau.querySelectorAll('[data-action="page"]')) {
    const vers = page === b.dataset.vers ? alphabet : b.dataset.vers;
    etiqueter(b, ...LIBELLES[vers]);
  }
  if (!panneau.hidden) majMarge(); // les pages n'ont pas toutes le même nombre de rangées
}

// Alphabet du clavier : nom de la barre du haut, bouton « abc / أبج » et sens du bouton de conversion.
// Sur la page des symboles, on y reste (sauf choix explicite : versLettres).
function changerAlphabet(nom, enregistrer = true, versLettres = false) {
  alphabet = nom;
  if (enregistrer) pref.ecrire('clavierAlphabet', nom);
  const nomClavier = nom === 'arabe' ? 'Clavier arabe' : 'Clavier latin';
  panneau.querySelector('.clavier-nom').textContent = nomClavier;
  panneau.setAttribute('aria-label', nomClavier);
  etiqueter(panneau.querySelector('[data-action="alphabet"]'), ...LIBELLES[autre(nom)]);
  const conv = panneau.querySelector('[data-action="convertir"]');
  if (nom === 'arabe') etiqueter(conv, 'ع→a', "Convertir en latin la sélection, sinon le mot au curseur (sa langue est détectée)");
  else etiqueter(conv, 'a→ع', 'Convertir en arabe la sélection, sinon le mot au curseur (sa langue est détectée)');
  changerPage(versLettres || ALPHABETS.includes(page) ? nom : page);
}

// Pleine largeur en bas ; la page garde de la place dessous.
function majMarge() {
  const ouvert = !!panneau && !panneau.hidden;
  document.body.classList.toggle('clavier-ouvert', ouvert);
  if (ouvert) document.documentElement.style.setProperty('--hauteur-clavier', `${panneau.offsetHeight}px`);
}

// Barre d'espace : glisser le doigt (ou la souris) déplace le curseur, comme sur iPhone ; un simple appui écrit une espace.
// Flèches : maintenir l'appui répète. Pendant le glissement, le clavier ne change pas d'alphabet (suivreLangue).
const SEUIL = 10; const PAS_X = 9; const PAS_Y = 22; // pixels
let avalerClic = false;
let glisse = false;
function brancherCurseur() {
  const espace = panneau.querySelector('[data-touche=" "]');
  let g = null; // { id, x, y } : dernier point pris en compte
  let minuterie = null;
  const bouger = (sens) => {
    if (!cible?.isConnected) return;
    if (document.activeElement !== cible) cible.focus({ preventScroll: true });
    deplacerCurseur(cible, sens);
  };
  espace.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    g = { id: e.pointerId, x: e.clientX, y: e.clientY };
    espace.setPointerCapture?.(e.pointerId);
  });
  espace.addEventListener('pointermove', (e) => {
    if (g?.id !== e.pointerId) return;
    if (!glisse) {
      if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < SEUIL) return;
      glisse = true;
      espace.classList.add('glisse');
      g.x = e.clientX; g.y = e.clientY;
      return;
    }
    for (; e.clientX - g.x >= PAS_X; g.x += PAS_X) bouger('droite');
    for (; g.x - e.clientX >= PAS_X; g.x -= PAS_X) bouger('gauche');
    for (; e.clientY - g.y >= PAS_Y; g.y += PAS_Y) bouger('bas');
    for (; g.y - e.clientY >= PAS_Y; g.y -= PAS_Y) bouger('haut');
  });
  const finir = (e) => {
    if (g?.id !== e.pointerId) return;
    g = null;
    if (!glisse) return;
    glisse = false;
    espace.classList.remove('glisse');
    avalerClic = e.type === 'pointerup';
    setTimeout(() => { avalerClic = false; }, 300); // après un glissement au doigt, il n'y a pas toujours de clic
    planifierSuivi();
  };
  espace.addEventListener('pointerup', finir);
  espace.addEventListener('pointercancel', finir);

  panneau.addEventListener('pointerdown', (e) => {
    avalerClic = false;
    const sens = e.target.closest('[data-fleche]')?.dataset.fleche;
    if (!sens || e.button > 0) return;
    const repeter = () => { avalerClic = true; bouger(sens); minuterie = setTimeout(repeter, 70); };
    minuterie = setTimeout(repeter, 400);
  }, true);
  const arreter = (e) => {
    if (minuterie == null) return;
    clearTimeout(minuterie); minuterie = null;
    if (e.type !== 'pointerup') avalerClic = false;
  };
  for (const type of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(type, arreter, true);
}

function entree(champ) {
  if (editable(champ)) { document.execCommand('insertParagraph'); return; }
  if (champ.tagName === 'TEXTAREA') { inserer(champ, '\n'); return; }
  // Les écrans qui réagissent à Entrée l'écoutent sur keydown ; sinon on envoie le formulaire.
  const ev = new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true });
  if (champ.dispatchEvent(ev) && champ.form) champ.form.requestSubmit();
}

// Relier le clavier à un champ : clavier du système masqué. Quitter puis reprendre le focus
// oblige le téléphone à relire inputmode.
// Écran tactile (téléphone, tablette) : le clavier du système ne se ferme que si le champ perd vraiment le focus
// (iPhone : quitter et reprendre le focus dans le même instant le laisse ouvert). On rend donc le focus un peu après.
const tactile = () => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
function relier(champ) {
  cible = champ;
  modeAvant = champ.getAttribute('inputmode');
  const actif = document.activeElement === champ;
  if (actif) champ.blur();
  champ.setAttribute('inputmode', 'none');
  if (actif && tactile()) setTimeout(() => { if (cible === champ && champ.isConnected) champ.focus({ preventScroll: true }); }, 80);
  else champ.focus({ preventScroll: true });
  boutonDe(champ)?.setAttribute('aria-pressed', 'true');
}

// Délier : l'inputmode d'avant est remis ; avec refocus, le clavier du système revient.
function delier(refocus) {
  const champ = cible;
  cible = null;
  if (!champ) return;
  if (modeAvant == null) champ.removeAttribute('inputmode'); else champ.setAttribute('inputmode', modeAvant);
  modeAvant = null;
  boutonDe(champ)?.setAttribute('aria-pressed', 'false');
  if (refocus && champ.isConnected && !champ.disabled) { champ.blur(); champ.focus({ preventScroll: true }); }
}

export function ouvrir(champ) {
  if (!panneau) creerPanneau();
  // Champ dans une fenêtre (dialog modale) : la fenêtre passe au-dessus de tout et rend le reste de la page inactif ;
  // le clavier s'installe donc dans la fenêtre pour rester devant et cliquable. Il revient dans la page à la fermeture.
  premierPlan(panneau, champ);
  if (cible && cible !== champ) delier(false);
  if (cible !== champ) relier(champ);
  const etaitFerme = panneau.hidden;
  if (etaitFerme) changerPage(alphabet);
  panneau.hidden = false;
  majMarge();
  if (!champ.closest('.entete')) champ.scrollIntoView?.({ block: 'nearest' });
  suivreLangue();
  majOutils();
  if (etaitFerme) document.dispatchEvent(new document.defaultView.Event('clavier-ouvert')); // la fenêtre de lecture se réduit
}

// Le champ relié a disparu avec sa fenêtre (le volet de la barre du bas) : le clavier se ferme avec lui, sinon il reste seul à
// l'écran et la barre du bas reste cachée.
export function fermerSiOrphelin() { if (cible && !cible.isConnected) fermer(false); }
export function fermer(refocus = true) {
  if (!panneau || panneau.hidden) return;
  fermerVariantes();
  panneau.hidden = true;
  redescendre(panneau);
  reglerMaj(0);
  majMarge();
  delier(refocus);
}

// Sens d'un champ de saisie (input, textarea) : calculé d'après sa première lettre, au départ, à chaque frappe et quand la page
// remplit le champ. Le curseur ne bouge pas quand le sens change. Un sens fixé par la page (dir="rtl" ou "ltr") est respecté ;
// dir="auto" est remplacé (il plaçait la vraie position du curseur au début sur iPhone). Au premier focus d'un champ rempli par
// la page, le curseur va à la fin ; ensuite, l'endroit touché est respecté. Les éditeurs mis en forme gardent dir="auto" (app.css).
function sensDuChamp(champ) {
  if (champ.tagName !== 'INPUT' && champ.tagName !== 'TEXTAREA') { if (!champ.hasAttribute('dir')) champ.setAttribute('dir', 'auto'); return; }
  const fixe = champ.hasAttribute('dir') && champ.getAttribute('dir') !== 'auto';
  const majSens = () => {
    if (fixe) return;
    const sens = sensDuTexte(champ.value); if (champ.getAttribute('dir') === sens) return;
    let sel = null; try { sel = [champ.selectionStart, champ.selectionEnd, champ.selectionDirection]; } catch { /* type sans sélection */ }
    champ.setAttribute('dir', sens);
    if (sel && document.activeElement === champ) { try { champ.setSelectionRange(...sel); } catch { /* idem */ } }
  };
  let neuf = champ.value !== ''; // rempli par la page : le premier focus place le curseur à la fin
  const proto = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(champ), 'value');
  if (proto?.set) Object.defineProperty(champ, 'value', { configurable: true, get() { return proto.get.call(this); }, set(v) { proto.set.call(this, v); majSens(); neuf = String(v) !== ''; } });
  champ.addEventListener('input', majSens);
  champ.addEventListener('focus', () => {
    majSens(); if (!neuf) return; neuf = false;
    setTimeout(() => { if (document.activeElement !== champ) return; const n = champ.value.length; try { if (champ.selectionStart !== champ.selectionEnd) return; /* une sélection posée par la page ou par la personne reste */ champ.setSelectionRange(n, n); } catch { /* type sans sélection */ } }, 0);
  });
  majSens();
}

// Pose l'icône : dans le champ de recherche (déjà positionné), sinon dans une enveloppe autour du champ,
// à droite (champ d'une ligne) ou en haut à droite (zone de texte, éditeur).
export function equiperClavier(champ) {
  if (champ.dataset.clavier || !accepteClavier(champ)) return;
  champ.dataset.clavier = '1';
  // Sens d'écriture d'après la première lettre (arabe → de droite à gauche, sinon de gauche à droite) ; ligne par ligne : app.css.
  // Un seul endroit pour tous les champs : voir sensDuChamp.
  sensDuChamp(champ);
  const bouton = document.createElement('button');
  bouton.type = 'button';
  bouton.className = 'bouton-clavier';
  bouton.title = 'Clavier arabe';
  bouton.setAttribute('aria-label', 'Clavier arabe');
  bouton.setAttribute('aria-pressed', 'false');
  bouton.innerHTML = ICONE;
  champ._boutonClavier = bouton;
  bouton.addEventListener('mousedown', (e) => e.preventDefault());
  bouton.addEventListener('click', () => {
    if (champ.disabled) return;
    if (cible === champ && !panneau.hidden) fermer(true); else ouvrir(champ);
  });
  if (champ.id === 'requete' || champ.classList.contains('requete-jumeau')) { champ.parentElement.append(bouton); return; } // le champ de la carte des thèmes est le jumeau du principal
  // Déplacer un champ lui fait perdre le focus : on le lui rend, curseur compris.
  const actif = document.activeElement === champ;
  const sel = actif && !editable(champ) ? [champ.selectionStart, champ.selectionEnd] : null;
  const zone = champ.tagName !== 'INPUT';
  champ.classList.add('a-clavier');
  const enveloppe = document.createElement(zone ? 'div' : 'span');
  enveloppe.className = zone ? 'avec-clavier zone' : 'avec-clavier';
  champ.before(enveloppe);
  enveloppe.append(champ, bouton);
  if (actif) { champ.focus({ preventScroll: true }); if (sel) champ.setSelectionRange(...sel); }
}

// Passer au champ qui remplace le champ relié (sans blur/focus : le champ vient d'être activé par l'écran).
export function suivre(nouveau) {
  const ancien = cible && historiques.get(cible);
  if (ancien && !historiques.has(nouveau) && !nouveau._historique && !editable(nouveau)) suivreHistorique(nouveau, ancien.histo);
  delier(false);
  cible = nouveau;
  modeAvant = nouveau.getAttribute('inputmode');
  nouveau.setAttribute('inputmode', 'none');
  setTimeout(() => {
    if (cible !== nouveau) return;
    equiperClavier(nouveau);
    boutonDe(nouveau)?.setAttribute('aria-pressed', 'true');
  }, 0);
}

export function initClavier() {
  // Focus sur un autre champ : le clavier le suit s'il est équipé, sinon il se ferme.
  document.addEventListener('focusin', (e) => {
    if (!cible || e.target === cible || panneau?.contains(e.target) || e.target.closest?.('.bouton-clavier')) return;
    // Un bouton ou un lien qui prend le focus (Annuler, Envoyer, ▶…) ne ferme pas le clavier : sinon la page change de
    // taille sous le doigt et le toucher tombe à côté. Le clavier se ferme avec la fenêtre ou en changeant d'écran.
    if (e.target.matches?.('button, a[href], summary, [role="button"]')) return;
    if (e.target.dataset?.clavier && !e.target.disabled) { ouvrir(e.target); return; }
    // Champ redessiné à chaque frappe (filtres des Articles et des Membres) : l'ancien a disparu et le nouveau
    // reçoit le focus avant d'avoir son icône. Le clavier le suit : clavier du système masqué tout de suite,
    // icône posée juste après (le focus et le curseur sont gardés).
    if (!cible.isConnected && accepteClavier(e.target) && !e.target.disabled) { suivre(e.target); return; }
    fermer(false);
  });
  // Changement d'écran : le clavier se ferme sans rappeler le clavier du système.
  window.addEventListener('hashchange', () => fermer(false));
  // Fenêtre fermée alors que le clavier y était : il se ferme et revient dans la page (l'événement « close » ne
  // remonte pas : on l'écoute à la descente).
  document.addEventListener('close', (e) => {
    if (!panneau || !e.target.contains?.(panneau)) return;
    fermer(false);
    document.body.append(panneau);
  }, true);
}
