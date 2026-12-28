// Sélection et copie de versets (phase 3, maquette docs/maquettes/lexique.html).
// Une case « Choisir » sur chaque verset ; la sélection est gardée en changeant de page (et au rechargement,
// le temps de la session du navigateur) ; barre en bas : Aperçu · Copier · Vider.
// Copie en texte simple et en texte mis en forme (Word, courriel).
// Lot B de « Croiser les mots » (25 déc. 2026) : chaque verset a un statut (à la main, automatique, écarté), et sous une
// liste de résultats, « Tout choisir » / « Tout désélectionner » (état : selection-etat.js, maquette croiser-les-mots).
import * as D from './donnees.js';
import { ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper } from './commentaires-format.js';
import { bdiArabe } from './arabe-isole.js';
import { composerCopie } from './selection-outils.js';
import { avis } from './avis.js';
import { ampouleTitre } from './aides-outils.js';
import {
  etatVide, chargerEtat, exporterEtat, choisis as refsChoisies, estChoisi, choisir, decocher, toutChoisir, simulerToutChoisir,
  toutDeselectionner, oublierEcartes, phraseVider, vider, compter, reajusterAuto, statutDe, cloner,
} from './selection-etat.js';

const $ = (s) => document.querySelector(s);
const OPTIONS_DEFAUT = { tr: true, trad: false, lien: false };
let etat = etatVide();
let options = { ...OPTIONS_DEFAUT };
let traductionActive = () => null; // { nom, carte } fourni par app.js

// Session : « selection » (liste des versets choisis, format d'avant le lot B, encore lu par articles-liens.js) et
// « selection:statuts ». Une sélection gardée avant la mise à jour n'a pas de statuts : ses versets deviennent « à la main ».
try { etat = chargerEtat(JSON.parse(sessionStorage.getItem('selection') || '[]'), JSON.parse(sessionStorage.getItem('selection:statuts') || 'null')); } catch { etat = etatVide(); }
try { options = { ...OPTIONS_DEFAUT, ...JSON.parse(localStorage.getItem('copie:options') || '{}') }; } catch { /* défaut */ }
const garder = () => {
  try {
    const x = exporterEtat(etat);
    sessionStorage.setItem('selection', JSON.stringify(x.refs));
    sessionStorage.setItem('selection:statuts', JSON.stringify(x.statuts));
  } catch { /* navigation privée */ }
};
const garderOptions = () => { try { localStorage.setItem('copie:options', JSON.stringify(options)); } catch { /* idem */ } };
// Projets de recherche (projets.js) : la sélection devient celle du projet en cours. Crochets branchés par projets.js :
//   zone(info) : HTML du sélecteur sous « Tout choisir » ; clic(genre, info) ; barre() : nom du projet en cours ou '' ; vider() : phrase de la fenêtre « Vider ».
let projets = null;
export function brancherProjets(crochets) { projets = crochets; majTout(); }
export const etatInterne = () => cloner(etat); // copie de la sélection (statuts), pour la garder dans le projet
// Remplace toute la sélection (changement de projet, ou retour sans projet, ou projet mis à jour depuis un autre appareil).
export function remplacerSelection(nouveau) {
  etat = { refs: { ...(nouveau?.refs || {}) }, autoActif: { ...(nouveau?.autoActif || {}) } };
  garder(); majTout();
}
export const rafraichirSelection = () => majTout(); // le projet en cours a changé de nom ou de contenu : barre et sélecteurs sont redessinés
export const exporterSelection = () => exporterEtat(etat); // { refs, statuts } : sauvegarde hors projet
const choisisListe = () => refsChoisies(etat);
const origineCourante = () => String(location.hash || '#/').slice(0, 120);

export const caseChoisir = (ref) => `<label class="choisir" title="Ajouter ce verset à la sélection à copier">
  <input type="checkbox" data-choisir="${ref}"${estChoisi(etat.refs[ref]) ? ' checked' : ''}> Choisir</label>`;

// ---------- Listes de résultats : « Tout choisir » ----------
// barreListe(refs) : HTML placé au-dessus d'une liste de versets ; refs = toutes les références de la liste (pas
// seulement celles déjà affichées). Les 12 dernières listes sont gardées en mémoire, pas plus.
const listes = new Map();
let compteurListes = 0;
// origine : nom stable de la liste (« croiser:سلم ») ; par défaut, l'adresse de la page.
// recherche : de quoi refaire la recherche dans un projet (objet, ou fonction qui le rend) ; sans elle, l'ajout à un projet n'est pas proposé.
export function barreListe(refs, origine = origineCourante(), recherche = null) {
  if (!refs || refs.length < 1) return '';
  const id = ++compteurListes; const plusieurs = refs.length > 1;
  listes.set(id, { refs: [...refs], origine, recherche });
  if (listes.size > 12) listes.delete(listes.keys().next().value);
  return `<div class="sel-liste" data-sel-liste="${id}" role="group" aria-label="Choisir les versets de cette liste">
    <span class="sel-liste-compte" aria-live="polite"></span>
    ${plusieurs ? `<button type="button" class="btn" data-sel-tout>Tout choisir (${refs.length})</button>
    <button type="button" class="btn" data-sel-aucun>Tout désélectionner</button>
    <button type="button" class="btn" data-sel-oublier hidden>Oublier les écartés</button>` : ''}
    <span class="sel-projet" data-proj-zone></span>
    ${ampouleTitre('Choisir et classer', '<p>Coche les versets utiles à ton étude. « Tout choisir » les prend tous ; un verset que tu décoches reste écarté. « Ajouter à un projet » garde cette recherche et ses versets pour ton étude, sur tous tes appareils.</p>')}
  </div>`;
}

// « Tout choisir » sans barre de liste (bouton d'un écran qui connaît déjà ses versets : racine courte du panneau Croiser).
export function toutChoisirDe(refs, origine) {
  const id = ++compteurListes; listes.set(id, { refs: [...refs], origine });
  if (listes.size > 12) listes.delete(listes.keys().next().value);
  toutChoisirListe(id);
}

function majListes() {
  document.querySelectorAll('.sel-liste').forEach((z) => {
    const info = listes.get(Number(z.dataset.selListe)); if (!info) return;
    const c = compter(etat, info.refs);
    const autres = c.horsListe ? ` · ${c.horsListe} d'ailleurs` : '';
    // Ne réécrire que si le texte change : l'observateur de #contenu (plus bas) réagit à toute modification et bouclerait.
    const html = `<b>${c.dansListe}</b> choisi${c.dansListe > 1 ? 's' : ''} sur ${info.refs.length}${c.ecartesListe ? ` · ${c.ecartesListe} écarté${c.ecartesListe > 1 ? 's' : ''} à la main` : ''}${autres}`;
    const zone = z.querySelector('.sel-liste-compte');
    if (zone.dataset.dernier !== html) { zone.dataset.dernier = html; zone.innerHTML = html; }
    const aucun = z.querySelector('[data-sel-aucun]'); if (aucun) aucun.disabled = !c.autoListe;
    const oublier = z.querySelector('[data-sel-oublier]'); if (oublier) oublier.hidden = !c.ecartesListe;
    const pz = z.querySelector('[data-proj-zone]');
    if (pz) { const h = projets && info.recherche ? projets.zone(info) : ''; if (pz.dataset.dernier !== h) { pz.dataset.dernier = h; pz.innerHTML = h; } }
  });
}

function majCartes() {
  document.querySelectorAll('[data-choisir]').forEach((c) => {
    c.checked = estChoisi(etat.refs[c.dataset.choisir]);
    c.closest('.verset')?.classList.toggle('choisi', c.checked);
  });
}

function majBarre() {
  const barre = $('#barre-copie');
  const liste = choisisListe(); const nomProjet = projets?.barre() || '';
  barre.hidden = !liste.length && !nomProjet;
  barre.querySelectorAll('[data-copie="apercu"], [data-copie="copier"], [data-copie="vider"]').forEach((b) => { b.disabled = !liste.length; });
  if (barre.hidden) return;
  const n = liste.length;
  const projet = nomProjet ? `<a class="sel-projet-nom" href="${projets.lien()}">Projet « ${bdiArabe(echapper(nomProjet))} »</a> · ` : '';
  if (!n) { barre.querySelector('.gauche').innerHTML = `${projet}aucun verset choisi`; return; }
  const { auto } = compter(etat, []);
  const texte = liste.length > 6 ? `${liste.slice(0, 6).join(', ')}…` : liste.join(', ');
  // Sur téléphone, seul « N versets choisis » reste : le détail passerait sur plusieurs lignes et pousserait Copier et Vider (selection.css).
  barre.querySelector('.gauche').innerHTML = `${projet}<b>${n}</b> verset${n > 1 ? 's' : ''} choisi${n > 1 ? 's' : ''} <small class="sel-detail">(${texte})${auto ? ` · ${auto} par « Tout choisir »` : ''}</small>`;
}

const majTout = () => { majCartes(); majBarre(); majListes(); document.dispatchEvent(new Event('selection-changee')); };

// Pour les écrans qui montrent l'état de chaque verset (croiser.js) : statut d'un verset (« manuel », « auto », « ecarte » ou vide).
export const statutVerset = (ref) => statutDe(etat, ref);
// Pour l'Atelier (depot-croise.js) : les versets choisis, et « choisir ces versets » sans fenêtre (compléter : rien n'est décoché).
export const versetsChoisis = () => choisisListe();
export function completerSelection(refs, origine) { const { ajoutes } = toutChoisir(etat, refs, origine); garder(); majTout(); return ajoutes; }
// La liste d'une origine a changé (un mot décoché, des voisins) : seuls les choix automatiques sont recalculés.
export function reajusterListe(origine, refs) { reajusterAuto(etat, origine, refs); garder(); majTout(); }

async function versets() {
  const choisis = choisisListe();
  const sourates = [...new Set(choisis.map((r) => Number(r.split(':')[0])))];
  const textes = new Map(await Promise.all(sourates.map(async (s) => [s, await D.texte(s)])));
  const trad = traductionActive();
  return choisis.map((ref) => {
    const [s, v] = ref.split(':').map(Number);
    const x = textes.get(s).versets.find((y) => y.v === v);
    return { ref, ar: x.ar, tr: x.tr, trad: trad?.carte.get(ref) || null };
  });
}

const baseLien = () => `${location.origin}${location.pathname}`;

async function apercu() {
  const liste = await versets();
  const trad = traductionActive();
  const { texte } = composerCopie(liste, { ...options, nomTrad: trad ? `${trad.nom}, ${trad.categorie === 'alfamous' ? 'Alfamous' : 'Tanzil'}` : '', base: baseLien() });
  ouvrirFenetre(`<h2>Copier ${liste.length} verset${liste.length > 1 ? 's' : ''}</h2>
    <div class="options-copie">
      <label><input type="checkbox" checked disabled> Référence</label>
      <label><input type="checkbox" checked disabled> Texte arabe</label>
      <label><input type="checkbox" data-option="tr"${options.tr ? ' checked' : ''}> Translittération</label>
      <label title="${trad ? '' : 'Choisissez d\'abord une interprétation dans le menu de l\'en-tête'}"><input type="checkbox" data-option="trad"${options.trad ? ' checked' : ''}${trad ? '' : ' disabled'}>
        Interprétation${trad ? ` (${echapper(trad.nom)})` : ' (aucune choisie)'}</label>
      <label><input type="checkbox" data-option="lien"${options.lien ? ' checked' : ''}> Lien vers le verset</label>
    </div>
    <pre class="apercu-copie" dir="auto">${echapper(texte)}</pre>
    <p class="form-msg" role="status"></p>
    <div class="fenetre-bas"><span class="aide">Texte simple et texte mis en forme (Word, courriel)</span>
      <button type="button" class="btn principal" data-copie="copier">Copier</button></div>`);
}

async function copier(bouton) {
  const liste = await versets();
  const trad = traductionActive();
  const { texte, html } = composerCopie(liste, { ...options, nomTrad: trad ? `${trad.nom}, ${trad.categorie === 'alfamous' ? 'Alfamous' : 'Tanzil'}` : '', base: baseLien() });
  let ok = false;
  try {
    if (window.ClipboardItem && navigator.clipboard?.write) {
      await navigator.clipboard.write([new ClipboardItem({
        'text/plain': new Blob([texte], { type: 'text/plain' }),
        'text/html': new Blob([html], { type: 'text/html' }),
      })]);
    } else await navigator.clipboard.writeText(texte);
    ok = true;
  } catch { ok = false; }
  const msg = `${ok ? '✓' : '✗'} ${ok ? `${liste.length} verset${liste.length > 1 ? 's' : ''} copié${liste.length > 1 ? 's' : ''}` : 'Copie refusée par le navigateur'}`;
  const zone = bouton.closest('dialog')?.querySelector('.form-msg');
  if (zone) zone.textContent = msg;
  else { const b = $('#barre-copie [data-copie="copier"]'); b.textContent = msg; setTimeout(() => { b.textContent = 'Copier'; }, 1800); }
}

// ---------- « Tout choisir » ----------
let listeEnAttente = null; // { refs, origine } pendant la fenêtre Compléter / Remplacer
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const phraseEcartes = (c) => (c.ecartesListe ? ` ${pluriel(c.ecartesListe, 'verset')} que tu as décoché${c.ecartesListe > 1 ? 's' : ''} reste${c.ecartesListe > 1 ? 'nt' : ''} décoché${c.ecartesListe > 1 ? 's' : ''}.` : '');

function toutChoisirListe(id) {
  const info = listes.get(id); if (!info) return;
  const c = compter(etat, info.refs);
  if (!c.total) {
    const { ajoutes } = toutChoisir(etat, info.refs, info.origine);
    garder(); majTout();
    avis(`${pluriel(ajoutes, 'verset')} choisi${ajoutes > 1 ? 's' : ''}.${phraseEcartes(c)}`);
    return;
  }
  listeEnAttente = info;
  const complete = simulerToutChoisir(etat, info.refs, info.origine, { remplacer: false });
  const remplace = simulerToutChoisir(etat, info.refs, info.origine, { remplacer: true });
  ouvrirFenetre(`<h2 class="sel-titre">Tu as déjà des versets choisis ${ampouleTitre('Compléter ou remplacer', 'Compléter garde tout ce qui est choisi et ajoute les versets de cette liste. Remplacer retire d\'abord les versets que « Tout choisir » avait ajoutés ailleurs ; ce que tu as coché à la main reste. Dans les deux cas, un verset que tu as décoché reste décoché.')}</h2>
    <p>Ta sélection contient <b>${c.total}</b> versets${c.horsListe ? `, dont ${c.horsListe} qui ne sont pas dans cette liste` : ''}. Que faire des <b>${info.refs.length}</b> versets de cette liste ?</p>
    <ul class="sel-choix"><li><b>Compléter</b> : tu gardes tout, on ajoute ce qui manque → <b>${complete}</b> choisis en tout.</li>
      <li><b>Remplacer</b> : on retire les choix automatiques qui ne sont pas dans cette liste, tes choix à la main restent → <b>${remplace}</b> choisis en tout.</li></ul>
    <p class="form-msg" role="status"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button>
      <button type="button" class="btn" data-sel-remplacer>Remplacer</button>
      <button type="button" class="btn principal" data-sel-completer>Compléter</button></div>`);
}

function appliquerChoix(remplacer) {
  const info = listeEnAttente; if (!info) return;
  listeEnAttente = null;
  const c = compter(etat, info.refs);
  const { ajoutes, retires } = toutChoisir(etat, info.refs, info.origine, { remplacer });
  garder(); majTout(); fermerFenetre();
  avis(remplacer
    ? `${pluriel(ajoutes, 'verset')} ajouté${ajoutes > 1 ? 's' : ''}, ${pluriel(retires, 'choix automatique')} retiré${retires > 1 ? 's' : ''}. Ce que tu as coché à la main est gardé.${phraseEcartes(c)}`
    : `${pluriel(ajoutes, 'verset')} ajouté${ajoutes > 1 ? 's' : ''} ; rien n'a été décoché.${phraseEcartes(c)}`);
}

function confirmerVider() {
  const c = compter(etat, []);
  ouvrirFenetre(`<h2>Vider la sélection ?</h2>
    <p>${phraseVider(c)} Les versets que tu avais décochés sont oubliés aussi.${projets?.vider() || ''}</p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button>
      <button type="button" class="btn principal danger-plein" data-copie="vider-confirme">Vider</button></div>`);
}

export function initSelection({ traduction } = {}) {
  if (traduction) traductionActive = traduction;
  document.body.insertAdjacentHTML('beforeend', `<div id="barre-copie" class="barre-copie" hidden>
    <div class="barre-copie-in"><span class="gauche"></span>
      <span class="droite"><button type="button" class="btn" data-copie="apercu">Aperçu</button>
        <button type="button" class="btn principal" data-copie="copier">Copier</button>
        <button type="button" class="btn" data-copie="vider">Vider</button></span></div></div>`);
  document.addEventListener('change', (e) => {
    const c = e.target.closest('[data-choisir]');
    if (c) {
      const ref = c.dataset.choisir;
      if (c.checked) choisir(etat, ref, origineCourante()); else decocher(etat, ref, origineCourante());
      garder(); majTout(); return;
    }
    const o = e.target.closest('#fenetre [data-option]'); // seulement la fenêtre de copie : les cases de l'Atelier portent aussi data-option
    if (o) { options[o.dataset.option] = o.checked; garderOptions(); apercu(); }
  });
  document.addEventListener('click', (e) => {
    const proj = e.target.closest('[data-proj-direct], [data-proj-ajouter], [data-proj-dans]');
    if (proj && projets) { projets.clic(proj.hasAttribute('data-proj-direct') ? 'direct' : proj.hasAttribute('data-proj-dans') ? 'dans' : 'choisir', listes.get(Number(proj.closest('[data-sel-liste]').dataset.selListe))); return; }
    const tout = e.target.closest('[data-sel-tout]');
    if (tout) { toutChoisirListe(Number(tout.closest('[data-sel-liste]').dataset.selListe)); return; }
    if (e.target.closest('[data-sel-aucun]')) {
      const info = listes.get(Number(e.target.closest('[data-sel-liste]').dataset.selListe)); if (!info) return;
      const n = toutDeselectionner(etat, info.refs, info.origine); garder(); majTout();
      avis(n ? `${pluriel(n, 'choix automatique')} retiré${n > 1 ? 's' : ''} de cette liste. Ce que tu as coché à la main, et ce qui vient d'une autre recherche, est gardé.` : 'Aucun choix automatique à retirer dans cette liste.');
      return;
    }
    if (e.target.closest('[data-sel-oublier]')) {
      const info = listes.get(Number(e.target.closest('[data-sel-liste]').dataset.selListe)); if (!info) return;
      const n = oublierEcartes(etat, info.refs); garder(); majTout();
      avis(`${pluriel(n, 'verset')} décoché${n > 1 ? 's' : ''} oublié${n > 1 ? 's' : ''} : « Tout choisir » peut le${n > 1 ? 's' : ''} reprendre.`);
      return;
    }
    if (e.target.closest('[data-sel-completer]')) { appliquerChoix(false); return; }
    if (e.target.closest('[data-sel-remplacer]')) { appliquerChoix(true); return; }
    const b = e.target.closest('[data-copie]');
    if (!b) return;
    if (b.dataset.copie === 'apercu') apercu();
    else if (b.dataset.copie === 'copier') copier(b);
    else if (b.dataset.copie === 'vider') confirmerVider();
    else if (b.dataset.copie === 'vider-confirme') { vider(etat); garder(); majTout(); fermerFenetre(); }
  });
  // Nouvelles cartes affichées : cocher celles déjà choisies.
  new MutationObserver(() => { majCartes(); majListes(); }).observe($('#contenu'), { childList: true, subtree: true });
  majTout();
}
