// Mentions « @Nom » (maquette docs/maquettes/mon-compte.html, vue 7, validée le 29 nov. 2026) :
//  - pendant la frappe dans un texte publié (textarea name="texte" : commentaires, lexique, forum, Contact,
//    témoignages, présentation du profil), « @ » + une lettre propose les noms inscrits ; ↑ ↓ pour choisir,
//    (aussi dans les éditeurs des Notes et des Articles) ; Entrée ou Tab pour insérer, Échap pour fermer ;
//  - à l'affichage, « @Nom » d'un membre inscrit devient un lien vers son profil public « Qui suis-je »
//    (#/profil/<uid>, chantier du 30 nov. 2026), pour tous les lecteurs, visiteurs compris.
// Annuaire : profils/{uid} (nom ; lisible par tous). Aucune notification à la personne mentionnée.
import { firebase } from './firebase.js';
import { session, surChangement } from './compte.js';
import { requeteMention, suggestions, insererMention, decouperMentions, cleNom } from './mentions-outils.js';
import { lienProfil } from './profil-outils.js';
import { premierPlan } from './superposition.js';

const FRAICHEUR = 5 * 60 * 1000;
let noms = [];
let uidParCle = new Map();
let chargeLe = 0;
let enCours = null;

async function chargerNoms(forcer = false) {
  if (!forcer && Date.now() - chargeLe < FRAICHEUR) return noms;
  if (!enCours) {
    enCours = (async () => {
      try {
        const { db, F } = await firebase();
        // Un seul document (resumes/annuaire, tenu par le serveur) ; sinon tous les profils.
        const resume = (await F.getDoc(F.doc(db, 'resumes/annuaire')).catch(() => null))?.data();
        const paires = resume?.noms ? Object.entries(resume.noms) : (await F.getDocs(F.collection(db, 'profils'))).docs.map((d) => [d.id, d.data().nom]);
        const annuaire = paires.filter(([, n]) => typeof n === 'string' && n);
        noms = annuaire.map(([, n]) => n);
        uidParCle = new Map(annuaire.map(([uid, n]) => [cleNom(n), uid]));
        chargeLe = Date.now();
      } catch { /* annuaire indisponible : ni suggestions ni liens */ } finally { enCours = null; }
      return noms;
    })();
  }
  return enCours;
}

// ---------- Liste de suggestions ----------
let liste = null; // { ul, champ, debut, curseur, choix, i }
function fermer() {
  if (liste) {
    liste.ul.remove();
    for (const [cible, type, fn, opts] of liste.ecoutes || []) cible.removeEventListener(type, fn, opts);
    clearTimeout(liste.reprise);
  }
  liste = null;
}

// Zone réellement visible, en coordonnées de la page (fenêtre visuelle : sur iPhone, le clavier du système et le zoom la
// réduisent sans changer window.innerHeight) ; le clavier arabe à l'écran, ancré en bas, la réduit encore.
function zoneVisible() {
  const vv = window.visualViewport;
  const haut = (vv ? vv.offsetTop : 0) + 4;
  const kb = document.querySelector('.clavier-ar:not([hidden])');
  const kbHaut = kb && kb.getBoundingClientRect().top > 0 ? kb.getBoundingClientRect().top : Infinity;
  const bas = Math.min(vv ? vv.offsetTop + vv.height : window.innerHeight, window.innerHeight, kbHaut) - 4;
  return { haut, bas };
}

// Collée au « @ » : sous sa ligne ; sinon au-dessus, pour que la liste reste visible (dessiner la place, et la replace
// quand la page défile ou que l'écran change, comme l'iPhone qui remonte le champ après la frappe).
function placer() {
  if (!liste || !liste.ul.isConnected) return;
  const { ul, choix } = liste;
  const r = rectCurseur();
  const { haut: min, bas } = zoneVisible();
  // Largeur et abscisse d'abord : la hauteur ne se mesure qu'une fois la largeur définitive (sinon les noms passent à la ligne).
  const left = Math.round(Math.min(Math.max(8, r.left), Math.max(8, window.innerWidth - 328)));
  ul.style.maxWidth = `${Math.min(320, window.innerWidth - 16)}px`;
  ul.style.left = `${left}px`;
  const h = ul.getBoundingClientRect().height || 40 * choix.length;
  const dessous = r.bottom + 2;
  const dessus = r.top - h - 2;
  const top = Math.round(dessous + h <= bas ? dessous : dessus >= min ? dessus : Math.max(min, Math.min(dessous, bas - h)));
  ul.style.top = `${top}px`;
  // Position mesurée : si le conteneur décale les éléments « fixes » (fenêtre qui défile sur iPhone, bloc transformé…), l'écart
  // entre la place voulue et la place réelle est rattrapé.
  const a = ul.getBoundingClientRect();
  const dx = Math.round(a.left - left); const dy = Math.round(a.top - top);
  if (Math.abs(dx) > 1) ul.style.left = `${left - dx}px`;
  if (Math.abs(dy) > 1) ul.style.top = `${top - dy}px`;
}

function dessiner() {
  const { ul, choix, i } = liste;
  premierPlan(ul, liste.champ); // au-dessus du clavier à l'écran, même ouvert après la liste
  const defil = ul.scrollTop; // la liste est redessinée à chaque touche : garder sa position
  ul.innerHTML = choix.map((n, k) => `<li role="option"${k === i ? ' class="choisi" aria-selected="true"' : ''} data-k="${k}"></li>`).join('');
  ul.querySelectorAll('li').forEach((li, k) => { li.textContent = choix[k]; });
  placer();
  // Plus de quatre suggestions : la liste défile ; la ligne choisie (flèches ↑ ↓) reste visible.
  ul.scrollTop = defil;
  const choisi = ul.querySelector('li.choisi');
  if (choisi) {
    if (choisi.offsetTop < ul.scrollTop) ul.scrollTop = choisi.offsetTop - 4;
    else if (choisi.offsetTop + choisi.offsetHeight > ul.scrollTop + ul.clientHeight) ul.scrollTop = choisi.offsetTop + choisi.offsetHeight - ul.clientHeight + 4;
  }
  // Le navigateur remonte souvent le champ juste après la frappe (iPhone) : la liste est replacée un peu plus tard,
  // puis à chaque défilement ou changement de taille.
  clearTimeout(liste.reprise);
  liste.reprise = setTimeout(() => { placer(); liste.reprise = setTimeout(placer, 350); }, 80);
  if (!liste.ecoutes) {
    const suivre = () => placer();
    liste.ecoutes = [[window, 'scroll', suivre, true], [window, 'resize', suivre, false]];
    if (window.visualViewport) liste.ecoutes.push([window.visualViewport, 'resize', suivre, false], [window.visualViewport, 'scroll', suivre, false]);
    for (const [cible, type, fn, opts] of liste.ecoutes) cible.addEventListener(type, fn, opts);
  }
}

// Position du « @ » qui commence la mention (à défaut, du curseur) : éditeur mis en forme = sa lettre ; champ de texte =
// miroir invisible du texte jusqu'à lui.
function rectCurseur() {
  const { champ } = liste;
  if (liste.noeud?.isConnected && Number.isInteger(liste.debut) && liste.debut < liste.noeud.data.length) {
    const a = document.createRange();
    a.setStart(liste.noeud, liste.debut); a.setEnd(liste.noeud, liste.debut + 1);
    const q = a.getClientRects()[0];
    if (q && q.height) return q;
  }
  if (liste.noeud?.isConnected && getSelection().rangeCount) {
    // Curseur seul : le navigateur ne donne souvent aucun rectangle ; on mesure le caractère juste avant.
    const g = getSelection().getRangeAt(0);
    let q = g.getClientRects()[0];
    if (!q || !q.height) {
      const avant = g.cloneRange();
      if (avant.startOffset > 0) { avant.setStart(avant.startContainer, avant.startOffset - 1); q = avant.getClientRects()[0]; if (q) q = { left: q.right, top: q.top, bottom: q.bottom, height: q.height }; }
    }
    if (q && q.height) return q;
  }
  const c = champ.getBoundingClientRect();
  if (!('selectionStart' in champ)) return c;
  const s = getComputedStyle(champ);
  const m = document.createElement('div');
  for (const p of ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'padding', 'borderWidth', 'boxSizing', 'whiteSpace', 'overflowWrap', 'wordBreak', 'tabSize', 'direction']) m.style[p] = s[p];
  Object.assign(m.style, { position: 'fixed', visibility: 'hidden', left: '0', top: '0', width: `${c.width}px`, whiteSpace: 'pre-wrap', overflowWrap: 'break-word' });
  m.textContent = champ.value.slice(0, Number.isInteger(liste.debut) ? liste.debut : champ.selectionStart);
  const fin = document.createElement('span'); fin.textContent = '\u200b'; m.append(fin);
  document.body.append(m);
  const f = fin.getBoundingClientRect(); const o = m.getBoundingClientRect();
  m.remove();
  const ligne = f.height || parseFloat(s.lineHeight) || 20;
  const haut = c.top + (f.top - o.top) - champ.scrollTop;
  const y = Math.min(Math.max(haut, c.top), c.bottom - ligne);
  return { left: c.left + (f.left - o.left), top: y, bottom: y + ligne };
}

// L'« input » envoyé après un choix (compteurs, brouillons) ne rouvre pas la liste sur le nom qu'on vient de choisir.
let enInsertion = false;
function signalerSaisie(champ) {
  enInsertion = true;
  try { champ.dispatchEvent(new Event('input', { bubbles: true })); } finally { enInsertion = false; }
}
function inserer(k) {
  const { champ, debut, curseur, choix } = liste;
  if (liste.noeud) {
    // Éditeur mis en forme : dans le nœud de texte du curseur.
    const { noeud } = liste;
    const m = insererMention(noeud.data, debut, curseur, choix[k]);
    fermer();
    if (!noeud.isConnected) return;
    noeud.data = m.texte;
    getSelection().collapse(noeud, m.curseur);
    signalerSaisie(champ);
    return;
  }
  const r = insererMention(champ.value, debut, curseur, choix[k]);
  champ.value = r.texte;
  champ.setSelectionRange(r.curseur, r.curseur);
  signalerSaisie(champ); // compteurs, brouillons…
  fermer();
  champ.focus();
}

async function surFrappe(champ) {
  let texte; let pos; let noeud = null;
  if (champ.isContentEditable) {
    const s = getSelection();
    if (!s.isCollapsed || s.anchorNode?.nodeType !== 3 || !champ.contains(s.anchorNode)) return fermer();
    noeud = s.anchorNode; texte = noeud.data; pos = s.anchorOffset;
  } else {
    if (champ.selectionStart !== champ.selectionEnd) return fermer();
    texte = champ.value; pos = champ.selectionStart;
  }
  const q = requeteMention(texte, pos);
  if (!q) return fermer();
  if (session.niveau < 1) return fermer(); // seuls les membres écrivent
  const choix = suggestions((await chargerNoms()).filter((n) => n !== session.nom), q.requete);
  if (!choix.length || document.activeElement !== champ) return fermer();
  if (!liste || liste.champ !== champ) {
    fermer();
    const ul = document.createElement('ul');
    ul.className = 'mention-liste';
    ul.setAttribute('role', 'listbox');
    ul.setAttribute('aria-label', 'Membres à mentionner');
    // mousedown : choisir sans faire perdre le focus au champ.
    ul.addEventListener('mousedown', (e) => { const li = e.target.closest('li'); if (li) { e.preventDefault(); inserer(Number(li.dataset.k)); } });
    // Dans une fenêtre (<dialog>), la liste doit être dans la fenêtre pour s'afficher au-dessus (superposition.js).
    premierPlan(ul, champ);
    liste = { ul, champ };
  }
  Object.assign(liste, { debut: q.debut, curseur: pos, noeud, choix, i: 0 });
  dessiner();
}

const estChamp = (el) => (el instanceof HTMLTextAreaElement && el.name === 'texte') || !!el?.matches?.('.zone-ed[contenteditable]');

// ---------- Lien vers le profil à l'affichage ----------
const ZONES = '.com-texte, .bulle p, .corps-art';
function colorer(racine) {
  if (!noms.length) return;
  const zones = [...(racine.matches?.(ZONES) ? [racine] : []), ...(racine.querySelectorAll?.(ZONES) || [])];
  for (const z of zones) {
    if (z.closest('[contenteditable="true"], textarea')) continue;
    const marcheur = document.createTreeWalker(z, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.nodeValue.includes('@') && !n.parentElement.closest('.mention, a, code, textarea')
        ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
    });
    const textes = [];
    while (marcheur.nextNode()) textes.push(marcheur.currentNode);
    for (const t of textes) {
      const morceaux = decouperMentions(t.nodeValue, noms);
      if (!morceaux.some((m) => m.mention)) continue;
      const frag = document.createDocumentFragment();
      for (const m of morceaux) {
        if (!m.mention) { frag.append(m.t); continue; }
        const uid = uidParCle.get(cleNom(m.t.slice(1)));
        const a = document.createElement(uid ? 'a' : 'span');
        a.className = 'mention';
        if (uid) { a.href = lienProfil(uid); a.title = `Profil de ${m.t.slice(1)}`; }
        a.textContent = m.t;
        frag.append(a);
      }
      t.replaceWith(frag);
    }
  }
}

export function initMentions() {
  document.addEventListener('input', (e) => { if (estChamp(e.target) && !enInsertion) surFrappe(e.target); });
  // Une touche du clavier à l'écran n'est pas un clic « ailleurs » : la liste reste ouverte.
  document.addEventListener('click', (e) => { if (liste && e.target !== liste.champ && !e.target.closest?.('.clavier-ar')) fermer(); });
  document.addEventListener('focusout', (e) => { if (liste && e.target === liste.champ) setTimeout(() => { if (document.activeElement !== liste?.champ) fermer(); }, 0); });
  window.addEventListener('scroll', () => { if (liste) dessiner(); }, { passive: true, capture: true });
  // Clavier : seulement quand la liste est ouverte (sinon Entrée, Tab et Échap gardent leur rôle habituel).
  document.addEventListener('keydown', (e) => {
    if (!liste || e.target !== liste.champ) return;
    const n = liste.choix.length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      liste.i = (liste.i + (e.key === 'ArrowDown' ? 1 : n - 1)) % n;
      dessiner();
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault(); inserer(liste.i);
    } else if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation(); fermer(); // Échap ne ferme pas la fenêtre en même temps
    }
  }, true);
  // Contenus dessinés par les autres modules : colorés quand ils apparaissent.
  new MutationObserver((mutations) => {
    if (!noms.length) return;
    for (const m of mutations) for (const n of m.addedNodes) if (n.nodeType === 1 && !n.closest?.('.mention-liste')) colorer(n);
  }).observe(document.body, { childList: true, subtree: true });
  // Annuaire public : chargé pour tous dès l'ouverture, puis rechargé à la connexion (nouveau nom, nouveau membre).
  chargerNoms().then(() => colorer(document.body));
  surChangement(async () => {
    await chargerNoms(true);
    colorer(document.body);
  });
}
