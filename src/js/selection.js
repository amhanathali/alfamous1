// Sélection et copie de versets (phase 3, maquette docs/maquettes/lexique.html).
// Une case « Choisir » sur chaque verset ; la sélection est gardée en changeant de page (et au rechargement,
// le temps de la session du navigateur) ; la barre du bas (barre-projet.js) montre « Aperçu · n », l'aperçu offre Copier, Ajouter au contexte et Vider.
// Copie en texte simple et en texte mis en forme (Word, courriel).
// Lot B de « Croiser les mots » (25 déc. 2026) : chaque verset a un statut (à la main, automatique, écarté), et sous une
// liste de résultats, « Tout choisir » / « Tout désélectionner » (état : selection-etat.js, maquette croiser-les-mots).
import * as D from './donnees.js';
import { ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper } from './commentaires-format.js';
import { composerCopie } from './selection-outils.js';
import { avis, fermerAvis } from './avis.js';
import { ampouleTitre } from './aides-outils.js';
import {
  etatVide, chargerEtat, exporterEtat, choisis as refsChoisies, estChoisi, choisir, decocher, toutChoisir, simulerToutChoisir,
  toutDeselectionner, oublierEcartes, phraseVider, vider, compter, reajusterAuto, statutDe, cloner, defaire,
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
//   zone(info) : HTML du sélecteur sous « Tout choisir » ; clic(genre, info) ; vider() : titre du projet en cours (ou '') pour la fenêtre « Vider » ;
//   courant() : { id, titre } du projet en cours, ou null ; quitter() : sortir du projet sans rien retirer.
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
    ${ampouleTitre('Choisir et classer', '<p>Coche les versets utiles à ton étude. « Tout choisir » les prend tous ; un verset que tu décoches reste écarté. « Ajouter à un projet » garde cette recherche et ses versets pour ton étude, sur tous tes appareils. Après une recherche, ce bouton est sur la ligne de résumé.</p>')}
  </div>`;
}

// « Tout choisir » sans barre de liste (bouton d'un écran qui connaît déjà ses versets : racine courte du panneau Croiser).
export function toutChoisirDe(refs, origine) {
  const id = ++compteurListes; listes.set(id, { refs: [...refs], origine });
  if (listes.size > 12) listes.delete(listes.keys().next().value);
  toutChoisirListe(id);
}

// Recherche à onglets : le bouton de projet sort de la barre (onglet « Choisir… ») et va sur la ligne de résumé, visible d'emblée.
// Il reste lié à sa liste (data-sel-liste). Un visiteur n'en a pas : l'emplacement reste vide.
export function sortirProjet(barre, ligne) {
  const liste = barre?.querySelector('.sel-liste'); const zone = liste?.querySelector('[data-proj-zone]');
  if (!zone || !ligne) return;
  const hote = document.createElement('span');
  hote.className = 'sel-projet-resume'; hote.dataset.selListe = liste.dataset.selListe;
  hote.append(zone); ligne.append(hote);
  majListes();
}

function majProjet(z, info) {
  const pz = z.querySelector('[data-proj-zone]');
  if (pz) { const h = projets && info.recherche ? projets.zone(info) : ''; if (pz.dataset.dernier !== h) { pz.dataset.dernier = h; pz.innerHTML = h; } }
}

function majListes() {
  document.querySelectorAll('[data-sel-liste]').forEach((z) => {
    const info = listes.get(Number(z.dataset.selListe)); if (!info) return;
    majProjet(z, info);
    if (!z.matches('.sel-liste')) return;
    const c = compter(etat, info.refs);
    const autres = c.horsListe ? ` · ${c.horsListe} d'ailleurs` : '';
    // Ne réécrire que si le texte change : l'observateur de #contenu (plus bas) réagit à toute modification et bouclerait.
    const html = `<b>${c.dansListe}</b> choisi${c.dansListe > 1 ? 's' : ''} sur ${info.refs.length}${c.ecartesListe ? ` · ${c.ecartesListe} écarté${c.ecartesListe > 1 ? 's' : ''} à la main` : ''}${autres}`;
    const zone = z.querySelector('.sel-liste-compte');
    if (zone.dataset.dernier !== html) { zone.dataset.dernier = html; zone.innerHTML = html; }
    const aucun = z.querySelector('[data-sel-aucun]'); if (aucun) aucun.disabled = !c.dansListe;
    const oublier = z.querySelector('[data-sel-oublier]'); if (oublier) oublier.hidden = !c.ecartesListe;
  });
}

function majCartes() {
  document.querySelectorAll('[data-choisir]').forEach((c) => {
    c.checked = estChoisi(etat.refs[c.dataset.choisir]);
    c.closest('.verset')?.classList.toggle('choisi', c.checked);
  });
}

// La barre du bas (barre-projet.js) écoute « selection-changee » : elle se met à jour seule.
const majTout = () => { majCartes(); majListes(); document.dispatchEvent(new Event('selection-changee')); };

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

// Pour la barre du bas (barre-projet.js) : l'aperçu montre les versets exacts, chacun retirable.
export const lireVersetsChoisis = () => versets(); // [{ ref, ar, tr, trad }]
export function retirerVerset(ref) { decocher(etat, ref, origineCourante()); garder(); majTout(); }
export const ouvrirOptionsCopie = () => apercu();
export const demanderVider = () => confirmerVider();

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
      <label title="${trad ? '' : 'Choisis d\'abord une interprétation dans le menu de l\'en-tête'}"><input type="checkbox" data-option="trad"${options.trad ? ' checked' : ''}${trad ? '' : ' disabled'}>
        Interprétation${trad ? ` (${echapper(trad.nom)})` : ' (aucune choisie)'}</label>
      <label><input type="checkbox" data-option="lien"${options.lien ? ' checked' : ''}> Lien vers le verset</label>
    </div>
    <pre class="apercu-copie" dir="auto">${echapper(texte)}</pre>
    <p class="form-msg" role="status"></p>
    <div class="fenetre-bas"><span class="aide">Texte simple et texte mis en forme (Word, courriel)</span>
      <button type="button" class="btn principal" data-copie="copier">Copier</button></div>`);
}

// Copie les versets choisis (texte simple et texte mis en forme) ; rend { ok, n }.
export async function copierVersets() {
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
  return { ok, n: liste.length };
}
export const messageCopie = ({ ok, n }) => `${ok ? '✓' : '✗'} ${ok ? `${n} verset${n > 1 ? 's' : ''} copié${n > 1 ? 's' : ''}` : 'Copie refusée par le navigateur'}`;
// Le bouton « Copier » de la fenêtre d'options : le résultat se dit dans la fenêtre.
async function copier(bouton) {
  const msg = messageCopie(await copierVersets());
  const zone = bouton.closest('dialog')?.querySelector('.form-msg');
  if (zone) zone.textContent = msg; else avis(msg);
}

// ---------- « Tout choisir » ----------
// Dans un projet, chaque ajout le nomme et se défait (lot A « vues et parcours »). Sans projet : le message seul, s'il y en a un.
function direAjout(message, avant, sansProjet = '') {
  const dans = projets?.courant();
  if (!dans) { if (sansProjet) avis(sansProjet); return; }
  const apres = cloner(etat);
  avis(message(dans.titre || 'Sans titre'), { action: { texte: 'Annuler', fn: () => {
    if (projets.courant()?.id !== dans.id) { avis('Tu as changé de projet : rien n\'a été annulé.'); return; }
    defaire(etat, avant, apres); garder(); majTout();
  } } });
}
const dansLeProjet = () => { const dans = projets?.courant(); return dans ? ` dans « ${dans.titre || 'Sans titre'} »` : ''; };
let listeEnAttente = null; // { refs, origine } pendant la fenêtre Compléter / Remplacer
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const phraseEcartes = (c) => (c.ecartesListe ? ` ${pluriel(c.ecartesListe, 'verset')} que tu as décoché${c.ecartesListe > 1 ? 's' : ''} reste${c.ecartesListe > 1 ? 'nt' : ''} décoché${c.ecartesListe > 1 ? 's' : ''}.` : '');

function toutChoisirListe(id) {
  const info = listes.get(id); if (!info) return;
  const c = compter(etat, info.refs);
  if (!c.total) {
    const avant = cloner(etat);
    const { ajoutes } = toutChoisir(etat, info.refs, info.origine);
    garder(); majTout();
    const phrase = (ou) => `${pluriel(ajoutes, 'verset')} choisi${ajoutes > 1 ? 's' : ''}${ou}.${phraseEcartes(c)}`;
    direAjout(() => phrase(dansLeProjet()), avant, phrase(''));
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
  const c = compter(etat, info.refs); const avant = cloner(etat);
  const { ajoutes, retires } = toutChoisir(etat, info.refs, info.origine, { remplacer });
  garder(); majTout(); fermerFenetre();
  const phrase = (ou) => (remplacer
    ? `${pluriel(ajoutes, 'verset')} ajouté${ajoutes > 1 ? 's' : ''}${ou}, ${pluriel(retires, 'choix automatique')} retiré${retires > 1 ? 's' : ''}. Ce que tu as coché à la main est gardé.${phraseEcartes(c)}`
    : `${pluriel(ajoutes, 'verset')} ajouté${ajoutes > 1 ? 's' : ''}${ou} ; rien n'a été décoché.${phraseEcartes(c)}`);
  direAjout(() => phrase(dansLeProjet()), avant, phrase(''));
}

function confirmerVider() {
  const c = compter(etat, []);
  const projet = projets?.vider() || '';
  fermerAvis(); // un « Annuler » d'avant ne reste pas sous la fenêtre
  // Dans un projet, « Vider » retire ses versets : le nom est dit, et l'on peut en sortir sans rien retirer.
  if (projet) {
    ouvrirFenetre(`<h2>Retirer ${c.total > 1 ? `les ${c.total} versets` : 'le verset'} de « ${projet} » ?</h2>
      <p>Les versets décochés sont oubliés aussi. Les recherches et tes commentaires restent.</p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button>
        <button type="button" class="btn danger-plein" data-copie="vider-confirme">Retirer du projet</button>
        <button type="button" class="btn principal" data-copie="quitter-projet">Quitter sans rien retirer</button></div>`);
    return;
  }
  ouvrirFenetre(`<h2>Vider la sélection ?</h2>
    <p>${phraseVider(c)} Les versets que tu avais décochés sont oubliés aussi.</p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button>
      <button type="button" class="btn principal danger-plein" data-copie="vider-confirme">Vider</button></div>`);
}

export function initSelection({ traduction } = {}) {
  if (traduction) traductionActive = traduction;
  document.addEventListener('change', (e) => {
    const c = e.target.closest('[data-choisir]');
    if (c) {
      const ref = c.dataset.choisir; const avant = cloner(etat); const coche = c.checked;
      if (coche) choisir(etat, ref, origineCourante()); else decocher(etat, ref, origineCourante());
      garder(); majTout();
      direAjout((nom) => `${ref} ${coche ? 'gardé dans' : 'écarté de'} « ${nom} »`, avant);
      return;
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
      const c = compter(etat, info.refs); const avant = cloner(etat);
      const n = toutDeselectionner(etat, info.refs, info.origine); garder(); majTout();
      if (!n) { avis('Aucun verset coché dans cette liste.'); return; }
      const apres = cloner(etat);
      const phrase = !c.autoListe ? `${pluriel(n, 'verset')} décoché${n > 1 ? 's' : ''} dans cette liste.`
        : `${pluriel(n, 'choix automatique')} retiré${n > 1 ? 's' : ''} de cette liste.${c.manuelListe ? ' Ce que tu as coché à la main est gardé : touche encore « Tout désélectionner » pour le décocher aussi.' : ''}`;
      avis(phrase, { action: { texte: 'Annuler', fn: () => { defaire(etat, avant, apres); garder(); majTout(); } } });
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
    else if (b.dataset.copie === 'vider-confirme') { vider(etat); garder(); majTout(); fermerFenetre(); }
    else if (b.dataset.copie === 'quitter-projet') { projets?.quitter(); fermerFenetre(); }
  });
  // Nouvelles cartes affichées : cocher celles déjà choisies.
  new MutationObserver(() => { majCartes(); majListes(); }).observe($('#contenu'), { childList: true, subtree: true });
  majTout();
}
