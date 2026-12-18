// Biblio › Livres › chapitre : page source (maquette docs/maquettes/livres-pdf-suite.html, vue 3 ; validée le 12 déc. 2026).
// À l'import d'un PDF, chaque paragraphe garde sa page (data-page) et sa place dans la page (data-cadre : gauche, haut,
// droite, bas, en fraction de la page). Si le PDF est gardé (livre.pdf, Storage privé), la pastille « p. 4 » au bord du
// paragraphe ouvre dans la colonne l'image de la page, rendue à la demande par pdf.js, avec le paragraphe encadré.
// Aucune image n'est stockée en plus ; rien n'est écrit dans le texte (la pastille est un ::before, le cadre une surcouche).
import { stockage, firebase, avecDelai } from './firebase.js';
import { ouvrirFenetre } from './compte.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { avis } from './avis.js';
import { chargerPdfjs, pagesDuPdf, lignesDesPages, WASM_PDFJS } from './livres-pdf.js';
import { textesDesBlocs } from './livres-remarques-outils.js';
import { localiser, lireSource, sourcesAffichees } from './livres-page-source-outils.js';

// Copie du PDF sur l'appareil (IndexedDB « alfamous-livres-pdf », une entrée par chemin Storage) : la page source s'ouvre sans
// télécharger le PDF à chaque fois. Sur un autre appareil, la copie n'existe pas : le PDF est pris dans Storage (lien distant),
// puis copié. Effacée à la déconnexion (compte.js). Jamais bloquant : sans IndexedDB, on retombe sur Storage.
const BASE_LOCALE = 'alfamous-livres-pdf';
const baseLocale = () => new Promise((ok, ko) => {
  const q = indexedDB.open(BASE_LOCALE, 1);
  q.onupgradeneeded = () => q.result.createObjectStore('pdf');
  q.onsuccess = () => ok(q.result);
  q.onerror = () => ko(q.error);
});
async function lireCopieLocale(chemin) {
  try {
    const b = await baseLocale();
    const blob = await new Promise((ok) => { const r = b.transaction('pdf').objectStore('pdf').get(chemin); r.onsuccess = () => ok(r.result || null); r.onerror = () => ok(null); });
    return blob ? await blob.arrayBuffer() : null;
  } catch { return null; }
}
export async function garderCopieLocale(chemin, blob) {
  try {
    const b = await baseLocale();
    await new Promise((ok) => { const t = b.transaction('pdf', 'readwrite'); t.objectStore('pdf').put(blob, chemin); t.oncomplete = ok; t.onerror = ok; t.onabort = ok; });
  } catch { /* copie impossible : tant pis, Storage reste */ }
}

const docs = new Map(); // chemin → promesse du document pdf.js (gardé le temps de la séance)
function documentPdf(chemin) {
  if (!docs.has(chemin)) {
    docs.set(chemin, (async () => {
      const [{ st, S }, pdfjs] = await Promise.all([stockage(), chargerPdfjs()]);
      let octets = await lireCopieLocale(chemin);
      if (!octets) {
        // Étapes distinguées dans le message : téléchargement (Storage) ou dessin (pdf.js).
        octets = await avecDelai(S.getBytes(S.ref(st, chemin)), 45000).catch((e) => {
          throw new Error(`le PDF ne se télécharge pas du stockage (${e.code || e.message}) ; réessayez, et si cela revient, signalez-le`);
        });
        garderCopieLocale(chemin, new Blob([octets], { type: 'application/pdf' }));
      }
      return pdfjs.getDocument({ data: new Uint8Array(octets), isEvalSupported: false, wasmUrl: WASM_PDFJS }).promise;
    })().catch((e) => { docs.delete(chemin); throw e; }));
  }
  return docs.get(chemin);
}

// Cadre « g,h,d,b » → nombres, ou null.
export const lireCadre = (t) => { const v = String(t || '').split(',').map(Number); return v.length === 4 && v.every((x) => x >= 0 && x <= 1) ? v : null; };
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
  // Délai : une page qui ne se dessine pas affiche une erreur au lieu de « Chargement » sans fin.
  await avecDelai(page.render({ canvasContext: toile.getContext('2d'), viewport: vue }).promise, 30000)
    .catch((e) => { throw new Error(`la page ${n} ne se dessine pas (${e.code || e.message})`); });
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

// o : { colonne, editable (Travail), origine (div .origine-chap), livre, c, chapitres, redessiner() }.
// - Travail : pastille « p. N » des paragraphes qui portent leur page (import après le 12 déc.) → onglet 🖼 Page de la colonne.
// - Origine : le texte et, à côté, l'image de la page du paragraphe touché, cadre compris (téléphone : plein écran).
// - Livre importé d'un PDF sans PDF gardé : « Joindre le PDF source » ; les pages sont retrouvées par le texte.
// Renvoie { voir(page, cadre), voirBloc(i) } (voirBloc : bloc i du Travail), ou null si rien n'est possible.
export function equiperPageSource(o) {
  const { colonne, editable, origine, livre, c } = o;
  const panOrigine = origine.closest('.pan-chap');
  const depuisPdf = /\.pdf$/i.test(livre.source?.nom || '') || !!livre.pdf;
  if (!livre.pdf?.chemin) { if (depuisPdf) proposerRattrapage(o, panOrigine); return null; }
  const telephone = () => matchMedia('(max-width: 900px)').matches;
  const blocsDe = (z) => [...z.children].filter((x) => !x.matches('ol.notes-chapitre'));
  const lire = (z) => blocsDe(z).map((b) => ({ page: b.dataset.page, cadre: b.dataset.cadre, texte: b.textContent }));
  const texteOrigine = blocsDe(origine).map((b) => b.textContent);
  const sourcesOrigine = sourcesAffichees(lire(origine), texteOrigine, c.sources || []);
  // Origine (lecture seule) : chaque bloc reçoit sa page à l'affichage (rien n'est enregistré).
  blocsDe(origine).forEach((b, i) => { const s = lireSource(sourcesOrigine[i]); if (s && !b.dataset.page) { b.dataset.page = s.page; if (s.cadre) b.dataset.cadre = s.cadre.join(','); } });
  editable.classList.add('avec-pages'); origine.classList.add('avec-pages');

  // ---------- Colonne : onglet 🖼 Page (Travail, À vérifier) ----------
  const onglets = colonne.querySelector('.onglets-col');
  const bouton = document.createElement('button');
  bouton.type = 'button'; bouton.setAttribute('role', 'tab'); bouton.dataset.col = 'page'; bouton.setAttribute('aria-selected', 'false'); bouton.hidden = true;
  bouton.innerHTML = '🖼 <span class="long">Page</span> <span data-n-page></span>';
  onglets.querySelector('[data-col="contexte"]').before(bouton);
  const pan = document.createElement('div');
  pan.className = 'pan-page'; pan.dataset.colPan = 'page'; pan.hidden = true;
  colonne.querySelector('[data-col-pan="contexte"]').before(pan);
  let etat = null; let avant = null;

  // Boîte de page : navigation, image, cadre ; pour la colonne et pour Origine.
  function boiteDePage(conteneur, { fermer = false } = {}) {
    let courant = null; let jeton = 0;
    async function montrer(page, cadre = null) {
      courant = { page, cadre };
      conteneur.innerHTML = `<div class="nav-page"><button type="button" class="btn" data-p="prec" aria-label="Page précédente">← p. ${page - 1}</button>
        <span>page ${page} du PDF</span><button type="button" class="btn" data-p="suiv" aria-label="Page suivante">p. ${page + 1} →</button></div>
        <div class="boite-page"><p class="aide">Chargement de la page…</p></div>
        <div class="bas-livres"><button type="button" class="btn" data-p="agrandir">🔍 Agrandir</button>${fermer ? '<button type="button" class="btn" data-p="fermer">× Fermer</button>' : ''}</div>`;
      const moi = ++jeton;
      const boite = conteneur.querySelector('.boite-page');
      try {
        const total = await dessiner(boite, livre.pdf.chemin, page, cadre, Math.max(200, boite.clientWidth || 320));
        if (moi !== jeton) return;
        conteneur.querySelector('[data-p="prec"]').disabled = page <= 1;
        conteneur.querySelector('[data-p="suiv"]').disabled = page >= total;
      } catch (e) { if (moi === jeton) boite.innerHTML = `<p class="message erreur">Page illisible : ${echapper(messageErreur(e))}</p>`; }
    }
    conteneur.addEventListener('click', (e) => {
      const b = e.target.closest('[data-p]'); if (!b || !courant) return;
      if (b.dataset.p === 'prec') montrer(courant.page - 1);
      else if (b.dataset.p === 'suiv') montrer(courant.page + 1);
      else if (b.dataset.p === 'agrandir') agrandir(courant);
      else if (b.dataset.p === 'fermer') { bouton.hidden = true; etat = null; colonne.querySelector(`[data-col="${avant || 'remarques'}"]`)?.click(); }
    });
    return { montrer };
  }
  const colonnePage = boiteDePage(pan, { fermer: true });

  function voir(page, cadre = null) {
    if (!page) return;
    // Téléphone : la colonne est sous le texte ; la page s'ouvre en plein écran (pincer pour zoomer).
    if (telephone()) { agrandir({ page, cadre }); return; }
    const actif = onglets.querySelector('[aria-selected="true"]')?.dataset.col;
    if (actif && actif !== 'page') avant = actif;
    etat = { page, cadre };
    bouton.hidden = false; bouton.querySelector('[data-n-page]').textContent = page;
    if (bouton.getAttribute('aria-selected') !== 'true') bouton.click();
    colonnePage.montrer(page, cadre);
  }
  function agrandir({ page, cadre }) {
    const largeur = Math.min(1400, Math.max(320, window.innerWidth - 60)) * (window.innerWidth > 900 ? 1.4 : 1);
    ouvrirFenetre(`<h2>Page ${page} du PDF</h2><div class="page-grande"><div class="boite-page"><p class="aide">Chargement…</p></div></div>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Fermer</button></div>`);
    const fen = document.querySelector('#fenetre'); fen.classList.add('large');
    const boite = fen.querySelector('.boite-page');
    dessiner(boite, livre.pdf.chemin, page, cadre, largeur)
      .then(() => boite.parentElement.querySelector('.cadre-source')?.scrollIntoView({ block: 'center' }))
      .catch((e) => { boite.innerHTML = `<p class="message erreur">${echapper(messageErreur(e))}</p>`; });
  }

  // ---------- Origine : texte et page scannée côte à côte ----------
  const aCote = document.createElement('div');
  aCote.className = 'page-a-cote';
  origine.after(aCote);
  panOrigine.classList.add('origine-vav');
  const pageOrigine = boiteDePage(aCote);
  let actifOrigine = null;
  function choisirOrigine(b) {
    if (!b?.dataset.page) return;
    actifOrigine?.classList.remove('para-actif'); actifOrigine = b; b.classList.add('para-actif');
    const s = { page: Number(b.dataset.page), cadre: lireCadre(b.dataset.cadre) };
    if (telephone()) agrandir(s); else pageOrigine.montrer(s.page, s.cadre);
  }
  origine.addEventListener('click', (e) => { const b = e.target.closest('[data-page]'); if (b?.parentElement === origine) choisirOrigine(b); });
  // Première page montrée à l'ouverture de l'onglet Origine (ordinateur).
  const premier = blocsDe(origine).find((b) => b.dataset.page);
  if (premier && !telephone()) {
    let fait = false;
    new MutationObserver(() => { if (!fait && !panOrigine.hidden) { fait = true; choisirOrigine(premier); } }).observe(panOrigine, { attributes: true, attributeFilter: ['hidden'] });
  }
  if (!premier) aCote.innerHTML = '<p class="aide">Pages introuvables pour ce chapitre.</p>';

  // ---------- Travail : pastille « p. N » (clic à gauche du paragraphe) ----------
  editable.addEventListener('click', (e) => {
    const b = e.target.closest('[data-page]');
    if (!b || b.parentElement !== editable || e.clientX >= b.getBoundingClientRect().left) return;
    e.preventDefault();
    voir(Number(b.dataset.page), lireCadre(b.dataset.cadre));
  });
  // Bloc i du Travail : sa page, sinon celle du bloc de l'Origine au même texte, sinon celle du bloc précédent.
  const voirBloc = (i) => {
    const sources = sourcesAffichees(lire(editable), texteOrigine, sourcesOrigine);
    for (let k = i; k >= 0; k--) { const s = lireSource(sources[k]); if (s) { voir(s.page, k === i ? s.cadre : null); return; } }
  };
  return { voir, voirBloc };
}

// ---------- Livre importé d'un PDF avant que le PDF soit gardé : le joindre, retrouver les pages par le texte ----------
function proposerRattrapage(o, panOrigine) {
  const { livre, chapitres } = o;
  const zone = document.createElement('div');
  zone.className = 'rattrapage-pdf';
  zone.innerHTML = `<p>🖼 <b>Page source</b> : joins le PDF d'origine de ce livre pour voir la page scannée à côté de chaque paragraphe.
    ${livre.source?.nom ? `<small>(fichier importé : ${echapper(livre.source.nom)})</small>` : ''}</p>
    <label class="btn">📎 Joindre le PDF source<input type="file" accept=".pdf,application/pdf" hidden></label>
    <p class="form-msg" role="alert"></p>`;
  panOrigine.querySelector('.aide')?.after(zone);
  const msg = zone.querySelector('.form-msg');
  zone.querySelector('input').addEventListener('change', async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    if (f.size > 60 * 1048576) { msg.textContent = `PDF trop lourd (${(f.size / 1048576).toFixed(1)} Mo ; 60 Mo au plus).`; return; }
    msg.style.color = 'var(--discret)';
    try {
      const pdfjs = await chargerPdfjs();
      const pages = await pagesDuPdf(pdfjs, new Uint8Array(await f.arrayBuffer()), (i, n) => { msg.textContent = `Lecture du PDF… page ${i} sur ${n}`; });
      msg.textContent = 'Recherche de la page de chaque paragraphe…';
      const lignes = lignesDesPages(pages);
      const parChap = chapitres.map((x) => textesDesBlocs(document, x.origine));
      const sources = localiser(lignes, parChap.flat());
      const trouves = sources.filter(Boolean).length;
      if (trouves < sources.length * 0.5) { msg.style.color = ''; msg.textContent = `Ce PDF ne semble pas être celui du livre : ${trouves} paragraphe${trouves > 1 ? 's' : ''} retrouvé${trouves > 1 ? 's' : ''} sur ${sources.length}.`; return; }
      msg.textContent = 'Envoi du PDF…';
      const [{ st, S }, { db, F }] = await Promise.all([stockage(), firebase()]);
      const chemin = `livres/${livre.uid}/${livre.id}/source.pdf`;
      await S.uploadBytes(S.ref(st, chemin), f, { contentType: 'application/pdf' });
      const lot = F.writeBatch(db);
      let k = 0;
      chapitres.forEach((x, i) => {
        const s = sources.slice(k, k + parChap[i].length); k += parChap[i].length;
        x.sources = s;
        lot.update(F.doc(db, `livresTravail/${livre.id}/chapitres/${x.id}`), { sources: s, modifieLe: F.serverTimestamp() });
      });
      livre.pdf = { chemin, taille: f.size, pages: pages.length };
      lot.update(F.doc(db, `livresTravail/${livre.id}`), { pdf: livre.pdf, modifieLe: F.serverTimestamp() });
      await avecDelai(lot.commit(), 30000);
      avis(`PDF joint : ${trouves} paragraphe${trouves > 1 ? 's' : ''} sur ${sources.length} rattaché${trouves > 1 ? 's' : ''} à leur page.`);
      o.redessiner?.();
    } catch (err) { console.error(err); msg.style.color = ''; msg.textContent = `PDF non joint : ${messageErreur(err)}`; }
  });
}
