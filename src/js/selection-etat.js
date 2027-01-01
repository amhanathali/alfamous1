// État de la sélection de versets : chaque verset a un statut (croiser les mots, lot B ; maquette
// docs/maquettes/croiser-les-mots.html). Fonctions pures, testées par tests/selection-etat.test.mjs.
//   manuel : le membre l'a coché lui-même (il prime toujours) ;
//   auto   : choisi par « Tout choisir » (peut être recalculé) ;
//   ecarte : le membre l'a décoché à la main : « Tout choisir » ne le reprend pas.
// Une seule sélection pour toute l'application. `o` est l'origine (la liste d'où vient le choix : l'adresse de la page).
import { trierReferences } from './selection-outils.js';

export const STATUTS = ['manuel', 'auto', 'ecarte'];
export const estChoisi = (e) => !!e && (e.s === 'manuel' || e.s === 'auto');
const refValide = (r) => typeof r === 'string' && /^\d{1,3}:\d{1,3}$/.test(r);

export const etatVide = () => ({ refs: {}, autoActif: {} });
export const cloner = (etat) => JSON.parse(JSON.stringify(etat));

// Reprise de ce que garde la session. `refs` : la liste des versets choisis, seule forme connue avant le lot B (et toujours
// lue par « Ajouter au contexte ») ; `statuts` : { refs: { ref: { s, o } }, autoActif: { origine: true } } ou rien.
// Un verset de la liste sans statut connu devient « à la main » : une sélection en cours n'est jamais perdue.
export function chargerEtat(refs, statuts) {
  const etat = etatVide();
  const connus = statuts && typeof statuts === 'object' && statuts.refs && typeof statuts.refs === 'object' ? statuts.refs : {};
  for (const [ref, e] of Object.entries(connus)) {
    if (refValide(ref) && e && STATUTS.includes(e.s)) etat.refs[ref] = { s: e.s, o: typeof e.o === 'string' ? e.o : '' };
  }
  const liste = Array.isArray(refs) ? refs.filter(refValide) : [];
  for (const ref of liste) if (!estChoisi(etat.refs[ref])) etat.refs[ref] = { s: 'manuel', o: etat.refs[ref]?.o || '' };
  // Un statut « choisi » qui n'est plus dans la liste a été retiré par un ancien code : on le suit.
  if (Array.isArray(refs)) for (const [ref, e] of Object.entries(etat.refs)) if (estChoisi(e) && !liste.includes(ref)) delete etat.refs[ref];
  if (statuts && statuts.autoActif && typeof statuts.autoActif === 'object') {
    for (const [o, v] of Object.entries(statuts.autoActif)) if (v === true) etat.autoActif[o] = true;
  }
  return etat;
}

export const choisis = (etat) => trierReferences(Object.keys(etat.refs).filter((r) => estChoisi(etat.refs[r])));

// Ce qu'on garde en session : la liste des choisis (compatible avec l'ancien format) et les statuts.
export function exporterEtat(etat) {
  return { refs: choisis(etat), statuts: { refs: { ...etat.refs }, autoActif: { ...etat.autoActif } } };
}

export const statutDe = (etat, ref) => etat.refs[ref]?.s || '';

// « Annuler » après un geste : les seuls versets qu'il a changés reprennent leur état d'avant ; un choix fait depuis reste.
export function defaire(etat, avant, apres) {
  const pareil = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  for (const champ of ['refs', 'autoActif']) {
    for (const cle of new Set([...Object.keys(avant[champ]), ...Object.keys(apres[champ])])) {
      if (pareil(avant[champ][cle], apres[champ][cle]) || !pareil(etat[champ][cle], apres[champ][cle])) continue;
      if (avant[champ][cle] === undefined) delete etat[champ][cle]; else etat[champ][cle] = avant[champ][cle];
    }
  }
  return etat;
}

// Le membre coche un verset.
export function choisir(etat, ref, origine = '') {
  if (!refValide(ref)) return;
  etat.refs[ref] = { s: 'manuel', o: origine };
}
// Le membre décoche un verset : il est écarté (« Tout choisir » ne le reprend pas).
export function decocher(etat, ref, origine = '') {
  if (!refValide(ref)) return;
  etat.refs[ref] = { s: 'ecarte', o: origine };
}

// « Tout choisir » pour une liste de références. Compléter : on garde tout et on ajoute ce qui n'est ni choisi ni écarté.
// Remplacer : on retire d'abord les choix automatiques qui ne sont pas dans cette liste (quelle que soit leur origine) ; ceux qui y sont
// déjà passent à l'origine de cette liste (sinon ils resteraient orphelins quand elle change).
// Dans les deux cas : un choix à la main reste, un écarté reste écarté.
export function toutChoisir(etat, refs, origine, { remplacer = false } = {}) {
  const liste = new Set(refs.filter(refValide)); let retires = 0; let ajoutes = 0;
  if (remplacer) {
    for (const [ref, e] of Object.entries(etat.refs)) {
      if (e.s !== 'auto') continue;
      if (!liste.has(ref)) { delete etat.refs[ref]; retires++; }
      else if (e.o !== origine) etat.refs[ref] = { s: 'auto', o: origine }; // gardé : il appartient désormais à la nouvelle liste
    }
    // Plus aucun automatique ne vient d'une autre liste : leur « Tout choisir » n'est plus actif.
    for (const o of Object.keys(etat.autoActif)) if (o !== origine) delete etat.autoActif[o];
  }
  etat.autoActif[origine] = true;
  for (const ref of liste) if (!etat.refs[ref]) { etat.refs[ref] = { s: 'auto', o: origine }; ajoutes++; }
  return { ajoutes, retires };
}
// Nombre de versets choisis en tout après « Tout choisir » (sans toucher à l'état).
export function simulerToutChoisir(etat, refs, origine, options) {
  const copie = cloner(etat); toutChoisir(copie, refs, origine, options); return choisis(copie).length;
}

// « Tout désélectionner » : retire les choix automatiques DE LA LISTE affichée (refs), jamais ceux d'une autre recherche ; ce
// qui est coché à la main est gardé. Quand il ne reste dans la liste que des choix à la main, c'est eux qu'il décoche (1er janv.
// 2027). `origine` : la liste, dont le « Tout choisir » n'est plus actif.
export function toutDeselectionner(etat, refs, origine) {
  const liste = new Set(refs); let n = 0;
  const vise = Object.entries(etat.refs).some(([ref, e]) => e.s === 'auto' && liste.has(ref)) ? 'auto' : 'manuel';
  for (const [ref, e] of Object.entries(etat.refs)) if (e.s === vise && liste.has(ref)) { delete etat.refs[ref]; n++; }
  if (origine) delete etat.autoActif[origine];
  return n;
}
// « Oublier les écartés » : les versets décochés de cette liste redeviennent ordinaires (« Tout choisir » peut les reprendre).
export function oublierEcartes(etat, refs) {
  const liste = new Set(refs); let n = 0;
  for (const [ref, e] of Object.entries(etat.refs)) if (e.s === 'ecarte' && liste.has(ref)) { delete etat.refs[ref]; n++; }
  return n;
}
// Phrase de la fenêtre « Vider » : c = compter(etat).
export function phraseVider(c) {
  const n = c.total; const m = c.manuel;
  if (!n) return 'Tu avais décoché des versets : ils sont oubliés.';
  if (m === n) return n === 1 ? 'Le verset que tu as coché est retiré.' : `Les ${n} versets que tu as cochés sont retirés.`;
  if (!m) return n === 1 ? 'Le verset choisi est retiré.' : `Les ${n} versets choisis sont retirés.`;
  return `${n} versets sont retirés, dont ${m} que tu as coché${m > 1 ? 's' : ''} toi-même.`;
}

// La liste d'une origine a changé (un mot décoché, des versets voisins) : seuls les automatiques sont recalculés.
// Les choix à la main et les écartés ne bougent pas.
export function reajusterAuto(etat, origine, refs) {
  const liste = new Set(refs.filter(refValide));
  for (const [ref, e] of Object.entries(etat.refs)) if (e.s === 'auto' && e.o === origine && !liste.has(ref)) delete etat.refs[ref];
  if (etat.autoActif[origine]) for (const ref of liste) if (!etat.refs[ref]) etat.refs[ref] = { s: 'auto', o: origine };
}

export function vider(etat) { etat.refs = {}; etat.autoActif = {}; }

// Chiffres pour une liste affichée (refs : toutes les références de la liste).
export function compter(etat, refs = []) {
  const liste = new Set(refs);
  const c = { total: 0, manuel: 0, auto: 0, dansListe: 0, horsListe: 0, manuelListe: 0, autoListe: 0, ecartesListe: 0, restantsListe: 0 };
  for (const [ref, e] of Object.entries(etat.refs)) {
    if (!estChoisi(e)) continue;
    c.total++; c[e.s]++;
    if (liste.has(ref)) { c.dansListe++; c[`${e.s}Liste`]++; } else c.horsListe++;
  }
  for (const ref of liste) {
    const e = etat.refs[ref];
    if (e && e.s === 'ecarte') c.ecartesListe++; else if (!e) c.restantsListe++;
  }
  return c;
}
