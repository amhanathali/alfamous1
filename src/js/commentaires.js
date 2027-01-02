// Commentaires des articles et des sons, et interprétations du lexique (même modèle : type « lexique », clé = entrée ;
// docs/maquettes/lexique.html). Plus de commentaires de versets depuis le 10 déc. 2026 : réunis aux interprétations
// (interpretations.js ; ancien script de réunion retiré le 26 déc. 2026).
// - Les plus récents en premier ; la liste défile si elle est longue.
// - Écrire dès le niveau 1 ; modifier le sien (historique) ; signaler ; masquer (2+) ; supprimer (3).
// Modèle et règles : docs/MODELE-DONNEES.md, firestore.rules.
import { firebase, avecDelai, lireDocs, lireDelai } from './firebase.js';
import { supprimerEnLots } from './suppression-lots.js';
import { direDans } from './avis.js';
import { envoyer, MESSAGE_EN_ATTENTE } from './file-attente.js';
import { compter as compterClic, compteurHtml } from './clics.js';
import { session, surChangement, demanderConnexion, ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper, enrichir, dateCourte, initiale, messageErreur, TEXTE_MAX, sourceArticleHtml } from './commentaires-format.js';
import { ligneForum } from './notes.js';
import { ajouterLimite } from './limite.js';
import { signatureHtml } from './profil-outils.js';
import { phraseStatut } from './epreuve-statut-outils.js';

const lienRequete = (q) => `#/q/${encodeURIComponent(q)}`;
const listes = new Map(); // « type|cle » → commentaires chargés (pour les actions)
const brouillons = new Map();
// Texte préparé ailleurs (réponse d'une IA, Atelier d'interprétation) : le formulaire de la page le montre ; rien n'est publié.
// `epreuve` : statut provisoire à écrire avec la publication (versets étudiés sur le total ; lot G).
const statutsBrouillon = new Map();
export const poserBrouillonCommentaire = (type, cle, texte, epreuve = null) => { brouillons.set(`${type}|${cle}`, texte); if (epreuve) statutsBrouillon.set(`${type}|${cle}`, epreuve); else statutsBrouillon.delete(`${type}|${cle}`); };

// ---------- Section des commentaires ----------
async function charger(zone) {
  if (!zone) return;
  const { comType: type, comCle: cle } = zone.dataset;
  const k = `${type}|${cle}`;
  try {
    const { db, F } = await firebase();
    const q = F.query(F.collection(db, 'commentaires'), F.where('type', '==', type), F.where('cle', '==', cle), F.orderBy('creeLe', 'desc'));
    // Serveur ; sans réseau, la copie de l'appareil (avec ce qui attend d'être envoyé : « en attente »).
    // Copie vide permise : sans réseau, on peut écrire le premier commentaire (file d'attente).
    const snap = await lireDocs(q, 8000, { videPermis: true });
    const liste = snap.docs.map((d) => ({ id: d.id, ...d.data(), enAttente: d.metadata.hasPendingWrites }));
    // Modérateurs : texte des commentaires masqués et nombre de signalements.
    if (session.niveau >= 2) {
      await Promise.all(liste.map(async (c) => {
        const [prive, sig] = await Promise.all([
          c.masque ? F.getDoc(F.doc(db, `commentaires/${c.id}/prive/texte`)).catch(() => null) : null,
          F.getCountFromServer(F.collection(db, `commentaires/${c.id}/signalements`)).catch(() => null),
        ]);
        c.textePrive = prive?.data()?.texte;
        c.signalements = sig?.data().count || 0;
      }));
    }
    listes.set(k, liste);
    dessiner(zone, liste);
    if (snap.horsLigne) zone.querySelector('.com-entete')?.insertAdjacentHTML('afterend', `<p class="aide hors-ligne-copie">Hors connexion : ${type === 'lexique' ? 'interprétations gardées' : 'commentaires gardés'} sur cet appareil.</p>`);
  } catch (e) {
    zone.innerHTML = `<p class="aide erreur">Commentaires Alfamous indisponibles : ${echapper(messageErreur(e))}</p>`;
  }
}

function dessiner(zone, liste) {
  const { comType: type, comCle: cle } = zone.dataset;
  const k = `${type}|${cle}`;
  const n = session.niveau;
  const uid = session.utilisateur?.uid;
  const lexique = type === 'lexique';
  // Lexique : vos interprétations d'abord, puis les plus récentes (page standardisée, 8 déc. 2026).
  if (lexique && uid) liste = liste.slice().sort((a, b) => (b.auteurUid === uid) - (a.auteurUid === uid));
  // Une interprétation par membre et par entrée (décision de l'auteur, 8 déc. 2026) : la vôtre se modifie.
  const vienne = lexique && uid ? liste.find((c) => c.auteurUid === uid && !c.masque) : null;
  const masqueeMienne = lexique && uid && !vienne ? liste.find((c) => c.auteurUid === uid && c.masque) : null;
  const cible = lexique ? `« ${cle} »` : type === 'article' ? 'cet article' : type === 'son' ? `le son « ${cle} »` : cle;
  const nbMasques = liste.filter((c) => c.masque).length;

  const items = liste.map((c) => {
    const moi = uid && c.auteurUid === uid;
    const acts = [];
    if (c.nbVersions > 1 && (!c.masque || n >= 2)) acts.push(`<button data-com-act="historique" data-id="${c.id}">Historique (${c.nbVersions} versions)</button>`);
    if (moi && !c.masque && n >= 1) acts.push(`<button data-com-act="modifier" data-id="${c.id}">Modifier</button>`);
    if (n === 1 && !moi && !c.masque) acts.push(`<button data-com-act="signaler" data-id="${c.id}">Signaler</button>`);
    if (n >= 2) acts.push(c.masque ? `<button data-com-act="demasquer" data-id="${c.id}">Démasquer</button>` : `<button data-com-act="masquer" data-id="${c.id}">Masquer</button>`);
    if (n >= 3) {
      const suppr = `<button class="danger" data-com-act="supprimer" data-id="${c.id}">Supprimer définitivement</button>`;
      // Sous sa propre interprétation (lexique), la suppression est rangée : elle ne se touche pas par mégarde.
      acts.push(lexique && moi ? `<details class="plus-r com-plus"><summary title="Plus d'actions" aria-label="Plus d'actions">•••</summary><div class="volet-inverse">${suppr}</div></details>` : suppr);
    }
    if (n >= 2 && c.signalements) acts.push(`<span class="signal">⚑ ${c.signalements} signalement${c.signalements > 1 ? 's' : ''}</span>`);

    let corps;
    if (c.masque && n < 2) corps = `<p class="com-texte placeholder">${lexique ? 'Interprétation masquée' : 'Commentaire masqué'} par un modérateur.</p>`;
    else if (c.masque) corps = `<p class="com-texte barre">${enrichir(c.textePrive ?? '', lienRequete)}</p>
        <span class="bandeau-masque">Masqué par ${echapper(c.masque.parNom)} le ${dateCourte(c.masque.le)} — les autres ne voient que la mention « Commentaire masqué »</span>`;
    else if (lexique && !c.texte) corps = `<p class="com-texte"><span class="etiquette a-etudier" title="Interprétation vide : racine à étudier">À étudier</span></p>`;
    else corps = `<p class="com-texte">${enrichir(c.texte, lienRequete)}</p>${lexique && c.epreuve ? `<p class="com-statut ${c.epreuve.statut === 'eprouve' && /^éprouvé/.test(phraseStatut(c.epreuve)) ? 'eprouve' : ''}">${echapper(phraseStatut(c.epreuve))}</p>${c.epreuve.sens ? `<p class="com-sens">Sens mis à l’épreuve : « ${echapper(c.epreuve.sens)} »</p>` : ''}` : ''}${sourceArticleHtml(c.article)}`;

    return `<div class="com${lexique ? ' interp' : ''}${c.masque ? ' masque' : ''}" data-id="${c.id}">
      <div class="avatar" aria-hidden="true">${echapper(initiale(c.auteurNom))}</div>
      <div class="com-corps">
        <div class="com-meta">${signatureHtml(c.auteurNom, c.auteurUid, 'auteur')}${moi ? '<span class="toi">toi</span>' : ''}
          <span>${dateCourte(c.creeLe)}</span>${c.enAttente ? '<span class="en-attente" title="Envoi automatique au retour du réseau">⏳ en attente d’envoi</span>' : ''}${c.nbVersions > 1 ? `<span title="Modifié le ${dateCourte(c.modifieLe)}">· modifié</span>` : ''}${c.masque ? '' : compteurHtml(`commentaire:${c.id}`)}</div>
        ${corps}
        ${acts.length ? `<div class="com-actions">${acts.join('')}</div>` : ''}
      </div></div>`;
  }).join('');

  const ecrire = !session.utilisateur
    ? `<div class="ecrire connexion">Pour écrire ${lexique ? 'une interprétation' : 'un commentaire'}, connecte-toi avec un compte au courriel vérifié.<br>
        <button type="button" class="btn principal" data-compte="connexion">Se connecter</button>
        <button type="button" class="btn" data-compte="inscription">Créer un compte</button></div>`
    : n < 1
      ? '<div class="ecrire connexion">Vérifie ton courriel pour pouvoir écrire. <button type="button" class="lien-bouton" data-compte="verifier">Que faire ?</button></div>'
      : vienne
        ? `<div class="ecrire connexion">Tu as déjà interprété ${echapper(cible)} : une interprétation par membre et par entrée.
            <button type="button" class="btn principal" data-com-act="modifier" data-id="${vienne.id}">Modifier la vôtre</button></div>`
      : masqueeMienne
        ? '<div class="ecrire connexion">Ton interprétation de cette entrée a été masquée par un modérateur.</div>'
      : `<form class="ecrire" data-com-form>
          <textarea name="texte" maxlength="${TEXTE_MAX}" required data-aide="${lexique ? 'interpretation' : 'commentaire'}" placeholder="${lexique ? 'Ton interprétation de' : 'Ton commentaire sur'} ${echapper(cible)}…">${echapper(brouillons.get(k) || '')}</textarea>
          <div class="ecrire-bas"><span>${lexique ? 'Signée' : 'Signé'} « ${echapper(session.nom)} »</span>
          <span><span data-compteur>${(brouillons.get(k) || '').length}</span> / ${TEXTE_MAX.toLocaleString('fr-CA')}
          <button class="btn principal">Publier</button></span></div>
          <p class="form-msg" role="alert"></p>
        </form>`;

  const fem = lexique ? 'e' : '';
  zone.innerHTML = `<div class="com-entete"><h3>${lexique ? 'Interprétations' : 'Commentaires Alfamous'} · ${liste.length}</h3>
      <span class="discret">${liste.length > 1 ? (lexique && uid ? 'les vôtres d’abord, puis les plus récentes' : `les plus récent${fem}s en premier`) : ''}${nbMasques ? ` · dont ${nbMasques} masqué${fem}${nbMasques > 1 ? 's' : ''}` : ''}</span></div>
    ${liste.length ? `<div class="com-liste">${items}</div>` : `<p class="aide">${lexique ? 'Aucune interprétation pour l\'instant.' : 'Aucun commentaire pour l\'instant.'}</p>`}
    ${ecrire}
    ${zone.dataset.forum !== 'non' ? '<div class="forum-verset"></div>' : ''}`;
  if (zone.dataset.forum !== 'non') ligneForum(zone.querySelector('.forum-verset'), cle, type);
  // Journal des clics : chaque commentaire affiché est lu (une fois par session).
  liste.filter((c) => !c.masque).forEach((c) => compterClic(`commentaire:${c.id}`));
}

// ---------- Actions ----------
const trouver = (zone, id) => listes.get(`${zone.dataset.comType}|${zone.dataset.comCle}`)?.find((c) => c.id === id);
const signature = () => ({ par: session.utilisateur.uid, parNom: session.nom });

// Publier un commentaire (article, son) ou une interprétation (lexique), avec le compteur de la limite de fréquence.
// L'événement « commentaire-publie » prévient le lexique (liste à recharger).
export async function publierCommentaire(type, cle, texte, epreuve = null) {
  const { db, F } = await firebase();
  const lot = F.writeBatch(db);
  const ref = F.doc(F.collection(db, 'commentaires'));
  lot.set(ref, {
    type, cle, auteurUid: session.utilisateur.uid, auteurNom: session.nom, texte,
    creeLe: F.serverTimestamp(), modifieLe: null, nbVersions: 1, masque: null,
    ...(type === 'lexique' && epreuve ? { epreuve: { ...epreuve, par: session.nom, le: F.serverTimestamp() } } : {}),
  });
  await ajouterLimite(lot, db, F, session);
  const r = await envoyer(lot, { genre: 'commentaire', libelle: `Commentaire sur ${type === 'verset' ? cle : `« ${cle} »`}`, lien: location.hash, chemin: `commentaires/${ref.id}`, texte });
  document.dispatchEvent(new CustomEvent('commentaire-publie', { detail: { type, cle } }));
  if (type === 'lexique') document.dispatchEvent(new CustomEvent('publication-membre', { detail: { genre: 'lexique', id: ref.id, cle } })); // projet Mot : son résultat
  return r;
}

// Afficher directement les commentaires d'une zone (fiche d'une entrée du lexique).
export const afficherCommentaires = (zone) => charger(zone);

async function publier(form) {
  const zone = form.closest('.commentaires');
  const texte = form.texte.value.trim();
  const msg = form.querySelector('.form-msg');
  if (!texte) return;
  const bouton = form.querySelector('.principal');
  bouton.disabled = true; msg.textContent = '';
  try {
    const k = `${zone.dataset.comType}|${zone.dataset.comCle}`;
    const r = await publierCommentaire(zone.dataset.comType, zone.dataset.comCle, texte, statutsBrouillon.get(k) || null);
    brouillons.delete(k); statutsBrouillon.delete(k);
    await charger(zone);
    if (r.enAttente) direEnAttente(zone);
  } catch (e) { msg.textContent = messageErreur(e); bouton.disabled = false; }
}

function formulaireModification(zone, c) {
  const el = zone.querySelector(`.com[data-id="${c.id}"] .com-corps`);
  el.querySelector('.com-texte').outerHTML = `<form class="ecrire" data-com-edition="${c.id}">
      <textarea name="texte" maxlength="${TEXTE_MAX}"${zone.dataset.comType === 'lexique' ? '' : ' required'} data-aide="${zone.dataset.comType === 'lexique' ? 'interpretation' : 'commentaire'}">${echapper(c.texte)}</textarea>
      <div class="ecrire-bas"><span>L'ancienne version reste dans l'historique.${zone.dataset.comType === 'lexique' ? ' Vide = racine « à étudier ».' : ''}</span>
      <span><button type="button" class="btn" data-com-act="annuler">Annuler</button> <button class="btn principal">Enregistrer</button></span></div>
      <p class="form-msg" role="alert"></p></form>`;
  el.querySelector('.com-actions')?.remove();
  el.querySelector('textarea').focus();
}

async function enregistrer(form) {
  const zone = form.closest('.commentaires');
  const c = trouver(zone, form.dataset.comEdition);
  const texte = form.texte.value.trim();
  const msg = form.querySelector('.form-msg');
  // Lexique : une interprétation vide est permise (racine « à étudier », firestore.rules).
  if ((!texte && zone.dataset.comType !== 'lexique') || texte === c.texte) { await charger(zone); return; }
  try {
    const r = await modifierCommentaire(c, texte);
    changement(zone);
    await charger(zone);
    if (r.enAttente) direEnAttente(zone);
  } catch (e) { msg.textContent = messageErreur(e); }
}

// Modifier son commentaire : l'ancienne version va dans l'historique, dans le même lot (aussi utilisé par la fiche
// du verset, page Tafsir, pour les interprétations des racines).
// `epreuve` (lexique) : nouveau statut provisoire ; sans lui, un statut « éprouvé » est retiré (le texte a changé, lot G).
export async function modifierCommentaire(c, texte, epreuve = null) {
  const { db, F } = await firebase();
  const lot = F.writeBatch(db);
  lot.set(F.doc(db, `commentaires/${c.id}/versions/${c.nbVersions}`), { texte: c.texte, le: c.modifieLe ?? c.creeLe });
  const statut = c.type !== 'lexique' ? {} : epreuve ? { epreuve: { ...epreuve, par: session.nom, le: F.serverTimestamp() } } : c.epreuve ? { epreuve: F.deleteField() } : {};
  lot.update(F.doc(db, `commentaires/${c.id}`), { texte, modifieLe: F.serverTimestamp(), nbVersions: c.nbVersions + 1, ...statut });
  const r = await envoyer(lot, { genre: 'commentaire', libelle: `Modification d’un commentaire sur ${c.type === 'verset' ? c.cle : `« ${c.cle} »`}`, lien: location.hash, chemin: `commentaires/${c.id}`, texte });
  if (!r.enAttente) compterClic(`commentaire:${c.id}`, { force: true }); // modification enregistrée : +1 (décision de l'auteur)
  return r;
}

// Statut de l'épreuve de ma propre interprétation du lexique (le texte ne change pas) : provisoire ou éprouvé par moi.
export async function enregistrerEpreuve(c, epreuve) {
  const { db, F } = await firebase();
  const lot = F.writeBatch(db);
  lot.update(F.doc(db, `commentaires/${c.id}`), { epreuve: { ...epreuve, par: session.nom, le: F.serverTimestamp() } });
  return envoyer(lot, { genre: 'commentaire', libelle: `Statut de l’épreuve de « ${c.cle} »`, lien: location.hash, chemin: `commentaires/${c.id}`, texte: c.texte });
}

// Écrit sans réseau : dit sous le formulaire que l'envoi se fera au retour de la connexion.
function direEnAttente(zone) {
  const m = zone.querySelector('[data-com-form] .form-msg');
  if (m) { m.style.color = 'var(--discret)'; m.textContent = MESSAGE_EN_ATTENTE; }
}

async function historique(zone, c) {
  const { db, F } = await firebase();
  const snap = await lireDelai(F.getDocs(F.collection(db, `commentaires/${c.id}/versions`)));
  const anciennes = snap.docs.map((d) => ({ n: Number(d.id), ...d.data() })).sort((a, b) => b.n - a.n);
  const actuelle = { n: c.nbVersions, texte: c.masque ? c.textePrive ?? '' : c.texte, le: c.modifieLe ?? c.creeLe };
  ouvrirFenetre(`<h2>Historique du commentaire</h2>
    ${[actuelle, ...anciennes].map((v, i) => `<div class="version${i === 0 ? ' actuelle' : ''}">
      <small>Version ${v.n} · ${dateCourte(v.le)}${i === 0 ? ' · affichée' : ''}</small>${enrichir(v.texte, lienRequete)}</div>`).join('')}
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Fermer</button></div>`);
}

async function masquer(zone, c) {
  const { db, F } = await firebase();
  const lot = F.writeBatch(db);
  lot.set(F.doc(db, `commentaires/${c.id}/prive/texte`), { texte: c.texte });
  lot.update(F.doc(db, `commentaires/${c.id}`), { texte: '', masque: { ...signature(), le: F.serverTimestamp() } });
  await avecDelai(lot.commit());
}

async function demasquer(zone, c) {
  const { db, F } = await firebase();
  const lot = F.writeBatch(db);
  lot.delete(F.doc(db, `commentaires/${c.id}/prive/texte`));
  lot.update(F.doc(db, `commentaires/${c.id}`), { texte: c.textePrive, masque: null });
  await avecDelai(lot.commit());
}

function confirmerSuppression(c) {
  ouvrirFenetre(`<h2>Supprimer définitivement ?</h2>
    <p>Le commentaire de <b>${echapper(c.auteurNom)}</b>, son historique et ses signalements seront effacés. Cette action ne peut pas être annulée.</p>
    <p class="aide">Pour le retirer de façon réversible, utilise plutôt « Masquer ».</p>
    <p class="form-msg" role="alert"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button>
      <button type="button" class="btn danger-plein" data-com-confirmer="supprimer" data-id="${c.id}">Supprimer</button></div>`);
}

// Supprimer définitivement (admin seulement, firestore.rules) : historique, signalements et texte privé compris.
async function supprimer(id) {
  const { db, F } = await firebase();
  const rattaches = [];
  for (const sous of ['versions', 'signalements', 'prive']) {
    const snap = await F.getDocs(F.collection(db, `commentaires/${id}/${sous}`));
    snap.docs.forEach((d) => rattaches.push(d.ref));
  }
  await supprimerEnLots(db, F, rattaches, [F.doc(db, `commentaires/${id}`)], avecDelai);
}

export const supprimerCommentaire = (id) => supprimer(id);

function formulaireSignalement(c) {
  ouvrirFenetre(`<h2>Signaler ce commentaire</h2>
    <p>Le signalement va aux modérateurs, qui décident de le masquer ou non. L'auteur n'est pas prévenu.</p>
    <form data-com-signal="${c.id}">
      <label>Motif (facultatif)<textarea name="motif" maxlength="500" rows="3"></textarea></label>
      <p class="form-msg" role="alert"></p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn principal">Signaler</button></div>
    </form>`);
}

async function signaler(form) {
  const msg = form.querySelector('.form-msg');
  try {
    const { db, F } = await firebase();
    const lot = F.writeBatch(db);
    lot.set(F.doc(db, `commentaires/${form.dataset.comSignal}/signalements/${session.utilisateur.uid}`),
      { motif: form.motif.value.trim(), le: F.serverTimestamp() });
    await ajouterLimite(lot, db, F, session);
    await avecDelai(lot.commit());
    ouvrirFenetre('<h2>Merci</h2><p>Le signalement a été transmis aux modérateurs.</p><div class="fenetre-bas"><button type="button" class="btn" data-fermer>Fermer</button></div>');
  } catch (e) {
    // Un deuxième signalement du même membre est refusé par les règles.
    msg.textContent = e?.code === 'permission-denied' ? 'Tu as déjà signalé ce commentaire.' : messageErreur(e);
  }
}

const changement = (zone) => document.dispatchEvent(new CustomEvent('commentaire-publie', { detail: { type: zone.dataset.comType, cle: zone.dataset.comCle } }));

// Zone d'un commentaire dont la fenêtre est ouverte (pour recharger après l'action).
let zoneActive = null;

export function initCommentaires() {
  document.addEventListener('click', async (e) => {
    const conf = e.target.closest('[data-com-confirmer]');
    if (conf) {
      conf.disabled = true;
      try { await supprimer(conf.dataset.id); fermerFenetre(); if (zoneActive) { changement(zoneActive); await charger(zoneActive); } }
      catch (err) { direDans(conf.closest('dialog'), messageErreur(err)); conf.disabled = false; }
      return;
    }
    const a = e.target.closest('[data-com-act]');
    if (!a) return;
    const zone = a.closest('.commentaires');
    if (a.dataset.comAct === 'annuler') { await charger(zone); return; }
    const c = trouver(zone, a.dataset.id);
    if (!c) return;
    zoneActive = zone;
    try {
      switch (a.dataset.comAct) {
        case 'modifier': return formulaireModification(zone, c);
        case 'historique': return await historique(zone, c);
        case 'signaler': return formulaireSignalement(c);
        case 'supprimer': return confirmerSuppression(c);
        case 'masquer': a.disabled = true; await masquer(zone, c); changement(zone); return await charger(zone);
        case 'demasquer': a.disabled = true; await demasquer(zone, c); changement(zone); return await charger(zone);
      }
    } catch (err) { a.disabled = false; ouvrirFenetre(`<h2>Action impossible</h2><p>${echapper(messageErreur(err))}</p><div class="fenetre-bas"><button type="button" class="btn" data-fermer>Fermer</button></div>`); }
  });

  document.addEventListener('submit', (e) => {
    const f = e.target;
    if (f.matches('[data-com-form]')) { e.preventDefault(); publier(f); }
    else if (f.matches('[data-com-edition]')) { e.preventDefault(); enregistrer(f); }
    else if (f.matches('[data-com-signal]')) { e.preventDefault(); signaler(f); }
  });

  document.addEventListener('input', (e) => {
    const form = e.target.closest('[data-com-form]');
    if (!form) return;
    const zone = form.closest('.commentaires');
    brouillons.set(`${zone.dataset.comType}|${zone.dataset.comCle}`, e.target.value);
    form.querySelector('[data-compteur]').textContent = e.target.value.length;
  });

  // Connexion, déconnexion, vérification : les sections ouvertes sont redessinées.
  surChangement(() => document.querySelectorAll('.commentaires[data-com-cle]').forEach(charger));
}

// Le menu « ••• » se referme au toucher ailleurs et avec Échap.
const fermerMenus = (sauf) => document.querySelectorAll('details.com-plus[open]').forEach((d) => { if (d !== sauf) d.open = false; });
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => fermerMenus(e.target.closest?.('details.com-plus')));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fermerMenus(); });
}
