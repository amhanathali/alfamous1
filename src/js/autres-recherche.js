// Deux popups de sélection au bas du champ de recherche principal, à droite :
//  - la loupe « … » : les pages qui ont leur propre champ de filtre (Sourates, Lexique, Interprétations,
//    Discussions, Témoignages, Bibliothèque (articles compris), Notes, Sons, Membres, Contact) — rien d'autre (21 déc. 2026) ;
//  - la roue dentelée « … » : les réglages de Tafsir du menu ☰ (Interprétations Tanzil, Ma récitation, Mes données).
// Les entrées sont reprises du menu ☰ au moment de l'ouverture (icône et libellé), donc elles suivent la connexion et
// le niveau de la personne. Fermeture : clic ailleurs, Échap, ou choix d'une page (16 déc. 2026).

import { avis } from './avis.js';

const $ = (sel) => document.querySelector(sel);

// Pages qui reçoivent la saisie dans leur propre filtre (Lexique, Sourates) : les autres restent vides.
const PAGES_AVEC_SAISIE = { '#/lexique': '#filtre-lexique', '#/sourates': '.filtre-sourates', '#/tafsir/versets': '#filtre-tafsir' };
let transmis = null; // { page, valeur } : saisie à reporter dans le filtre de la page ouverte

function reporterSaisie() {
  if (!transmis || !location.hash.startsWith(transmis.page)) return;
  const { page, valeur } = transmis;
  const fin = Date.now() + 3000;
  const chercher = () => {
    if (!transmis || transmis.page !== page) return;
    const champ = $(PAGES_AVEC_SAISIE[page]);
    if (champ) {
      transmis = null;
      champ.value = valeur;
      champ.dispatchEvent(new Event('input', { bubbles: true }));
    } else if (Date.now() < fin) setTimeout(chercher, 50);
    else transmis = null;
  };
  chercher();
}

// Adresses (href du menu ☰) des pages qui ont un champ de filtre.
const PAGES_AVEC_FILTRE = ['#/sourates', '#/lexique', '#/tafsir/versets', '#/themes', '#/discussions', '#/temoignages', '#/biblio',
  '#/notes', '#/sons', '#/membres', '#/contact'];

// ---------- Passage entre la recherche principale et la carte des thèmes (28 déc. 2026) ----------
// La seule commande, dans le menu « loupe … » des deux champs : jamais de renvoi automatique, rien ne part sans que la personne l'ait touchée.
// La carte enregistre son champ (themes.js) ; le menu s'ouvre alors sous SA loupe, avec « Recherche principale » en première ligne.
let carte = null; // { bouton, lire() → { criteres, texte } }
export function enregistrerCarte(c) { carte = c; }
const texteCarte = () => { const { criteres, texte } = carte.lire(); return [...criteres.filter((x) => x.genre === 'texte').map((x) => x.texte), texte].filter(Boolean).join(' '); };
// Garde la saisie de départ dans l'entrée d'historique : Retour la rend (le champ n'est pas relancé).
const garderDepart = (cle, valeur) => { try { history.replaceState({ ...(history.state || {}), [cle]: valeur }, ''); } catch { /* historique indisponible */ } };

async function versCarte(valeur) {
  garderDepart('saisiePrincipale', valeur);
  let adr = valeur ? `#/themes?q=${encodeURIComponent(valeur)}` : '#/themes';
  try {
    const { carteLisible } = await import('./themes-lecture.js'); const c = await carteLisible();
    if (c) adr = (await import('./themes-index.js')).adresseCarteDepuis(c, valeur); // un nom de thème complet devient une étiquette
  } catch { /* carte illisible : la carte s'ouvre avec le texte */ }
  location.hash = adr;
}
function versPrincipale() {
  const { criteres, texte } = carte.lire();
  garderDepart('carte', { criteres, texte });
  const laisses = criteres.filter((x) => x.genre !== 'texte').map((x) => x.texte);
  const q = texteCarte();
  location.hash = q ? `#/q/${encodeURIComponent(q)}` : '#/';
  if (laisses.length) avis(`« ${laisses.join(' · ')} » : la recherche principale ne connaît pas les thèmes, ils ne sont pas gardés. Retour te ramène à la carte.`, { duree: 12000 });
}
// Retour : la saisie du champ principal d'avant le passage par la carte revient (jamais une recherche relancée).
window.addEventListener('popstate', () => setTimeout(() => {
  const v = history.state?.saisiePrincipale; const champ = $('#requete');
  if (v && champ && !champ.value && !/^#\/themes/.test(location.hash)) { champ.value = v; champ.dispatchEvent(new Event('input', { bubbles: true })); }
}, 60));
export const departCarte = () => history.state?.carte || null;
// Réglages de Tafsir (menu ☰, src/js/services.js) : Notifications et Mon compte ne sont pas des réglages ici.
const PAGES_REGLAGES = ['#/tafsir/donnees/traductions', '#/tafsir/donnees/recitation', '#/tafsir/donnees'];

// Liens à partir du menu ☰ : un par adresse demandée, dans l'ordre du menu.
function liensDuMenu(adresses, vide) {
  const vues = new Set();
  const liens = [];
  for (const a of $('#menu')?.querySelectorAll('a[href]') || []) {
    const adr = a.getAttribute('href');
    if (!adresses.includes(adr) || vues.has(adr)) continue;
    vues.add(adr);
    liens.push(`<a href="${adr}" class="autres-page">${a.querySelector('.tiroir-ico')?.outerHTML || ''}<span>${a.querySelector('.tiroir-txt')?.textContent || a.textContent.trim()}</span></a>`);
  }
  return liens.length ? liens.join('') : `<p class="autres-vide">${vide}</p>`;
}

export function initAutresRecherche() {
  const branches = [
    { bouton: $('#bouton-autres'), popup: $('#autres-recherche'), adresses: PAGES_AVEC_FILTRE, titre: 'Rechercher ou filtrer dans :',
      vide: 'Aucune autre page avec un filtre.', transmet: true },
    { bouton: $('#bouton-reglages'), popup: $('#reglages-recherche'), adresses: PAGES_REGLAGES, titre: 'Mes réglages :',
      vide: 'Aucun réglage.', transmet: false },
  ].filter((b) => b.bouton && b.popup);
  if (!branches.length) return;

  for (const { bouton, popup, adresses, titre, vide, transmet } of branches) {
    let declencheur = bouton; // sous la loupe de la carte, le même menu s'ouvre sous le bouton de la carte
    let deCarte = false;
    // Rangé à la fin de la page : hors de la carte de recherche, il passe au-dessus de tout (pastille, bannière).
    document.body.append(popup);
    // Le popup est fixé sous le bouton, aligné sur son bord droit, mais jamais hors de l'écran (16 déc. 2026).
    const placer = () => {
      if (popup.hidden) return;
      const r = declencheur.getBoundingClientRect();
      const largeur = popup.offsetWidth;
      const x = Math.max(12, Math.min(r.right - largeur, window.innerWidth - largeur - 12));
      popup.style.setProperty('position', 'fixed', 'important');
      popup.style.setProperty('left', `${x}px`, 'important');
      popup.style.setProperty('right', 'auto', 'important');
      popup.style.setProperty('top', `${r.bottom + 8}px`, 'important');
    };
    const ouvrir = (etat = popup.hidden, depuisCarte = false) => {
      if (etat) {
        deCarte = transmet && depuisCarte && !!carte; declencheur = deCarte ? carte.bouton : bouton;
        // Dans la carte : « Recherche principale » en première ligne, la carte ne se propose pas elle-même.
        const principale = deCarte ? '<a href="#/" class="autres-page" data-vers-principale><span class="tiroir-ico" aria-hidden="true">🔎</span><span class="tiroir-txt">Recherche principale</span></a>' : '';
        popup.innerHTML = `<p class="autres-titre">${titre}</p>${principale}${liensDuMenu(deCarte ? adresses.filter((a) => a !== '#/themes') : adresses, vide)}`;
      }
      popup.hidden = !etat;
      bouton.setAttribute('aria-expanded', String(etat && !deCarte));
      carte?.bouton?.setAttribute('aria-expanded', String(etat && deCarte));
      placer();
    };
    window.addEventListener('resize', placer);
    window.addEventListener('scroll', placer, { passive: true });

    bouton.addEventListener('click', () => ouvrir(popup.hidden || deCarte));
    if (transmet) document.addEventListener('click', (e) => { // la loupe de la carte (themes.js) ouvre le même menu
      const b = e.target.closest('[data-loupe-carte]');
      if (b) ouvrir(popup.hidden || !deCarte, true);
    });
    popup.addEventListener('click', (e) => {
      const lien = e.target.closest('a[href]');
      if (!lien) return;
      const page = lien.getAttribute('href');
      const valeur = (deCarte && carte ? texteCarte() : $('#requete')?.value.trim()) || '';
      if (transmet && lien.hasAttribute('data-vers-principale')) { e.preventDefault(); ouvrir(false); versPrincipale(); return; }
      if (transmet && page === '#/themes' && !deCarte) { e.preventDefault(); ouvrir(false); versCarte(valeur); return; }
      transmis = transmet && PAGES_AVEC_SAISIE[page] && valeur ? { page, valeur } : null;
      ouvrir(false);
    });
    document.addEventListener('click', (e) => {
      if (!popup.hidden && !e.target.closest(`#${popup.id}, #${bouton.id}, [data-loupe-carte]`)) ouvrir(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !popup.hidden) { ouvrir(false); (deCarte && carte ? carte.bouton : bouton).focus(); }
    });
  }
  window.addEventListener('hashchange', reporterSaisie);
}
