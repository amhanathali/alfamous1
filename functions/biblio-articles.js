// Déclencheur : chaque écriture d'un article met à jour (ou retire) sa fiche automatique dans la bibliothèque.
// Logique dans biblio-articles-outils.js. Région écrite ici : ce module est évalué avant setGlobalOptions d'index.js.
import { getFirestore } from 'firebase-admin/firestore';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { logger } from 'firebase-functions';
import { actionFiche, idFicheArticle } from './biblio-articles-outils.js';

export const ficheArticle = onDocumentWritten({ document: 'articles/{id}', region: 'northamerica-northeast1', retry: false, maxInstances: 2 }, async (e) => {
  const avant = e.data?.before?.exists ? e.data.before.data() : null;
  const apres = e.data?.after?.exists ? e.data.after.data() : null;
  try {
    const ref = getFirestore().collection('biblio').doc(idFicheArticle(e.params.id));
    const action = actionFiche(e.params.id, avant, apres);
    if (action?.ecrire) await ref.set(action.ecrire);
    else if (action?.supprimer) await ref.delete();
  } catch (err) { logger.error('fiche automatique d\'un article', err); }
});
