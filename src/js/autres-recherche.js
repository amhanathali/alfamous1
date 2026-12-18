// Deux popups de sélection au bas du champ de recherche principal, à droite :
//  - la loupe « … » : les pages qui ont leur propre champ de filtre (Sourates, Lexique, Articles, Discussions,
//    Témoignages, Bibliothèque, Notes, Sons, Membres, Contact) ;
//  - la roue dentelée « … » : les réglages de Tafsir du menu ☰ (Interprétations Tanzil, Ma récitation, Mes données).
// Les entrées sont reprises du menu ☰ au moment de l'ouverture (icône et libellé), donc elles suivent la connexion et
// le niveau de la personne. Fermeture : clic ailleurs, Échap, ou choix d'une page (16 déc. 2026).

const $ = (sel) => document.querySelector(sel);

// Pages qui reçoivent la saisie dans leur propre filtre (Lexique, Sourates) : les autres restent vides.
const PAGES_AVEC_SAISIE = { '#/lexique': '#filtre-lexique', '#/sourates': '.filtre-sourates' };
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
const PAGES_AVEC_FILTRE = ['#/sourates', '#/lexique', '#/articles', '#/discussions', '#/temoignages', '#/biblio',
  '#/notes', '#/sons', '#/membres', '#/contact'];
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
      vide: 'Aucune autre page avec un filtre.', transmet: true, suite: ['#/biblio/proposer'] },
    { bouton: $('#bouton-reglages'), popup: $('#reglages-recherche'), adresses: PAGES_REGLAGES, titre: 'Mes réglages :',
      vide: 'Aucun réglage.', transmet: false },
  ].filter((b) => b.bouton && b.popup);
  if (!branches.length) return;

  for (const { bouton, popup, adresses, titre, vide, transmet, suite } of branches) {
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
      // « suite » : entrées qui ne sont pas des lieux de recherche (Partager une ressource), après un trait
      if (etat) popup.innerHTML = `<p class="autres-titre">${titre}</p>${liensDuMenu(adresses, vide)}${suite ? `<hr class="autres-sep">${liensDuMenu(suite, '')}` : ''}`;
      popup.hidden = !etat;
      bouton.setAttribute('aria-expanded', String(etat));
      placer();
    };
    window.addEventListener('resize', placer);
    window.addEventListener('scroll', placer, { passive: true });

    bouton.addEventListener('click', () => ouvrir());
    popup.addEventListener('click', (e) => {
      const lien = e.target.closest('a[href]');
      if (!lien) return;
      const page = lien.getAttribute('href');
      const valeur = $('#requete')?.value.trim() || '';
      transmis = transmet && PAGES_AVEC_SAISIE[page] && valeur ? { page, valeur } : null;
      ouvrir(false);
    });
    document.addEventListener('click', (e) => {
      if (!popup.hidden && !e.target.closest(`#${popup.id}, #${bouton.id}`)) ouvrir(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !popup.hidden) { ouvrir(false); bouton.focus(); }
    });
  }
  window.addEventListener('hashchange', reporterSaisie);
}
