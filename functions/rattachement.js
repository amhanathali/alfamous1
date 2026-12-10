// Compte supprimé puis recréé (10 déc. 2026, accord de l'auteur) : en reprenant son nom réservé (même courriel vérifié,
// changerNom), le membre retrouve ses contenus publiés : ils passent de l'ancien compte au nouveau, signature inchangée.
// Relançable : chaque contenu déplacé ne porte plus l'ancien identifiant.
import { getFirestore } from 'firebase-admin/firestore';

// Interprétation que le membre avait déjà et qu'il a réécrite avec son nouveau compte : la nouvelle reste affichée,
// l'ancien texte entre dans son historique (versions/{n}). Fonction pure : { version, nbVersions }.
export function versionAncienne(ancienne, nouvelle) {
  return { n: nouvelle.nbVersions, version: { texte: ancienne.texte, le: ancienne.modifieLe ?? ancienne.creeLe }, nbVersions: nouvelle.nbVersions + 1 };
}

export async function rattacher(ancien, uid, nom) {
  if (!ancien || ancien === uid) return;
  const db = getFirestore();
  const ecrits = db.bulkWriter();
  const taches = [];
  const ajouter = (p) => { p.catch(() => {}); taches.push(p); };
  const siens = async (col, id, champ = 'auteurUid') => (await db.collection(col).where(champ, '==', id).get()).docs;
  const fusionner = async (doc, cible) => {
    const v = versionAncienne(doc.data(), cible.data());
    const lot = db.batch();
    lot.set(cible.ref.collection('versions').doc(String(v.n)), v.version);
    lot.update(cible.ref, { nbVersions: v.nbVersions });
    lot.delete(doc.ref);
    await lot.commit();
    await db.recursiveDelete(doc.ref);
  };

  // Versets : l'identifiant du document porte celui du compte (« 2-255_<uid> »).
  const versets = await siens('interpretations', ancien);
  for (const doc of versets) {
    const d = doc.data();
    const ref = db.doc(`interpretations/${d.cle.replace(':', '-')}_${uid}`);
    const la = await ref.get();
    if (la.exists) { if (!d.masque) await fusionner(doc, la); continue; } // masquée : elle reste où elle est
    const lot = db.batch();
    lot.set(ref, { ...d, auteurUid: uid });
    for (const sous of await doc.ref.listCollections()) {
      for (const s of (await sous.get()).docs) { lot.set(ref.collection(sous.id).doc(s.id), s.data()); lot.delete(s.ref); }
    }
    lot.delete(doc.ref);
    await lot.commit();
  }
  // Lexique : une interprétation par membre et par entrée.
  const nouvelles = new Map((await siens('commentaires', uid)).filter((d) => d.data().type === 'lexique').map((d) => [d.data().cle, d]));
  for (const doc of await siens('commentaires', ancien)) {
    const d = doc.data();
    const la = d.type === 'lexique' ? nouvelles.get(d.cle) : null;
    if (la && !d.masque) await fusionner(doc, la);
    else if (!la) ajouter(ecrits.update(doc.ref, { auteurUid: uid }));
  }
  for (const col of ['notes', 'articles', 'temoignages', 'messages', 'audios']) {
    for (const doc of await siens(col, ancien)) {
      ajouter(ecrits.update(doc.ref, { auteurUid: uid }));
      if (col === 'temoignages') ajouter(ecrits.set(doc.ref.collection('prive').doc('auteur'), { auteurUid: uid, auteurNom: nom }));
    }
  }
  for (const doc of await siens('biblio', ancien, 'proposeParUid')) ajouter(ecrits.update(doc.ref, { proposeParUid: uid }));
  for (const groupe of ['reponses', 'reponsesMessage']) {
    for (const doc of (await db.collectionGroup(groupe).get()).docs) if (doc.data().auteurUid === ancien) ajouter(ecrits.update(doc.ref, { auteurUid: uid }));
  }
  // Menu des interprètes.
  const interprete = await db.doc(`interpretes/${ancien}`).get();
  if (interprete.exists) {
    const d = interprete.data();
    if (!(await db.doc(`interpretes/${uid}`).get()).exists) ajouter(ecrits.set(db.doc(`interpretes/${uid}`), { ...d, nom, dernier: d.dernier.replace(ancien, uid) }));
    ajouter(ecrits.delete(interprete.ref));
  }
  await ecrits.close();
  await Promise.all(taches);
}
