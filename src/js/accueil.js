// Accueil qui guide (lot J, étape 1 ; maquette v3 validée le 14 déc. 2026) : salutation, recherche, exemples, « Que veux-tu
// faire ? » en tuiles par famille ; menu ☰ en tiroir ; pied de page en colonnes. Tuiles, menu et pied viennent de la même
// liste (services.js). Les nombres des tuiles sont toujours calculés à partir des données (correction C3) : requêtes de
// comptage Firestore, sans rien afficher tant qu'ils ne sont pas connus ou si le réseau manque.
import { session, surChangement } from './compte.js';
import { firebase, avecDelai } from './firebase.js';
import { echapper } from './commentaires-format.js';
import { tuilesHtml, menuHtml, piedHtml, arianeHtml } from './services.js';
import { ampouleTitre } from './aides-outils.js';
import { parcoursTermine } from './apprendre.js';
import { recherchesRecentes } from './historique.js';

const $ = (s, r = document) => r.querySelector(s);
const pref = {
  lire(cle, defaut) { try { const v = localStorage.getItem(cle); return v == null ? defaut : v; } catch { return defaut; } },
  ecrire(cle, v) { try { localStorage.setItem(cle, v); } catch { /* navigation privée */ } },
};
const CLE_APPRENDRE_OUVERT = 'accueilApprendreOuvert'; // « rouvrir » la tuile repliée (cet appareil)
const lienRequete = (q) => `#/q/${encodeURIComponent(q)}`;
const membre = () => !!session.utilisateur && session.niveau >= 1;

// ---------- Compteurs des tuiles ----------
// Gardés une minute pour le même compte (retour à l'accueil sans nouvelles requêtes).
let comptes = {};
let comptesDe = { cle: '', quand: 0 };
const cleCompte = () => `${session.utilisateur?.uid || ''}|${session.niveau}`;

async function calculerComptes() {
  const { db, F } = await firebase();
  const col = (c) => F.collection(db, c);
  const nb = (q) => avecDelai(F.getCountFromServer(q)).then((r) => r.data().count, () => null);
  const uid = membre() ? session.utilisateur.uid : null;
  const taches = {
    lexiqueTotal: nb(F.query(col('commentaires'), F.where('type', '==', 'lexique'), F.where('masque', '==', null))),
    versetsTotal: nb(F.query(col('interpretations'), F.where('masque', '==', null))),
  };
  if (uid) {
    taches.lexiqueMoi = nb(F.query(col('commentaires'), F.where('type', '==', 'lexique'), F.where('auteurUid', '==', uid)));
    taches.versetsMoi = nb(F.query(col('interpretations'), F.where('auteurUid', '==', uid)));
    taches.notes = nb(F.query(col('notes'), F.where('auteurUid', '==', uid)));
    // Livres de travail : trois au plus, d'identifiant <uid>_1 à <uid>_3 (firestore.rules, monLivre).
    taches.livres = Promise.all([1, 2, 3].map((i) => avecDelai(F.getDoc(F.doc(db, `livresTravail/${uid}_${i}`))).then((d) => (d.exists() ? 1 : 0), () => null)))
      .then((l) => (l.every((x) => x == null) ? null : l.reduce((t, x) => t + (x || 0), 0)));
    // Mes propositions Biblio par type (une seule requête, comme la liste Biblio).
    taches.biblio = avecDelai(F.getDocs(F.query(col('biblio'), F.where('proposeParUid', '==', uid))))
      .then((s) => s.docs.map((d) => d.data().type), () => null);
  }
  if (session.niveau >= 2) {
    // À valider : la même file que Contact › À valider (fils en attente, articles, propositions Biblio).
    taches.valider = Promise.all([
      nb(F.query(col('notes'), F.where('publie', '==', true), F.where('attente', '==', true))),
      nb(F.query(col('articles'), F.where('statut', '==', 'attente'))),
      nb(F.query(col('biblio'), F.where('statut', '==', 'proposee'))),
    ]).then((l) => (l.some((x) => x == null) ? null : l.reduce((t, x) => t + x, 0)));
  }
  const cles = Object.keys(taches);
  const r = Object.fromEntries((await Promise.all(Object.values(taches))).map((v, i) => [cles[i], v]));
  const types = r.biblio || null;
  const parType = (t) => (types ? types.filter((x) => x === t).length : null);
  return {
    lexique: { total: r.lexiqueTotal, moi: r.lexiqueMoi },
    versets: { total: r.versetsTotal, moi: r.versetsMoi },
    notes: r.notes,
    livres: r.livres == null && types == null ? null : (r.livres || 0) + (parType('livre') || 0),
    audio: parType('audio'),
    video: parType('video'),
    site: parType('site'),
    valider: r.valider,
  };
}

async function majComptes(zone) {
  const cle = cleCompte();
  if (comptesDe.cle !== cle || Date.now() - comptesDe.quand > 60000) {
    try { comptes = await calculerComptes(); comptesDe = { cle, quand: Date.now() }; } catch { return; }
  }
  if (!zone.isConnected || cle !== cleCompte()) return;
  zone.innerHTML = tuilesHtml(etatTuiles());
  majMenu();
}

const etatTuiles = () => ({
  niveau: session.niveau, connecte: !!session.utilisateur, comptes: comptesDe.cle === cleCompte() ? comptes : {},
  apprendreFini: parcoursTermine(), apprendreOuvert: pref.lire(CLE_APPRENDRE_OUVERT, '') === '1',
});

// ---------- Accueil (#/) ----------
const AIDE_MOT_ENTIER = '<p>Le mot doit être exactement celui que tu écris : <span class="ar" lang="ar">أحد</span> ne trouve pas <span class="ar" lang="ar">أحدكم</span>.</p>';
const AIDE_ESPACES = `<p><b>📖 Le Coran</b> : le texte arabe des 6 236 versets et sa translittération.</p>
<p><b>💬 Les interprétations</b> : celles des membres d'Alfamous et les traductions de Tanzil que tu as choisies (3 au plus,
menu ☰ › Choisir mes traductions). Sous chaque verset trouvé, le texte qui contient le mot s'ouvre, surligné.</p>
<p><b>🌳 Le lexique</b> : comme dans la page Lexique, chez tous les auteurs : le nom de l'entrée, son texte ou son auteur contient
ce que tu écris. Les cases « entiers » et « qui se suivent » n'y servent pas.</p>`;
const AIDE_CONTIGUS = '<p>Si tu écris plusieurs mots, ils doivent être côte à côte dans le verset, dans n\'importe quel ordre.</p>';
const AIDE_EXEMPLES = '<p><b>Une racine</b> : écris <code>r:</code> devant ses lettres (<code>r:<span lang="ar">كتب</span></code>) pour trouver tous les mots qui en viennent.</p><p><b>Un verset</b> : sourate:verset, par exemple <code>112:1</code>. Tout le détail : <a href="#/aide">Aide</a>.</p>';
const EXEMPLES = ['أحد', 'كتب', 'صبر', 'r:كتب', '112:1'];

// Essais dans le champ : chaque exemple s'écrit lettre par lettre dans le texte d'aide, puis change toutes les 3 s.
// Le texte s'arrête dès qu'on tape (le champ n'est plus vide) ; seulement sur l'accueil.
const TEXTE_CHAMP = 'Verset, page, mot ou racine…';
function demarrerEssais() {
  const champ = $('#requete');
  if (!champ) return;
  let idx = 0;
  const attendre = (ms) => setTimeout(suivant, ms);
  function suivant() {
    if (!document.documentElement.hasAttribute('data-accueil')) return attendre(1000);
    if (champ.value) { champ.placeholder = TEXTE_CHAMP; return attendre(1000); }
    const q = EXEMPLES[idx % EXEMPLES.length];
    idx++;
    let i = 0;
    const lettre = () => {
      if (champ.value || !document.documentElement.hasAttribute('data-accueil')) { champ.placeholder = TEXTE_CHAMP; return attendre(3000); }
      i++;
      champ.placeholder = q.slice(0, i);
      if (i < q.length) setTimeout(lettre, 110);
      else attendre(3000);
    };
    lettre();
  }
  suivant();
}

export function vueAccueil(contenu) {
  const nom = membre() ? session.nom : '';
  const recentes = membre() ? recherchesRecentes(2) : [];
  const sous = recentes.length
    ? `Reprendre : ${recentes.map((q) => `<a href="${lienRequete(q)}" dir="auto">${echapper(q)}</a>`).join(' · ')}`
    : 'Lire le Coran mot à mot, et le comprendre ensemble.';
  const apprendre = !parcoursTermine()
    ? '<p class="acc-apprendre">Tu ne lis pas encore l\'arabe ? <a href="#/apprendre"><b>🎓 Apprendre à lire</b></a></p>' : '';
  // Salutation, exemples et « Apprendre à lire » : dans l'en-tête, autour de la recherche (rien n'est déplacé :
  // une page qui réécrirait #contenu ne peut pas emporter le champ de recherche).
  $('#accueil-tete').innerHTML = `<h1>${nom ? `Bonjour ${echapper(nom)}` : 'Bienvenue'} 👋</h1><p class="acc-sous">${sous}</p>`;
  $('#accueil-suite').innerHTML = apprendre;
  contenu.innerHTML = `<h2 class="acc-question">Que veux-tu faire ?</h2>
    <div id="accueil-tuiles">${tuilesHtml(etatTuiles())}</div>`;
  placerRecherche(true);
  const zone = $('#accueil-tuiles', contenu);
  zone.addEventListener('click', (e) => {
    if (!e.target.closest('[data-apprendre-rouvrir]')) return;
    pref.ecrire(CLE_APPRENDRE_OUVERT, '1');
    zone.innerHTML = tuilesHtml(etatTuiles());
  });
  majComptes(zone);
}

// Accueil : salutation et exemples montrés autour de la recherche, en-tête non collé (il défile avec la page).
export function placerRecherche(accueil) {
  document.documentElement.toggleAttribute('data-accueil', !!accueil);
  for (const id of ['accueil-tete', 'accueil-suite']) { const z = $(`#${id}`); if (z) z.hidden = !accueil; }
}

// Réglages « Mot entier » et « Mots qui se suivent » : libellés en clair, chacun avec son ampoule.
function equiperReglages() {
  const libelle = (id, texte, titre, aide) => {
    const l = $(`#${id}`)?.closest('label');
    if (!l || l.dataset.clair) return;
    l.dataset.clair = '1';
    l.removeAttribute('title');
    l.lastChild.textContent = ` ${texte}`;
    // Aide : une bulle qui apparaît après 2 à 3 s de survol du bouton (CSS), sans ampoule à côté.
    l.insertAdjacentHTML('beforeend', `<span class="survol-aide" role="tooltip" aria-label="${titre}">${aide}</span>`);
  };
  libelle('mot-entier', 'entiers', 'Mots entiers', AIDE_MOT_ENTIER);
  libelle('contigus', 'qui se suivent', 'Mots qui se suivent', AIDE_CONTIGUS);
  // L'ampoule de l'espace est dans le menu, à côté de son titre (et non à l'extérieur).
  const titreMenu = $('#modes-menu .filtres-titre');
  if (titreMenu && !titreMenu.dataset.clair) {
    titreMenu.dataset.clair = '1';
    titreMenu.insertAdjacentHTML('beforeend', ampouleTitre('Rechercher dans', AIDE_ESPACES));
  }
}

// ---------- Menu ☰ ----------
let nbContact = 0;
// Section du menu ☰ choisie par la personne (une seule ouverte à la fois) : gardée pendant la visite, le menu étant
// redessiné à chaque page ; null = celle de la page ouverte, '' = toutes repliées.
let familleOuverte = null;
export function majMenu(nb = nbContact) {
  nbContact = nb;
  const zone = $('#menu');
  if (!zone) return;
  const html = menuHtml({ niveau: session.niveau, connecte: !!session.utilisateur, hash: location.hash, nbContact,
    comptes: comptesDe.cle === cleCompte() ? comptes : {}, ouverte: familleOuverte });
  zone.innerHTML = html;
  // Ordinateur : même menu, toutes les familles dépliées au centre de l'en-tête (sans « name » : une seule
  // famille ouverte à la fois ne vaut plus là).
  const centre = $('#menu-centre');
  // Familles fermées : bouton au centre, sous-menu au survol (CSS). Les « détails » deviennent de simples blocs
  // (un « détails » fermé ne peut pas s'ouvrir au survol).
  if (centre) {
    centre.innerHTML = html.replace(/ name="menu-familles"( open)?/g, '')
      .replace(/<details /g, '<div class="menu-famille-bloc" ').replace(/<\/details>/g, '</div>')
      .replace(/<summary>/g, '<span class="menu-famille-titre" tabindex="0">').replace(/<\/summary>/g, '</span>');
  }
  const ariane = $('#ariane');
  if (ariane) { const html = arianeHtml(location.hash, session.niveau); ariane.hidden = !html; ariane.innerHTML = html; }
  const pastille = $('#bouton-menu .onglet-nb');
  const total = nbContact + (session.niveau >= 2 && comptesDe.cle === cleCompte() ? comptes.valider || 0 : 0);
  if (pastille) { pastille.hidden = !total; pastille.textContent = total ? String(total) : ''; }
}

function ouvrirMenu(ouvrir) {
  const b = $('#bouton-menu');
  const t = $('#menu');
  if (!b || !t) return;
  t.hidden = !ouvrir;
  b.setAttribute('aria-expanded', String(ouvrir));
  b.classList.toggle('actif', ouvrir);
  if (ouvrir) {
    majMenu();
    // Juste sous le bouton ☰, quelle que soit la hauteur de l'en-tête (sur l'accueil, salutation et recherche le font
    // très haut : le tiroir s'ouvrait sous tout ce bloc, loin du bouton, parfois hors de l'écran ; 14 déc. 2026).
    const repere = t.offsetParent?.getBoundingClientRect().top ?? 0;
    t.style.top = `${Math.round(b.getBoundingClientRect().bottom - repere + 6)}px`;
    (t.querySelector('a.actif') || t.querySelector('summary, a, button'))?.focus({ preventScroll: true });
  }
}

export function initAccueil() {
  equiperReglages();
  demarrerEssais();
  const pied = $('#pied-services');
  if (pied) pied.innerHTML = piedHtml();
  $('#bouton-menu')?.addEventListener('click', (e) => { e.stopPropagation(); ouvrirMenu($('#menu').hidden); });
  // Section dépliée : les autres se replient (une seule ouverte ; « name » le fait déjà dans les navigateurs récents) ;
  // le choix est retenu. L'événement « toggle » ne remonte pas : écoute en capture.
  $('#menu')?.addEventListener('toggle', (e) => {
    const d = e.target.closest?.('details[data-famille]');
    if (!d) return;
    if (d.open) {
      familleOuverte = d.dataset.famille;
      $('#menu').querySelectorAll('details[data-famille][open]').forEach((x) => { if (x !== d) x.open = false; });
    } else if (familleOuverte === d.dataset.famille || !$('#menu').querySelector('details[data-famille][open]')) familleOuverte = '';
  }, true);
  // Fil d'Ariane : la famille ouvre le menu ☰ (toutes les pages de la famille y sont).
  $('#ariane')?.addEventListener('click', (e) => { if (e.target.closest('[data-menu-ouvrir]')) { e.stopPropagation(); ouvrirMenu(true); } });
  document.addEventListener('click', (e) => {
    const t = $('#menu');
    if (!t || t.hidden) return;
    if (e.target.closest('#menu a, #menu [data-compte]')) { ouvrirMenu(false); return; }
    if (e.target.closest('[data-theme-basculer]')) { $('#theme')?.click(); return; }
    if (!t.contains(e.target)) ouvrirMenu(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('#menu')?.hidden) { ouvrirMenu(false); $('#bouton-menu')?.focus(); }
  });
  // Nouvelle page : le menu se refermera, et se rouvrira sur la famille de cette page.
  window.addEventListener('hashchange', () => { familleOuverte = null; ouvrirMenu(false); });
  surChangement(() => { comptesDe = { cle: '', quand: 0 }; majMenu(); });
  majMenu();
}

