// Atelier d'interprétation : projets de recherche, lot 1. Le projet en cours, sa copie sur l'appareil, son envoi à Firebase
// (projets/{id}, privé), le sélecteur « Ajouter à un projet » sous les listes de versets, et la sélection gardée par projet.
// Les calculs (fusion entre appareils, limites) sont dans projets-outils.js. Sans projet en cours, tout marche comme avant.
//
// Local d'abord : chaque changement est écrit tout de suite dans localStorage (projet:cache:<uid>:<id>), puis envoyé à Firebase
// au plus une fois toutes les 1,5 s, par une transaction qui fusionne verset par verset. Hors ligne ou Firestore bloqué : rien
// n'est perdu, l'envoi repart au prochain changement ou au retour de la connexion.
import { firebase, avecDelai, lireDelai, lireDocs } from './firebase.js';
import { session, surChangement, ouvrirFenetre, fermerFenetre } from './compte.js';
import { avis } from './avis.js';
import { echapper } from './commentaires-format.js';
import { ampouleTitre } from './aides-outils.js';
import { chargerEtat, choisir, decocher } from './selection-etat.js';
import { garderDepot, lireDepots } from './depot-croise-outils.js';
import { brancherProjets, etatInterne, remplacerSelection, exporterSelection, completerSelection, rafraichirSelection } from './selection.js';
import {
  LIMITES, TYPES_QUESTION, normaliserProjet, projetVide, ajouterRecherche, contientRecherche, etatDepuisProjet, appliquerEtat,
  fusionnerProjets, retirerRecherche, ecarterArticle, chiffres, demanderAvant, placeRestante, titrePropose, questionProposee, normaliserQuestion, decisionSynchro, titreRecherche, genreErreurEnvoi, questionDuFormulaire, cibleEcrite, motsCible, versetsApportesSeuls,
} from './projets-outils.js';

let uid = null;
let courant = null; // { id, projet }
let minuterie = null;
let enEnvoi = false;
const sales = new Set(); // projets dont une modification n'est pas encore envoyée

const cleCourant = () => `projet:courant:${uid}`;
const cleCache = (id) => `projet:cache:${uid}:${id}`;
const cleIndex = () => `projet:index:${uid}`;
const cleEnvoye = (id) => `projet:envoye:${uid}:${id}`; // ce projet a déjà été vu dans Firebase par cet appareil
const CLE_HORS_PROJET = 'selection:hors-projet';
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
  sales.delete(id);
  if (courant?.id === id) quitterProjet(); else document.dispatchEvent(new Event('projet-change'));
}
// Ce qui part à Firebase : le projet, sans rien d'inventé.
// Comparaison sans tenir compte de l'ordre des clés (Firestore range les clés d'une carte à sa façon).
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((c) => [c, x[c]])) : x));
const donnees = (p) => ({ auteurUid: p.auteurUid, titre: p.titre, question: p.question, recherches: p.recherches, retirees: p.retirees, refs: p.refs, autoActif: p.autoActif, articles: p.articles, depot: p.depot ?? null, cree: p.cree, metaT: p.metaT || 0 });

// ---------- Envoi à Firebase ----------
async function synchroniser(id) {
  if (!uid || !lireCache(id)) return;
  const monUid = uid;
  try {
    const { db, F } = await firebase();
    const ref = F.doc(db, `projets/${id}`);
    let fusion = null; let suppr = false;
    await avecDelai(F.runTransaction(db, async (tr) => {
      const snap = await tr.get(ref);
      const local = { ...lireCache(id), auteurUid: monUid };
      const distant = snap.exists() ? normaliserProjet(snap.data()) : null;
      suppr = decisionSynchro({ distant, envoye: estEnvoye(id) }) === 'supprime-ailleurs';
      if (suppr) return; // supprimé sur un autre appareil : on ne le recrée pas
      fusion = distant ? fusionnerProjets(local, distant) : local;
      fusion.auteurUid = monUid;
      if (!distant || canon(donnees(fusion)) !== canon(donnees(distant))) tr.set(ref, { ...donnees(fusion), majLe: F.serverTimestamp() });
    }), 15000);
    if (uid !== monUid) return;
    if (suppr) { const nom = lireCache(id)?.titre || 'Sans titre'; oublierLocal(id); avis(`Le projet « ${nom} » a été supprimé sur un autre appareil.`); return; }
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

// ---------- Le projet en cours ----------
export const projetCourant = () => (courant ? { id: courant.id, projet: courant.projet } : null);

async function lireDistant(id) {
  const { db, F } = await firebase();
  const d = await lireDelai(F.getDoc(F.doc(db, `projets/${id}`)), 8000);
  if (d.exists()) marquerEnvoye(id);
  return d.exists() ? normaliserProjet(d.data()) : null;
}

// Entrer dans un projet : la sélection devient la sienne ; celle d'avant est gardée pour le retour « sans projet ».
export async function entrerProjet(id) {
  if (!uid) return false;
  let projet = lireCache(id);
  if (!projet) { try { projet = await lireDistant(id); } catch { projet = null; } }
  if (!projet) { avis('Je ne retrouve pas ce projet.'); return false; }
  if (!courant) { try { if (!sessionStorage.getItem(CLE_HORS_PROJET)) ecrireJson(sessionStorage, CLE_HORS_PROJET, exporterSelection()); } catch { /* idem */ } }
  courant = { id, projet };
  ecrireCache(id, projet);
  try { localStorage.setItem(cleCourant(), id); } catch { /* idem */ }
  remplacerSelection(etatDepuisProjet(projet));
  partagerDepot(projet);
  document.dispatchEvent(new Event('projet-change'));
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
  if (!courant) return 0;
  const r = courant.projet.recherches.find((x) => x.id === idRecherche); if (!r) return 0;
  let n = 0;
  if (avecVersets) {
    const refs = versetsApportesSeuls(courant.projet, r.cle, dansAutres);
    const e = etatInterne(); for (const ref of refs) if (e.refs[ref]?.s === 'auto') { delete e.refs[ref]; n++; }
    delete e.autoActif[r.cle];
    remplacerSelection(e);
  }
  changer(retirerRecherche(courant.projet, idRecherche));
  return n;
}
export function ecarterArticleDuProjet(idArticle, ecarte) { if (courant) changer(ecarterArticle(courant.projet, idArticle, ecarte, Date.now())); }
// Garder ou écarter un verset : passe par la sélection (une seule vérité), qui met à jour le projet.
export function decider(ref, garder) {
  const e = etatInterne();
  if (garder) choisir(e, ref, 'projet'); else decocher(e, ref, 'projet');
  remplacerSelection(e);
}
// Le titre et la question du projet : une modification, la plus récente l'emporte.
export function renommerProjet({ titre, question }) {
  if (!courant) return;
  const p = courant.projet;
  changer({ ...p, titre: String(titre ?? p.titre).trim().slice(0, LIMITES.titre) || p.titre, question: question ? normaliserQuestion(question) : p.question, metaT: Date.now() });
}

export function quitterProjet() {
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
  try {
    const { db, F } = await firebase();
    const snap = await lireDocs(F.query(F.collection(db, 'projets'), F.where('auteurUid', '==', uid)), 8000, { videPermis: true });
    horsLigne = !!snap.horsLigne;
    for (const d of snap.docs) { par.set(d.id, normaliserProjet(d.data())); if (!snap.horsLigne) marquerEnvoye(d.id); }
    if (!snap.horsLigne) { // un projet déjà vu sur le serveur et qui n'y est plus : supprimé sur un autre appareil
      for (const id of lireJson(localStorage, cleIndex()) || []) if (!par.has(id) && estEnvoye(id) && !sales.has(id)) oublierLocal(id);
    }
  } catch (e) { erreur = e; }
  for (const id of lireJson(localStorage, cleIndex()) || []) {
    const local = lireCache(id); if (!local) continue;
    par.set(id, par.has(id) ? fusionnerProjets(local, par.get(id)) : local);
  }
  if (erreur && !par.size) throw erreur;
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
  return true;
}

export async function creerProjet({ titre, question }) {
  if (!uid) return null;
  const index = lireJson(localStorage, cleIndex()) || [];
  if (index.length >= LIMITES.projets) { avis(`Tu as déjà ${LIMITES.projets} projets sur cet appareil : ouvre-en un plutôt que d'en créer un nouveau.`); return null; }
  const id = (globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`).replace(/-/g, '').slice(0, 20);
  const t = Date.now();
  const projet = { ...projetVide({ titre: titre || 'Nouveau projet', question, uid, t }), metaT: t };
  ecrireCache(id, projet); sales.add(id); programmer(300);
  return id;
}

// ---------- Ajouter une recherche ----------
const descripteur = (info) => { const r = typeof info.recherche === 'function' ? info.recherche() : info.recherche; return r ? { ...r, cle: info.origine, nb: info.refs.length } : null; };

async function ajouter(id, info, { choisir = true } = {}) {
  const d = descripteur(info); if (!d) return false;
  if (courant?.id !== id && !(await entrerProjet(id))) return false;
  const r = ajouterRecherche(courant.projet, d, Date.now());
  if (r.invalide) { avis('Je ne peux pas garder cette recherche dans un projet.'); return false; }
  if (r.plein) { avis(`Ce projet a déjà ${LIMITES.recherches} recherches : retires-en une avant d'en ajouter.`); return false; }
  if (choisir && info.refs.length > placeRestante(r.projet)) { avis('Ce projet ne peut plus recevoir autant de versets (2 000 au plus, versets retirés comprise). Ajoute la recherche sans ses versets, ou retire des versets.'); return false; }
  changer(r.projet);
  if (choisir) completerSelection(info.refs, info.origine);
  const nom = courant.projet.titre;
  avis(choisir
    ? `${r.nouvelle ? 'Recherche ajoutée' : 'Recherche mise à jour'} dans « ${nom} » : ${info.refs.length} verset${info.refs.length > 1 ? 's' : ''} choisi${info.refs.length > 1 ? 's' : ''}. Décoche ceux qui ne servent pas.`
    : `${r.nouvelle ? 'Recherche ajoutée' : 'Recherche mise à jour'} dans « ${nom} », sans ses versets.`);
  return true;
}

// Plus de 50 versets : on demande avant de les choisir tous.
function demander(id, info) {
  ouvrirFenetre(`<h2>Choisir les ${info.refs.length} versets ?</h2>
    <p>Cette recherche a <b>${info.refs.length}</b> versets. Ajouter la recherche les choisit tous : tu pourras ensuite décocher ceux qui ne servent pas. Tu peux aussi garder la recherche seulement, et choisir tes versets toi-même.</p>
    <p class="form-msg" role="status"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button>
      <button type="button" class="btn" data-proj-sans>Seulement la recherche</button>
      <button type="button" class="btn principal" data-proj-avec>Choisir les ${info.refs.length}</button></div>`);
  const f = document.getElementById('fenetre');
  f.querySelector('[data-proj-sans]').addEventListener('click', async () => { fermerFenetre(); await ajouter(id, info, { choisir: false }); });
  f.querySelector('[data-proj-avec]').addEventListener('click', async () => { fermerFenetre(); await ajouter(id, info, { choisir: true }); });
}
const ajouterOuDemander = (id, info) => (demanderAvant(info.refs.length) ? demander(id, info) : ajouter(id, info));

// ---------- Le sélecteur ----------
const AIDE = `<p>Un <b>projet</b> réunit tes recherches sur une même question : les versets que tu gardes ou écartes, et les articles liés. Il est gardé pour toi seul, sur tous tes appareils.</p>
  <p>« Ajouter » garde cette recherche dans le projet et en choisit tous les versets ; décoche ensuite ceux qui ne servent pas. Plus tard, l'Atelier rassemblera tout le projet dans un seul dossier pour ton IA.</p>`;
export const phraseProjet = (p) => { const c = chiffres(p); return `${c.recherches} recherche${c.recherches > 1 ? 's' : ''} · ${c.gardes} verset${c.gardes > 1 ? 's' : ''} gardé${c.gardes > 1 ? 's' : ''}`; };

// « Ta question » avec son ampoule : le même champ dans le formulaire du projet et dans la fenêtre de modification (projet-page.js).
const AIDE_QUESTION = '<p>Ta question décide de la consigne donnée à ton IA.</p><p><b>Interpréter un verset</b> : comprendre un verset à l\'aide des autres emplois de ses mots.</p><p><b>Étudier une racine</b> : chercher un sens qui tienne dans ses versets.</p><p><b>Question libre</b> : tout autre sujet ; tu choisiras la tâche dans l\'Atelier.</p>';
export const champQuestionHtml = () => `<div class="proj-champ-q"><label>Ta question <select name="type">${TYPES_QUESTION.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label>${ampouleTitre('Ta question', AIDE_QUESTION)}</div>`;

// Le formulaire « Nouveau projet » : le même dans le sélecteur, dans l'Atelier et sur la page des projets.
const formulaireProjet = ({ titre = '', bouton = 'Créer le projet' }) => `<form data-proj-nouveau class="proj-nouveau">
      <h3>Nouveau projet</h3>
      <label>Titre<input name="titre" maxlength="${LIMITES.titre}" required value="${echapper(titre)}"></label>
      ${champQuestionHtml()}
      <label data-proj-cible>${motsCible.verset}<input name="cible" maxlength="40" autocomplete="off" dir="auto"></label>
      <label>En une phrase<textarea name="texte" rows="2" maxlength="${LIMITES.question}"></textarea></label>
      <p class="form-msg" role="status"></p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button>
        <button type="submit" class="btn principal">${bouton}</button></div>
    </form>`;

// Le champ « cible » suit le type de la question : le verset à interpréter, la racine à étudier, rien pour une question libre.
export function brancherFormulaireProjet(form, question = null) {
  const montrer = () => {
    const lab = form.querySelector('[data-proj-cible]'); const type = form.type.value;
    lab.hidden = type === 'libre';
    lab.firstChild.textContent = motsCible[type] || '';
    form.cible.required = type !== 'libre';
  };
  if (question) { form.type.value = question.type; form.texte.value = question.texte || ''; form.cible.value = cibleEcrite(question); }
  form.type.addEventListener('change', () => { form.cible.value = ''; montrer(); });
  montrer();
}
// Ce que le formulaire donne : { titre, question } ou { erreur }.
export function lireFormulaireProjet(form) {
  const q = questionDuFormulaire({ type: form.type.value, texte: form.texte.value.trim(), cible: form.cible.value });
  if (q.erreur) { const m = form.querySelector('.form-msg'); if (m) m.textContent = q.erreur; form.cible.focus(); return { erreur: q.erreur }; }
  return { titre: form.titre.value.trim(), question: q.question };
}

// Fenêtre « Nouveau projet » : crée le projet, en fait le projet en cours, puis appelle apres(id).
export function nouveauProjetFenetre(apres) {
  ouvrirFenetre(`<h2>Nouveau projet ${ampouleTitre('Projets de recherche', AIDE)}</h2>${formulaireProjet({})}`);
  const form = document.getElementById('fenetre').querySelector('[data-proj-nouveau]');
  brancherFormulaireProjet(form, { type: 'libre', texte: '' });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = lireFormulaireProjet(form); if (v.erreur) return;
    const btn = form.querySelector('[type="submit"]'); btn.disabled = true;
    const id = await creerProjet(v);
    if (!id) { btn.disabled = false; return; }
    fermerFenetre(); await entrerProjet(id); await apres?.(id);
  });
}

async function ouvrirSelecteur(info) {
  const d = descripteur(info); if (!d) return;
  ouvrirFenetre(`<h2>Ajouter à un projet ${ampouleTitre('Projets de recherche', AIDE)}</h2>
    <p class="aide">${echapper(titreRecherche({ ...d, titre: d.titre || d.cle }))} · ${info.refs.length} verset${info.refs.length > 1 ? 's' : ''}</p>
    <div data-proj-liste aria-live="polite"><p class="aide">Chargement de tes projets…</p></div>
    ${formulaireProjet({ titre: titrePropose(d), bouton: 'Créer le projet et ajouter' })}`);
  const f = document.getElementById('fenetre'); const form = f.querySelector('[data-proj-nouveau]');
  brancherFormulaireProjet(form, questionProposee(d, info.refs.length === 1 ? info.refs[0] : '')); // un seul verset (68.35) : on propose de l'interpréter
  const zone = f.querySelector('[data-proj-liste]');
  const charger = async () => {
    zone.innerHTML = '<p class="aide">Chargement de tes projets…</p>';
    try {
      const { liste, horsLigne } = await listerProjets();
      zone.innerHTML = liste.length
        ? `<ul class="proj-liste">${liste.map(({ id, projet }) => `<li><button type="button" class="btn" data-proj-id="${echapper(id)}"${courant?.id === id ? ' aria-current="true"' : ''}>
            ${contientRecherche(projet, info.origine) ? '✓ ' : ''}${echapper(projet.titre || 'Sans titre')}</button> <small class="discret">${phraseProjet(projet)}${courant?.id === id ? ' · en cours' : ''}</small></li>`).join('')}</ul>
          ${horsLigne ? '<p class="aide">Pas de connexion : voici les projets gardés sur cet appareil.</p>' : ''}`
        : '<p class="aide">Tu n\'as pas encore de projet. Crée le premier ci-dessous.</p>';
      if (courant) zone.insertAdjacentHTML('beforeend', '<p><button type="button" class="lien-bouton" data-proj-sans-projet>Travailler sans projet</button></p>');
    } catch (e) {
      zone.innerHTML = '<p class="message erreur" role="alert">Je n\'ai pas pu lire tes projets. <button type="button" class="lien-bouton" data-proj-reessayer>Réessayer</button></p>';
    }
  };
  zone.addEventListener('click', async (e) => {
    if (e.target.closest('[data-proj-reessayer]')) { charger(); return; }
    if (e.target.closest('[data-proj-sans-projet]')) { quitterProjet(); fermerFenetre(); return; }
    const b = e.target.closest('[data-proj-id]'); if (!b) return;
    fermerFenetre(); await ajouterOuDemander(b.dataset.projId, info);
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = lireFormulaireProjet(form); if (v.erreur) return;
    const btn = form.querySelector('[type="submit"]'); btn.disabled = true;
    const id = await creerProjet(v);
    if (!id) { btn.disabled = false; return; }
    fermerFenetre(); await ajouterOuDemander(id, info);
  });
  charger();
}

// Zone sous « Tout choisir » : le bouton, ou la confirmation qu'on y est déjà.
function zoneListe(info) {
  if (!uid) return '';
  if (!courant) return '<button type="button" class="btn" data-proj-ajouter>Ajouter à un projet</button>'; // l'ampoule de la ligne est celle de barreListe (selection.js) : une seule par ligne
  const nom = echapper(courant.projet.titre || 'Sans titre');
  return contientRecherche(courant.projet, info.origine)
    ? `<span class="sel-projet-ok">✓ Dans « ${nom} »</span> <button type="button" class="lien-bouton" data-proj-ajouter>Autre projet</button>`
    : `<button type="button" class="btn" data-proj-direct>Ajouter à « ${nom} »</button> <button type="button" class="lien-bouton" data-proj-ajouter>Autre projet</button>`;
}

// ---------- Mise en route ----------
function changerMembre() {
  const nouveau = session.utilisateur?.uid || null;
  if (nouveau === uid) return;
  if (courant) { // le compte change : la sélection du projet ne suit pas
    courant = null;
    const x = lireJson(sessionStorage, CLE_HORS_PROJET); try { sessionStorage.removeItem(CLE_HORS_PROJET); } catch { /* idem */ }
    remplacerSelection(x ? chargerEtat(x.refs, x.statuts) : null);
  }
  uid = nouveau; sales.clear();
  if (!uid) { document.dispatchEvent(new Event('projet-change')); return; }
  const id = localStorage.getItem(cleCourant());
  if (id) entrerProjet(id);
  else document.dispatchEvent(new Event('projet-change'));
}

export function initProjets() {
  brancherProjets({
    zone: zoneListe,
    clic: (genre, info) => { if (!info) return; if (genre === 'direct' && courant) ajouterOuDemander(courant.id, info); else ouvrirSelecteur(info); },
    barre: () => (courant ? courant.projet.titre || 'Sans titre' : ''),
    lien: () => (courant ? `#/projet/${courant.id}` : '#/atelier'),
    vider: () => (courant ? ` Ils sont aussi retirés du projet « ${echapper(courant.projet.titre || 'Sans titre')} ».` : ''),
  });
  // Chaque changement de sélection est gardé dans le projet en cours (un changement égal ne fait rien).
  document.addEventListener('selection-changee', () => { if (courant) changer(appliquerEtat(courant.projet, etatInterne())); });
  document.addEventListener('projet-change', rafraichirSelection);
  window.addEventListener('online', () => { if (sales.size) programmer(500); });
  changerMembre();
  surChangement(changerMembre);
}
