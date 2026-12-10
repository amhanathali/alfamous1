// Interprétations de versets (tafsīr) : chantier Tafsir 2 (4 déc. 2026), section refaite le 10 déc. 2026.
// - Une interprétation par membre et par verset ; elle couvre tout le verset. Le membre la modifie (historique) ; il ne
//   la supprime pas (admin seulement). Plus de commentaires de versets : ils ont été réunis aux interprétations.
// - Bouton « Interprétations » sous chaque verset. La section, de haut en bas : le menu des interprétations (jumeau de
//   celui de l'en-tête, il suit et commande le même choix), l'interprétation choisie, la vôtre (champ : Modifier, ou
//   Publier si vous n'en avez pas), les racines du verset (fenêtre qui défile), puis export et import.
// - Publier ajoute le membre à l'annuaire « interpretes » (catégorie Alfamous du menu).
// Modèle et règles : docs/MODELE-DONNEES.md, firestore.rules.
import { firebase, avecDelai } from './firebase.js';
import { session, surChangement, ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper, enrichir, dateCourte, initiale, messageErreur, TEXTE_MAX } from './commentaires-format.js';
import { ajouterLimite } from './limite.js';
import { compter as compterClic } from './clics.js';
import { ligneForum } from './notes.js';
import { signatureHtml } from './profil-outils.js';
import { idInterpretation, libelleBouton, lienFiche, LISTE_VERSETS, sourceDe, valeurMembre, MENTION_TANZIL } from './interpretations-outils.js';
import { blocRacinesReplie, afficherRacinesVerset } from './racines-verset.js';

const lienRequete = (q) => `#/q/${encodeURIComponent(q)}`;
const ICONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/></svg>';
const nombres = new Map(); // cle → nombre d'interprétations Alfamous
const listes = new Map(); // cle → interprétations chargées (pour les actions)
const brouillons = new Map(); // cle → texte en cours (interprétation nouvelle ou modifiée)

// Sources fournies par app.js : textes de tanzil.net et source choisie dans l'en-tête.
// menu : { html, valeur } (options de l'en-tête) ; choisir(valeur) : même effet que le menu de l'en-tête.
let sources = { tanzil: () => [], texteTanzil: async () => new Map(), menu: () => ({ html: '', valeur: '' }), choisir: async () => {} };
export function definirSourcesInterpretations(s) { sources = { ...sources, ...s }; }

// ---------- Bouton sous le verset ----------
export function boutonInterpretations(cle) {
  return `<button type="button" class="bouton-int" data-int-cle="${echapper(cle)}" aria-expanded="false" aria-label="Interprétations du verset ${echapper(cle)}" title="Interprétations du verset : une par membre, elle couvre tout le verset">${ICONE}<span class="long">Interprétations</span><span class="court"></span></button>`;
}

function majBouton(b) {
  const n = nombres.get(b.dataset.intCle);
  const { long, court } = libelleBouton(n, b.getAttribute('aria-expanded') === 'true');
  b.classList.toggle('a-des', n > 0);
  b.querySelector('.long').textContent = long;
  b.querySelector('.court').textContent = court;
}
const majBoutons = (cle) => document.querySelectorAll(`.bouton-int[data-int-cle="${CSS.escape(cle)}"]`).forEach(majBouton);

const observateur = typeof IntersectionObserver === 'function' ? new IntersectionObserver((entrees) => {
  for (const e of entrees) {
    if (!e.isIntersecting) continue;
    observateur.unobserve(e.target);
    compter(e.target.dataset.intCle);
  }
}, { rootMargin: '200px' }) : null;

async function compter(cle) {
  if (!nombres.has(cle)) {
    try {
      const { db, F } = await firebase();
      const q = F.query(F.collection(db, 'interpretations'), F.where('cle', '==', cle));
      nombres.set(cle, (await avecDelai(F.getCountFromServer(q))).data().count);
    } catch { return; }
  }
  majBoutons(cle);
}

function surveiller(racine) {
  racine.querySelectorAll('.bouton-int:not([data-vu])').forEach((b) => {
    b.dataset.vu = '1';
    if (observateur) observateur.observe(b); else compter(b.dataset.intCle);
  });
}

// ---------- Section ----------
const zoneDe = (b) => b.closest('.verset')?.querySelector(':scope > .interp');

async function basculer(b) {
  const carte = b.closest('.verset');
  const ouvert = b.getAttribute('aria-expanded') === 'true';
  if (ouvert) {
    zoneDe(b)?.remove();
    b.setAttribute('aria-expanded', 'false');
  } else {
    const html = `<section class="interp" data-int-cle="${echapper(b.dataset.intCle)}"><p class="aide">Chargement…</p></section>`;
    carte.insertAdjacentHTML('beforeend', html);
    b.setAttribute('aria-expanded', 'true');
    compterClic(`verset:${b.dataset.intCle}`); // journal des clics : ouvrir les interprétations, c'est consulter le verset
    await charger(zoneDe(b));
  }
  majBouton(b);
}

async function charger(zone) {
  if (!zone) return;
  const cle = zone.dataset.intCle;
  try {
    const { db, F } = await firebase();
    const snap = await avecDelai(F.getDocsFromServer(F.query(F.collection(db, 'interpretations'), F.where('cle', '==', cle))));
    const liste = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (session.niveau >= 2) {
      await Promise.all(liste.map(async (c) => {
        const [prive, sig] = await Promise.all([
          c.masque ? F.getDoc(F.doc(db, `interpretations/${c.id}/prive/texte`)).catch(() => null) : null,
          F.getCountFromServer(F.collection(db, `interpretations/${c.id}/signalements`)).catch(() => null),
        ]);
        c.textePrive = prive?.data()?.texte;
        c.signalements = sig?.data().count || 0;
      }));
    }
    listes.set(cle, liste);
    nombres.set(cle, liste.length);
    await dessiner(zone, liste);
  } catch (e) {
    await dessiner(zone, null, messageErreur(e));
  }
  majBoutons(cle);
}

// Fiche du verset (#/tafsir/2:255) : les racines, l'export et l'import ont leurs propres blocs sous la carte (tafsir.js).
const dansFiche = (zone) => !!zone.closest('.fiche-tafsir');

// Interprétation choisie dans le menu : texte de tanzil.net, ou celle d'un membre.
async function blocChoisie(cle, liste, erreur) {
  const src = sourceDe(sources.menu().valeur);
  if (!src) return '';
  const uid = session.utilisateur?.uid;
  if (src.categorie === 'tanzil') {
    const t = sources.tanzil().find((x) => x.id === src.id);
    if (!t) return '';
    let texte = '';
    try { texte = (await sources.texteTanzil(t.id)).get(cle) || ''; } catch { /* indisponible */ }
    return `<div class="interp-item tanzil"><div class="com-meta"><b>${echapper(t.nom)}</b> <span class="discret">(${echapper(t.langue)}) · ${MENTION_TANZIL}</span></div>
      <p class="com-texte">${texte ? echapper(texte) : '<span class="placeholder">Texte indisponible.</span>'}</p></div>`;
  }
  if (erreur) return '';
  if (src.uid === uid) return liste.some((c) => c.auteurUid === uid) ? '<p class="aide">La vôtre : ci-dessous.</p>' : '';
  const c = liste.find((x) => x.auteurUid === src.uid);
  return c ? itemAlfamous(c) : '<p class="aide">Ce membre n\'a pas interprété ce verset.</p>';
}

// Boutons d'une interprétation de membre, selon les droits (« Modifier » est le bouton du champ).
function boutonsActions(c) {
  const n = session.niveau;
  const moi = c.auteurUid === session.utilisateur?.uid;
  const acts = [];
  if (c.nbVersions > 1 && (!c.masque || n >= 2)) acts.push(`<button type="button" data-int-act="historique" data-id="${c.id}">Historique (${c.nbVersions} versions)</button>`);
  if (n === 1 && !moi && !c.masque) acts.push(`<button type="button" data-int-act="signaler" data-id="${c.id}">Signaler</button>`);
  if (n >= 2) acts.push(c.masque ? `<button type="button" data-int-act="demasquer" data-id="${c.id}">Démasquer</button>` : `<button type="button" data-int-act="masquer" data-id="${c.id}">Masquer</button>`);
  if (n >= 3) acts.push(`<button type="button" class="danger" data-int-act="supprimer" data-id="${c.id}">Supprimer définitivement</button>`);
  if (n >= 2 && c.signalements) acts.push(`<span class="signal">⚑ ${c.signalements} signalement${c.signalements > 1 ? 's' : ''}</span>`);
  return acts.length ? `<div class="com-actions">${acts.join('')}</div>` : '';
}
const metaHtml = (c) => `<div class="com-meta">${signatureHtml(c.auteurNom, c.auteurUid, 'auteur')}${c.auteurUid === session.utilisateur?.uid ? '<span class="toi">vous</span>' : ''}
        <span>${dateCourte(c.creeLe)}</span>${c.nbVersions > 1 ? `<span title="Modifiée le ${dateCourte(c.modifieLe)}">· modifiée</span>` : ''}</div>`;

function itemAlfamous(c) {
  let corps;
  if (c.masque && session.niveau < 2) corps = '<p class="com-texte placeholder">Interprétation masquée par un modérateur.</p>';
  else if (c.masque) corps = `<p class="com-texte barre">${enrichir(c.textePrive ?? '', lienRequete)}</p>
      <span class="bandeau-masque">Masquée par ${echapper(c.masque.parNom)} le ${dateCourte(c.masque.le)} — les autres ne voient que la mention « Interprétation masquée »</span>`;
  else corps = `<p class="com-texte">${enrichir(c.texte, lienRequete)}</p>`;
  return `<div class="com interp-item${c.masque ? ' masque' : ''}" data-id="${c.id}">
    <div class="avatar" aria-hidden="true">${echapper(initiale(c.auteurNom))}</div>
    <div class="com-corps">${metaHtml(c)}${corps}${boutonsActions(c)}</div></div>`;
}

// La vôtre : le champ, avec votre texte (Modifier) ou vide (Publier).
function blocMienne(cle, mienne) {
  if (!session.utilisateur) {
    return `<div class="ecrire connexion">Pour interpréter ce verset, connectez-vous avec un compte au courriel vérifié.<br>
      <button type="button" class="btn principal" data-compte="connexion">Se connecter</button>
      <button type="button" class="btn" data-compte="inscription">Créer un compte</button></div>`;
  }
  if (session.niveau < 1) return '<div class="ecrire connexion">Vérifiez votre courriel pour pouvoir écrire. <button type="button" class="lien-bouton" data-compte="verifier">Que faire ?</button></div>';
  if (mienne?.masque) return itemAlfamous(mienne);
  const texte = brouillons.get(cle) ?? mienne?.texte ?? '';
  const inchange = !!mienne && texte.trim() === mienne.texte;
  return `<form class="ecrire" data-int-form${mienne ? ` data-id="${mienne.id}"` : ''}>
      ${mienne ? metaHtml(mienne) : ''}
      <textarea name="texte" maxlength="${TEXTE_MAX}" required rows="${Math.min(14, Math.max(4, Math.ceil(texte.length / 60)))}" data-aide="interpretation" aria-label="Votre interprétation du verset ${echapper(cle)}" placeholder="Interprétez le verset ${echapper(cle)}…">${echapper(texte)}</textarea>
      <div class="ecrire-bas"><span>${mienne ? 'L\'ancienne version reste dans l\'historique.' : `Signée « ${echapper(session.nom)} »`}</span>
      <span><span data-compteur>${texte.length}</span> / ${TEXTE_MAX.toLocaleString('fr-CA')}
      <button class="btn principal"${inchange ? ' disabled title="Changez d\'abord le texte"' : ''}>${mienne ? 'Modifier' : 'Publier'}</button></span></div>
      <p class="form-msg" role="alert"></p>
    </form>${mienne ? boutonsActions(mienne) : ''}`;
}

// Options du menu dans une section : les mêmes que dans l'en-tête, « ● » marquant les membres qui ont interprété ce verset.
function remplirChoix(select, liste) {
  const { html, valeur } = sources.menu();
  select.innerHTML = html;
  for (const c of liste || []) {
    const o = [...select.options].find((x) => x.value === valeurMembre(c.auteurUid));
    if (o && (!c.masque || session.niveau >= 2)) o.textContent += ' ●';
  }
  select.value = valeur;
  select.closest('label').hidden = select.options.length < 2;
}

const tours = new WeakMap(); // dernier dessin demandé par section (un dessin plus ancien qui finit après est ignoré)
async function dessiner(zone, liste, erreur = null) {
  const cle = zone.dataset.intCle;
  const tour = (tours.get(zone) || 0) + 1;
  tours.set(zone, tour);
  const uid = session.utilisateur?.uid;
  const fiche = dansFiche(zone);
  const choisie = await blocChoisie(cle, liste || [], erreur);
  if (tours.get(zone) !== tour) return;
  const mienne = uid ? (liste || []).find((c) => c.auteurUid === uid) : null;
  const visibles = (liste || []).filter((c) => !c.masque || session.niveau >= 2);
  const noms = visibles.map((c) => [String(c.auteurNom), c.auteurUid]).sort((a, b) => a[0].localeCompare(b[0], 'fr'))
    .map(([nom, u]) => (u === uid ? `${echapper(nom)} (vous)` : `<button type="button" class="lien-bouton" data-int-prendre="${echapper(valeurMembre(u))}" title="Lire son interprétation">${echapper(nom)}</button>`));
  // Racines : ouvertes d'office ; refermées à la main, elles le restent au dessin suivant.
  const avant = zone.querySelector(':scope > details.racines-verset');
  const racinesOuvert = !avant || avant.open;

  zone.innerHTML = `<div class="com-entete"><h3>Interprétations</h3>${fiche ? '' : `<a href="${lienFiche(cle)}" class="interp-fiche" title="Onglet Tafsir : fiche du verset">Fiche du verset</a>`}</div>
    <label class="interp-choix">Interprétation <select data-int-choix aria-label="Interprétation à lire"></select></label>
    ${erreur ? `<p class="aide erreur">Interprétations des membres indisponibles : ${echapper(erreur)}</p>`
      : `<p class="aide interp-noms">${noms.length ? `● ${noms.length > 1 ? 'Ont interprété' : 'A interprété'} ce verset : ${noms.join(', ')}` : 'Aucun membre n\'a encore interprété ce verset.'}</p>`}
    <div class="interp-choisie">${choisie}</div>
    <div class="interp-mienne"><h4>Votre interprétation</h4>${erreur ? '' : blocMienne(cle, mienne)}</div>
    ${fiche ? '' : `${blocRacinesReplie(cle, racinesOuvert)}
    <div class="forum-verset"></div>
    <p class="aide interp-fichiers"><a href="${LISTE_VERSETS}">Exporter ou importer des interprétations</a></p>`}`;
  remplirChoix(zone.querySelector('[data-int-choix]'), liste);
  if (fiche) return;
  if (racinesOuvert) afficherRacinesVerset(zone.querySelector(':scope > details.racines-verset'));
  ligneForum(zone.querySelector('.forum-verset'), cle);
}

// ---------- Actions ----------
const trouver = (zone, id) => listes.get(zone.dataset.intCle)?.find((c) => c.id === id);
const avertir = (cle) => document.dispatchEvent(new CustomEvent('interpretation-publiee', { detail: { cle, uid: session.utilisateur?.uid } }));

// Publier : l'interprétation, l'entrée de l'annuaire des interprètes et le compteur de la limite, en un seul lot.
export async function publierInterpretation(cle, texte) {
  const { db, F } = await firebase();
  const uid = session.utilisateur.uid;
  const id = idInterpretation(cle, uid);
  const lot = F.writeBatch(db);
  lot.set(F.doc(db, `interpretations/${id}`), {
    cle, auteurUid: uid, auteurNom: session.nom, texte,
    creeLe: F.serverTimestamp(), modifieLe: null, nbVersions: 1, masque: null,
  });
  lot.set(F.doc(db, `interpretes/${uid}`), { nom: session.nom, dernier: id, majLe: F.serverTimestamp() });
  await ajouterLimite(lot, db, F, session);
  await avecDelai(lot.commit());
  nombres.delete(cle);
  avertir(cle);
}

async function publier(form) {
  const zone = form.closest('.interp');
  const cle = zone.dataset.intCle;
  const texte = form.texte.value.trim();
  const msg = form.querySelector('.form-msg');
  const c = form.dataset.id ? trouver(zone, form.dataset.id) : null;
  if (!texte || texte === c?.texte) return;
  const bouton = form.querySelector('.principal');
  bouton.disabled = true; msg.textContent = '';
  try {
    if (c) await enregistrer(c, texte); else await publierInterpretation(cle, texte);
    brouillons.delete(cle);
    await charger(zone);
    const m = zone.querySelector('[data-int-form] .form-msg');
    if (m) { m.style.color = 'var(--discret)'; m.textContent = c ? 'Modification enregistrée.' : 'Interprétation publiée.'; }
  } catch (e) { msg.textContent = messageErreur(e); bouton.disabled = false; }
}

// Modifier la sienne : l'ancienne version va dans l'historique, dans le même lot.
async function enregistrer(c, texte) {
  const { db, F } = await firebase();
  const lot = F.writeBatch(db);
  lot.set(F.doc(db, `interpretations/${c.id}/versions/${c.nbVersions}`), { texte: c.texte, le: c.modifieLe ?? c.creeLe });
  lot.update(F.doc(db, `interpretations/${c.id}`), { texte, modifieLe: F.serverTimestamp(), nbVersions: c.nbVersions + 1 });
  await avecDelai(lot.commit());
  avertir(c.cle);
}

// ---------- Textes de toutes les interprétations (recherche en lettres latines) ----------
// Map « s:v » → [{ uid, texte }] ; masquées exclues. Chargée une fois par session, relue après une publication.
let textesTous = null;
document.addEventListener('interpretation-publiee', () => { textesTous = null; });
export function textesInterpretations() {
  if (!textesTous) {
    textesTous = (async () => {
      const { db, F } = await firebase();
      const snap = await avecDelai(F.getDocsFromServer(F.collection(db, 'interpretations')));
      const carte = new Map();
      for (const d of snap.docs) {
        const c = d.data();
        if (c.masque || !c.texte) continue;
        if (!carte.has(c.cle)) carte.set(c.cle, []);
        carte.get(c.cle).push({ uid: c.auteurUid, texte: c.texte });
      }
      return carte;
    })().catch((e) => { textesTous = null; throw e; });
  }
  return textesTous;
}

async function historique(c) {
  const { db, F } = await firebase();
  const snap = await avecDelai(F.getDocs(F.collection(db, `interpretations/${c.id}/versions`)));
  const anciennes = snap.docs.map((d) => ({ n: Number(d.id), ...d.data() })).sort((a, b) => b.n - a.n);
  const actuelle = { n: c.nbVersions, texte: c.masque ? c.textePrive ?? '' : c.texte, le: c.modifieLe ?? c.creeLe };
  ouvrirFenetre(`<h2>Historique de l'interprétation</h2>
    <p class="aide">${echapper(c.auteurNom)} · verset ${echapper(c.cle)}</p>
    ${[actuelle, ...anciennes].map((v, i) => `<div class="version${i === 0 ? ' actuelle' : ''}">
      <small>Version ${v.n} · ${dateCourte(v.le)}${i === 0 ? ' · affichée' : ''}</small>${enrichir(v.texte, lienRequete)}</div>`).join('')}
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Fermer</button></div>`);
}

async function masquer(c) {
  const { db, F } = await firebase();
  const lot = F.writeBatch(db);
  lot.set(F.doc(db, `interpretations/${c.id}/prive/texte`), { texte: c.texte });
  lot.update(F.doc(db, `interpretations/${c.id}`), { texte: '', masque: { par: session.utilisateur.uid, parNom: session.nom, le: F.serverTimestamp() } });
  await avecDelai(lot.commit());
}

async function demasquer(c) {
  const { db, F } = await firebase();
  const lot = F.writeBatch(db);
  lot.delete(F.doc(db, `interpretations/${c.id}/prive/texte`));
  lot.update(F.doc(db, `interpretations/${c.id}`), { texte: c.textePrive, masque: null });
  await avecDelai(lot.commit());
}

function confirmerSuppression(c) {
  ouvrirFenetre(`<h2>Supprimer définitivement ?</h2>
    <p>L'interprétation de <b>${echapper(c.auteurNom)}</b> sur ${echapper(c.cle)}, son historique et ses signalements seront effacés.
      Cette action ne peut pas être annulée.</p>
    <p class="aide">Pour la retirer de façon réversible, utilisez plutôt « Masquer ».</p>
    <p class="form-msg" role="alert"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button>
      <button type="button" class="btn danger-plein" data-int-confirmer="supprimer" data-id="${c.id}">Supprimer</button></div>`);
}

async function supprimer(id) {
  const { db, F } = await firebase();
  const lot = F.writeBatch(db);
  for (const sous of ['versions', 'signalements', 'prive']) {
    const snap = await F.getDocs(F.collection(db, `interpretations/${id}/${sous}`));
    snap.docs.forEach((d) => lot.delete(d.ref));
  }
  lot.delete(F.doc(db, `interpretations/${id}`));
  await avecDelai(lot.commit());
}

function formulaireSignalement(c) {
  ouvrirFenetre(`<h2>Signaler cette interprétation</h2>
    <p>Le signalement va aux modérateurs, qui décident de la masquer ou non. L'auteur n'est pas prévenu.</p>
    <form data-int-signal="${c.id}">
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
    lot.set(F.doc(db, `interpretations/${form.dataset.intSignal}/signalements/${session.utilisateur.uid}`),
      { motif: form.motif.value.trim(), le: F.serverTimestamp() });
    await ajouterLimite(lot, db, F, session);
    await avecDelai(lot.commit());
    ouvrirFenetre('<h2>Merci</h2><p>Le signalement a été transmis aux modérateurs.</p><div class="fenetre-bas"><button type="button" class="btn" data-fermer>Fermer</button></div>');
  } catch (e) {
    msg.textContent = e?.code === 'permission-denied' ? 'Vous avez déjà signalé cette interprétation.' : messageErreur(e);
  }
}

let zoneActive = null;

// Menus des sections remis à jour (options de l'en-tête chargées ou changées).
export function majChoixInterpretations() {
  document.querySelectorAll('[data-int-choix]').forEach((x) => remplirChoix(x, listes.get(x.closest('.interp').dataset.intCle)));
}

// Sections ouvertes redessinées (changement de source dans l'en-tête, connexion…).
export function redessinerInterpretations() {
  document.querySelectorAll('.interp[data-int-cle]').forEach((z) => {
    const liste = listes.get(z.dataset.intCle);
    if (liste) dessiner(z, liste); else charger(z);
  });
}

export function initInterpretations(contenu) {
  surveiller(contenu);
  new MutationObserver(() => surveiller(contenu)).observe(contenu, { childList: true, subtree: true });

  document.addEventListener('click', async (e) => {
    const b = e.target.closest('.bouton-int');
    if (b) { basculer(b); return; }
    const nom = e.target.closest('[data-int-prendre]');
    if (nom) { sources.choisir(nom.dataset.intPrendre); return; }
    const conf = e.target.closest('[data-int-confirmer]');
    if (conf) {
      conf.disabled = true;
      try { await supprimer(conf.dataset.id); fermerFenetre(); if (zoneActive) { nombres.delete(zoneActive.dataset.intCle); avertir(zoneActive.dataset.intCle); await charger(zoneActive); } }
      catch (err) { conf.closest('dialog').querySelector('.form-msg').textContent = messageErreur(err); conf.disabled = false; }
      return;
    }
    const a = e.target.closest('[data-int-act]');
    if (!a) return;
    const zone = a.closest('.interp');
    const c = trouver(zone, a.dataset.id);
    if (!c) return;
    zoneActive = zone;
    try {
      switch (a.dataset.intAct) {
        case 'historique': return await historique(c);
        case 'signaler': return formulaireSignalement(c);
        case 'supprimer': return confirmerSuppression(c);
        case 'masquer': a.disabled = true; await masquer(c); avertir(c.cle); return await charger(zone);
        case 'demasquer': a.disabled = true; await demasquer(c); avertir(c.cle); return await charger(zone);
      }
    } catch (err) { a.disabled = false; ouvrirFenetre(`<h2>Action impossible</h2><p>${echapper(messageErreur(err))}</p><div class="fenetre-bas"><button type="button" class="btn" data-fermer>Fermer</button></div>`); }
  });

  document.addEventListener('submit', (e) => {
    const f = e.target;
    if (f.matches('[data-int-form]')) { e.preventDefault(); publier(f); }
    else if (f.matches('[data-int-signal]')) { e.preventDefault(); signaler(f); }
  });

  // Menu d'une section : même choix que celui de l'en-tête (toutes les sections ouvertes suivent).
  document.addEventListener('change', (e) => { if (e.target.matches('[data-int-choix]')) sources.choisir(e.target.value); });

  document.addEventListener('input', (e) => {
    const form = e.target.closest('[data-int-form]');
    if (!form || e.target.name !== 'texte') return;
    const zone = form.closest('.interp');
    const c = form.dataset.id ? trouver(zone, form.dataset.id) : null;
    const texte = e.target.value;
    if (c && texte === c.texte) brouillons.delete(zone.dataset.intCle); else brouillons.set(zone.dataset.intCle, texte);
    form.querySelector('[data-compteur]').textContent = texte.length;
    if (c) {
      const b = form.querySelector('.principal');
      b.disabled = !texte.trim() || texte.trim() === c.texte;
      b.title = b.disabled ? 'Changez d\'abord le texte' : '';
    }
  });

  surChangement(() => document.querySelectorAll('.interp[data-int-cle]').forEach(charger));
}
