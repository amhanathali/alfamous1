#!/usr/bin/env node
// Atelier d'interprétation, lot 3 : installe les six consignes de départ (version 1) dans la collection « consignes ».
//
//   npm run installer:consignes                            émulateurs : montre ce qui serait fait
//   npm run installer:consignes -- --ecrire                émulateurs : le fait
//   npm run installer:consignes -- --projet essai --ecrire
//   npm run installer:consignes -- --projet prod --ecrire  (confirmation demandée)
//   Relançable sans risque : une consigne qui existe déjà n'est jamais touchée.
//
// Pour un vrai projet : clé de compte de service HORS du dépôt (set GOOGLE_APPLICATION_CREDENTIALS=C:\…\cle.json).
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { CONSIGNES_DEPART } from './lib/consignes-depart.mjs';

const args = process.argv.slice(2);
const iProjet = args.indexOf('--projet');
const alias = iProjet >= 0 ? args[iProjet + 1] : null;
const ecrire = args.includes('--ecrire');
const arreter = (m) => { console.error(m); process.exit(1); };

let app;
if (!alias) {
  process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8085';
  app = initializeApp({ projectId: 'demo-alfamous1' });
  console.log('Cible : émulateurs (demo-alfamous1).');
} else {
  const projectId = JSON.parse(readFileSync(new URL('../.firebaserc', import.meta.url))).projects[alias];
  if (!projectId) arreter(`Projet inconnu : ${alias} (essai ou prod).`);
  if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) arreter('Indiquez la clé de service : set GOOGLE_APPLICATION_CREDENTIALS=C:\\chemin\\hors\\depot\\cle.json');
  app = initializeApp({ credential: applicationDefault(), projectId });
  console.log(`Cible : ${projectId}.`);
  if (ecrire && alias === 'prod') {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const ok = (await rl.question(`Production : installer ${CONSIGNES_DEPART.length} consignes de départ ? (oui/non) `)).trim().toLowerCase() === 'oui';
    rl.close();
    if (!ok) arreter('Annulé.');
  }
}
const db = getFirestore(app);

let faites = 0; let existantes = 0;
for (const c of CONSIGNES_DEPART) {
  const ref = db.collection('consignes').doc(c.id);
  if ((await ref.get()).exists) { existantes++; console.log(`${c.id} : déjà installée, laissée telle quelle.`); continue; }
  faites++;
  console.log(`${c.id} « ${c.titre} » (${c.genre}, ordre ${c.ordre}) : à installer, ${c.texte.length} caractères.`);
  if (ecrire) {
    await ref.set({
      titre: c.titre, description: c.description, genre: c.genre, ordre: c.ordre, actif: true,
      texte: c.texte, version: 1, majLe: FieldValue.serverTimestamp(), majPar: 'script',
    });
  }
}
console.log(`${faites} à installer, ${existantes} déjà présente(s)${ecrire ? ' : fait.' : ' (rien écrit : ajoutez --ecrire).'}`);
process.exit(0);
