// « En cours chez N membres » (31 déc. 2026) : ideesProjets/compte { n: { <idée>: nombre } }, écrit ici seulement.
// Un archivage sort le document de « projets » : le nombre baisse ; une restauration le remonte. Aucun nom n'est gardé.
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { ideesAReconter, nbMembres, visibleDeTous } from './idees-outils.js';

const REGLAGES = { region: 'northamerica-northeast1', retry: false, maxInstances: 2 };

async function recompter(cibles) {
  const db = getFirestore();
  const connues = (await db.doc('ideesProjets/page').get()).data()?.idees || {};
  for (const idee of cibles) {
    const connue = Object.hasOwn(connues, idee) || visibleDeTous((await db.doc(`ideesMembres/${idee}`).get()).data());
    await db.runTransaction(async (tr) => {
      const projets = await tr.get(db.collection('projets').where('idee', '==', idee).select('auteurUid'));
      const n = connue ? nbMembres(projets.docs.map((d) => d.data())) : 0; // une idée inconnue ne compte pas
      tr.set(db.doc('ideesProjets/compte'), { n: { [idee]: n || FieldValue.delete() } }, { merge: true });
    });
  }
}

export const compteIdees = onDocumentWritten({ document: 'projets/{id}', ...REGLAGES }, async (e) => {
  const cibles = ideesAReconter(e.data?.before?.data(), e.data?.after?.data());
  if (cibles.length) await recompter(cibles);
});

// Une idée de membre publiée, retirée, masquée ou supprimée : son nombre apparaît ou disparaît.
export const compteIdeesMembres = onDocumentWritten({ document: 'ideesMembres/{id}', ...REGLAGES }, async (e) => {
  if (visibleDeTous(e.data?.before?.data()) !== visibleDeTous(e.data?.after?.data())) await recompter([e.params.id]);
});
