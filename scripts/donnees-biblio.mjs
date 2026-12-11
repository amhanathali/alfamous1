#!/usr/bin/env node
// Données de la Biblio demandées par l'auteur le 11 déc. 2026 :
//   1. fiche publiée « Récitations du Coran, verset par verset (EveryAyah) », proposée et publiée au nom d'Amha Nathali ;
//   1 bis. fiche publiée « Traductions du Coran (Tanzil) », de même ;
//   2. articles de la famille « Identité amazighe & kabyle » d'Amha Nathali : signés Amghar Azemni (et rattachés à son compte).
// Peut être relancé sans risque : ce qui est déjà fait est laissé tel quel.
//   npm run donnees:biblio -- --projet essai            montre ce qui serait fait
//   npm run donnees:biblio -- --projet essai --ecrire   le fait (prod : taper PROD)
// Clé de service HORS du dépôt : GOOGLE_APPLICATION_CREDENTIALS. Sans --projet : émulateurs.
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { verifierRessource } from '../src/js/biblio-outils.js';

const ANCIEN = 'Amha Nathali';
const NOUVEAU = 'Amghar Azemni';
const FICHE = {
  url: 'https://everyayah.com/recitations_ayat.html', titre: 'Récitations du Coran, verset par verset (EveryAyah)', type: 'audio', langue: 'ar', auteurs: 'EveryAyah', annee: '',
  resume: `Liste de récitations du Coran enregistrées verset par verset, par de nombreux récitateurs et à plusieurs qualités de son. En face de chaque récitateur, le lien « (ZIP) » télécharge la récitation complète en un seul fichier, 000_versebyverse.zip. Celle de Muhammad Ayyoub, en 128 kbps, pèse environ 1,9 Go : préférez le Wi-Fi ; les versions 64 ou 32 kbps sont plus légères. Chaque verset y est un fichier mp3 nommé par la sourate et le verset : 003014.mp3 est le verset 3:14. Limite : le site n'affiche pas de licence.`,
  utilite: 'Pour écouter le Coran dans Alfamous avec la récitation de votre choix : téléchargez le zip, puis ouvrez Tafsir › Mes données › Ma récitation et touchez « Choisir le zip… ».',
  liens: [],
};

const TANZIL = {
  url: 'https://tanzil.net/trans/', titre: 'Traductions du Coran (Tanzil)', type: 'site', langue: 'autre', auteurs: 'Tanzil Project', annee: '',
  resume: `Le projet Tanzil publie un texte arabe du Coran vérifié et plus de cent traductions, dans une quarantaine de langues, chacune en un seul fichier à télécharger (texte, XML ou SQL) : une ligne par verset, avec le numéro de la sourate et celui du verset. Alfamous en propose une sélection dans son menu de l'en-tête. Conditions du site : usage non commercial seulement, et un lien vers cette page au-delà de trois traductions. Limite : Tanzil ne garantit l'exactitude d'aucune traduction.`,
  utilite: 'Pour lire un verset dans la traduction de votre choix : ouvrez Tafsir › Mes données › Mes traductions et cochez-en trois au plus ; elles apparaissent dans le menu de l\'en-tête.',
  liens: [],
};

const args = process.argv.slice(2);
const alias = args.includes('--projet') ? args[args.indexOf('--projet') + 1] : null;
const ecrire = args.includes('--ecrire');
const arreter = (m) => { console.error(m); process.exit(1); };
let app;
if (!alias) {
  process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8085';
  app = initializeApp({ projectId: 'demo-alfamous1' });
} else {
  const projectId = JSON.parse(readFileSync(new URL('../.firebaserc', import.meta.url))).projects[alias];
  if (!projectId || alias === 'default') arreter(`Projet inconnu : ${alias} (essai ou prod).`);
  if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) arreter('Indiquez la clé de service (GOOGLE_APPLICATION_CREDENTIALS).');
  app = initializeApp({ credential: applicationDefault(), projectId });
  console.log(`Cible : ${projectId}.`);
}
const db = getFirestore(app);
const compte = async (nom) => {
  const s = await db.collection('nomsMembres').where('nom', '==', nom).get();
  if (s.size > 1) arreter(`Plusieurs comptes nommés ${nom}.`);
  return s.docs[0]?.id ?? null;
};

const uidAncien = await compte(ANCIEN);
const uidNouveau = await compte(NOUVEAU);
if (!uidAncien) arreter(`Aucun compte ${ANCIEN}.`);
if (!uidNouveau) console.log(`Aucun compte ${NOUVEAU} ici : seule la signature change.`);
const err = verifierRessource(FICHE) || verifierRessource(TANZIL);
if (err) arreter(err);
const refFiche = db.doc('biblio/recitations-everyayah');
const fiche = await refFiche.get();
const refTanzil = db.doc('biblio/traductions-tanzil');
const tanzil = await refTanzil.get();
const articles = (await db.collection('articles').where('famille', '==', 'identite').get()).docs.filter((d) => d.get('auteurNom') === ANCIEN);
console.log(`Fiche EveryAyah : ${fiche.exists ? 'déjà là' : 'à ajouter'}. Fiche Tanzil : ${tanzil.exists ? 'déjà là' : 'à ajouter'}. Articles à signer ${NOUVEAU} : ${articles.length}.`);
articles.forEach((d) => console.log(`  - [${d.get('statut')}] ${d.get('titre')}`));
if (!ecrire) process.exit(0);
if (alias === 'prod') {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const r = await rl.question('PRODUCTION. Tapez PROD : ');
  rl.close();
  if (r.trim() !== 'PROD') arreter('Annulé.');
}
const lot = db.batch();
const ts = FieldValue.serverTimestamp();
for (const [ref, doc, donnees] of [[refFiche, fiche, FICHE], [refTanzil, tanzil, TANZIL]]) {
  if (doc.exists) continue;
  lot.create(ref, {
    ...donnees, gratuit: true, statut: 'publiee', motifRefus: '', proposeParUid: uidAncien, proposeParNom: ANCIEN,
    valideParNom: ANCIEN, valideLe: ts, creeLe: ts, modifieLe: null, nbVersions: 1,
  });
}
articles.forEach((d) => lot.update(d.ref, { auteurNom: NOUVEAU, ...(uidNouveau ? { auteurUid: uidNouveau } : {}) }));
await lot.commit();
console.log('Fait.');
