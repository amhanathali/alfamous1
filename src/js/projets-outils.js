// Atelier d'interprétation : projets de recherche (lot 1). Calculs purs, testés sans navigateur : tests/projets.test.mjs.
// Un projet réunit des recherches, les versets gardés ou écartés, et les articles que le membre écarte. Il est privé
// (collection « projets », un document par projet, auteurUid) et suivi d'un appareil à l'autre.
//
// Fusion entre deux appareils : verset par verset (et article par article), le dernier changement l'emporte. Chaque
// changement porte son heure `t` (ms) ; un verset retiré laisse une trace vide (s: '') pour que l'autre appareil ne le ramène pas.
// Les traces de plus de 30 jours sont oubliées.
//
// Codes des statuts dans le document : m = à la main, a = automatique (« Tout choisir »), e = écarté, '' = retiré.
import { normaliserElements, normaliserContenu, contenuPlusRecent } from './projets-elements-outils.js';

export const LIMITES = { titre: 120, question: 300, commentaires: 5000, recherches: 30, retirees: 50, refs: 2000, autoActif: 30, articles: 200, projets: 10, origine: 120, versetsAvantQuestion: 50 };
// Projet libre sans racine unique : la tâche n'est pas devinée, le membre la choisit (écrit dans la page, rappelé au « Rassembler »).
export const TEXTE_CHOISIR_TACHE = 'Ce projet réunit plusieurs racines : choisis ce que ton IA doit faire.';
export const TYPES_QUESTION = [['verset', 'Interpréter un verset'], ['racine', 'Étudier une racine'], ['libre', 'Question libre']];
export const TYPES_RECHERCHE = ['racine', 'verset', 'texte', 'liste'];
export const TRACE_JOURS = 30;
// La page #/projet/<id> montre toujours le projet de son adresse, quel que soit le projet en cours. avant : ce qu'elle montrait.
export function vuePage({ id, courantId = null, actif = false, archive = false, avant = '' }) {
  if (courantId === id) return 'courant'; // le projet en cours : modifiable
  if (actif) return avant === 'archive' ? 'entrer' : 'autre'; // remis en actif depuis cette page : on y entre ; sinon il se lit
  return archive ? 'archive' : 'introuvable';
}
// Types de projet (liste fermée, aussi dans firestore.rules) et genres de résultat (lots B et C).
export const TYPES_PROJET = ['exploration', 'mot', 'verset', 'article', 'livre', 'contenu'];

const CODE = { manuel: 'm', auto: 'a', ecarte: 'e' };
const STATUT = { m: 'manuel', a: 'auto', e: 'ecarte' };
const refValide = (r) => typeof r === 'string' && /^\d{1,3}:\d{1,3}$/.test(r);
const texte = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const nombre = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

// ---------- Le document ----------
export function projetVide({ titre = '', question = {}, uid = '', t = Date.now() } = {}) {
  return normaliserProjet({ auteurUid: uid, titre, question, cree: t });
}

// La question : un type, une phrase, et sa cible (le verset à interpréter, ou la racine à étudier).
export function normaliserQuestion(q) {
  const b = q && typeof q === 'object' ? q : {};
  const type = TYPES_QUESTION.some(([k]) => k === b.type) ? b.type : 'libre';
  const sortie = { type, texte: texte(b.texte, LIMITES.question) };
  if (type === 'verset' && refValide(b.ref)) sortie.ref = b.ref;
  if (type === 'racine' && texte(b.racine, 40)) sortie.racine = texte(b.racine, 40);
  return sortie;
}
// Ce que le membre a tapé pour la cible : « 68.35 » ou « 68:35 » -> { ref }, une racine arabe -> { racine } ; sinon { erreur }.
export function lireCible(type, saisie) {
  const s = String(saisie ?? '').trim();
  if (type === 'verset') {
    const m = s.match(/^(\d{1,3})\s*[.:]\s*(\d{1,3})$/);
    return m && Number(m[1]) >= 1 && Number(m[1]) <= 114 && Number(m[2]) >= 1 ? { ref: `${Number(m[1])}:${Number(m[2])}` } : { erreur: 'Écris le verset ainsi : 68.35 (sourate, point, verset).' };
  }
  if (type === 'racine') {
    const racine = s.normalize('NFC').replace(/[\u064B-\u065F\u0670\u0640\s]/g, '');
    return /^[\u0621-\u064A]{2,6}$/.test(racine) ? { racine } : { erreur: 'Écris la racine en arabe, sans voyelles : سلم.' };
  }
  return {};
}
// La question du formulaire : { type, texte, cible } -> { question } ou { erreur }.
export function questionDuFormulaire({ type, texte: phrase = '', cible = '' }) {
  const c = lireCible(type, cible);
  if (c.erreur) return { erreur: c.erreur };
  return { question: normaliserQuestion({ type, texte: phrase, ...c }) };
}
// Ce qu'on met dans la case « cible » d'un formulaire : la valeur de la question, écrite comme on la tape.
export const cibleEcrite = (q) => (q?.type === 'verset' && q.ref ? q.ref.replace(':', '.') : q?.type === 'racine' && q.racine ? q.racine : '');
export const motsCible = { verset: 'Le verset (ex. 68.35)', racine: 'La racine (ex. سلم)' };

// Reprise d'un document abîmé, d'une copie locale ancienne ou d'un champ manquant : toujours un projet valide.
export function normaliserProjet(brut) {
  const b = brut && typeof brut === 'object' ? brut : {};
  const q = b.question && typeof b.question === 'object' ? b.question : {};
  const refs = {};
  for (const [ref, e] of Object.entries(b.refs && typeof b.refs === 'object' ? b.refs : {})) {
    if (refValide(ref) && e && typeof e === 'object' && ['m', 'a', 'e', ''].includes(e.s)) refs[ref] = { s: e.s, o: texte(e.o, LIMITES.origine), t: nombre(e.t) };
  }
  const autoActif = {};
  for (const [o, e] of Object.entries(b.autoActif && typeof b.autoActif === 'object' ? b.autoActif : {})) {
    if (o && o.length <= LIMITES.origine && e && typeof e === 'object') autoActif[o] = { v: e.v === true, t: nombre(e.t) };
  }
  const articles = {};
  for (const [id, e] of Object.entries(b.articles && typeof b.articles === 'object' ? b.articles : {})) {
    if (/^[\w-]{3,64}$/.test(id) && e && typeof e === 'object') articles[id] = { e: e.e === true, t: nombre(e.t) };
  }
  const recherches = (Array.isArray(b.recherches) ? b.recherches : []).map(normaliserRecherche).filter(Boolean).slice(0, LIMITES.recherches);
  const facultatifs = {};
  if (TYPES_PROJET.includes(b.type)) facultatifs.type = b.type;
  if (b.resultat && typeof b.resultat === 'object' && texte(b.resultat.genre, 20) && texte(b.resultat.id, 128)) facultatifs.resultat = { genre: texte(b.resultat.genre, 20), id: texte(b.resultat.id, 128), ...(nombre(b.resultat.t) ? { t: nombre(b.resultat.t) } : {}) };
  if (texte(b.origine, 64)) facultatifs.origine = texte(b.origine, 64);
  if (/^[A-Z]\d{1,14}(-\d{1,4})?$/.test(b.idee)) facultatifs.idee = b.idee; // né d'une « Idée de projet » (31 déc. 2026)
  if (b.elements && Object.keys(b.elements).length) facultatifs.elements = normaliserElements(b.elements);
  if (b.contenu) facultatifs.contenu = normaliserContenu(b.contenu);
  return {
    ...facultatifs,
    auteurUid: texte(b.auteurUid, 128),
    titre: texte(b.titre, LIMITES.titre),
    question: normaliserQuestion(q),
    recherches,
    retirees: (Array.isArray(b.retirees) ? b.retirees.filter((x) => typeof x === 'string').slice(0, LIMITES.retirees) : []),
    refs, autoActif, articles,
    depot: b.depot && typeof b.depot === 'object' ? b.depot : null,
    cree: nombre(b.cree), metaT: nombre(b.metaT),
    // « Mes commentaires » du dossier (27 déc. 2026) : la note du membre pour son IA, gardée avec le projet. Sans trim : on tape encore.
    mesCommentaires: typeof b.mesCommentaires === 'string' ? b.mesCommentaires.slice(0, LIMITES.commentaires) : '', commentairesT: nombre(b.commentairesT),
  };
}
// Le texte de « Mes commentaires » d'un projet. Un ancien projet sans commentaires reprend la phrase de sa question, une seule fois
// (commentairesT reste à 0 jusqu'à la première écriture : après, un champ vidé reste vide).
export const commentairesDuProjet = (p) => (p?.commentairesT ? p.mesCommentaires : (p?.mesCommentaires || p?.question?.texte || ''));

// ---------- Les recherches d'un projet ----------
// Ce qu'on garde d'une recherche : de quoi la refaire (mots, options), pas la liste de ses versets (le texte du Coran est fixe).
//   racine : { racine, etat }   verset : { ref, etat }   texte : { q }   liste : une page de versets (titre seulement)
export function normaliserRecherche(r) {
  if (!r || typeof r !== 'object' || !TYPES_RECHERCHE.includes(r.type)) return null;
  const cle = texte(r.cle, LIMITES.origine);
  if (!cle) return null;
  const sortie = { id: texte(r.id, 64) || cleSure(cle), type: r.type, cle, titre: texte(r.titre, 200) || cle, nb: Math.max(0, Math.floor(nombre(r.nb))), ajouteLe: nombre(r.ajouteLe) };
  if (r.type === 'racine') sortie.racine = texte(r.racine, 40);
  if (r.type === 'verset') sortie.ref = refValide(r.ref) ? r.ref : '';
  if (r.type === 'texte') sortie.q = texte(r.q, 200);
  if (r.etat && typeof r.etat === 'object') sortie.etat = JSON.parse(JSON.stringify(r.etat)); // mots, voisins, marques… (petit : déjà borné par normaliserEtat)
  if ((r.type === 'racine' && !sortie.racine) || (r.type === 'verset' && !sortie.ref) || (r.type === 'texte' && !sortie.q)) return null;
  return sortie;
}
const cleSure = (cle) => `r${[...cle].reduce((h, c) => (Math.imul(h, 31) + c.codePointAt(0)) >>> 0, 7).toString(36)}`;

// Titre lisible d'une recherche. Une recherche de texte (« r:ظلل », « m:مسلمين ») porte le même titre que le projet qui en part :
// « Racine ظلل », « Mot « مسلمين » » (27 déc. 2026) ; connues : les racines connues, pour reconnaître une racine écrite sans r:.
export function titreRecherche(r, connues = null) {
  if (r.type === 'racine') return `Racine ${r.racine}${r.etat?.mots?.length ? ` croisée avec ${r.etat.mots.join(', ')}` : ''}`;
  if (r.type === 'verset') return `Verset ${r.ref.replace(':', '.')}${r.etat?.mots?.length ? ` croisé avec ${r.etat.mots.join(', ')}` : ''}`;
  if (r.type === 'texte') return titreDeRequete(r.q, connues);
  return r.titre;
}

// Ajouter (ou mettre à jour) une recherche : la même clé ne compte qu'une fois. Rend { projet, nouvelle, plein }.
export function ajouterRecherche(projet, recherche, t = Date.now()) {
  const r = normaliserRecherche({ ...recherche, ajouteLe: recherche.ajouteLe || t });
  if (!r) return { projet, nouvelle: false, plein: false, invalide: true };
  const i = projet.recherches.findIndex((x) => x.cle === r.cle);
  if (i >= 0) {
    const recherches = projet.recherches.map((x, k) => (k === i ? { ...r, id: x.id, ajouteLe: x.ajouteLe } : x));
    return { projet: { ...projet, recherches }, nouvelle: false, plein: false };
  }
  if (projet.recherches.length >= LIMITES.recherches) return { projet, nouvelle: false, plein: true };
  const id = projet.recherches.some((x) => x.id === r.id) ? `${r.id}-${t.toString(36)}` : r.id;
  return { projet: { ...projet, recherches: [...projet.recherches, { ...r, id }], retirees: projet.retirees.filter((x) => x !== id) }, nouvelle: true, plein: false };
}

export function retirerRecherche(projet, id) {
  return { ...projet, recherches: projet.recherches.filter((r) => r.id !== id), retirees: [id, ...projet.retirees.filter((x) => x !== id)].slice(0, LIMITES.retirees) };
}
export const contientRecherche = (projet, cle) => !!projet && projet.recherches.some((r) => r.cle === cle);

// ---------- Les versets : statuts de la sélection <-> document ----------
// etat : { refs: { ref: { s: 'manuel' | 'auto' | 'ecarte', o } }, autoActif: { origine: true } } (selection-etat.js)
export function etatDepuisProjet(projet) {
  const refs = {};
  for (const [ref, e] of Object.entries(projet.refs)) if (STATUT[e.s]) refs[ref] = { s: STATUT[e.s], o: e.o || '' };
  const autoActif = {};
  for (const [o, e] of Object.entries(projet.autoActif)) if (e.v) autoActif[o] = true;
  return { refs, autoActif };
}

// Ce qui a changé entre le projet connu et la sélection d'aujourd'hui, marqué de l'heure t. Rend un nouveau projet
// (le même objet s'il n'y a rien à changer) : un changement égal ne fait jamais bouger l'heure (pas de boucle entre deux appareils).
export function appliquerEtat(projet, etat, t = Date.now()) {
  let change = false; const refs = { ...projet.refs }; const autoActif = { ...projet.autoActif };
  for (const ref of new Set([...Object.keys(projet.refs), ...Object.keys(etat.refs)])) {
    const avant = projet.refs[ref]; const apres = etat.refs[ref];
    const s = apres ? CODE[apres.s] || '' : ''; const o = apres ? texte(apres.o, LIMITES.origine) : '';
    if ((avant?.s || '') === s && (s === '' || (avant?.o || '') === o)) continue;
    if (!avant && s === '') continue;
    refs[ref] = { s, o: s ? o : '', t }; change = true;
  }
  for (const o of new Set([...Object.keys(projet.autoActif), ...Object.keys(etat.autoActif)])) {
    const v = etat.autoActif[o] === true;
    if ((projet.autoActif[o]?.v === true) === v && (projet.autoActif[o] || !v)) continue;
    if (!projet.autoActif[o] && !v) continue;
    autoActif[o] = { v, t }; change = true;
  }
  return change ? { ...projet, refs, autoActif } : projet;
}

// Article écarté (ou rétabli) : seuls les écartés comptent.
export function ecarterArticle(projet, id, ecarte, t = Date.now()) {
  if (!/^[\w-]{3,64}$/.test(id)) return projet;
  if ((projet.articles[id]?.e === true) === ecarte) return projet;
  return { ...projet, articles: { ...projet.articles, [id]: { e: ecarte, t } } };
}
export const articlesEcartes = (projet) => Object.entries(projet.articles).filter(([, e]) => e.e).map(([id]) => id);

// ---------- Fusion entre deux appareils ----------
const retire = (x) => x.s === '' || x.v === false || x.e === false; // trace d'un retrait
const plusRecent = (a, b) => (!a ? b : !b ? a : nombre(b.t) > nombre(a.t) ? b : nombre(b.t) < nombre(a.t) ? a : retire(a) && !retire(b) ? b : a);
function fusionnerCartes(a, b) {
  const sortie = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) sortie[k] = plusRecent(a[k], b[k]);
  return sortie;
}
export function oublierTraces(projet, maintenant = Date.now()) {
  const limite = maintenant - TRACE_JOURS * 86400000;
  const refs = {}; for (const [k, e] of Object.entries(projet.refs)) if (e.s || e.t >= limite) refs[k] = e;
  const autoActif = {}; for (const [k, e] of Object.entries(projet.autoActif)) if (e.v || e.t >= limite) autoActif[k] = e;
  const articles = {}; for (const [k, e] of Object.entries(projet.articles)) if (e.e || e.t >= limite) articles[k] = e;
  return { ...projet, refs, autoActif, articles };
}
// local : ce que cet appareil sait ; distant : le document. Les recherches s'unissent (sauf celles retirées d'un côté) ;
// le titre et la question du plus récemment modifié (cote : { t }) l'emportent ; les versets se fusionnent un à un.
export function fusionnerProjets(local, distant, { maintenant = Date.now() } = {}) {
  const retirees = [...new Set([...local.retirees, ...distant.retirees])].slice(0, LIMITES.retirees);
  const vues = new Set(); const recherches = [];
  for (const r of [...local.recherches, ...distant.recherches]) {
    if (retirees.includes(r.id) || vues.has(r.cle)) continue;
    vues.add(r.cle); recherches.push(r);
  }
  const meta = nombre(local.metaT) >= nombre(distant.metaT) ? local : distant;
  const elements = fusionnerCartes(local.elements || {}, distant.elements || {});
  const contenu = contenuPlusRecent(local.contenu, distant.contenu);
  // Le résultat le plus récent l'emporte : un lien vers un résultat supprimé peut être remplacé, sans revenir par l'autre appareil.
  const resultat = nombre(distant.resultat?.t) > nombre(local.resultat?.t) ? distant.resultat : local.resultat;
  const fusion = {
    ...distant, ...(resultat ? { resultat } : {}), ...(local.origine ? { origine: local.origine } : {}), ...(local.idee ? { idee: local.idee } : {}),
    ...((meta.type || distant.type || local.type) ? { type: meta.type || distant.type || local.type } : {}), titre: meta.titre || distant.titre, question: meta.question, metaT: Math.max(nombre(local.metaT), nombre(distant.metaT)),
    recherches: recherches.sort((a, b) => a.ajouteLe - b.ajouteLe).slice(0, LIMITES.recherches), retirees,
    refs: fusionnerCartes(local.refs, distant.refs), autoActif: fusionnerCartes(local.autoActif, distant.autoActif), articles: fusionnerCartes(local.articles, distant.articles),
    depot: nombre(local.depot?.le) > nombre(distant.depot?.le) ? local.depot : distant.depot ?? local.depot,
    cree: distant.cree || local.cree,
    ...(Object.keys(elements).length ? { elements } : {}), ...(contenu ? { contenu } : {}),
    // Les commentaires : le plus récemment écrit l'emporte (sur cet appareil à égalité).
    ...(nombre(local.commentairesT) >= nombre(distant.commentairesT) ? { mesCommentaires: local.mesCommentaires ?? '', commentairesT: nombre(local.commentairesT) } : { mesCommentaires: distant.mesCommentaires ?? '', commentairesT: nombre(distant.commentairesT) }),
  };
  return oublierTraces(fusion, maintenant);
}

// ---------- Chiffres et limites ----------
export function chiffres(projet) {
  const c = { gardes: 0, ecartes: 0, manuels: 0, auto: 0 };
  for (const e of Object.values(projet.refs)) {
    if (e.s === 'e') c.ecartes++; else if (e.s === 'm') { c.gardes++; c.manuels++; } else if (e.s === 'a') { c.gardes++; c.auto++; }
  }
  return { ...c, recherches: projet.recherches.length, articlesEcartes: articlesEcartes(projet).length };
}
export const versetsGardes = (projet) => Object.entries(projet.refs).filter(([, e]) => e.s === 'm' || e.s === 'a').map(([r]) => r);
// Ajouter une recherche choisit tous ses versets (décision de l'auteur) : au-delà de ce nombre, on demande d'abord.
export const demanderAvant = (nbVersets) => nbVersets > LIMITES.versetsAvantQuestion;
// Le projet peut-il encore recevoir ces versets (limite de 2 000 entrées, traces comprises) ?
export const placeRestante = (projet) => Math.max(0, LIMITES.refs - Object.keys(projet.refs).length);

// Titre proposé pour un nouveau projet, d'après la recherche d'où l'on vient.
export function titrePropose(recherche) {
  if (!recherche) return 'Nouveau projet';
  const t = titreRecherche(normaliserRecherche({ ...recherche, ajouteLe: 1 }) || { type: 'liste', titre: 'Nouveau projet' });
  return t.slice(0, LIMITES.titre);
}
// Une recherche de texte « r:ظلل » (une seule racine, avec ou sans voyelles) -> la racine ; sinon ''.
export function racineSeule(recherche) {
  if (recherche?.type !== 'texte') return '';
  const m = String(recherche.q || '').trim().match(/^(?:r|racines?)\s*:\s*(\S+)$/i);
  const racine = m ? m[1].normalize('NFC').replace(/[\u064B-\u065F\u0670\u0640]/g, '') : '';
  return /^[\u0621-\u064A]{2,6}$/.test(racine) ? racine : '';
}
// Les racines d'un projet : celles de ses recherches de racine et de ses recherches « r:X ».
export const racinesDuProjet = (projet) => [...new Set(projet.recherches.flatMap((r) => (r.type === 'racine' ? [r.racine] : r.type === 'texte' && racineSeule(r) ? [racineSeule(r)] : [])))];
// La tâche d'un projet sans croisement : la recherche de départ décide (projets-depart-outils.js).
export { tacheDeProjet } from './projets-depart-outils.js';
// La question d'un nouveau projet, d'après la recherche d'où l'on vient (modifiable).
// refUnique : la recherche ne donne qu'un verset (ex. 68.35) : la question proposée est de l'interpréter.
export function questionProposee(recherche, refUnique = '') {
  if (recherche?.type === 'verset') return { type: 'verset', texte: `Interpréter le verset ${recherche.ref.replace(':', '.')}.`, ref: recherche.ref };
  if (recherche?.type === 'racine') return { type: 'racine', texte: `Étudier la racine ${recherche.racine}.`, racine: recherche.racine };
  const seule = racineSeule(recherche); // « r:ظلل » : une seule racine, on propose de l'étudier
  if (seule) return { type: 'racine', texte: `Étudier la racine ${seule}.`, racine: seule };
  if (refValide(refUnique)) return { type: 'verset', texte: `Interpréter le verset ${refUnique.replace(':', '.')}.`, ref: refUnique };
  return { type: 'libre', texte: '' };
}
// La consigne de l'Atelier qui correspond à la question du projet (consignes.js : identifiants de tâches).
export const consigneDeQuestion = (q) => (q?.type === 'verset' ? 'verset' : q?.type === 'racine' ? 'etudier' : 'etudier-mot');

// ---------- Lot 2 : la page du projet et le dossier ----------
import { RESERVE_CONSIGNES } from './depot-croise-outils.js';
import { titreDeRequete } from './projets-depart-outils.js';
// La recherche qui porte le dossier : la question du projet décide (verset -> un verset croisé, racine -> une racine croisée ;
// libre -> la première racine croisée, sinon le premier verset). Sans recherche de ce genre, null : le dossier part du texte.
export function recherchePrincipale(projet) {
  const de = (type, ok = () => true) => projet.recherches.find((r) => r.type === type && r.etat && ok(r));
  const q = projet.question;
  // La cible de la question décide : le verset (ou la racine) demandé ; sans recherche pour lui, un croisement vide (le verset seul, ses mots à choisir).
  if (q.type === 'verset' && q.ref) return de('verset', (r) => r.ref === q.ref) || { type: 'verset', ref: q.ref, etat: {}, synthetique: true };
  if (q.type === 'racine' && q.racine) return de('racine', (r) => r.racine === q.racine) || { type: 'racine', racine: q.racine, etat: {}, synthetique: true };
  return q.type === 'verset' ? de('verset') || de('racine') || null : de('racine') || de('verset') || null;
}
// Taille du dossier : une estimation, avant de le rassembler (la vraie taille se voit dans l'Atelier). Les consignes prennent une réserve.
export const TAILLE = { limite: 40000, reserve: RESERVE_CONSIGNES, base: 3000, parVerset: 180 };
export const tailleEstimee = (nbVersets) => TAILLE.base + TAILLE.parVerset * Math.max(0, nbVersets);
export const versetsMax = () => Math.floor((TAILLE.limite - TAILLE.reserve - TAILLE.base) / TAILLE.parVerset);
// `ok` en dessous de la limite, `proche` à partir de 80 %, `trop` au-delà (il faut alors écarter des versets ou alléger le dossier).
export function etatTaille(nbVersets) {
  const n = tailleEstimee(nbVersets) + TAILLE.reserve;
  return { caracteres: n, etat: n > TAILLE.limite ? 'trop' : n > TAILLE.limite * 0.8 ? 'proche' : 'ok' };
}
// Les versets gardés, dans l'ordre du Coran (sourate puis verset).
export const versetsGardesTries = (projet) => versetsGardes(projet).sort((a, b) => { const [s1, v1] = a.split(':').map(Number); const [s2, v2] = b.split(':').map(Number); return s1 - s2 || v1 - v2; });
// Les versets écartés, dans l'ordre du Coran.
export const versetsEcartes = (projet) => Object.entries(projet.refs).filter(([, e]) => e.s === 'e').map(([r]) => r).sort((a, b) => { const [s1, v1] = a.split(':').map(Number); const [s2, v2] = b.split(':').map(Number); return s1 - s2 || v1 - v2; });

// ---------- Corrections de l'essai du 26 déc. ----------
// Point 2 : un envoi qui échoue. 'attente' : hors ligne ou serveur injoignable (l'envoi repartira seul) ; 'refus' : Firebase répond non
// (droits, compte) : attendre ne sert à rien, on le dit et on propose « Réessayer ».
export function genreErreurEnvoi(e, enLigne = true) {
  const code = e?.code || '';
  if (['unavailable', 'deadline-exceeded', 'hors-ligne'].includes(code) || enLigne === false) return 'attente';
  if (['permission-denied', 'unauthenticated', 'invalid-argument', 'failed-precondition', 'resource-exhausted'].includes(code)) return 'refus';
  return 'autre';
}
// Point 7 : les versets que SEULE cette recherche a apportés (choix automatiques dont elle est l'origine, qu'aucune autre recherche du
// projet ne redonne). Ceux cochés à la main, et les écartés, restent. dansAutres : références que les autres recherches donnent.
export function versetsApportesSeuls(projet, rechercheCle, dansAutres = new Set()) {
  return Object.entries(projet.refs).filter(([r, e]) => e.s === 'a' && e.o === rechercheCle && !dansAutres.has(r)).map(([r]) => r);
}

// Supprimer un projet (essai du 26 déc.) : un autre appareil qui garde une copie ne doit pas le recréer. Chaque appareil note les projets
// qu'il a déjà vus dans Firebase (« envoyé ») : un projet envoyé qui n'existe plus a été supprimé ailleurs ; un projet jamais envoyé est neuf.
//   'creer' : neuf, on l'envoie ; 'fusionner' : il existe, on fusionne ; 'supprime-ailleurs' : on l'oublie ici aussi ;
//   'archive-ailleurs' (lot A) : absent des actifs mais rangé dans les archives : ce n'est pas une suppression.
export function decisionSynchro({ distant, envoye, archive = null }) {
  if (distant) return 'fusionner';
  if (archive) return 'archive-ailleurs';
  return envoye ? 'supprime-ailleurs' : 'creer';
}

// Les projets à vérifier comme supprimés ailleurs : envoyés avant la lecture, absents d'elle, sans changement en attente.
export const disparus = (envoyesAvant, presents, enAttente) => envoyesAvant.filter((id) => !presents.has(id) && !enAttente.has(id));
