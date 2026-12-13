// Biblio › Livres › chapitre : mots douteux (maquette docs/maquettes/livres-pdf-suite.html, vue 2 ; validée le 12 déc. 2026).
// - Onglet « 🔍 À vérifier » de la colonne, avec compteur ; compteur aussi dans le sommaire (champ « douteux » du chapitre).
// - Les mots sont soulignés en vague orange PAR-DESSUS le texte (CSS Custom Highlight API, comme les remarques) :
//   rien n'est écrit dans le chapitre, rien n'est exporté.
// - Rien n'est corrigé sans un clic : → proposition, Autre…, Garder (le mot n'est plus signalé dans ce livre), Tout corriger
//   (aperçu, cases à décocher). Chaque correction est une étape de l'historique (↶ l'annule).
// - Dictionnaire (Grammalecte / Dicollecte, MPL 2.0) chargé à la demande : ≈ 1,1 Mo compressé, gardé par le navigateur.
// Fonctions pures : livres-douteux-outils.js.
import { firebase, avecDelai } from './firebase.js';
import { ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { avis } from './avis.js';
import { blocsDe, rangeDans, textesDesBlocs } from './livres-remarques-outils.js';
import { motsDouteux, lexiqueDuLivre, explication, casse, CAUSES } from './livres-douteux-outils.js';

export const LIMITE_GARDES = 3000;
const HL = typeof CSS !== 'undefined' && CSS.highlights && typeof Highlight !== 'undefined';

let dicoPromesse = null;
// Dictionnaire français : une forme par ligne, en minuscules (vendor/dico-fr/mots.txt).
export function chargerDico() {
  dicoPromesse ||= fetch(new URL('../vendor/dico-fr/mots.txt', import.meta.url))
    .then((r) => { if (!r.ok) throw new Error(`Dictionnaire introuvable (${r.status}).`); return r.text(); })
    .then((t) => new Set(t.split('\n')))
    .catch((e) => { dicoPromesse = null; throw e; });
  return dicoPromesse;
}

// Nombre de mots douteux de chaque chapitre (à l'import d'un PDF) : chapitres [{ travail }] → [n, …].
export async function compterDouteux(doc, chapitres, gardes = []) {
  const dico = await chargerDico();
  const textes = chapitres.map((c) => textesDesBlocs(doc, c.travail));
  const lexique = lexiqueDuLivre(textes.flat());
  return textes.map((t) => motsDouteux(t, dico, { lexique, gardes: new Set(gardes) }).length);
}

// o : { form, zone (contenteditable), colonne, ed (éditeur riche), livre, c, chapitres, surCompte(n), voirPage(bloc) (facultatif) }.
export function equiperDouteux(o) {
  const { zone, colonne, livre, c } = o;
  const pan = colonne.querySelector('[data-col-pan="verifier"]');
  const bouton = colonne.querySelector('[data-col="verifier"]');
  let dico = null; let lexique = null; let liste = []; let calcule = false; let minuterie = null;
  const gardes = () => new Set(livre.motsGardes || []);

  const majCompte = (n) => {
    const s = bouton.querySelector('.compte-d');
    s.textContent = n; s.hidden = !n;
    o.surCompte?.(n);
  };
  majCompte(c.douteux || 0);

  // Vocabulaire du livre : tous les chapitres, le chapitre ouvert tel qu'il est à l'écran.
  const lexiqueActuel = () => lexiqueDuLivre(o.chapitres.flatMap((x) => (x.id === c.id ? blocsDe(zone).map((b) => b.textContent) : textesDesBlocs(document, x.travail))));

  async function preparer() {
    if (dico) return;
    pan.innerHTML = '<p class="aide">Chargement du dictionnaire français…</p>';
    try { dico = await chargerDico(); } catch (e) { pan.innerHTML = `<p class="message erreur">${echapper(messageErreur(e))}</p>`; throw e; }
    lexique = lexiqueActuel();
  }
  function calculer() {
    if (!dico) return;
    liste = motsDouteux(blocsDe(zone).map((b) => b.textContent), dico, { lexique, gardes: gardes() });
    calcule = true;
    surligner(); dessiner(); majCompte(liste.length);
  }
  // Recalcul après la frappe (le vocabulaire du livre suit, sans recharger les autres chapitres).
  const planifier = () => { if (!dico) return; clearTimeout(minuterie); minuterie = setTimeout(() => { lexique = lexiqueActuel(); calculer(); }, 900); };
  zone.addEventListener('input', planifier);

  // ---------- Surlignage ----------
  const rangeDe = (p) => { const b = blocsDe(zone)[p.bloc]; return b ? rangeDans(document, b, p.debut, p.fin) : null; };
  function surligner() {
    if (!HL) return;
    const r = []; for (const e of liste) for (const p of e.places) { const rg = rangeDe(p); if (rg) r.push(rg); }
    CSS.highlights.set('douteux', new Highlight(...r));
  }
  const effacer = () => { if (HL) CSS.highlights.delete('douteux'); };

  // ---------- Liste « À vérifier » ----------
  const ligne = (e, i) => `<li class="douteux" data-i="${i}">
      <div><button type="button" class="lien-bouton mot-d" data-d="voir" title="Aller au mot">${echapper(e.mot)}</button>${e.places.length > 1 ? ` <small>× ${e.places.length}</small>` : ''}
        <small class="cause-d c-${e.cause}">${echapper(explication(e))}</small></div>
      <div class="act-d">${e.proposition ? `<button type="button" class="btn principal" data-d="corriger">→ ${echapper(e.proposition)}</button>` : ''}
        <button type="button" class="btn" data-d="autre">Autre…</button><button type="button" class="btn" data-d="garder" title="Ne plus signaler ce mot dans ce livre">Garder</button>${o.voirPage ? '<button type="button" class="btn" data-d="page" title="Voir la page source">🖼 Page</button>' : ''}</div>
    </li>`;
  function dessiner() {
    if (!calcule) return;
    const n = (k) => liste.filter((e) => e.cause === k).length;
    const resume = Object.keys(CAUSES).filter(n).map((k) => `<span class="cause-d c-${k}">${CAUSES[k]} ${n(k)}</span>`).join(' ');
    pan.innerHTML = liste.length ? `<p class="resume-d">${resume}</p>
      <ol class="liste-douteux">${liste.map(ligne).join('')}</ol>
      <div class="bas-livres">${liste.some((e) => e.proposition) ? '<button type="button" class="btn" data-d="tout">Tout corriger…</button>' : ''}</div>
      <p class="aide">« Garder » retire le mot de la liste pour tout ce livre. Chaque correction s'annule avec ↶.</p>`
      : '<p class="aide">✓ Aucun mot douteux dans ce chapitre.</p>';
  }

  // ---------- Corrections (une étape de l'historique ; enregistrement automatique ensuite) ----------
  function corriger(choix) {
    const places = choix.flatMap(({ e, par }) => e.places.map((p) => ({ ...p, par })));
    places.sort((a, b) => b.bloc - a.bloc || b.debut - a.debut);
    for (const p of places) {
      const rg = rangeDe(p); if (!rg) continue;
      const avant = rg.toString();
      rg.deleteContents();
      rg.insertNode(document.createTextNode(casse(avant, p.par)));
    }
    blocsDe(zone).forEach((b) => b.normalize());
    o.ed.poser(zone.innerHTML, { etape: true });
    zone.dispatchEvent(new Event('input', { bubbles: true }));
    lexique = lexiqueActuel(); calculer();
  }
  async function garder(e) {
    const g = [...new Set([...(livre.motsGardes || []), e.cle])].slice(-LIMITE_GARDES);
    try {
      const { db, F } = await firebase();
      await avecDelai(F.updateDoc(F.doc(db, `livresTravail/${livre.id}`), { motsGardes: g, modifieLe: F.serverTimestamp() }));
      livre.motsGardes = g; calculer(); avis(`« ${e.mot} » gardé : plus signalé dans ce livre.`);
    } catch (err) { avis(`Non gardé : ${messageErreur(err)}`); }
  }
  function aller(e) {
    const rg = rangeDe(e.places[0]); if (!rg) return;
    const sel = getSelection(); sel.removeAllRanges(); sel.addRange(rg);
    rg.startContainer.parentElement?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  function autre(li, e) {
    const div = li.querySelector('.act-d');
    div.innerHTML = `<input class="autre-d" value="${echapper(e.proposition || e.mot)}" aria-label="Correction de ${echapper(e.mot)}"><button type="button" class="btn principal" data-d="autre-ok">OK</button><button type="button" class="btn" data-d="annuler">Annuler</button>`;
    div.querySelector('input').focus();
  }
  function toutCorriger() {
    const avec = liste.filter((e) => e.proposition);
    ouvrirFenetre(`<h2>Tout corriger</h2><form class="form-tout-d">
      <p class="aide">Décoche ce qui ne doit pas changer. Une seule étape : ↶ annule tout.</p>
      <ul class="apercu-d">${avec.map((e, i) => `<li><label class="case-ligne"><input type="checkbox" name="d" value="${i}" checked> <span><s>${echapper(e.mot)}</s> → <b>${echapper(e.proposition)}</b>${e.places.length > 1 ? ` <small>(× ${e.places.length})</small>` : ''}</span></label></li>`).join('')}</ul>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn principal">Corriger</button></div></form>`);
    const f = document.querySelector('#fenetre .form-tout-d');
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const pris = [...f.querySelectorAll('[name="d"]:checked')].map((x) => avec[Number(x.value)]);
      fermerFenetre();
      if (pris.length) { corriger(pris.map((e) => ({ e, par: e.proposition }))); avis(`${pris.length} mot${pris.length > 1 ? 's' : ''} corrigé${pris.length > 1 ? 's' : ''} (↶ pour annuler).`); }
    });
  }
  pan.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-d]'); if (!b) return;
    if (b.dataset.d === 'tout') { toutCorriger(); return; }
    const li = b.closest('[data-i]'); const e = liste[Number(li?.dataset.i)]; if (!e) return;
    if (b.dataset.d === 'voir') aller(e);
    else if (b.dataset.d === 'corriger') corriger([{ e, par: e.proposition }]);
    else if (b.dataset.d === 'garder') garder(e);
    else if (b.dataset.d === 'page') o.voirPage(e.places[0].bloc);
    else if (b.dataset.d === 'autre') autre(li, e);
    else if (b.dataset.d === 'annuler') dessiner();
    else if (b.dataset.d === 'autre-ok') { const v = li.querySelector('.autre-d').value; if (v.trim()) corriger([{ e, par: v }]); }
  });
  pan.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' && ev.target.matches('.autre-d')) { ev.preventDefault(); ev.target.parentElement.querySelector('[data-d="autre-ok"]').click(); }
  });

  // ---------- Bulle sur un mot touché dans le texte (téléphone et ordinateur) ----------
  const bulle = document.createElement('div');
  bulle.className = 'bulle-douteux'; bulle.hidden = true;
  zone.closest('.pan-chap').append(bulle);
  const fermerBulle = () => { bulle.hidden = true; };
  zone.addEventListener('click', () => {
    if (!liste.length) return;
    const sel = getSelection(); if (!sel.rangeCount || !sel.isCollapsed) { fermerBulle(); return; }
    const { startContainer: n, startOffset: k } = sel.getRangeAt(0);
    const i = liste.findIndex((e) => e.places.some((p) => { const rg = rangeDe(p); try { return rg && rg.isPointInRange(n, k); } catch { return false; } }));
    if (i < 0) { fermerBulle(); return; }
    const e = liste[i];
    const place = e.places.find((p) => { const rg = rangeDe(p); try { return rg && rg.isPointInRange(n, k); } catch { return false; } });
    const rect = rangeDe(place).getBoundingClientRect(); const base = bulle.parentElement.getBoundingClientRect();
    bulle.innerHTML = `<b>${echapper(e.mot)}</b> <small>${echapper(explication(e))}</small><div class="act-d">${e.proposition ? `<button type="button" class="btn principal" data-b="corriger">→ ${echapper(e.proposition)}</button>` : ''}<button type="button" class="btn" data-b="liste">Autre…</button><button type="button" class="btn" data-b="garder">Garder</button>${o.voirPage ? '<button type="button" class="btn" data-b="page">🖼 Page</button>' : ''}<button type="button" class="btn" data-b="fermer" aria-label="Fermer">×</button></div>`;
    bulle.style.top = `${rect.bottom - base.top + 6}px`;
    bulle.style.left = `${Math.max(0, Math.min(rect.left - base.left, base.width - 280))}px`;
    bulle.hidden = false; bulle.dataset.i = i;
  });
  bulle.addEventListener('mousedown', (ev) => ev.preventDefault());
  bulle.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-b]'); if (!b) return;
    const e = liste[Number(bulle.dataset.i)]; fermerBulle(); if (!e) return;
    if (b.dataset.b === 'corriger') corriger([{ e, par: e.proposition }]);
    else if (b.dataset.b === 'garder') garder(e);
    else if (b.dataset.b === 'page') o.voirPage(e.places[0].bloc);
    else if (b.dataset.b === 'liste') { bouton.click(); const li = pan.querySelector(`[data-i="${liste.indexOf(e)}"]`); if (li) { li.scrollIntoView({ block: 'center' }); autre(li, e); } }
  });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') fermerBulle(); });

  // ---------- Ouverture : à la demande (onglet), ou d'office si le chapitre a déjà des mots douteux ----------
  const lancer = () => preparer().then(calculer).catch(() => {});
  bouton.addEventListener('click', () => { if (!calcule) lancer(); });
  let memorise = null; try { memorise = localStorage.getItem('alfamous1.livres.colonne'); } catch { /* stockage refusé */ }
  if (c.douteux || memorise === 'verifier') lancer();
  const nettoyer = new MutationObserver(() => { if (!zone.isConnected) { clearTimeout(minuterie); effacer(); nettoyer.disconnect(); } });
  nettoyer.observe(document.body, { childList: true, subtree: true });

  return {
    nombre: () => (calcule ? liste.length : null),
    arreter: () => { clearTimeout(minuterie); effacer(); bulle.remove(); },
  };
}
