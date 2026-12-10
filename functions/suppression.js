// Suppression de son compte par un membre (Cloud Function supprimerCompte, 10 déc. 2026).
// Décision de l'auteur : les contenus publiés restent, signés « Ancien membre » ; tout ce qui est privé est effacé
// (docs/DROITS.md). Aucun index : les collections concernées sont petites, celles sans index utile sont lues en entier.
// Relançable : le compte lui-même n'est effacé qu'à la fin ; une panne en chemin se reprend en recommençant.
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { ErreurMembres } from './membres-outils.js';
import { NOM_ANCIEN } from './noms-outils.js';

export const DELAI_CONNEXION_MIN = 10;

// Demande valable : compte connecté, mot de passe confirmé depuis peu (date lue dans le jeton), pas un admin (il doit
// toujours rester un admin : un autre admin lui retire d'abord ce niveau).
export function verifierSuppression(auth, maintenantMs = Date.now()) {
  if (!auth) throw new ErreurMembres('unauthenticated', 'Connectez-vous.');
  if (auth.token?.niveau === 3) throw new ErreurMembres('failed-precondition', 'Un compte admin ne se supprime pas lui-même : un autre admin doit d\'abord changer son niveau.');
  const age = maintenantMs / 1000 - (auth.token?.auth_time || 0);
  if (age > DELAI_CONNEXION_MIN * 60) throw new ErreurMembres('failed-precondition', 'Confirmez votre mot de passe, puis recommencez.');
  return auth.uid;
}

// Champs à réécrire pour qu'un document ne porte plus le nom du compte (null = rien à changer).
// Couples [uid, nom] : auteur, personne qui a masqué, effacé, proposé ou enregistré une version.
export function sansNom(d, uid) {
  const maj = {};
  for (const [u, n] of [['auteurUid', 'auteurNom'], ['parUid', 'parNom'], ['proposeParUid', 'proposeParNom']]) {
    if (d[u] === uid && d[n] !== NOM_ANCIEN && n in d) maj[n] = NOM_ANCIEN;
  }
  for (const champ of ['masque', 'efface']) {
    if (d[champ]?.par === uid && d[champ].parNom !== NOM_ANCIEN) maj[`${champ}.parNom`] = NOM_ANCIEN;
  }
  return Object.keys(maj).length ? maj : null;
}

// Contenu jamais publié : il part avec le compte. type : nom de la collection.
export function estPrive(collection, d) {
  if (collection === 'notes') return d.publie !== true;
  if (collection === 'articles') return d.statut === 'brouillon';
  if (collection === 'biblio') return d.statut === 'proposee' || d.statut === 'refusee';
  return false;
}

export async function supprimerDonnees(uid, nom) {
  const db = getFirestore();
  const compartiment = () => getStorage().bucket();
  const ecrits = db.bulkWriter();
  const taches = [];
  const ajouter = (p) => { p.catch(() => {}); taches.push(p); }; // l'échec est relu plus bas (Promise.all)
  const renommer = (doc) => { const maj = sansNom(doc.data(), uid); if (maj) ajouter(ecrits.update(doc.ref, maj)); };

  // Contenus : effacés s'ils n'ont jamais été publiés, sinon signés « Ancien membre ».
  for (const collection of ['commentaires', 'interpretations', 'notes', 'articles', 'temoignages', 'messages', 'audios', 'biblio', 'profils']) {
    for (const doc of (await db.collection(collection).get()).docs) {
      const d = doc.data();
      const sien = (d.auteurUid ?? d.proposeParUid) === uid;
      if (sien && estPrive(collection, d)) {
        if (collection === 'notes') await compartiment().deleteFiles({ prefix: `notes/${uid}/${doc.id}/` });
        if (collection === 'articles') await compartiment().deleteFiles({ prefix: `articles/${doc.id}/` });
        await db.recursiveDelete(doc.ref);
        continue;
      }
      renommer(doc);
      if (sien && (collection === 'notes' || collection === 'articles')) await db.recursiveDelete(doc.ref.collection('atelier'));
      if (collection === 'biblio' && nom && d.valideParNom === nom) ajouter(ecrits.update(doc.ref, { valideParNom: NOM_ANCIEN }));
      // Auteur réel d'un témoignage ou d'un message anonyme : plus aucun lien avec le compte.
      if (collection === 'temoignages') {
        const prive = doc.ref.collection('prive').doc('auteur');
        if ((await prive.get()).data()?.auteurUid === uid) ajouter(ecrits.set(prive, { auteurUid: null, auteurNom: NOM_ANCIEN }));
      }
      if (collection === 'messages') ajouter(ecrits.delete(doc.ref.collection('auteurMessage').doc(uid)));
      if (collection === 'articles') for (const v of (await doc.ref.collection('versions').where('parUid', '==', uid).get()).docs) renommer(v);
    }
  }
  for (const groupe of ['reponses', 'reponsesMessage']) (await db.collectionGroup(groupe).get()).docs.forEach(renommer);
  // Notifications reçues par d'autres : elles nomment la personne.
  for (const doc of (await db.collectionGroup('recues').get()).docs) if (doc.data().deUid === uid) ajouter(ecrits.delete(doc.ref));
  // Journal des niveaux (admins) : ni nom ni courriel.
  for (const doc of (await db.collection('journalNiveaux').get()).docs) {
    const d = doc.data();
    const maj = { ...(d.parUid === uid ? { parNom: NOM_ANCIEN } : {}), ...(d.cibleUid === uid ? { cibleNom: NOM_ANCIEN, cibleCourriel: '' } : {}) };
    if (Object.keys(maj).length) ajouter(ecrits.update(doc.ref, maj));
  }
  const interprete = db.doc(`interpretes/${uid}`);
  if ((await interprete.get()).exists) ajouter(ecrits.update(interprete, { nom: NOM_ANCIEN }));
  for (const doc of (await db.collection('brouillonsMessages').where('auteurUid', '==', uid).get()).docs) ajouter(ecrits.delete(doc.ref));
  ajouter(ecrits.delete(db.doc(`compteurs/profil-${uid}`)));

  await ecrits.close();
  await Promise.all(taches); // un échec d'écriture arrête tout : le compte n'est pas effacé

  // Données personnelles, sous-collections comprises.
  for (const c of ['recitationsPerso', 'notifications', 'reglagesNotifs', 'limites', 'limitesNotifs', 'historiques', 'avancements', 'lus', 'nomsHistorique', 'nomsMembres', 'profils']) {
    await db.recursiveDelete(db.doc(`${c}/${uid}`));
  }
}

export async function supprimerCompteDe(auth) {
  const uid = verifierSuppression(auth);
  await supprimerDonnees(uid, auth.token.nom || '');
  await getAuth().deleteUser(uid);
  return { ok: true };
}
