// Suppression de son compte par un membre (Cloud Function supprimerCompte, 10 déc. 2026).
// Décision de l'auteur (revue le 10 déc. 2026) : tout ce qui est privé est effacé (livres de travail compris) ; les contenus publiés restent, signés du
// nom du membre (docs/DROITS.md), sauf s'il choisit d'effacer aussi ses interprétations, articles, témoignages et
// enregistrements (la fenêtre lui fait d'abord exporter ses données). Forum et Contact restent dans les deux cas : d'autres
// y ont répondu. Son nom reste réservé (nomsReserves) : lui seul, avec le même courriel vérifié, peut le reprendre, et retrouve alors ses contenus
// (rattachement.js).
// Aucun index : les collections concernées sont petites, celles sans index utile sont lues en entier.
// Relançable : le compte lui-même n'est effacé qu'à la fin ; une panne en chemin se reprend en recommençant.
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { ErreurMembres } from './membres-outils.js';
import { cleNom, empreinteCourriel } from './noms-outils.js';

export const DELAI_CONNEXION_MIN = 10;

// Demande valable : compte connecté, mot de passe confirmé depuis peu (date lue dans le jeton), pas un admin (il doit
// toujours rester un admin : un autre admin lui retire d'abord ce niveau).
export function verifierSuppression(auth, maintenantMs = Date.now()) {
  if (!auth) throw new ErreurMembres('unauthenticated', 'Connecte-toi.');
  if (auth.token?.niveau === 3) throw new ErreurMembres('failed-precondition', 'Un compte admin ne se supprime pas lui-même : un autre admin doit d\'abord changer son niveau.');
  const age = maintenantMs / 1000 - (auth.token?.auth_time || 0);
  if (age > DELAI_CONNEXION_MIN * 60) throw new ErreurMembres('failed-precondition', 'Confirme ton mot de passe, puis recommence.');
  return auth.uid;
}

// Contenu jamais publié : il part avec le compte. type : nom de la collection.
export function estPrive(collection, d) {
  if (collection === 'notes') return d.publie !== true;
  if (collection === 'articles') return d.statut === 'brouillon';
  if (collection === 'biblio') return ['privee', 'proposee', 'refusee'].includes(d.statut);
  return false;
}

// Contenus publiés effacés avec le compte, si le membre l'a choisi.
export const EFFACABLES = ['interpretations', 'commentaires', 'articles', 'temoignages', 'audios', 'hypotheses'];

export async function supprimerDonnees(uid, { nom = '', courriel = '', effacer = false } = {}) {
  const db = getFirestore();
  const compartiment = () => getStorage().bucket();
  const ecrits = db.bulkWriter();
  const taches = [];
  const ajouter = (p) => { p.catch(() => {}); taches.push(p); }; // l'échec est relu plus bas (Promise.all)

  // Le nom (et les anciens) reste réservé. En premier : après une panne en chemin, il l'est déjà.
  const noms = (await db.doc(`nomsMembres/${uid}`).get()).data();
  const cles = new Set([noms?.cle || cleNom(nom), ...(noms?.anciennes || [])].filter(Boolean));
  for (const cle of cles) ajouter(ecrits.set(db.doc(`nomsReserves/${encodeURIComponent(cle)}`), { empreinte: empreinteCourriel(courriel), uid }));

  for (const collection of ['commentaires', 'interpretations', 'notes', 'articles', 'temoignages', 'messages', 'audios', 'biblio', 'profils', 'hypotheses']) {
    for (const doc of (await db.collection(collection).get()).docs) {
      const d = doc.data();
      let sien = (collection === 'hypotheses' ? d.uid : (d.auteurUid ?? d.proposeParUid)) === uid; // hypothèses (lot G) : champ « uid »
      const prive = doc.ref.collection('prive').doc('auteur'); // auteur réel d'un témoignage anonyme
      const anonyme = collection === 'temoignages' && (await prive.get()).data()?.auteurUid === uid;
      if (anonyme) sien = true;
      if (sien && (estPrive(collection, d) || (effacer && EFFACABLES.includes(collection)))) {
        if (collection === 'notes') await compartiment().deleteFiles({ prefix: `notes/${uid}/${doc.id}/` });
        if (collection === 'articles') {
          await compartiment().deleteFiles({ prefix: `articles/${doc.id}/` });
          if (d.slug) ajouter(ecrits.delete(db.doc(`slugs/${d.slug}`)));
        }
        if (collection === 'biblio') await compartiment().deleteFiles({ prefix: `biblio/${uid}/${doc.id}/` });
        if (collection === 'audios') await compartiment().deleteFiles({ prefix: `sons/${doc.id}.` });
        await db.recursiveDelete(doc.ref);
        continue;
      }
      if (sien && (collection === 'notes' || collection === 'articles')) await db.recursiveDelete(doc.ref.collection('atelier'));
      // Témoignage ou message anonyme : plus aucun lien avec le compte.
      if (anonyme) ajouter(ecrits.set(prive, { auteurUid: null, auteurNom: 'Compte supprimé' }));
      if (collection === 'messages') ajouter(ecrits.delete(doc.ref.collection('auteurMessage').doc(uid)));
    }
  }
  // Notifications reçues par d'autres : elles mènent à un profil disparu.
  for (const doc of (await db.collectionGroup('recues').get()).docs) if (doc.data().deUid === uid) ajouter(ecrits.delete(doc.ref));
  // Journal des niveaux (admins) : plus de courriel.
  for (const doc of (await db.collection('journalNiveaux').where('cibleUid', '==', uid).get()).docs) ajouter(ecrits.update(doc.ref, { cibleCourriel: '' }));
  if (effacer) ajouter(ecrits.delete(db.doc(`interpretes/${uid}`)));
  for (const doc of (await db.collection('brouillonsMessages').where('auteurUid', '==', uid).get()).docs) ajouter(ecrits.delete(doc.ref));
  ajouter(ecrits.delete(db.doc(`compteurs/profil-${uid}`)));
  // Projets de recherche, actifs et archivés : privés (oubliés jusqu'au lot A, 29 déc. 2026). Idées de projets du membre,
  // publiées comprises (1er janv. 2027) ; une copie reprise dans le fichier des idées reste.
  for (const c of ['projets', 'projetsArchives', 'ideesMembres']) for (const doc of (await db.collection(c).where('auteurUid', '==', uid).get()).docs) ajouter(ecrits.delete(doc.ref));

  await ecrits.close();
  await Promise.all(taches); // un échec d'écriture arrête tout : le compte n'est pas effacé

  // Livres de travail (privés, Biblio › Livres) : livresTravail/<uid>_1..3 avec chapitres, versions et remarques, et
  // leurs fichiers (Storage livres/<uid>/ : source Word ou PDF, images). Oubliés jusqu'au 14 déc. 2026 (audit, lot D).
  for (const n of [1, 2, 3]) await db.recursiveDelete(db.doc(`livresTravail/${uid}_${n}`));
  await compartiment().deleteFiles({ prefix: `livres/${uid}/` });

  // Données personnelles, sous-collections comprises.
  for (const c of ['recitationsPerso', 'notifications', 'reglagesNotifs', 'limites', 'limitesNotifs', 'limitesApercu', 'historiques', 'avancements', 'preferences', 'lus', 'nomsHistorique', 'nomsMembres', 'profils', 'ideesMembresQuota']) {
    await db.recursiveDelete(db.doc(`${c}/${uid}`));
  }
}

export async function supprimerCompteDe(auth, data) {
  const uid = verifierSuppression(auth);
  await supprimerDonnees(uid, { nom: auth.token.nom || '', courriel: auth.token.email || '', effacer: data?.contenus === 'effacer' });
  await getAuth().deleteUser(uid);
  return { ok: true };
}
