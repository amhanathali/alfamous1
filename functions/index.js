// Cloud Functions d'Alfamous1 : gestion des niveaux des membres par l'onglet « Membres » (admins seulement).
// Région des données : northamerica-northeast1 (Montréal). Maquette : docs/maquettes/membres.html.
//   membres       → liste des inscrits (nom, courriel, vérifié, dates, niveau, nombres de contributions) + journal
//   changerNiveau → pose la revendication « niveau » d'un compte et l'inscrit au journal (journalNiveaux)
// Noms affichés (maquette docs/maquettes/mon-compte.html, validée le 29 nov. 2026) :
//   nomLibre      → le nom est-il libre ? (formulaire d'inscription, avant la création du compte)
//   changerNom    → choisit (inscription) ou change (Mon compte) son nom : unique, un changement tous les 30 jours ;
//                   pose la revendication « nom » (signature lue par les règles), nomsMembres, nomsHistorique
//                   et le nom du profil public profils/{uid} (« Qui suis-je », lisible par tous).
// Le niveau de l'appelant est lu dans son jeton : seul un admin (niveau 3, courriel vérifié) est servi.
// La collection journalNiveaux reste fermée aux clients (firestore.rules) : seules ces fonctions la lisent et l'écrivent.
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { setGlobalOptions } from 'firebase-functions/v2';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { ErreurMembres, verifierAdmin, verifierModerateur, validerBlocage, blocageAutorise, validerChangement, niveauDe, revendications, resumeMembre } from './membres-outils.js';
import { validerNom, cleNom, peutReprendre, verifierChangement, revendicationsNom, journalDesNoms, profilInitial } from './noms-outils.js';
import { rattacher } from './rattachement.js';
import { supprimerCompteDe } from './suppression.js';
import { menageStockage } from './menage-stockage.js';
import { ESPACE_DEFAUT, DOSSIERS_MEMBRE, uidDeChemin, espaceValide, octetsDeGio } from './quota-outils.js';
import { getStorage } from 'firebase-admin/storage';
import { onObjectFinalized, onObjectDeleted } from 'firebase-functions/v2/storage';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { logger } from 'firebase-functions';
import { lirePage } from './apercu-lien.js';
import { apercuDeHtml, validerUrl, limiter, hoteYoutube, idVideo, apercuDeApiYoutube } from './apercu-lien-outils.js';
import { defineSecret } from 'firebase-functions/params';

// Clé de l'API YouTube Data (secret Firebase, restreinte à cette API) : la page YouTube vue d'un serveur n'a pas la description (LOGIN_REQUIRED).
const CLE_YOUTUBE = defineSecret('YOUTUBE_API_KEY');
import { validerDemande, comptable, recherchePubliable, SEUIL_RECHERCHE_PALMARES } from './clics-outils.js';
import * as IA from './atelier-ia-outils.js';
import { gererVideo } from './atelier-video.js';

initializeApp();
setGlobalOptions({ region: 'northamerica-northeast1', maxInstances: 2 });

// Erreurs « métier » → erreurs lisibles côté navigateur (message en français).
const enveloppe = (f) => async (req) => {
  try { return await f(req); } catch (e) {
    if (e instanceof ErreurMembres || e instanceof IA.ErreurIA) throw new HttpsError(e.code, e.message);
    throw e;
  }
};

const compter = (q) => q.count().get().then((s) => s.data().count).catch(() => null);

export const membres = onCall(enveloppe(async (req) => {
  verifierAdmin(req.auth);
  const auth = getAuth();
  const db = getFirestore();
  const comptes = [];
  let page;
  do {
    page = await auth.listUsers(1000, page?.pageToken);
    comptes.push(...page.users);
  } while (page.pageToken);

  const liste = await Promise.all(comptes.map(async (u) => {
    const [commentaires, definitions, fils, reponses] = await Promise.all([
      compter(db.collection('interpretations').where('auteurUid', '==', u.uid)), // interprétations de versets
      compter(db.collection('commentaires').where('auteurUid', '==', u.uid).where('type', '==', 'lexique')),
      compter(db.collection('notes').where('auteurUid', '==', u.uid).where('publie', '==', true)),
      compter(db.collectionGroup('reponses').where('auteurUid', '==', u.uid)),
    ]);
    return resumeMembre(u, { commentaires, definitions, fils, reponses });
  }));
  liste.sort((a, b) => (b.creeLe || 0) - (a.creeLe || 0)); // plus récents en premier

  // Espace disque de chaque membre (quota-outils.js) : utilisé, plafond (défaut si l'admin n'en a pas réglé).
  const espaces = new Map((await db.collection('stockage').get()).docs.map((d) => [d.id, d.data()]));
  for (const m of liste) {
    const e = espaces.get(m.uid) || {};
    m.espace = { utilise: e.utilise ?? 0, max: e.max ?? ESPACE_DEFAUT, parDefaut: e.max == null };
  }

  // Noms précédents de chaque membre (nomsHistorique, fermé aux pages sauf pour soi et les admins).
  const ms = (t) => t?.toMillis?.() ?? null;
  const historiques = (await db.collection('nomsHistorique').get()).docs.map((d) => {
    const h = d.data();
    return { uid: d.id, nom: h.nom, anciens: (h.anciens || []).map((a) => ({ nom: a.nom, jusqua: ms(a.jusqua) })) };
  });
  const parUid = new Map(historiques.map((h) => [h.uid, h.anciens]));
  for (const m of liste) m.anciens = [...(parUid.get(m.uid) || [])].sort((a, b) => (b.jusqua || 0) - (a.jusqua || 0));

  const journal = (await db.collection('journalNiveaux').orderBy('le', 'desc').limit(50).get()).docs.map((d) => {
    const j = d.data();
    return { le: j.le?.toMillis?.() ?? null, parNom: j.parNom, cibleNom: j.cibleNom, avant: j.avant, apres: j.apres, permission: j.permission || null };
  });
  return { membres: liste, journal, journalNoms: journalDesNoms(historiques) };
}));

// Espace disque par membre (quota-outils.js) : le total est recalculé à chaque ajout ou suppression d'un fichier.
const tenirEspace = async (chemin) => {
  const uid = uidDeChemin(chemin);
  if (!uid) return;
  const bucket = getStorage().bucket();
  let utilise = 0;
  for (const dossier of DOSSIERS_MEMBRE) {
    const [liste] = await bucket.getFiles({ prefix: `${dossier}/${uid}/`, autoPaginate: true });
    for (const f of liste) utilise += Number(f.metadata?.size) || 0;
  }
  await getFirestore().doc(`stockage/${uid}`).set({ utilise, misAJourLe: FieldValue.serverTimestamp() }, { merge: true });
};
// Un déclencheur Storage doit être dans la région du bucket : ceux d'essai et de production sont en US-EAST1
// (les autres fonctions restent à Montréal, northamerica-northeast1).
const REGION_BUCKET = 'us-east1';
export const stockageMembreAjout = onObjectFinalized({ region: REGION_BUCKET }, (ev) => tenirEspace(ev.data.name));
export const stockageMembreSuppression = onObjectDeleted({ region: REGION_BUCKET }, (ev) => tenirEspace(ev.data.name));

// Admin seulement : plafond d'espace d'un membre, en Gio (0 à 50).
export const fixerEspace = onCall(enveloppe(async (req) => {
  verifierAdmin(req.auth);
  const { uid, gio } = req.data || {};
  if (typeof uid !== 'string' || !uid) throw new ErreurMembres('invalid-argument', 'Membre inconnu.');
  const octets = octetsDeGio(gio);
  if (!Number.isFinite(octets) || !espaceValide(octets)) throw new ErreurMembres('invalid-argument', 'Espace : entre 0 et 50 Gio.');
  await getAuth().getUser(uid).catch(() => { throw new ErreurMembres('not-found', 'Compte introuvable.'); });
  await getFirestore().doc(`stockage/${uid}`).set({ max: octets, misAJourLe: FieldValue.serverTimestamp() }, { merge: true });
  return { max: octets };
}));

export const changerNiveau = onCall(enveloppe(async (req) => {
  const appelant = verifierAdmin(req.auth);
  const { uid, niveau } = validerChangement(req.data, appelant.uid);
  const auth = getAuth();
  const compte = await auth.getUser(uid).catch(() => { throw new ErreurMembres('not-found', 'Compte introuvable.'); });
  if (!compte.emailVerified) {
    throw new ErreurMembres('failed-precondition', 'Courriel non vérifié : le niveau sera modifiable après la vérification.');
  }
  const avant = niveauDe(compte);
  if (avant === niveau) return { avant, apres: niveau, inchange: true };
  await auth.setCustomUserClaims(uid, revendications(compte.customClaims, niveau));
  // Bloqué : ses sessions sont fermées ; à la reconnexion, son jeton porte le niveau 0.
  if (niveau === 0) await auth.revokeRefreshTokens(uid);
  await getFirestore().collection('journalNiveaux').add({
    le: FieldValue.serverTimestamp(),
    parUid: appelant.uid, parNom: appelant.token.name || appelant.token.email || '',
    cibleUid: uid, cibleNom: compte.displayName || compte.email || '', cibleCourriel: compte.email || '',
    avant, apres: niveau,
  });
  return { avant, apres: niveau };
}));

// Blocage par un modérateur (ou un admin) : lecture seule, contenus gardés ; réversible. « etat » dit si le compte est bloqué.
export const moderationMembre = onCall(enveloppe(async (req) => {
  const appelant = verifierModerateur(req.auth);
  const { uid, action } = validerBlocage(req.data, appelant.uid);
  const auth = getAuth();
  const compte = await auth.getUser(uid).catch(() => { throw new ErreurMembres('not-found', 'Compte introuvable.'); });
  const niveau = niveauDe(compte);
  const bloque = compte.emailVerified === true && compte.customClaims?.niveau === 0;
  if (action === 'etat') return { bloque, protege: niveau >= 2 };
  if (!blocageAutorise(appelant.token.niveau, niveau, bloque)) {
    throw new ErreurMembres('permission-denied', 'Un modérateur ne peut pas bloquer un modérateur ou un admin.');
  }
  const cible = action === 'bloquer' ? 0 : 1;
  if (action === 'bloquer' && bloque) return { bloque: true, inchange: true };
  if (action === 'debloquer' && !bloque) return { bloque: false, inchange: true };
  await auth.setCustomUserClaims(uid, revendications(compte.customClaims, cible));
  if (cible === 0) await auth.revokeRefreshTokens(uid);
  await getFirestore().collection('journalNiveaux').add({
    le: FieldValue.serverTimestamp(),
    parUid: appelant.uid, parNom: appelant.token.name || appelant.token.email || '',
    cibleUid: uid, cibleNom: compte.displayName || compte.email || '', cibleCourriel: compte.email || '',
    avant: niveau, apres: cible,
  });
  return { bloque: cible === 0 };
}));

// ---------- Noms affichés ----------
// Un autre compte porte-t-il déjà ce nom, ou l'a-t-il porté (même clé) ? Les anciens noms restent réservés à leur
// titulaire : personne ne peut se faire passer pour l'auteur des contenus signés de l'ancien nom. De même pour le nom
// d'un compte supprimé (suppression.js), sauf pour son titulaire (même courriel, vérifié).
const refReserve = (cle) => getFirestore().doc(`nomsReserves/${encodeURIComponent(cle)}`);
async function nomPris(lecteur, cle, uid, compte = null) {
  const noms = getFirestore().collection('nomsMembres');
  const [actuels, anciens, reserve] = await Promise.all([
    lecteur.get(noms.where('cle', '==', cle).limit(5)),
    lecteur.get(noms.where('anciennes', 'array-contains', cle).limit(5)),
    lecteur.get(refReserve(cle)),
  ]);
  if (reserve.exists && !peutReprendre(reserve.data(), { courriel: compte?.email, verifie: compte?.emailVerified })) return 'reserve';
  return [...actuels.docs, ...anciens.docs].some((d) => d.id !== uid);
}

export const nomLibre = onCall(enveloppe(async (req) => {
  const nom = validerNom(req.data?.nom);
  const compte = { email: req.auth?.token?.email, emailVerified: req.auth?.token?.email_verified };
  const pris = await nomPris({ get: (q) => q.get() }, cleNom(nom), req.auth?.uid || '', compte);
  return { nom, libre: !pris, reserve: pris === 'reserve' };
}));

// Nom d'un compte supprimé, repris par son titulaire : ses contenus passent au nouveau compte, puis la réservation est levée.
async function retrouver(cle, uid, nom) {
  const reserve = (await refReserve(cle).get()).data();
  if (!reserve) return false;
  await rattacher(reserve.uid, uid, nom);
  await refReserve(cle).delete();
  return true;
}

export const changerNom = onCall({ timeoutSeconds: 300, memory: '512MiB' }, enveloppe(async (req) => {
  if (!req.auth) throw new ErreurMembres('unauthenticated', 'Connectez-vous.');
  const uid = req.auth.uid;
  const nom = validerNom(req.data?.nom);
  const cle = cleNom(nom);
  const auth = getAuth();
  const compte = await auth.getUser(uid);
  if (compte.emailVerified && compte.customClaims?.niveau === 0) throw new ErreurMembres('permission-denied', 'Compte bloqué.');
  const actuel = compte.customClaims?.nom || '';
  // Reprise interrompue en chemin : redemander le même nom la termine.
  if (nom === actuel && !(await nomPris({ get: (q) => q.get() }, cle, uid, compte)) && await retrouver(cle, uid, nom)) return { nom, avant: actuel, retrouves: true };
  const db = getFirestore();
  const refHisto = db.doc(`nomsHistorique/${uid}`);
  const refProfil = db.doc(`profils/${uid}`);
  await db.runTransaction(async (tx) => {
    const pris = await nomPris(tx, cle, uid, compte);
    if (pris === 'reserve') throw new ErreurMembres('already-exists', 'Ce nom est celui d\'un compte supprimé. S\'il était le vôtre : avec le même courriel, vérifié, vous pourrez le reprendre.');
    if (pris) throw new ErreurMembres('already-exists', 'Ce nom est déjà utilisé par un autre membre : choisissez-en un autre.');
    const h = (await tx.get(refHisto)).data() || {};
    const profilExiste = (await tx.get(refProfil)).exists;
    verifierChangement({ actuel, nouveau: nom, depuisMs: h.depuis?.toMillis?.() ?? null });
    const maintenant = Timestamp.now();
    const anciennes = [...new Set([...(h.anciens || []).map((x) => cleNom(x.nom)), ...(actuel ? [cleNom(actuel)] : [])])].filter((k) => k !== cle);
    tx.set(db.doc(`nomsMembres/${uid}`), { nom, cle, anciennes });
    tx.set(refHisto, actuel
      ? { nom, depuis: maintenant, anciens: [...(h.anciens || []), { nom: actuel, jusqua: maintenant }] }
      : { nom, depuis: h.depuis || null, anciens: h.anciens || [] });
    // Profil public : le nom suit la signature ; la présentation (écrite par le membre) est gardée.
    tx.set(refProfil, profilExiste ? { nom, cle } : profilInitial({ nom, cle, inscritMs: Date.parse(compte.metadata.creationTime) }), { merge: true });
  });
  await auth.setCustomUserClaims(uid, revendicationsNom(compte.customClaims, nom));
  await auth.updateUser(uid, { displayName: nom });
  return { nom, avant: actuel, retrouves: await retrouver(cle, uid, nom) };
}));

// ---------- Suppression de son compte (suppression.js, 10 déc. 2026) ----------
export const supprimerCompte = onCall({ timeoutSeconds: 300, memory: '512MiB' }, enveloppe((req) => supprimerCompteDe(req.auth, req.data)));

// ---------- Aperçu d'un lien web (18 déc. 2026, functions/apercu-lien-outils.js) ----------
// Membre vérifié : lit une page https et renvoie titre, résumé, auteur, année, langue et type pour préremplir « Partager une
// ressource ». 20 lectures par heure et par membre ; adresses privées, redirections et taille contrôlées (apercu-lien.js).
export const apercuLien = onCall({ timeoutSeconds: 20, memory: '256MiB', secrets: [CLE_YOUTUBE] }, enveloppe(async (req) => {
  if (!req.auth) throw new ErreurMembres('unauthenticated', 'Connectez-vous.');
  if (req.auth.token?.email_verified !== true) throw new ErreurMembres('permission-denied', 'Vérifiez votre courriel.');
  const url = validerUrl(req.data?.url);
  const db = getFirestore();
  const ref = db.doc(`limitesApercu/${req.auth.uid}`);
  await db.runTransaction(async (tr) => {
    const s = await tr.get(ref);
    const r = limiter(s.exists ? s.data() : null, Date.now());
    if (!r.ok) throw new ErreurMembres('resource-exhausted', 'Trop de lectures de pages : réessayez dans une heure.');
    tr.set(ref, r.etat);
  });
  const { html, url: finale } = await lirePage(url.href);
  const hote = new URL(finale).hostname;
  const apercu = apercuDeHtml(html, hote);
  if (hoteYoutube(hote)) {
    // Journal de diagnostic (aucune donnée de membre) : que reçoit le serveur de YouTube ?
    logger.info('apercuLien YouTube', { octets: html.length, videoDetails: html.includes('"videoDetails"'), occurrences: html.split('"videoDetails"').length - 1, shortDescription: html.includes('"shortDescription"'), etat: (html.match(/"playabilityStatus":\{"status":"(\w+)"/) || [])[1] || '', consentement: /consent\.youtube|CONSENT/.test(html.slice(0, 5000)), description: !!apercu.resume, finale: new URL(finale).host + new URL(finale).pathname, debut: html.slice(0, 160).replace(/\s+/g, ' ') });
    const id = idVideo(url.href);
    if (id && CLE_YOUTUBE.value()) {
      try {
        const r = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${id}&key=${CLE_YOUTUBE.value()}`, { signal: AbortSignal.timeout(6000) });
        const api = r.ok ? apercuDeApiYoutube(await r.json()) : null;
        logger.info('apercuLien API YouTube', { statut: r.status, trouve: !!api, description: !!api?.resume });
        if (api) return { ...apercu, ...Object.fromEntries(Object.entries(api).filter(([, v]) => v)) };
      } catch (e) { logger.warn('apercuLien API YouTube', { erreur: String(e.message || e).slice(0, 120) }); }
    }
    if (!apercu.resume || !apercu.titre || /^YouTube$/i.test(apercu.titre)) {
      // Repli : l'interface oEmbed de YouTube donne au moins le titre et la chaîne (jamais la description).
      try {
        const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url.href)}`, { signal: AbortSignal.timeout(6000) });
        if (r.ok) { const o = await r.json(); if (o.title) apercu.titre = String(o.title).slice(0, 200); if (o.author_name && !apercu.auteurs) apercu.auteurs = String(o.author_name).slice(0, 200); apercu.type = apercu.type || 'video'; }
      } catch { /* sans repli : on garde ce que la page a donné */ }
    }
  }
  return apercu;
}));

// ---------- Journal des clics (chantier 3, functions/clics-outils.js) ----------
// Ouvert à tous, visiteurs anonymes compris (décision de l'auteur). Compte les clés demandées (contenus publics
// seulement ; l'auteur compte aussi, décision de l'auteur) puis renvoie les totaux des clés comptées et lues.
// Les compteurs restent fermés au navigateur (firestore.rules) : seul ce serveur les écrit et les lit.
export const clics = onCall(enveloppe(async (req) => {
  const { compter, lire } = validerDemande(req.data);
  const db = getFirestore();
  const SOURCE = { article: 'articles', fil: 'notes', profil: 'profils', temoignage: 'temoignages', biblio: 'biblio', commentaire: 'commentaires' };
  // Contenu à vérifier (article, fil, profil, témoignage, ressource, commentaire) : lu avant de compter.
  const aVerifier = compter.filter((k) => SOURCE[k.type]);
  const sources = aVerifier.length
    ? await db.getAll(...aVerifier.map((k) => db.doc(`${SOURCE[k.type]}/${k.cle.slice(k.type.length + 1)}`))) : [];
  const docs = new Map(aVerifier.map((k, i) => [k.cle, sources[i].exists ? sources[i].data() : undefined]));
  // Entrée du lexique : existe si au moins une interprétation porte cette clé (pas de collection à part).
  for (const k of compter.filter((x) => x.type === 'lexique')) {
    const s = await db.collection('commentaires').where('type', '==', 'lexique').where('cle', '==', k.cle.slice(8)).limit(1).get();
    docs.set(k.cle, s.empty ? undefined : { existe: true });
  }
  const retenues = compter.filter((k) => comptable(k.type, docs.get(k.cle)));
  if (retenues.length) {
    const lot = db.batch();
    for (const k of retenues) {
      lot.set(db.doc(`compteurs/${k.id}`), { type: k.type, cle: k.cle, n: FieldValue.increment(1), maj: FieldValue.serverTimestamp() }, { merge: true });
    }
    await lot.commit();
  }
  const toutes = [...compter, ...lire];
  const lus = toutes.length ? await db.getAll(...toutes.map((k) => db.doc(`compteurs/${k.id}`))) : [];
  const comptes = {};
  toutes.forEach((k, i) => { comptes[k.cle] = lus[i].exists ? lus[i].get('n') || 0 : 0; });
  return { comptes, comptees: retenues.map((k) => k.cle) };
}));

// Palmarès « Les plus consultés » (page Statistiques) : 10 versets, recherches, entrées du lexique, articles, fils du forum,
// témoignages et ressources de la Biblio (10 par type, 11 déc. 2026). Les recherches ne sont montrées qu'à partir de SEUIL_RECHERCHE_PALMARES sessions et sans adresse ni numéro ;
// un article retiré ou un fil dépublié ou masqué n'apparaît pas.
export const palmares = onCall(enveloppe(async () => {
  const db = getFirestore();
  const haut = (type, n) => db.collection('compteurs').where('type', '==', type).orderBy('n', 'desc').limit(n).get()
    .then((s) => s.docs.map((d) => d.data()));
  const [versets, recherches, articles, fils, lexique, temoignages, biblio, iqra] = await Promise.all([haut('verset', 10), haut('recherche', 30), haut('article', 20), haut('fil', 20), haut('lexique', 15), haut('temoignage', 20), haut('biblio', 100), haut('iqra', 4)]);
  const titres = async (liste, collection, garder, titre, max = 10) => {
    if (!liste.length) return [];
    const snaps = await db.getAll(...liste.map((x) => db.doc(`${collection}/${x.cle.split(':')[1]}`)));
    return liste.map((x, i) => ({ x, d: snaps[i].exists ? snaps[i].data() : null }))
      .filter(({ d }) => d && garder(d)).slice(0, max)
      .map(({ x, d }) => ({ cle: x.cle, n: x.n, titre: titre(d), adresse: d.slug || x.cle.split(':')[1], ...(collection === 'biblio' ? { type: d.type } : {}) }));
  };
  return {
    versets: versets.map((x) => ({ cle: x.cle, n: x.n })),
    iqra: iqra.map((x) => ({ cle: x.cle, n: x.n })),
    recherches: recherches.filter((x) => x.n >= SEUIL_RECHERCHE_PALMARES && recherchePubliable(x.cle.slice(10)))
      .slice(0, 10).map((x) => ({ cle: x.cle, n: x.n })),
    articles: await titres(articles, 'articles', (d) => d.statut === 'publie', (d) => d.titre || 'Sans titre'),
    fils: await titres(fils, 'notes', (d) => d.publie === true && !d.masque, (d) => d.titre || 'Sans titre'),
    temoignages: await titres(temoignages, 'temoignages', (d) => !d.masque, (d) => d.titre || 'Sans titre'),
    biblio: (await titres(biblio, 'biblio', (d) => d.statut === 'publiee', (d) => d.titre || 'Sans titre', 100))
      .filter((x, i, l) => l.slice(0, i).filter((y) => y.type === x.type).length < 10),
    // Entrées du lexique : seulement celles qui ont encore au moins une interprétation.
    lexique: (await Promise.all(lexique.map(async (x) => {
      const s = await db.collection('commentaires').where('type', '==', 'lexique').where('cle', '==', x.cle.slice(8)).limit(1).get();
      return s.empty ? null : { cle: x.cle, n: x.n };
    }))).filter(Boolean).slice(0, 10),
  };
}));

// Notifications : mentions, réponses, commentaires (maquette docs/maquettes/notifications.html, 8 déc. 2026).
export {
  notifCommentaire, notifInterpretation, notifFil, notifReponseFil, notifMessage, notifReponseMessage,
  notifTemoignage, notifArticle, notifProfil, menageNotifs,
} from './notifs.js';
// Contributions des membres : annonces « Alfamous » dans Contact, décisions de modération (13 déc. 2026).
export { annonceNote, annonceArticle, annonceBiblio, menageAnnonces } from './annonces.js';
// Fiche automatique de chaque article publié dans la bibliothèque (biblio-articles.js).
export { ficheArticle } from './biblio-articles.js';

// Annuaire résumé des noms (annuaire.js).
export { annuaireProfils } from './annuaire.js';

// Ménage de Storage (lot F de l'audit) : chaque nuit, dossiers de fichiers sans document (menage-stockage.js).
export const menageFichiers = onSchedule({ schedule: 'every day 04:45', timeZone: 'America/Toronto', timeoutSeconds: 540, memory: '512MiB' }, async () => {
  const effaces = await menageStockage();
  if (effaces.length) logger.info('menageFichiers', effaces);
});


// ---------- Atelier de posts : « Traiter automatiquement » (23 déc. 2026, functions/atelier-ia-outils.js) ----------
// Admin seulement pour l'instant (atelierIA/config : ouvertMembres). Le texte de l'auteur est envoyé à l'API Claude d'Anthropic avec
// la clé du secret ANTHROPIC_API_KEY (jamais dans Git ni dans le navigateur) ; la réponse est un SCRIPT (texte), rien n'est publié.
// Compteur et plafond mensuel : atelierIA/usage-AAAA-MM (+ membres/{uid}). Collection fermée aux clients (aucune règle).
// Aucun appel n'est répété tout seul : un échec n'est jamais facturé deux fois. Le texte des membres n'est jamais journalisé.
const CLE_ANTHROPIC = defineSecret('ANTHROPIC_API_KEY');
export const traiterTexte = onCall({ timeoutSeconds: 120, memory: '256MiB', secrets: [CLE_ANTHROPIC] }, enveloppe(async (req) => {
  if (!req.auth) throw new ErreurMembres('unauthenticated', 'Connectez-vous.');
  if (req.auth.token?.email_verified !== true) throw new ErreurMembres('permission-denied', 'Vérifie ton courriel.');
  const uid = req.auth.uid;
  const niveau = Number.isInteger(req.auth.token?.niveau) ? req.auth.token.niveau : 1;
  const db = getFirestore();
  const cfgDoc = await db.doc('atelierIA/config').get();
  const cfg = IA.configDe(cfgDoc.exists ? cfgDoc.data() : null);
  const maintenant = Date.now();
  const refMois = db.doc(`atelierIA/usage-${IA.moisDe(maintenant)}`);
  const refMembre = refMois.collection('membres').doc(uid);

  if (req.data?.mode === 'etat') {
    const [m, mb] = await Promise.all([refMois.get(), refMembre.get()]);
    const utilise = Number(m.data()?.cout) || 0;
    return { actif: cfg.actif, ouvert: niveau >= 3 || cfg.ouvertMembres, utilise: Math.round(utilise * 1000) / 1000, plafond: cfg.plafondUsd,
      restants: niveau >= 3 ? null : Math.max(0, cfg.quotaMembre - (mb.data()?.appels || 0)), modele: cfg.modele, prixEntree: cfg.prixEntree, prixSortie: cfg.prixSortie };
  }

  const d = IA.validerDemande(req.data);
  const { systeme, utilisateur } = IA.messages(d);
  const reserve = IA.coutReserve(systeme, utilisateur, cfg);
  await db.runTransaction(async (tr) => {
    const [m, mb] = await Promise.all([tr.get(refMois), tr.get(refMembre)]);
    const v = IA.autoriser({ cfg, niveau, mois: m.data(), membre: mb.data(), maintenant, reserve });
    if (!v.ok) throw new IA.ErreurIA(v.code, v.message);
    tr.set(refMois, { reserve: FieldValue.increment(reserve) }, { merge: true });
    tr.set(refMembre, { enCours: maintenant }, { merge: true });
  });

  let reussi = null;
  try {
    const cle = CLE_ANTHROPIC.value();
    if (!cle) throw new IA.ErreurIA('failed-precondition', 'Le service n’est pas encore configuré. Utilise « Copier la demande pour Claude » (gratuit).');
    let rep;
    try {
      rep = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': cle, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model: cfg.modele, max_tokens: IA.MAX_SORTIE, system: systeme, messages: [{ role: 'user', content: utilisateur }] }),
        signal: AbortSignal.timeout(100000),
      });
    } catch (e) { throw new IA.ErreurIA('unavailable', 'Le service ne répond pas. Réessaie dans une minute, ou utilise « Copier la demande pour Claude » (gratuit).'); }
    if (!rep.ok) { logger.warn('traiterTexte', { statut: rep.status }); throw IA.erreurDeStatut(rep.status); }
    const json = await rep.json();
    const usage = { entree: Number(json.usage?.input_tokens) || 0, sortie: Number(json.usage?.output_tokens) || 0 };
    const cout = IA.coutDe(usage, cfg);
    reussi = { cout, usage };
    const script = IA.nettoyerScript(json);
    logger.info('traiterTexte', { niveau, ...usage, cout, pages: d.nbPages });
    return { script, usage, cout: Math.round(cout * 10000) / 10000, modele: cfg.modele };
  } finally {
    // Libère la réserve et verse le coût réel (même si la réponse a été refusée après coup : l'appel a eu lieu).
    await db.runTransaction(async (tr) => {
      tr.set(refMois, { reserve: FieldValue.increment(-reserve), ...(reussi ? { cout: FieldValue.increment(reussi.cout), appels: FieldValue.increment(1) } : {}) }, { merge: true });
      tr.set(refMembre, { enCours: 0, ...(reussi ? { cout: FieldValue.increment(reussi.cout), appels: FieldValue.increment(1) } : {}) }, { merge: true });
    }).catch((e) => logger.error('traiterTexte : compteur non mis à jour', { erreur: String(e.message || e).slice(0, 120) }));
  }
}));


// ---------- Atelier de posts : format « Vidéo » avec HeyGen (23 déc. 2026, functions/atelier-video.js) ----------
// Admin seulement. Clé dans le secret HEYGEN_API_KEY (jamais dans Git ni dans le navigateur). Mode simulé par défaut
// (atelierVideo/config › simule) : aucun appel à HeyGen. Compteur et plafond mensuel : atelierVideo/usage-AAAA-MM (collection
// fermée aux clients). Les vidéos en préparation sont lisibles par leur auteur admin : ateliers/{uid}/videos/{id} (écriture serveur seule).
const CLE_HEYGEN = defineSecret('HEYGEN_API_KEY');
export const atelierVideo = onCall({ timeoutSeconds: 300, memory: '512MiB', secrets: [CLE_HEYGEN] },
  enveloppe((req) => gererVideo(req, { cle: CLE_HEYGEN.value(), db: getFirestore(), bucket: getStorage().bucket() })));
