// Biblio › Livres › chapitre : page source (maquette docs/maquettes/livres-pdf-suite.html, vue 3 ; validée le 12 déc. 2026).
// À l'import d'un PDF, chaque paragraphe garde sa page (data-page) et sa place dans la page (data-cadre : gauche, haut,
// droite, bas, en fraction de la page). Si le PDF est gardé (livre.pdf, Storage privé), la pastille « p. 4 » au bord du
// paragraphe ouvre dans la colonne l'image de la page, rendue à la demande par pdf.js, avec le paragraphe encadré.
// Aucune image n'est stockée en plus ; rien n'est écrit dans le texte (la pastille est un ::before, le cadre une surcouche).
import { stockage } from './firebase.js';
import { ouvrirFenetre } from './compte.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { chargerPdfjs } from './livres-pdf.js';

const docs = new Map(); // chemin → promesse du document pdf.js (gardé le temps de la séance)
function documentPdf(chemin) {
  if (!docs.has(chemin)) {
    docs.set(chemin, (async () => {
      const [{ st, S }, pdfjs] = await Promise.all([stockage(), chargerPdfjs()]);
      const octets = await S.getBytes(S.ref(st, chemin));
      return pdfjs.getDocument({ data: new Uint8Array(octets), isEvalSupported: false }).promise;
    })().catch((e) => { docs.delete(chemin); throw e; }));
  }
  return docs.get(chemin);
}

// Cadre « g,h,d,b » → nombres, ou null.
export const lireCadre = (t) => { const v = String(t || '').split(',').map(Number); return v.length === 4 && v.every((x) => x >= 0 && x <= 1) ? v : null; };
// Page source d'un bloc : la sienne, sinon celle du bloc précédent qui en a une (paragraphe ajouté à la main).
export function sourceDuBloc(blocs, i) {
  for (let k = i; k >= 0; k--) { const b = blocs[k]; if (b?.dataset?.page) return { page: Number(b.dataset.page), cadre: k === i ? lireCadre(b.dataset.cadre) : null }; }
  return null;
}

// Dessine la page n dans « boite » (largeur de la boîte), avec le cadre ; renvoie le nombre de pages.
async function dessiner(boite, chemin, n, cadre, largeur) {
  const pdf = await documentPdf(chemin);
  const page = await pdf.getPage(Math.min(Math.max(1, n), pdf.numPages));
  const v1 = page.getViewport({ scale: 1 });
  const echelle = largeur / v1.width;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const vue = page.getViewport({ scale: echelle * ratio });
  const toile = document.createElement('canvas');
  toile.width = Math.round(vue.width); toile.height = Math.round(vue.height);
  toile.style.width = `${Math.round(vue.width / ratio)}px`; toile.style.height = `${Math.round(vue.height / ratio)}px`;
  await page.render({ canvasContext: toile.getContext('2d'), viewport: vue }).promise;
  page.cleanup();
  boite.replaceChildren(toile);
  if (cadre) {
    const [g, h, d, b] = cadre;
    const c = document.createElement('div');
    c.className = 'cadre-source';
    Object.assign(c.style, { left: `${g * 100}%`, top: `${h * 100}%`, width: `${(d - g) * 100}%`, height: `${(b - h) * 100}%` });
    boite.append(c);
  }
  return pdf.numPages;
}

// o : { colonne, zones: [éléments où sont les paragraphes : travail, origine], livre }.
// Renvoie { voir(page, cadre), voirBloc(zone, i) } ou null si le livre n'a pas de PDF gardé.
export function equiperPageSource(o) {
  const { colonne, zones, livre } = o;
  if (!livre.pdf?.chemin) return null;
  for (const z of zones) z.classList.add('avec-pages');
  const onglets = colonne.querySelector('.onglets-col');
  const bouton = document.createElement('button');
  bouton.type = 'button'; bouton.setAttribute('role', 'tab'); bouton.dataset.col = 'page'; bouton.setAttribute('aria-selected', 'false'); bouton.hidden = true;
  bouton.innerHTML = '🖼 <span class="long">Page</span> <span data-n-page></span>';
  onglets.querySelector('[data-col="contexte"]').before(bouton);
  const pan = document.createElement('div');
  pan.className = 'pan-page'; pan.dataset.colPan = 'page'; pan.hidden = true;
  colonne.querySelector('[data-col-pan="contexte"]').before(pan);
  let etat = null; let avant = null; let jeton = 0;

  async function voir(page, cadre = null) {
    if (!page) return;
    // Téléphone : la colonne est sous le texte ; la page s'ouvre en plein écran (pincer pour zoomer).
    if (matchMedia('(max-width: 900px)').matches) { etat = { page, cadre }; agrandir(); return; }
    const actif = onglets.querySelector('[aria-selected="true"]')?.dataset.col;
    if (actif && actif !== 'page') avant = actif;
    etat = { page, cadre };
    bouton.hidden = false; bouton.querySelector('[data-n-page]').textContent = page;
    if (bouton.getAttribute('aria-selected') !== 'true') bouton.click();
    pan.innerHTML = `<div class="nav-page"><button type="button" class="btn" data-p="prec" aria-label="Page précédente">← p. ${page - 1}</button>
      <span>page ${page} du PDF</span><button type="button" class="btn" data-p="suiv" aria-label="Page suivante">p. ${page + 1} →</button></div>
      <div class="boite-page"><p class="aide">Chargement de la page…</p></div>
      <div class="bas-livres"><button type="button" class="btn" data-p="agrandir">🔍 Agrandir</button><button type="button" class="btn" data-p="fermer">× Fermer</button></div>`;
    const moi = ++jeton;
    const boite = pan.querySelector('.boite-page');
    try {
      const total = await dessiner(boite, livre.pdf.chemin, page, cadre, Math.max(200, boite.clientWidth || 320));
      if (moi !== jeton) return;
      pan.querySelector('[data-p="prec"]').disabled = page <= 1;
      pan.querySelector('[data-p="suiv"]').disabled = page >= total;
    } catch (e) { if (moi === jeton) boite.innerHTML = `<p class="message erreur">Page illisible : ${echapper(messageErreur(e))}</p>`; }
  }
  function agrandir() {
    const largeur = Math.min(1400, Math.max(320, window.innerWidth - 60)) * (window.innerWidth > 900 ? 1.4 : 1);
    ouvrirFenetre(`<h2>Page ${etat.page} du PDF</h2><div class="page-grande"><div class="boite-page"><p class="aide">Chargement…</p></div></div>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Fermer</button></div>`);
    const fen = document.querySelector('#fenetre'); fen.classList.add('large');
    const boite = fen.querySelector('.boite-page');
    dessiner(boite, livre.pdf.chemin, etat.page, etat.cadre, largeur)
      .then(() => boite.parentElement.querySelector('.cadre-source')?.scrollIntoView({ block: 'center' }))
      .catch((e) => { boite.innerHTML = `<p class="message erreur">${echapper(messageErreur(e))}</p>`; });
  }
  pan.addEventListener('click', (e) => {
    const b = e.target.closest('[data-p]'); if (!b || !etat) return;
    if (b.dataset.p === 'prec') voir(etat.page - 1);
    else if (b.dataset.p === 'suiv') voir(etat.page + 1);
    else if (b.dataset.p === 'agrandir') agrandir();
    else if (b.dataset.p === 'fermer') { bouton.hidden = true; etat = null; colonne.querySelector(`[data-col="${avant || 'remarques'}"]`)?.click(); }
  });

  // Pastille « p. N » (au bord gauche du paragraphe, hors du texte) : clic à gauche du paragraphe.
  const voirBloc = (zone, i) => {
    const blocs = [...zone.children].filter((x) => !x.matches('ol.notes-chapitre'));
    const s = sourceDuBloc(blocs, i);
    if (s) voir(s.page, s.cadre);
  };
  for (const z of zones) {
    z.addEventListener('click', (e) => {
      const b = e.target.closest('[data-page]');
      if (!b || b.parentElement !== z || e.clientX >= b.getBoundingClientRect().left) return;
      e.preventDefault();
      voir(Number(b.dataset.page), lireCadre(b.dataset.cadre));
    });
  }
  return { voir, voirBloc };
}
