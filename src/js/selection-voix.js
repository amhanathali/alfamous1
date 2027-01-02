// Menu des termes (chantier C, demandes de l'auteur du 2 déc. 2026).
//  - Sélectionner un terme dans la page (double-clic sur un mot, ou sélection de plusieurs mots) ouvre un menu
//    contextuel près de la sélection ; ses commandes dépendent du terme (syllabe, mot, plusieurs mots, arabe ou latin) :
//    écouter, rechercher (et, depuis un verset, aller au verset dans les résultats), racine, fiche du mot, fiche du son,
//    chercher en arabe (latin converti), enregistrer sa voix (membres), copier.
//  - Partout dans l'application, un bouton data-terme-act="ecouter" ou "enregistrer" (avec data-terme et, au besoin,
//    data-langue) fait entendre le terme (voix d'un membre s'il y en a une, sinon voix de l'appareil) ou ouvre
//    l'enregistreur prérempli.
// Aussi dans les champs de saisie et l'éditeur d'article (6 déc. 2026) : le menu se place sous le champ ; il se cache
// dès qu'on tape. De 41 à 500 caractères (SELECTION_MAX), le menu propose Écouter, Rechercher ces mots et Copier ;
// au-delà, pas de menu (termes-outils.js, 6 déc. 2026).
import * as D from './donnees.js';
import { session } from './compte.js';
import { fenetreEnregistrer, voixParSyllabe, jouer, arreterVoix, cleVoix } from './banque-voix.js';
import { analyserTerme } from './banque-voix-outils.js';
import { dire } from './clavier-parlant.js';
import { direMot } from './mots-audio.js';
import { premierPlan } from './superposition.js';
import { commandesTerme, versArabeRecherche } from './termes-outils.js';
import { motPourRecherche } from './arabe.js';
import { echapper } from './commentaires-format.js';
import { ICONE_COPIER } from './editeur.js';
import { langueDuTexte } from './langue-texte.js';

const lienRequete = (q, ref = null) => `#/q/${encodeURIComponent(q)}${ref ? `?v=${ref.split(':').slice(0, 2).join(':')}` : ''}`;

// ---------- Écouter et enregistrer un terme ----------
// La langue vient du texte (arabe, français, anglais) : la voix de l'appareil est choisie dans son répertoire (16 déc. 2026).
// ref (« s:v:i ») : le terme est ce mot d'un verset ; sa voix humaine avant celle de l'appareil (mots-audio.js).
export async function ecouterTerme(terme, langue = null, ref = null) {
  const lg = langue || langueDuTexte(terme);
  arreterVoix();
  // Enregistrements des membres : seulement pour l'arabe et le français (les seuls qu'ils font).
  if (lg !== 'en') {
    try {
      const a = (await voixParSyllabe(lg)).get(cleVoix(lg, analyserTerme(terme).terme || terme))?.[0];
      if (a) { await jouer(a); return; }
    } catch { /* voix des membres injoignables : voix de l'appareil */ }
  }
  if (ref) { await direMot(ref, terme); return; }
  // Sans langue imposée : un texte mêlé est lu morceau par morceau, chacun dans sa langue.
  dire(terme, langue || null);
}
export const enregistrerTerme = (terme, apres = null) => fenetreEnregistrer({ syllabe: terme, apres });

// ---------- Menu ----------
let menu = null;
let courant = null; // { texte, ref, analyse }
let minuterie = null;
let ancre = null; // rectangle de la sélection (ou du champ) : le menu se place au-dessus
let capture = false; // sélection retirée sur téléphone (menu natif écarté) : le menu reste

function cacher() { if (menu) menu.hidden = true; capture = false; }

// Flèches « ‹ » « › » : désactivées quand la barre est déjà à son bord.
function majFleches() {
  const defile = menu?.querySelector('.menu-terme-defile');
  if (!defile) return;
  const max = defile.scrollWidth - defile.clientWidth;
  menu.querySelector('[data-menu-defiler="-1"]').disabled = defile.scrollLeft <= 1;
  menu.querySelector('[data-menu-defiler="1"]').disabled = defile.scrollLeft >= max - 1;
}

// Au-dessus de la sélection (comme le menu natif du téléphone), sinon dessous ; centré, dans l'écran.
function placer() {
  if (!menu || !ancre) return;
  const larg = menu.offsetWidth;
  menu.style.left = `${Math.max(8, Math.min(ancre.left + ancre.width / 2 - larg / 2, window.innerWidth - larg - 8))}px`;
  const dessus = ancre.top - menu.offsetHeight - 10;
  menu.style.top = `${dessus >= 8 ? dessus : Math.min(ancre.bottom + 10, window.innerHeight - menu.offsetHeight - 8)}px`;
}

const propre = (t) => String(t).normalize('NFC').trim().replace(/\s+/g, ' ');

// Texte sélectionné dans le contenu principal (éditeur d'article compris) ; '' sinon.
export function termeSelectionne(sel = window.getSelection?.()) {
  if (!sel || sel.isCollapsed || !sel.rangeCount) return '';
  const noeud = sel.anchorNode?.nodeType === 1 ? sel.anchorNode : sel.anchorNode?.parentElement;
  if (!noeud?.closest?.('#contenu') || noeud.closest('input, textarea, .clavier-ar, dialog')) return '';
  const t = sel.toString().normalize('NFC').trim().replace(/\s+/g, ' ');
  return t;
}

// Le mot d'un verset sous la sélection (quand elle couvre exactement ce mot) : « s:v:i ». Le double-clic de Windows
// sélectionne aussi l'espace qui suit : on compare donc le texte sélectionné à celui du mot.
function refSelection(sel, texte) {
  const el = (n) => (n?.nodeType === 1 ? n : n?.parentElement);
  for (const n of [sel.anchorNode, sel.focusNode]) {
    const m = el(n)?.closest?.('.mot[data-ref]');
    if (m && m.textContent.normalize('NFC').trim() === texte) return m.dataset.ref;
  }
  return null;
}

// Champ de saisie (une ligne ou zone de texte) qui a le focus et du texte sélectionné : { champ, texte, brut } ; null sinon.
// texte : mis au propre (recherche, écoute) ; brut : la sélection telle quelle, pour « Copier ».
const TYPES_CHAMP = ['text', 'search', ''];
export function selectionChamp(el = document.activeElement) {
  if (!el || !(el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && TYPES_CHAMP.includes(el.getAttribute('type') ?? '')))) return null;
  if (el.closest('.clavier-ar, .lecteur') || el.selectionStart == null || el.selectionStart === el.selectionEnd) return null;
  const brut = el.value.slice(el.selectionStart, el.selectionEnd);
  const texte = propre(brut);
  return texte ? { champ: el, texte, brut } : null;
}

function montrer() {
  const dansChamp = selectionChamp();
  if (dansChamp) { montrerMenu(dansChamp.texte, { champ: dansChamp.champ, brut: dansChamp.brut }); return; }
  const sel = window.getSelection();
  const texte = termeSelectionne(sel);
  // Sélection retirée par le menu lui-même (téléphone) : le menu reste ouvert.
  if (!texte) { if (!capture) cacher(); return; }
  montrerMenu(texte, { sel, brut: sel.toString().trim() }); // les bords : le double-clic ajoute une espace
}

// Menu sous la sélection (texte de la page) ou sous le champ (champ de saisie, où la sélection n'a pas de position).
function montrerMenu(texte, { sel = null, champ = null, brut = texte }) {
  const ref = sel ? refSelection(sel, texte) : null;
  const membre = !!session.utilisateur && session.niveau >= 1;
  const commandes = commandesTerme(texte, { ref, membre });
  if (!commandes.length) { cacher(); return; }
  // Verset d'origine, même pour plusieurs mots (la recherche ouvre la liste sur lui).
  const el = (n) => (n?.nodeType === 1 ? n : n?.parentElement);
  const va = sel ? el(sel.anchorNode)?.closest?.('.verset[data-cle]') : null;
  const verset = ref || (va && va === el(sel.focusNode)?.closest?.('.verset[data-cle]') ? va.dataset.cle : null);
  courant = { texte, brut, ref, verset, analyse: analyserTerme(texte) };
  if (!menu) {
    menu = document.createElement('div');
    menu.className = 'menu-terme';
    menu.setAttribute('role', 'menu');
    menu.addEventListener('mousedown', (e) => e.preventDefault()); // garder la sélection
    menu.addEventListener('click', (e) => {
      // « ‹ » et « › » fixes : font défiler la barre d'options d'un cran.
      const fleche = e.target.closest('[data-menu-defiler]');
      if (fleche) {
        const defile = menu.querySelector('.menu-terme-defile');
        defile.scrollBy({ left: Number(fleche.dataset.menuDefiler) * 140, behavior: 'smooth' });
        return;
      }
      const b = e.target.closest('[data-menu-act]');
      if (b) agir(b.dataset.menuAct);
    });
  }
  // Barre horizontale : toutes les options, défilables ; « ‹ » et « › » fixes aux deux bouts.
  const bouton = (c) => `<button type="button" role="menuitem" data-menu-act="${c.act}">${c.icone === 'copier' ? `${ICONE_COPIER} ` : ''}${echapper(c.libelle)}</button>`;
  menu.innerHTML = `<div class="menu-terme-barre">
    <button type="button" class="menu-terme-fleche" data-menu-defiler="-1" aria-label="Défiler vers la gauche">‹</button>
    <div class="menu-terme-defile">${commandes.map(bouton).join('')}</div>
    <button type="button" class="menu-terme-fleche" data-menu-defiler="1" aria-label="Défiler vers la droite">›</button></div>`;
  menu.hidden = false;
  majFleches();
  // La racine du mot s'écrit sur le bouton « loupe + racine » dès qu'elle est lue.
  if (ref) racineDe(ref).then((r) => { const b = menu?.querySelector('[data-menu-act="racine"]'); if (r && b && courant?.ref === ref) b.textContent = `🔍 ${r}`; }).catch(() => {});
  premierPlan(menu, champ || document.body); // dans la fenêtre du champ s'il y en a une
  ancre = champ ? champ.getBoundingClientRect() : sel.getRangeAt(0).getBoundingClientRect();
  placer();
  // Téléphone : le menu natif (Copier, Chercher, Traduire…) s'affiche sur la sélection. On la retire : le nôtre reste.
  if (sel && matchMedia('(pointer: coarse)').matches) { capture = true; sel.removeAllRanges(); }
}

async function agir(act) {
  const { texte, brut, ref, verset, analyse } = courant ?? {};
  if (!texte) return;
  cacher();
  if (act !== 'ecouter' && act !== 'copier') window.getSelection()?.removeAllRanges();
  if (act === 'ecouter') ecouterTerme(texte, null, ref);
  else if (act === 'enregistrer') enregistrerTerme(texte);
  else if (act === 'copier') { try { await navigator.clipboard.writeText(brut); } catch { /* presse-papiers refusé */ } }
  else if (act === 'son') location.hash = `#/sons/${encodeURIComponent(analyse.son)}`;
  else if (act === 'chercher') {
    // Arabe : chaque mot sans ses voyelles (shadda et hamza gardées), précédé de « m: » (des mots, jamais des racines) ;
    // plusieurs mots = versets qui les contiennent tous.
    const q = analyse.langue === 'ar' ? `m:${texte.split(' ').map(motPourRecherche).filter(Boolean).join(' ')}` : texte;
    location.hash = lienRequete(q, verset);
  } else if (act === 'chercher-ar') location.hash = lienRequete(versArabeRecherche(texte));
  else if (act === 'fiche') document.dispatchEvent(new CustomEvent('fiche-mot', { detail: { ref } }));
  else if (act === 'racine') {
    const racine = await racineDe(ref);
    if (racine) location.hash = lienRequete(`r:${racine}`, ref);
  }
}

// La racine d'un mot de verset (« s:v:i ») ; null si elle n'est pas connue.
async function racineDe(ref) {
  const [s, v, i] = ref.split(':').map(Number);
  const [m, t] = await Promise.all([D.mots(s), D.texte(s)]);
  return t.versets.find((x) => x.v === v)?.racines[i] || m.versets[v]?.[i]?.[1] || null;
}

export function initSelectionVoix() {
  const plusTard = () => { clearTimeout(minuterie); minuterie = setTimeout(montrer, 250); };
  document.addEventListener('selectionchange', plusTard);
  document.addEventListener('select', plusTard, true); // sélection dans un champ (selon les navigateurs)
  // On tape dans le champ : la sélection sert à écrire, le menu se cache.
  document.addEventListener('input', () => { clearTimeout(minuterie); cacher(); }, true);
  window.addEventListener('hashchange', cacher);
  // Défilement de la barre : les flèches se mettent à jour.
  document.addEventListener('scroll', (e) => { if (e.target.classList?.contains('menu-terme-defile')) majFleches(); }, true);
  // Toucher ailleurs que dans le menu : il se ferme.
  document.addEventListener('pointerdown', (e) => { if (menu && !menu.hidden && !menu.contains(e.target)) cacher(); }, true);
  window.addEventListener('scroll', cacher, { passive: true });
  // Boutons 🔊 / 🎙 posés n'importe où : data-terme-act, data-terme, data-langue.
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-terme-act]');
    if (!b) return;
    e.preventDefault();
    if (b.dataset.termeAct === 'ecouter') ecouterTerme(b.dataset.terme, b.dataset.langue || null, b.dataset.motRef || null);
    else if (b.dataset.termeAct === 'enregistrer') enregistrerTerme(b.dataset.terme);
  });
}
