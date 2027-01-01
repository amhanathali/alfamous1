// Atelier d'interprétation : projets de recherche, lot 1. Le projet en cours, sa copie sur l'appareil, son envoi à Firebase
// (projets/{id}, privé), le sélecteur « Ajouter à un projet » sous les listes de versets, et la sélection gardée par projet.
// Les calculs (fusion entre appareils, limites) sont dans projets-outils.js. Sans projet en cours, tout marche comme avant.
//
// Local d'abord : chaque changement est écrit tout de suite dans localStorage (projet:cache:<uid>:<id>), puis envoyé à Firebase
// au plus une fois toutes les 1,5 s, par une transaction qui fusionne verset par verset. Hors ligne ou Firestore bloqué : rien
// n'est perdu, l'envoi repart au prochain changement ou au retour de la connexion.
import { titreAffiche } from './projets-titres.js';
import { firebase, avecDelai, lireDelai, lireDocs } from './firebase.js';
import { session, surChangement, ouvrirFenetre, fermerFenetre } from './compte.js';
import { avis, fermerAvis } from './avis.js';
import { echapper } from './commentaires-format.js';
import { bdiArabe } from './arabe-isole.js';
import { fenetreNouveauProjet, fenetreAjouter, fenetreAjouterVersets, fenetreDans } from './projets-fenetres.js';
import { racinesDejaLues, racinesConnues } from './recherche-refs.js';
import { empreinteDeRecherche, questionApresRetrait, titreApresRetrait, titreMigre, rechercheDeDepart, projetsContenant as filtrerContenant, motProjets } from './projets-depart-outils.js';
import { chargerEtat, choisir, decocher, estChoisi } from './selection-etat.js';
import { garderDepot, lireDepots } from './depot-croise-outils.js';
import { fenetreLimite, fenetreArchives } from './projets-archives.js';
import { libelleType } from './projets-types.js';
import { texteDuProjetEfface } from './atelier-texte-projet.js';
import { brancherProjets, etatInterne, remplacerSelection, exporterSelection, completerSelection, rafraichirSelection } from './selection.js';
import {
  LIMITES, titreRecherche, normaliserProjet, projetVide, ajouterRecherche, contientRecherche, etatDepuisProjet, appliquerEtat,
  fusionnerProjets, retirerRecherche, ecarterArticle, chiffres, demanderAvant, placeRestante, decisionSynchro, genreErreurEnvoi, versetsApportesSeuls, disparus } from './projets-outils.js';

let uid = null;
let courant = null; // { id, projet }
let minuterie = null;
let enEnvoi = false;
const sales = new Set(); // projets dont une modification n'est pas encore envoyée
const connus = new Map(); // les projets lus dans Firebase, même sans copie sur cet appareil : « Dans N projets » les compte tous

const cleCourant = () => `projet:courant:${uid}`;
const cleCache = (id) => `projet:cache:${uid}:${id}`;
const cleIndex = () => `projet:index:${uid}`;
const cleEnvoye = (id) => `projet:envoye:${uid}:${id}`; // ce projet a déjà été vu dans Firebase par cet appareil
const CLE_HORS_PROJET = 'selection:hors-projet';
const PAGE_ARCHIVES = 20;
const lireJson = (stock, cle) => { try { return JSON.parse(stock.getItem(cle) || 'null'); } catch { return null; } };
const ecrireJson = (stock, cle, v) => { try { stock.setItem(cle, JSON.stringify(v)); } catch { /* navigation privée, stockage plein */ } };

const lireCache = (id) => { const c = lireJson(localStorage, cleCache(id)); return c ? normaliserProjet(c) : null; };
function ecrireCache(id, projet) {
  ecrireJson(localStorage, cleCache(id), projet);
  const index = lireJson(localStorage, cleIndex()) || [];
  if (!index.includes(id)) ecrireJson(localStorage, cleIndex(), [id, ...index].slice(0, 200));
}
const activite = (p) => Math.max(p.cree, ...p.recherches.map((r) => r.ajouteLe), ...Object.values(p.refs).map((e) => e.t), 0);
const marquerEnvoye = (id) => { try { localStorage.setItem(cleEnvoye(id), '1'); } catch { /* stockage plein ou absent */ } };
const estEnvoye = (id) => { try { return localStorage.getItem(cleEnvoye(id)) === '1'; } catch { return false; } };
// Oublier un projet sur cet appareil (supprimé ici ou ailleurs) : copie, drapeau, index ; la sélection d'avant revient s'il était en cours.
function oublierLocal(id) {
  try { localStorage.removeItem(cleCache(id)); localStorage.removeItem(cleEnvoye(id)); } catch { /* idem */ }
  ecrireJson(localStorage, cleIndex(), (lireJson(localStorage, cleIndex()) || []).filter((x) => x !== id));
  sales.delete(id); connus.delete(id);
  if (courant?.id === id) sortir(); else document.dispatchEvent(new Event('projet-change'));
}
// Ce qui part à Firebase : le projet, sans rien d'inventé.
// Comparaison sans tenir compte de l'ordre des clés (Firestore range les clés d'une carte à sa façon).
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((c) => [c, x[c]])) : x));
const donnees = (p) => ({ auteurUid: p.auteurUid, titre: p.titre, question: p.question, recherches: p.recherches, retirees: p.retirees, refs: p.refs, autoActif: p.autoActif, articles: p.articles, depot: p.depot ?? null, cree: p.cree, metaT: p.metaT || 0, mesCommentaires: p.mesCommentaires || '', commentairesT: p.commentairesT || 0, ...(p.type ? { type: p.type } : {}), ...(p.resultat ? { resultat: p.resultat } : {}), ...(p.origine ? { origine: p.origine } : {}), ...(p.idee ? { idee: p.idee } : {}), ...(p.elements ? { elements: p.elements } : {}), ...(p.contenu ? { contenu: p.contenu } : {}) });

// ---------- Envoi à Firebase ----------
async function synchroniser(id) {
  if (!uid || !lireCache(id)) return;
  const monUid = uid;
  try {
    const { db, F } = await firebase();
    const ref = F.doc(db, `projets/${id}`);
    const refArchive = F.doc(db, `projetsArchives/${id}`);
    let fusion = null; let sort = '';
    await avecDelai(F.runTransaction(db, async (tr) => {
      const snap = await tr.get(ref);
      const local = { ...lireCache(id), auteurUid: monUid };
      const distant = snap.exists() ? normaliserProjet(snap.data()) : null;
      // Absent des actifs alors qu'il a déjà été envoyé : archivé ou supprimé ailleurs ? On relit l'archive avant d'oublier quoi que ce soit.
      const rangee = !distant && estEnvoye(id) ? await tr.get(refArchive) : null;
      const archive = rangee?.exists() ? normaliserProjet(rangee.data()) : null;
      const decision = decisionSynchro({ distant, envoye: estEnvoye(id), archive });
      if (decision === 'supprime-ailleurs') { sort = 'supprimé'; return; } // on ne le recrée pas
      if (decision === 'archive-ailleurs') { // ce que cet appareil avait écrit rejoint l'archive
        sort = 'archivé';
        const tout = { ...fusionnerProjets(local, archive), auteurUid: monUid };
        if (canon(donnees(tout)) !== canon(donnees(archive))) tr.set(refArchive, { ...donnees(tout), archiveLe: rangee.data().archiveLe });
        return;
      }
      fusion = distant ? fusionnerProjets(local, distant) : local;
      fusion.auteurUid = monUid;
      if (!distant || canon(donnees(fusion)) !== canon(donnees(distant))) tr.set(ref, { ...donnees(fusion), majLe: F.serverTimestamp() });
    }), 15000);
    if (uid !== monUid) return;
    if (sort) { const nom = lireCache(id)?.titre || 'Sans titre'; oublierLocal(id); if (sort === 'supprimé') texteDuProjetEfface(id); avis(`Le projet « ${nom} » a été ${sort} sur un autre appareil.`); return; }
    marquerEnvoye(id);
    // Un changement a pu arriver pendant l'envoi : on le garde (fusion avec la copie d'aujourd'hui) et l'envoi repart.
    const maintenant = lireCache(id);
    const final = maintenant ? fusionnerProjets(maintenant, fusion) : fusion;
    ecrireCache(id, final);
    if (canon(donnees(final)) === canon(donnees(fusion))) sales.delete(id); else programmer();
    if (courant?.id === id) {
      const avant = canon(etatDepuisProjet(courant.projet));
      courant.projet = final;
      if (canon(etatDepuisProjet(final)) !== avant) remplacerSelection(etatDepuisProjet(final)); // venu d'un autre appareil
      partagerDepot(final);
      document.dispatchEvent(new Event('projet-change'));
    }
  } catch (e) {
    console.warn('Projet non envoyé :', e?.code || e);
    // Hors ligne ou serveur injoignable : l'envoi repart seul. Un refus de Firebase : attendre ne sert à rien, on le dit.
    if (genreErreurEnvoi(e, navigator.onLine) === 'attente') avis('Ton projet est gardé sur cet appareil. Il sera envoyé dès que la connexion revient.', { cle: 'projet-attente', duree: 6000 });
    else avis(`Firebase n'a pas accepté l'envoi de ton projet (${e?.code || 'erreur'}). Il reste gardé sur cet appareil.`, { duree: 15000, action: { texte: 'Réessayer', fn: () => { sales.add(id); programmer(100); } } });
  }
}
function programmer(delai = 1500) {
  clearTimeout(minuterie);
  minuterie = setTimeout(async () => {
    if (enEnvoi) { programmer(500); return; }
    enEnvoi = true;
    try { for (const id of [...sales]) await synchroniser(id); } finally { enEnvoi = false; }
  }, delai);
}

// Le projet en cours a changé : copie locale tout de suite, envoi bientôt.
function changer(projet) {
  if (!courant || projet === courant.projet) return;
  courant.projet = projet;
  ecrireCache(courant.id, projet);
  sales.add(courant.id);
  programmer();
  document.dispatchEvent(new Event('projet-change'));
}

// Ce qui doit être gardé AVANT que le projet en cours change (les commentaires tapés, envoi différé) : jamais dans un autre projet.
const avantChangement = new Set();
export const avantChangerProjet = (f) => { avantChangement.add(f); };
const prevenir = () => avantChangement.forEach((f) => { try { f(); } catch { /* le changement continue */ } });

// ---------- Le projet en cours ----------
export const projetCourant = () => (courant ? { id: courant.id, projet: courant.projet } : null);

async function lireDistant(id) {
  const { db, F } = await firebase();
  const d = await lireDelai(F.getDoc(F.doc(db, `projets/${id}`)), 8000);
  if (d.exists()) marquerEnvoye(id);
  return d.exists() ? normaliserProjet(d.data()) : null;
}

// Lire un projet actif sans y entrer (page d'un projet qui n'est pas le projet en cours).
export async function projetActif(id) {
  if (!uid) return null;
  try { return lireCache(id) || await lireDistant(id); } catch { return null; }
}

// Entrer dans un projet : la sélection devient la sienne ; celle d'avant est gardée pour le retour « sans projet ».
export async function entrerProjet(id, { muet = false } = {}) {
  if (!uid) return false;
  let projet = lireCache(id);
  if (!projet) { try { projet = await lireDistant(id); } catch { projet = null; } }
  if (!projet) { if (!muet) avis('Je ne retrouve pas ce projet.'); return false; }
  const change = courant?.id !== id;
  if (courant && courant.id !== id) prevenir();
  if (!courant) { try { if (!sessionStorage.getItem(CLE_HORS_PROJET)) ecrireJson(sessionStorage, CLE_HORS_PROJET, exporterSelection()); } catch { /* idem */ } }
  courant = { id, projet };
  ecrireCache(id, projet);
  try { localStorage.setItem(cleCourant(), id); } catch { /* idem */ }
  remplacerSelection(etatDepuisProjet(projet));
  partagerDepot(projet);
  document.dispatchEvent(new Event('projet-change'));
  if (change && !muet) avis(`Tu travailles dans « ${projet.titre || 'Sans titre'} ».`); // on n'entre jamais sans le dire
  sales.add(id); programmer(300); // relit Firebase et fusionne
  return true;
}

// Le contrôle de la réponse suit le projet : le dépôt rassemblé sur un appareil sert à « Lire la réponse » sur un autre.
// Il n'est repris que s'il est plus récent que tout ce que cet appareil garde déjà (il ne passe pas devant un dépôt plus neuf).
function partagerDepot(projet) {
  const d = projet?.depot; if (!d || typeof d.code !== 'string') return;
  const locaux = lireDepots(localStorage);
  if (locaux.some((x) => x.code === d.code) || locaux.some((x) => (x.le || 0) > (d.le || 0))) return;
  garderDepot(localStorage, d);
}
// Le dépôt qui vient d'être rassemblé pour ce projet : gardé dans le projet (code, preuves attendues, versets joints).
export function memoriserDepot(id, depot) {
  if (!courant || courant.id !== id || !depot?.code) return;
  changer({ ...courant.projet, depot });
}

// ---------- Ce que la page du projet modifie (toujours sur le projet en cours) ----------
// Retirer une recherche. avecVersets : retire aussi les versets que seule elle a apportés (dansAutres : ce que les autres recherches redonnent).
export function retirerRechercheDuProjet(idRecherche, { avecVersets = false, dansAutres = new Set() } = {}) {
  if (!courant) return { n: 0, depart: false, suivante: '' };
  const r = courant.projet.recherches.find((x) => x.id === idRecherche); if (!r) return { n: 0, depart: false, suivante: '' };
  let n = 0;
  if (avecVersets) {
    const refs = versetsApportesSeuls(courant.projet, r.cle, dansAutres);
    const e = etatInterne(); for (const ref of refs) if (e.refs[ref]?.s === 'auto') { delete e.refs[ref]; n++; }
    delete e.autoActif[r.cle];
    remplacerSelection(e);
  }
  const depart = rechercheDeDepart(courant.projet)?.id === idRecherche;
  const apres = retirerRecherche(courant.projet, idRecherche);
  let suivante = null;
  if (depart) { // la suivante devient la recherche de départ ; la question et le titre automatiques la suivent (ceux choisis à la main restent)
    suivante = rechercheDeDepart(apres); const connues = racinesDejaLues();
    changer({ ...apres, question: questionApresRetrait(courant.projet, r, suivante, connues), titre: courant.projet.type === 'article' ? courant.projet.titre : titreApresRetrait(courant.projet, r, suivante, connues), metaT: Date.now() });
  } else changer(apres);
  // Un seul avis, dit par la page (projet-page.js) : versets retirés et recherche de départ ensemble.
  return { n, depart, suivante: suivante ? titreAffiche(suivante, racinesDejaLues()) : '' };
}
// « Mes commentaires » du dossier : gardés avec le projet (un appareil à l'autre). Un texte égal ne fait rien.
export function noterCommentaires(id, texte) {
  if (!courant || courant.id !== id) return;
  const t = String(texte ?? '').slice(0, LIMITES.commentaires);
  if (courant.projet.commentairesT && t === courant.projet.mesCommentaires) return;
  changer({ ...courant.projet, mesCommentaires: t, commentairesT: Date.now() });
}
export function ecarterArticleDuProjet(idArticle, ecarte) { if (courant) changer(ecarterArticle(courant.projet, idArticle, ecarte, Date.now())); }
// Garder ou écarter un verset : passe par la sélection (une seule vérité), qui met à jour le projet.
export function decider(ref, garder) {
  const e = etatInterne();
  if (garder) choisir(e, ref, 'projet'); else decocher(e, ref, 'projet');
  remplacerSelection(e);
}
// Le titre du projet : une modification, la plus récente l'emporte (la question suit la recherche de départ, elle ne se tape plus).
export function renommerProjet({ titre }) {
  if (!courant) return;
  const p = courant.projet;
  changer({ ...p, titre: String(titre ?? p.titre).trim().slice(0, LIMITES.titre) || p.titre, metaT: Date.now() });
}

export function quitterProjet() { if (courant) { prevenir(); sortir(); fermerAvis(); } } // l'avis d'un ajout ne reste pas après la sortie
function sortir() { // sans prevenir : un projet supprimé ne doit pas être réécrit
  if (!courant) return;
  courant = null;
  try { localStorage.removeItem(cleCourant()); } catch { /* idem */ }
  const x = lireJson(sessionStorage, CLE_HORS_PROJET);
  try { sessionStorage.removeItem(CLE_HORS_PROJET); } catch { /* idem */ }
  remplacerSelection(x ? chargerEtat(x.refs, x.statuts) : null);
  document.dispatchEvent(new Event('projet-change'));
}

// Tous les projets du membre : ceux de Firebase fusionnés avec ceux de cet appareil (un projet créé hors ligne y est déjà).
export async function listerProjets() {
  if (!uid) return { liste: [], horsLigne: false };
  const par = new Map();
  let horsLigne = false; let erreur = null;
  const horsActifs = new Set(); // rangés aux archives, en attente d'envoi : pas dans la liste
  // Noté AVANT de lire : un projet dont l'envoi se termine pendant la lecture n'y est pas encore, il n'est pas supprimé pour autant.
  const envoyesAvant = (lireJson(localStorage, cleIndex()) || []).filter(estEnvoye);
  try {
    const { db, F } = await firebase();
    const snap = await lireDocs(F.query(F.collection(db, 'projets'), F.where('auteurUid', '==', uid)), 8000, { videPermis: true });
    horsLigne = !!snap.horsLigne;
    for (const d of snap.docs) { par.set(d.id, normaliserProjet(d.data())); if (!snap.horsLigne) marquerEnvoye(d.id); }
    if (!snap.horsLigne) { // un projet déjà vu sur le serveur et qui n'y est plus : supprimé sur un autre appareil
      for (const id of disparus(envoyesAvant, par, sales)) {
        try {
          const archive = await lireArchive(id); const local = lireCache(id);
          if (archive && local && canon(donnees(fusionnerProjets(local, archive))) !== canon(donnees(archive))) { horsActifs.add(id); sales.add(id); programmer(); } // des changements non envoyés
          else oublierLocal(id);
          if (!archive) texteDuProjetEfface(id); // supprimé ailleurs : son texte ne reste pas dans l'Atelier
        } catch { /* archive illisible : la copie reste, on relira */ }
      }
    }
  } catch (e) { erreur = e; }
  for (const id of lireJson(localStorage, cleIndex()) || []) {
    const local = lireCache(id); if (!local || horsActifs.has(id)) continue;
    par.set(id, par.has(id) ? fusionnerProjets(local, par.get(id)) : local);
  }
  if (erreur && !par.size) throw erreur;
  if (!erreur) { // « Dans N projets » compte tous les projets ; la barre ne se redessine que si la liste a changé
    const avant = [...connus.keys()].sort().join(); connus.clear(); par.forEach((p, id) => connus.set(id, p));
    if ([...connus.keys()].sort().join() !== avant) document.dispatchEvent(new Event('projet-change'));
  }
  return { liste: [...par].map(([id, projet]) => ({ id, projet })).sort((a, b) => activite(b.projet) - activite(a.projet)), horsLigne };
}

// Supprimer un projet : le document Firebase (titulaire seul) puis la copie de cet appareil. Rend true, ou false avec un avis si Firebase ne répond pas.
export async function supprimerProjet(id) {
  if (!uid) return false;
  try {
    if (estEnvoye(id) || courant?.id === id) {
      const { db, F } = await firebase();
      await avecDelai(F.deleteDoc(F.doc(db, `projets/${id}`)), 12000);
    }
  } catch (e) {
    avis(genreErreurEnvoi(e, navigator.onLine) === 'attente' ? 'Pas de connexion : le projet n\'est pas supprimé. Réessaie quand elle revient.' : `Firebase n'a pas accepté la suppression (${e?.code || 'erreur'}). Le projet n'est pas supprimé.`);
    return false;
  }
  oublierLocal(id);
  texteDuProjetEfface(id);
  return true;
}

const nouvelId = () => (globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`).replace(/-/g, '').slice(0, 20);
// Les projets actifs, sur tous les appareils (10 lectures au plus) ; hors ligne, ceux de cet appareil.
const nbActifs = async () => { try { return (await listerProjets()).liste.length; } catch { return projetsLocaux().length; } };
export async function creerProjet({ titre, question, type, idee }) {
  if (!uid) return null;
  if ((await nbActifs()) >= LIMITES.projets && !(await fenetreLimite(API))) return null; // plus de place : archiver ou supprimer sur place
  const id = nouvelId();
  const t = Date.now();
  const projet = { ...projetVide({ titre: titre || 'Nouveau projet', question, uid, t }), metaT: t, ...(type ? { type } : {}), ...(idee ? { idee } : {}) };
  ecrireCache(id, projet); sales.add(id); programmer(300);
  return id;
}

// ---------- Projet et article (lot B) ----------
// Un projet actif ou archivé, par son identifiant : null s'il a été supprimé.
export async function lireProjet(id) {
  if (!uid || !id) return null;
  const actif = lireCache(id) || await lireDistant(id);
  if (actif) return { projet: actif, archive: false };
  const archive = await lireArchive(id);
  return archive ? { projet: archive, archive: true } : null;
}
export const placeLibre = async () => (await nbActifs()) < LIMITES.projets;
// Une place, au besoin en archivant ou supprimant sur place : false si le membre ferme la fenêtre.
export const assurerPlace = async () => (await placeLibre()) || fenetreLimite(API);
// Un projet écrit dans le même lot que son article : `doc` pour le lot, `garder` une fois le lot accepté.
export function preparerProjet(champs) {
  const id = nouvelId(); const t = Date.now();
  const projet = { ...normaliserProjet({ auteurUid: uid, cree: t, ...champs }), metaT: t };
  return {
    id, projet,
    doc: (F) => ({ ...donnees(projet), majLe: F.serverTimestamp() }),
    garder: () => { ecrireCache(id, projet); marquerEnvoye(id); connus.set(id, projet); document.dispatchEvent(new Event('projet-change')); },
  };
}
// Le titre d'un projet suit celui de son article, même si ce n'est pas le projet en cours, ou s'il est archivé.
export async function renommerParId(id, titre) {
  if (courant?.id === id) { renommerProjet({ titre }); return; }
  const trouve = await lireProjet(id); if (!trouve || trouve.projet.titre === titre) return;
  const { db, F } = await firebase(); const metaT = Date.now();
  if (trouve.archive) { await avecDelai(F.updateDoc(F.doc(db, `projetsArchives/${id}`), { titre, metaT })); return; }
  ecrireCache(id, { ...trouve.projet, titre, metaT }); sales.add(id); programmer(300);
}
// Le projet en cours reçoit son résultat ; son type est alors fixé.
export function lierResultat(resultat, type = 'article') { if (courant) changer({ ...courant.projet, type, resultat: { ...resultat, t: Date.now() }, metaT: Date.now() }); }
// Un projet, en cours ou non, est changé par un calcul pur (résultat d'une ressource, éléments, contenu). Archivé : laissé tel quel.
export async function modifierProjet(id, calcul) {
  if (courant?.id === id) { changer(calcul(courant.projet)); return true; }
  const trouve = await lireProjet(id); if (!trouve || trouve.archive) return false;
  const apres = calcul(trouve.projet); if (apres === trouve.projet) return true;
  ecrireCache(id, { ...apres, metaT: Date.now() }); sales.add(id); programmer(300);
  return true;
}

// ---------- Archiver, remettre en actif (lot A) ----------
async function lireArchive(id) {
  const { db, F } = await firebase();
  const d = await lireDelai(F.getDoc(F.doc(db, `projetsArchives/${id}`)), 8000);
  return d.exists() ? normaliserProjet(d.data()) : null;
}
export const projetArchive = async (id) => { try { return uid ? await lireArchive(id) : null; } catch { return null; } };
// Déplacer un document d'une collection à l'autre, d'un seul coup : jamais perdu, jamais en double.
async function deplacer(id, de, vers, extra) {
  const { db, F } = await firebase(); const monUid = uid;
  const source = F.doc(db, `${de}/${id}`); let projet = null;
  await avecDelai(F.runTransaction(db, async (tr) => {
    const snap = await tr.get(source);
    const distant = snap.exists() ? normaliserProjet(snap.data()) : null;
    const local = de === 'projets' ? lireCache(id) : null; // ce que cet appareil n'a pas encore envoyé part avec
    projet = local ? (distant ? fusionnerProjets(local, distant) : local) : distant;
    if (!projet) throw new Error('introuvable');
    projet = { ...projet, auteurUid: monUid };
    tr.set(F.doc(db, `${vers}/${id}`), { ...donnees(projet), ...extra(F) });
    tr.delete(source);
  }), 12000);
  return projet;
}
export async function archiverProjet(id) {
  if (!uid) return false;
  try {
    if (courant?.id === id) prevenir();
    const projet = await deplacer(id, 'projets', 'projetsArchives', (F) => ({ archiveLe: F.serverTimestamp() }));
    oublierLocal(id);
    avis(`Projet « ${projet.titre || 'Sans titre'} » archivé.`);
    return true;
  } catch (e) { console.warn('Projet non archivé :', e?.code || e); avis('Le projet n\'est pas archivé. Vérifie ta connexion, puis réessaie.'); return false; }
}
// Rend true, 'plein' (déjà 10 actifs) ou false.
export async function reactiverProjet(id) {
  if (!uid) return false;
  if ((await nbActifs()) >= LIMITES.projets) return 'plein';
  try {
    const projet = await deplacer(id, 'projetsArchives', 'projets', (F) => ({ majLe: F.serverTimestamp() }));
    ecrireCache(id, projet); marquerEnvoye(id); connus.set(id, projet);
    document.dispatchEvent(new Event('projet-change'));
    return true;
  } catch (e) { console.warn('Projet non remis en actif :', e?.code || e); return false; }
}
export async function supprimerArchive(id) {
  if (!uid) return false;
  try { const { db, F } = await firebase(); await avecDelai(F.deleteDoc(F.doc(db, `projetsArchives/${id}`)), 12000); texteDuProjetEfface(id); return true; } catch { return false; }
}
// Les archives, du plus récent au plus ancien, 20 à la fois. curseur : le dernier document de la page d'avant.
export async function listerArchives(curseur = null) {
  if (!uid) return { liste: [], curseur: null, encore: false };
  const { db, F } = await firebase();
  const q = F.query(F.collection(db, 'projetsArchives'), F.where('auteurUid', '==', uid), F.orderBy('archiveLe', 'desc'), ...(curseur ? [F.startAfter(curseur)] : []), F.limit(PAGE_ARCHIVES));
  const snap = await lireDocs(q, 8000, { videPermis: true });
  return { liste: snap.docs.map((d) => ({ id: d.id, projet: normaliserProjet(d.data()) })), curseur: snap.docs[snap.docs.length - 1] || curseur, encore: snap.docs.length === PAGE_ARCHIVES };
}
export const changerType = (type, { perdu = false } = {}) => { if (courant && (perdu || !courant.projet.resultat)) changer({ ...courant.projet, type, metaT: Date.now() }); };
export const voirArchives = () => fenetreArchives(API);

// ---------- Ajouter une recherche ----------
const descripteur = (info) => { const r = typeof info.recherche === 'function' ? info.recherche() : info.recherche; return r ? { ...r, cle: info.origine, nb: info.refs.length } : null; };

async function ajouter(id, info, { choisir = true } = {}) {
  const d = descripteur(info); if (!d) return false;
  if (courant?.id !== id && !(await entrerProjet(id))) return false;
  const r = ajouterRecherche(courant.projet, d, Date.now());
  if (r.invalide) { avis('Je ne peux pas garder cette recherche dans un projet.'); return false; }
  if (r.plein) { avis(`Ce projet a déjà ${LIMITES.recherches} recherches : retires-en une avant d'en ajouter.`); return false; }
  if (choisir && info.refs.length > placeRestante(r.projet)) { avis('Ce projet ne peut plus recevoir autant de versets (2 000 au plus, versets retirés comprise). Ajoute la recherche sans ses versets, ou retire des versets.'); return false; }
  const connues = racinesDejaLues();
  if ((d.type === 'texte' || d.type === 'liste') && courant.projet.recherches.some((x) => empreinteDeRecherche(x, connues) === empreinteDeRecherche(d, connues))) { // la même recherche, écrite autrement ou non : jamais deux fois
    avis(`« ${courant.projet.titre || 'Sans titre'} » contient déjà cette recherche.`); return true;
  }
  changer(r.projet);
  if (choisir) completerSelection(info.refs, info.origine);
  const nom = courant.projet.titre;
  avis(choisir
    ? `${r.nouvelle ? 'Recherche ajoutée' : 'Recherche mise à jour'} dans « ${nom} » : ${info.refs.length} verset${info.refs.length > 1 ? 's' : ''} choisi${info.refs.length > 1 ? 's' : ''}. Décoche ceux qui ne servent pas.`
    : `${r.nouvelle ? 'Recherche ajoutée' : 'Recherche mise à jour'} dans « ${nom} », sans ses versets.`);
  return true;
}

// Plus de 50 versets : on demande avant de les choisir tous. Rend true (ajouté), ou false (annulé ou refusé).
function demander(id, info) {
  return new Promise((fini) => {
    ouvrirFenetre(`<h2>Choisir les ${info.refs.length} versets ?</h2>
      <p>Cette recherche a <b>${info.refs.length}</b> versets. Ajouter la recherche les choisit tous : tu pourras ensuite décocher ceux qui ne servent pas. Tu peux aussi garder la recherche seulement, et choisir tes versets toi-même.</p>
      <p class="form-msg" role="status"></p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button>
        <button type="button" class="btn" data-proj-sans>Seulement la recherche</button>
        <button type="button" class="btn principal" data-proj-avec>Choisir les ${info.refs.length}</button></div>`);
    const f = document.getElementById('fenetre'); let decide = false;
    const choix = (avec) => async () => { decide = true; fermerFenetre(); fini(await ajouter(id, info, { choisir: avec })); };
    f.querySelector('[data-proj-sans]').addEventListener('click', choix(false));
    f.querySelector('[data-proj-avec]').addEventListener('click', choix(true));
    f.addEventListener('close', () => { if (!decide) fini(false); }, { once: true });
  });
}
const ajouterOuDemander = (id, info) => (demanderAvant(info.refs.length) ? demander(id, info) : ajouter(id, info));

// Les versets déjà choisis, sans recherche (aperçu de la barre du bas) : ils entrent dans le projet avec leur statut.
async function ajouterChoisis(id, choisis) {
  if (courant?.id !== id && !(await entrerProjet(id))) return false;
  const nouveaux = Object.keys(choisis).filter((r) => !courant.projet.refs[r]);
  if (nouveaux.length > placeRestante(courant.projet)) { avis('Ce projet ne peut plus recevoir autant de versets (2 000 au plus, versets retirés compris). Retire des versets, ou choisis un autre projet.'); return false; }
  const e = etatInterne(); Object.assign(e.refs, choisis); remplacerSelection(e);
  const n = Object.keys(choisis).length;
  avis(`${n} verset${n > 1 ? 's' : ''} dans « ${courant.projet.titre || 'Sans titre'} ».`);
  return true;
}
export function ajouterChoisisAProjet() {
  if (!uid) return;
  const choisis = Object.fromEntries(Object.entries(etatInterne().refs).filter(([, x]) => estChoisi(x)));
  const nb = Object.keys(choisis).length; if (!nb) return;
  fenetreAjouterVersets(API, nb, (id) => ajouterChoisis(id, choisis));
}

// ---------- Les fenêtres (projets-fenetres.js) ----------
export const phraseProjet = (p) => { const c = chiffres(p); return `${libelleType(p, racinesDejaLues())} · ${c.recherches} recherche${c.recherches > 1 ? 's' : ''} · ${c.gardes} verset${c.gardes > 1 ? 's' : ''} gardé${c.gardes > 1 ? 's' : ''}`; };
// Les projets de cet appareil (copies locales : aucune lecture Firestore à chaque recherche), sans attendre.
// Les copies de cet appareil d'abord, puis les projets lus dans Firebase qui n'y ont pas de copie (après une lecture de la liste).
function projetsLocaux() {
  const par = new Map(connus);
  for (const id of lireJson(localStorage, cleIndex()) || []) { const p = lireCache(id); if (p) par.set(id, p); }
  return [...par].map(([id, projet]) => ({ id, projet }));
}
// Ceux qui contiennent déjà cette recherche, quelle que soit sa place dans le projet.
const contenant = (empreinte) => filtrerContenant(projetsLocaux(), empreinte, racinesDejaLues());
// Pour la barre du bas (barre-projet.js) : les projets de cet appareil, sans attendre le serveur.
export const projetsDeCetAppareil = () => projetsLocaux();
const API = {
  archiverProjet, reactiverProjet, supprimerProjet, supprimerArchive, listerArchives,
  creerProjet, listerProjets, quitterProjet, phraseProjet, activite, ajouterOuDemander,
  tousLesProjets: async () => { try { return (await listerProjets()).liste; } catch { return projetsLocaux(); } },
  projetsContenant: contenant, courantId: () => courant?.id || null, connues: () => racinesDejaLues(),
};
// « Commencer ce projet » (page Idées de projets) : un projet Exploration avec la question de l'idée et ses versets.
// info : { refs, origine, recherche() } (resoudreRequete). Rend l'identifiant, ou null (limite refusée).
export async function creerDepuisIdee({ idee, titre, question, info }) {
  const id = await creerProjet({ titre, question: { type: 'libre', texte: question }, type: 'exploration', idee });
  if (id) await ajouterOuDemander(id, info);
  return id;
}
// Fenêtre « Nouveau projet » (Atelier) : un seul champ, la recherche de départ. apres(id) : projet créé ou ouvert.
export const nouveauProjetFenetre = (apres) => fenetreNouveauProjet(API, apres);
function ouvrirSelecteur(info) { const d = descripteur(info); if (d) fenetreAjouter(API, info, d); }

// Zone de la barre des listes : le bouton, ou la confirmation qu'on y est déjà, et « Dans N projets » (une recherche peut aller dans plusieurs).
// L'ampoule de la ligne est celle de barreListe (selection.js) : une seule par ligne.
function zoneListe(info) {
  if (!uid) return '';
  const d = descripteur(info); const dans = d ? contenant(empreinteDeRecherche(d, racinesDejaLues())) : [];
  const mention = dans.length ? ` <button type="button" class="lien-bouton" data-proj-dans title="Voir les projets qui contiennent déjà cette recherche">${motProjets(dans.length)}</button>` : '';
  if (!courant) return `<button type="button" class="btn" data-proj-ajouter>Ajouter à un projet</button>${mention}`;
  const nom = bdiArabe(echapper(courant.projet.titre || 'Sans titre'));
  return contientRecherche(courant.projet, info.origine)
    ? `<span class="sel-projet-ok">✓ Dans « ${nom} »</span> <button type="button" class="lien-bouton" data-proj-ajouter>Autre projet</button>${mention}`
    : `<button type="button" class="btn" data-proj-direct>Ajouter à « ${nom} »</button> <button type="button" class="lien-bouton" data-proj-ajouter>Autre projet</button>${mention}`;
}

// ---------- Mise en route ----------
function changerMembre() {
  const nouveau = session.utilisateur?.uid || null;
  if (nouveau === uid) return;
  if (courant) { // le compte change : la sélection du projet ne suit pas
    prevenir(); courant = null;
    const x = lireJson(sessionStorage, CLE_HORS_PROJET); try { sessionStorage.removeItem(CLE_HORS_PROJET); } catch { /* idem */ }
    remplacerSelection(x ? chargerEtat(x.refs, x.statuts) : null);
  }
  uid = nouveau; sales.clear(); connus.clear();
  if (!uid) { document.dispatchEvent(new Event('projet-change')); return; }
  setTimeout(async () => { // une lecture par visite ; puis les anciens titres « Recherche « 1:1 » » deviennent lisibles
    if (uid !== nouveau) return;
    try { const { liste } = await listerProjets(); const connues = racinesDejaLues() || await racinesConnues().catch(() => null); if (uid === nouveau) migrerTitres(liste, connues); } catch { /* hors ligne : les copies de l'appareil suffisent */ }
  }, 2500); // une lecture par visite : « Dans N projets » les compte tous
  const id = localStorage.getItem(cleCourant());
  if (id) entrerProjet(id, { muet: true }); // reprise à la visite suivante : la barre le dit
  else document.dispatchEvent(new Event('projet-change'));
}

// Anciens projets jamais renommés : « Recherche « 1:1 » » -> « Verset 1.1 ». Un titre choisi par le membre reste.
function migrerTitres(liste, connues) {
  for (const { id, projet } of liste) {
    const titre = titreMigre(projet, connues); if (!titre) continue;
    if (courant?.id === id) changer({ ...courant.projet, titre, metaT: Date.now() });
    else { ecrireCache(id, { ...projet, titre, metaT: Date.now() }); sales.add(id); programmer(); }
  }
}

export function initProjets() {
  racinesConnues().catch(() => { /* les empreintes se calculent sans elles tant qu'elles manquent */ });
  brancherProjets({
    zone: zoneListe,
    clic: (genre, info) => { if (!info) return; if (genre === 'dans') { const d = descripteur(info); if (d) fenetreDans(contenant(empreinteDeRecherche(d, racinesDejaLues())), phraseProjet); return; } if (genre === 'direct' && courant) ajouterOuDemander(courant.id, info); else ouvrirSelecteur(info); },
    vider: () => (courant ? bdiArabe(echapper(courant.projet.titre || 'Sans titre')) : ''), // titre du projet en cours, pour la fenêtre « Vider »
    courant: () => (courant ? { id: courant.id, titre: courant.projet.titre } : null),
    quitter: quitterProjet,
  });
  // Chaque changement de sélection est gardé dans le projet en cours (un changement égal ne fait rien).
  document.addEventListener('selection-changee', () => { if (courant) changer(appliquerEtat(courant.projet, etatInterne())); });
  document.addEventListener('projet-change', rafraichirSelection);
  window.addEventListener('online', () => { if (sales.size) programmer(500); });
  changerMembre();
  surChangement(changerMembre);
}
