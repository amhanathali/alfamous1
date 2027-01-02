// Accueil (#/) : salutation, recherche, « Écouter ma récitation », deux cartes, « Je peux aussi… » (2 janv. 2027) ;
// menu ☰ en tiroir ; pied de page en colonnes. Lignes, menu et pied viennent de la même liste (services.js).
import { session, surChangement } from './compte.js';
import { firebase, avecDelai, lireDelai } from './firebase.js';
import { echapper } from './commentaires-format.js';
import { accueilHtml, menuHtml, piedHtml, arianeHtml, rubriqueCourante, recentsServices, recentsHtml } from './services.js';
import { noterPage, surMajRecents } from './recents.js';
import { ampouleTitre } from './aides-outils.js';
import { recherchesRecentes, ouvrirRecentes, libelleRecherche } from './historique.js';
import { bdiArabe } from './arabe-isole.js';
import { sensDuTexte } from './arabe.js';

const $ = (s, r = document) => r.querySelector(s);
const membre = () => !!session.utilisateur && session.niveau >= 1;

// ---------- « À valider » (pastille du menu ☰) ----------
// La même file que Contact › À valider (fils en attente, articles, propositions Biblio), comptée par Firestore à l'accueil.
// Gardée une minute pour le même compte ; rien n'est affiché tant que le nombre n'est pas connu ou si le réseau manque.
let comptes = {};
let comptesDe = { cle: '', quand: 0 };
const cleCompte = () => `${session.utilisateur?.uid || ''}|${session.niveau}`;

async function majComptes() {
  const cle = cleCompte();
  if (session.niveau < 2) return;
  if (comptesDe.cle !== cle || Date.now() - comptesDe.quand > 60000) {
    try {
      const { db, F } = await firebase();
      const nb = (c, ...ou) => lireDelai(F.getCountFromServer(F.query(F.collection(db, c), ...ou))).then((r) => r.data().count, () => null);
      const l = await Promise.all([
        nb('notes', F.where('publie', '==', true), F.where('attente', '==', true)),
        nb('articles', F.where('statut', '==', 'attente')),
        nb('biblio', F.where('statut', '==', 'proposee')),
      ]);
      comptes = { valider: l.some((x) => x == null) ? null : l.reduce((t, x) => t + x, 0) };
      comptesDe = { cle, quand: Date.now() };
    } catch { return; }
  }
  if (cle === cleCompte()) majMenu();
}

// ---------- Accueil (#/) ----------
const AIDE_MOTS = '<p><b>Entiers</b> : le mot doit être exactement celui que tu écris : <span class="ar" lang="ar">أحد</span> ne trouve pas <span class="ar" lang="ar">أحدكم</span>.</p><p>En arabe, toutes les lettres comptent, ainsi que les voyelles tapées (sauf le soukoun final) ; la shadda double la lettre (<span class="ar" lang="ar">قلّ</span>) ; <span class="ar" lang="ar">و</span> et <span class="ar" lang="ar">ف</span> devant le mot sont acceptés.</p><p><b>Contigus</b> : si tu écris plusieurs mots, ils doivent être côte à côte dans le verset, dans n\'importe quel ordre.</p>';
const AIDE_ATELIER = '<p>Le Coran s\'adresse à tous, sans exclusive : pas seulement aux érudits. Toi aussi, tu peux l\'interpréter, et l\'IA t\'aide maintenant à étudier un mot, une racine ou un verset.</p><p>Alfamous rassemble les versets, le lexique et les articles liés ; ton IA étudie avec toi ; tu publies ce que tu as trouvé, pour enrichir les sens des mots et des versets.</p>';
const AIDE_ECOUTE = '<p>Touche ▶ : la lecture commence au verset écrit à côté. Si tu as écrit un passage dans le champ (2:255, 2:1-5, une sourate, une page), c\'est lui qui est lu ; sinon, le dernier verset écouté, ou 1:1.</p>';
// « Reprendre » (29 déc. 2026) : la dernière recherche sur une seule ligne ; la toucher ouvre les recherches récentes sous le
// champ. Redessinée seule quand l'historique change : la recherche venue d'un autre appareil arrive après l'accueil.
function dessinerReprendre() {
  const zone = $('#accueil-tete .acc-sous');
  if (!zone) return;
  const [derniere] = membre() ? recherchesRecentes(1) : [];
  const html = derniere
    ? `<button type="button" class="acc-reprendre" data-reprendre aria-label="Reprendre une recherche récente"><span class="acc-reprendre-mot">Reprendre :</span><span class="acc-reprendre-q" dir="${sensDuTexte(libelleRecherche(derniere))}">${bdiArabe(echapper(libelleRecherche(derniere)))}</span></button>`
    : 'Libère le texte des interprétations contradictoires : explore la logique interne du Coran expliqué par le Coran.';
  if (zone.dataset.q === (derniere || '')) return; // rien de neuf : le bouton garde le clavier
  zone.dataset.q = derniere || '';
  zone.innerHTML = html;
  $('[data-reprendre]', zone)?.addEventListener('click', ouvrirRecentes);
}

export function vueAccueil(contenu) {
  const nom = membre() ? session.nom : '';
  // Salutation et « Écouter ma récitation » : dans l'en-tête, autour de la recherche (rien n'est déplacé : une page qui
  // réécrirait #contenu ne peut pas emporter le champ de recherche).
  $('#accueil-tete').innerHTML = `<h1>${nom ? `Bonjour ${echapper(nom)}` : 'Bienvenue'} 👋</h1><p class="acc-sous"></p>`;
  dessinerReprendre();
  contenu.innerHTML = `<div class="acc-accueil">${accueilHtml({ niveau: session.niveau, connecte: !!session.utilisateur })}</div>`;
  $('.acc-question', contenu).insertAdjacentHTML('beforeend', ampouleTitre('Interpréter le Coran', AIDE_ATELIER));
  placerRecherche(true);
  majComptes();
}

// Accueil : salutation et écoute montrées autour de la recherche, en-tête non collé (il défile avec la page).
export function placerRecherche(accueil) {
  document.documentElement.toggleAttribute('data-accueil', !!accueil);
  for (const id of ['accueil-tete', 'accueil-ecoute']) { const z = $(`#${id}`); if (z) z.hidden = !accueil; }
}

// Les cases « entiers » et « contigus » : une seule ampoule, après elles, explique les deux.
function equiperReglages() {
  const barre = $('#mot-entier')?.closest('.barre-recherche');
  if (!barre || barre.dataset.clair) return;
  barre.dataset.clair = '1';
  barre.insertAdjacentHTML('beforeend', ampouleTitre('Mots entiers, mots contigus', AIDE_MOTS));
  $('#accueil-ecoute')?.insertAdjacentHTML('beforeend', ampouleTitre('Écouter ma récitation', AIDE_ECOUTE));
}

// ---------- Menu ☰ ----------
let nbContact = 0;
// Menu ☰ : une seule rubrique ouverte. « choisie » : ce que la personne a ouvert (null = rien) tant que le menu reste
// ouvert ; à l'ouverture, la rubrique d'où la page a été ouverte. Le menu est redessiné à chaque page et quand les
// compteurs arrivent : le choix et la description dépliée d'une commande verrouillée sont gardés ici.
let choisie;
let indice = null;
const CLE_ORIGINE = 'menuOrigine'; // { adr, id } : la page ouverte, et la rubrique d'où on l'a ouverte (cet onglet)
let origine = null;
try { origine = JSON.parse(sessionStorage.getItem(CLE_ORIGINE)); } catch { /* navigation privée */ }
function noterOrigine(a) {
  const id = a.closest('[data-rubrique]')?.dataset.rubrique;
  origine = id ? { adr: a.dataset.service, id } : null;
  try { sessionStorage.setItem(CLE_ORIGINE, JSON.stringify(origine)); } catch { /* navigation privée */ }
}
surMajRecents(() => majMenu()); // la copie du compte vient de changer la liste
export function majMenu(nb = nbContact) {
  nbContact = nb;
  const zone = $('#menu');
  if (!zone) return;
  const html = menuHtml({ niveau: session.niveau, connecte: !!session.utilisateur, hash: location.hash, nbContact,
    comptes: comptesDe.cle === cleCompte() ? comptes : {}, ouverte: choisie, indice, origine });
  dessinerPied();
  // Récents : les dernières commandes ouvertes (gardées sur l'appareil) ; au tiroir ☰ seulement, pas au menu central.
  zone.innerHTML = recentsHtml(recentsServices(noterPage(location.hash), session.niveau), location.hash) + html;
  // Ordinateur : même menu, toutes les familles dépliées au centre de l'en-tête (sans « name » : une seule
  // famille ouverte à la fois ne vaut plus là).
  const centre = $('#menu-centre');
  // Familles fermées : bouton au centre, sous-menu au survol (CSS). Les « détails » deviennent de simples blocs
  // (un « détails » fermé ne peut pas s'ouvrir au survol).
  if (centre) {
    // Le bouton « Thème » du tiroir ☰ n'a pas sa place dans le menu central (le bouton ◐ est dans l'en-tête).
    centre.innerHTML = html.replace(/<button type="button" class="tiroir-theme"[^>]*>[^<]*<\/button>/, '')
      .replace(/<details /g, '<div class="menu-famille-bloc" ').replace(/<\/details>/g, '</div>').replace(/ open>/g, '>')
      .replace(/<summary>/g, '<span class="menu-famille-titre" tabindex="0">').replace(/<\/summary>/g, '</span>');
  }
  const ariane = $('#ariane');
  if (ariane) { const html = arianeHtml(location.hash, session.niveau, origine, titreAriane.hash === location.hash ? titreAriane.titre : ''); ariane.hidden = !html; ariane.innerHTML = html; }
  const pastille = $('#bouton-menu .onglet-nb');
  const total = nbContact + (session.niveau >= 2 && comptesDe.cle === cleCompte() ? comptes.valider || 0 : 0);
  if (pastille) { pastille.hidden = !total; pastille.textContent = total ? String(total) : ''; }
}

let titreAriane = { hash: '', titre: '' };

// Pied de page : les cadenas suivent le compte ; rien n'est réécrit si rien n'a changé (le focus reste).
let piedDessine = '';
function dessinerPied() {
  const pied = $('#pied-services');
  const html = piedHtml({ niveau: session.niveau, connecte: !!session.utilisateur });
  if (pied && html !== piedDessine) { pied.innerHTML = html; piedDessine = html; }
}

function ouvrirMenu(ouvrir) {
  const b = $('#bouton-menu');
  const t = $('#menu');
  if (!b || !t) return;
  t.hidden = !ouvrir;
  b.setAttribute('aria-expanded', String(ouvrir));
  b.classList.toggle('actif', ouvrir);
  if (ouvrir) {
    choisie = undefined;
    indice = null;
    majMenu();
    // Juste sous le bouton ☰, quelle que soit la hauteur de l'en-tête (sur l'accueil, salutation et recherche le font
    // très haut : le tiroir s'ouvrait sous tout ce bloc, loin du bouton, parfois hors de l'écran ; 14 déc. 2026).
    const repere = t.offsetParent?.getBoundingClientRect().top ?? 0;
    t.style.top = `${Math.round(b.getBoundingClientRect().bottom - repere + 6)}px`;
    (t.querySelector('details[open] a.actif') || t.querySelector('details[open] > summary') || t.querySelector('summary, a, button'))?.focus({ preventScroll: true });
  }
}

export function initAccueil() {
  equiperReglages();
  $('#bouton-menu')?.addEventListener('click', (e) => { e.stopPropagation(); ouvrirMenu($('#menu').hidden); });
  // Une seule rubrique ouverte ; la toucher de nouveau la referme (clic, Entrée ou Espace sur son titre).
  $('#menu')?.addEventListener('click', (e) => {
    const d = e.target.closest('summary')?.closest('details[data-rubrique]');
    if (d) {
      e.preventDefault();
      choisie = d.open ? null : d.dataset.rubrique;
      for (const x of $('#menu').querySelectorAll('details[data-rubrique]')) x.open = x.dataset.rubrique === choisie;
      if (choisie) d.scrollIntoView({ block: 'nearest' });
      return;
    }
    const v = e.target.closest('[data-verrou]');
    if (!v) return;
    const bloc = v.nextElementSibling;
    bloc.hidden = !bloc.hidden;
    v.setAttribute('aria-expanded', String(!bloc.hidden));
    indice = bloc.hidden ? null : v.dataset.verrou;
  });
  // Une page ouverte d'une rubrique (menu, Aide) : on s'en souvient ; d'ailleurs (tuile, pied, récents) : on oublie.
  document.addEventListener('click', (e) => { const a = e.target.closest('a[data-service]'); if (a) noterOrigine(a); }, true);
  // Fil d'Ariane : la rubrique ouvre le menu ☰ (toutes les pages de la rubrique y sont).
  // La page d'un projet donne son titre, lu après le premier dessin du fil.
  document.addEventListener('ariane-titre', (e) => {
    titreAriane = { hash: location.hash, titre: e.detail };
    const a = $('#ariane'); if (a) a.innerHTML = arianeHtml(location.hash, session.niveau, origine, e.detail);
  });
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
  // Nouvelle page : le menu se referme.
  window.addEventListener('hashchange', () => { choisie = undefined; indice = null; ouvrirMenu(false); });
  document.addEventListener('historique-change', dessinerReprendre);
  surChangement(() => { comptesDe = { cle: '', quand: 0 }; majMenu(); });
  majMenu();
}

