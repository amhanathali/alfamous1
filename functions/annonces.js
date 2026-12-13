// Annonces aux membres dans Contact et décisions de modération (maquette docs/maquettes/contributions-membres.html,
// validée le 13 déc. 2026) : déclencheurs Firestore sur notes, articles et biblio. Logique dans annonces-outils.js.
// Les messages d'annonce sont des messages de Contact (collection messages, a = 1, signés « Alfamous », champ annonce) :
// un seul document pour tous les membres, « non lu » comme les autres ; effacés après 60 jours (menageAnnonces).
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { defineSecret } from 'firebase-functions/params';
import { logger } from 'firebase-functions';
import { evenement, decision, contenuAnnonce, idAnnonce, messageAnnonce, jourMontreal, phraseDecision } from './annonces-outils.js';
import { notifier } from './notifs.js';

const VAPID = defineSecret('VAPID'); // notifier() envoie aussi aux appareils
const db = () => getFirestore();
const REGION = 'northamerica-northeast1';
const GARDE_JOURS = 60;
const options = (document) => ({ document, region: REGION, secrets: [VAPID], retry: false, maxInstances: 2 });

async function effacerAnnonces(source) {
  const snap = await db().collection('messages').where('annonce.source', '==', source).get();
  await Promise.all(snap.docs.map((d) => d.ref.delete()));
}

async function annoncer(type, id, avant, apres) {
  const ev = evenement(type, avant, apres);
  if (ev === 'retire') { await effacerAnnonces(`${type}/${id}`); return; }
  if (!ev) return;
  const c = contenuAnnonce(type, id, apres, ev);
  const maintenant = FieldValue.serverTimestamp();
  const col = db().collection('messages');
  if (ev === 'nouveau') {
    await col.doc(idAnnonce(type, id, 'nouveau')).set(messageAnnonce({ type, id, genre: 'nouveau', c, maintenant }));
    return;
  }
  // Modification : pas le jour même de l'ajout ; ensuite un message par jour, mis à jour et remis en « non lu ».
  const jour = jourMontreal();
  const nouveau = (await col.doc(idAnnonce(type, id, 'nouveau')).get()).data();
  if (nouveau && jourMontreal(nouveau.creeLe) === jour) return;
  const ref = col.doc(idAnnonce(type, id, 'modifie', jour));
  await db().runTransaction(async (t) => {
    const ancien = (await t.get(ref)).data() || null;
    t.set(ref, messageAnnonce({ type, id, genre: 'modifie', c, ancien, maintenant }));
  });
}

async function prevenirAuteur(type, id, avant, apres) {
  const dec = decision(type, avant, apres);
  if (!dec) return;
  const auteur = type === 'biblio' ? apres.proposeParUid : apres.auteurUid;
  const qui = type === 'biblio'
    ? { deUid: null, deNom: apres.valideParNom || 'Un modérateur' }
    : dec === 'accepte' ? { deUid: apres.validation?.par, deNom: apres.validation?.parNom } : { deUid: apres.refus?.par, deNom: apres.refus?.parNom };
  const c = contenuAnnonce(type, id, apres, 'nouveau');
  const motif = type === 'biblio' ? apres.motifRefus : apres.refus?.motif;
  // Refusé : le contenu est redevenu privé ; le lien mène à l'endroit où son auteur le reprend.
  const lien = dec === 'accepte' ? c.lien : type === 'notes' ? `#/note/${id}` : type === 'articles' ? '#/articles' : `#/biblio/${id}`;
  await notifier(auteur, {
    type: 'moderation', deUid: qui.deUid || null, deNom: qui.deNom || 'Un modérateur', ou: phraseDecision(c, dec, motif),
    extrait: '', lien, source: `${type}/${id}`,
  });
}

const declencheur = (type) => onDocumentWritten(options(`${type}/{id}`), async (e) => {
  const avant = e.data?.before?.exists ? e.data.before.data() : null;
  const apres = e.data?.after?.exists ? e.data.after.data() : null;
  try {
    await annoncer(type, e.params.id, avant, apres);
    await prevenirAuteur(type, e.params.id, avant, apres);
  } catch (err) { logger.error(`annonces (${type})`, err); }
});
export const annonceNote = declencheur('notes');
export const annonceArticle = declencheur('articles');
export const annonceBiblio = declencheur('biblio');

// Ménage : annonces de plus de 60 jours (la liste de Contact charge tous les messages lisibles).
export const menageAnnonces = onSchedule({ schedule: 'every day 04:15', timeZone: 'America/Toronto', region: REGION }, async () => {
  const limite = Timestamp.fromMillis(Date.now() - GARDE_JOURS * 24 * 3600e3);
  const snap = await db().collection('messages').where('auteurNom', '==', 'Alfamous').where('activiteLe', '<', limite).limit(400).get();
  await Promise.all(snap.docs.filter((d) => d.data().annonce).map((d) => d.ref.delete()));
});
