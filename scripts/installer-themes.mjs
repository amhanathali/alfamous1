#!/usr/bin/env node
// Carte des thèmes, lot 1 : installe la carte de départ (scripts/lib/carte-themes-v1.txt) dans carteThemes/carte.
//
//   npm run installer:themes                            émulateurs : montre ce qui serait fait
//   npm run installer:themes -- --ecrire                émulateurs : le fait
//   npm run installer:themes -- --projet essai --ecrire
//   npm run installer:themes -- --projet prod --ecrire  (confirmation demandée)
//   Relançable sans risque : une sourate déjà corrigée par l'auteur est montrée, jamais écrasée ; seul ce qui manque est ajouté.
//
// Pour un vrai projet : clé de compte de service HORS du dépôt (set GOOGLE_APPLICATION_CREDENTIALS=C:\…\cle.json).
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { planInstaller } from './lib/carte-themes-plan.mjs';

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
    const ok = (await rl.question('Production : installer la carte des thèmes de départ ? (oui/non) ')).trim().toLowerCase() === 'oui';
    rl.close();
    if (!ok) arreter('Annulé.');
  }
}
const db = getFirestore(app);
const depart = readFileSync(new URL('./lib/carte-themes-v1.txt', import.meta.url), 'utf8');
const sourates = JSON.parse(readFileSync(new URL('../donnees/sourates.json', import.meta.url)));
const versetsParSourate = Object.fromEntries(sourates.map((x) => [String(x.n), x.versets]));

const ref = db.collection('carteThemes').doc('carte');
const snap = await ref.get();
const actuelle = snap.exists ? snap.data() : null;
const plan = planInstaller(depart, actuelle, versetsParSourate);
if (plan.erreurs.length) { console.error(plan.erreurs.join('\n')); arreter('La carte de départ est fautive : rien n\'est écrit.'); }

if (plan.action === 'creer') {
  console.log(`À installer : ${plan.ajouts.grands} grands thèmes, ${plan.ajouts.themes} thèmes, ${plan.ajouts.sourates} sourates (lues en entier : 2, 11 et 36 ; les autres : début de chaque verset).`);
  if (ecrire) {
    const lot = db.batch(); const ts = FieldValue.serverTimestamp();
    lot.set(ref, { ...plan.carte, version: 1, majLe: ts, majPar: 'script' });
    lot.set(ref.collection('journal').doc('1'), { genre: 'installation', cible: 'carte de départ', avant: {}, apres: { sourates: plan.carte.sourates }, raison: 'Carte de départ proposée par claude.ai (27 déc. 2026)', par: 'script', le: ts });
    await lot.commit();
    console.log('Fait : version 1.');
  } else console.log('(rien écrit : ajoutez --ecrire)');
} else {
  for (const s of plan.gardees) console.log(`Sourate ${s} : LAISSÉE TELLE QUELLE (déjà corrigée : « ${actuelle.sourates[s]} »).`);
  if (plan.action === 'a-jour') console.log(`Déjà à jour (version ${actuelle.version}).`);
  else {
    const a = plan.ajouts;
    console.log(`À ajouter : ${Object.keys(a.grands).length} grands thèmes, ${Object.keys(a.themes).length} thèmes, ${Object.keys(a.sourates).length} sourates.`);
    if (ecrire) {
      const version = actuelle.version + 1; const ts = FieldValue.serverTimestamp(); const lot = db.batch();
      lot.update(ref, {
        grands: { ...actuelle.grands, ...a.grands }, themes: { ...actuelle.themes, ...a.themes }, sourates: { ...actuelle.sourates, ...a.sourates },
        relu: { ...actuelle.relu, ...a.relu }, version, majLe: ts, majPar: 'script',
      });
      lot.set(ref.collection('journal').doc(String(version)), { genre: 'installation', cible: 'ajouts de la carte de départ', avant: {}, apres: { sourates: a.sourates }, raison: 'Ajout de ce qui manquait', par: 'script', le: ts });
      await lot.commit();
      console.log(`Fait : version ${version}.`);
    } else console.log('(rien écrit : ajoutez --ecrire)');
  }
}
process.exit(0);
