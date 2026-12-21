// Annuaire résumé (lot I de l'audit, 21 déc. 2026) : resumes/annuaire { noms: { uid: nom } }, tenu à jour d'après les
// profils publics. Les suggestions « @ » (src/js/mentions.js) et les notifications lisent ce seul document au lieu de
// tous les profils. Il ne contient que des noms déjà lisibles de tous (profils/{uid}).
import { getFirestore, FieldPath, FieldValue } from 'firebase-admin/firestore';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';

export const annuaireProfils = onDocumentWritten({ document: 'profils/{uid}', region: 'northamerica-northeast1', maxInstances: 1, retry: false }, async (e) => {
  const nom = (s) => (s?.exists ? s.data().nom || '' : '');
  const apres = nom(e.data?.after);
  const db = getFirestore();
  const ref = db.doc('resumes/annuaire');
  await db.runTransaction(async (t) => {
    const doc = await t.get(ref);
    if (!doc.exists) { // premier passage : construit d'après tous les profils
      const tous = await t.get(db.collection('profils'));
      const noms = Object.fromEntries(tous.docs.map((d) => [d.id, d.data().nom]).filter(([, n]) => typeof n === 'string' && n));
      t.set(ref, { noms, majLe: FieldValue.serverTimestamp() });
      return;
    }
    if ((doc.data().noms?.[e.params.uid] || '') === apres) return; // présentation modifiée : rien à faire
    t.update(ref, new FieldPath('noms', e.params.uid), apres || FieldValue.delete(), 'majLe', FieldValue.serverTimestamp());
  });
});
