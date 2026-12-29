// Passage vers une autre page depuis la loupe de la barre du bas (barre-projet.js, 30 déc. 2026), et le popup « Mes réglages » du champ principal.
//  - La loupe est UNE seule, dans la barre du bas : sa liste (cinq pages au plus, jamais la page ouverte) est définie dans services.js.
//    Ici : ce qui reste du passage — la saisie du champ passe au filtre de la page ouverte (Lexique, Sourates, Versets) et à la carte des thèmes ;
//    depuis la carte, « Recherche principale » reste proposée ;
//  - la roue dentelée « … » : les réglages de Tafsir du menu ☰ (Interprétations Tanzil, Ma récitation, Mes données).
// Les entrées des réglages sont reprises du menu ☰ au moment de l'ouverture (icône et libellé), donc elles suivent la connexion et le niveau.

import { avis } from './avis.js';

const $ = (sel) => document.querySelector(sel);

// Pages qui reçoivent la saisie dans leur propre filtre (Lexique, Sourates, Versets) : les autres restent vides.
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

// Ce que la loupe emporte : la saisie du champ de la page de recherche, ou celle de la carte quand elle est ouverte ; ailleurs, rien.
function saisieCourante() {
  if (/^#\/themes/.test(location.hash) && carte) return texteCarte();
  const champ = $('#requete');
  return champ && champ.offsetParent !== null ? champ.value.trim() : '';
}
// adresse : une page de la loupe (services.js) ou 'principale' (depuis la carte). Rien ne part sans que la personne ait touché la ligne.
export function allerVers(adresse) {
  const valeur = saisieCourante();
  if (adresse === 'principale') { if (carte) versPrincipale(); else location.hash = '#/'; return; }
  if (adresse === '#/themes') { versCarte(valeur); return; }
  transmis = PAGES_AVEC_SAISIE[adresse] && valeur ? { page: adresse, valeur } : null;
  location.hash = adresse; // « hashchange » reporte la saisie dans le filtre de la page
}

export function initAutresRecherche() {
  window.addEventListener('hashchange', reporterSaisie);
  const bouton = $('#bouton-reglages'); const popup = $('#reglages-recherche');
  if (!bouton || !popup) return;
  // Rangé à la fin de la page : hors de la carte de recherche, il passe au-dessus de tout (pastille, bannière).
  document.body.append(popup);
  // Le popup est fixé sous le bouton, aligné sur son bord droit, mais jamais hors de l'écran (16 déc. 2026).
  const placer = () => {
    if (popup.hidden) return;
    const r = bouton.getBoundingClientRect();
    const largeur = popup.offsetWidth;
    const x = Math.max(12, Math.min(r.right - largeur, window.innerWidth - largeur - 12));
    popup.style.setProperty('position', 'fixed', 'important');
    popup.style.setProperty('left', `${x}px`, 'important');
    popup.style.setProperty('right', 'auto', 'important');
    popup.style.setProperty('top', `${r.bottom + 8}px`, 'important');
  };
  const ouvrir = (etat = popup.hidden) => {
    if (etat) popup.innerHTML = `<p class="autres-titre">Mes réglages :</p>${liensDuMenu(PAGES_REGLAGES, 'Aucun réglage.')}`;
    popup.hidden = !etat;
    bouton.setAttribute('aria-expanded', String(etat));
    placer();
  };
  window.addEventListener('resize', placer);
  window.addEventListener('scroll', placer, { passive: true });
  bouton.addEventListener('click', () => ouvrir());
  popup.addEventListener('click', (e) => { if (e.target.closest('a[href]')) ouvrir(false); });
  document.addEventListener('click', (e) => { if (!popup.hidden && !e.target.closest(`#${popup.id}, #${bouton.id}`)) ouvrir(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !popup.hidden) { ouvrir(false); bouton.focus(); } });
}
