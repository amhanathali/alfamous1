#!/usr/bin/env node
// Fiches automatiques des articles dans la bibliothèque (19 déc. 2026) : crée la fiche biblio/art_{id} de chaque
// article déjà publié, et retire les fiches automatiques dont l'article n'est plus en ligne. Les articles publiés
// ensuite sont suivis par la fonction ficheArticle (functions/biblio-articles.js) ; ce script ne sert qu'une fois,
// juste après la mise en ligne de la fonction. Même logique que la fonction (functions/biblio-articles-outils.js).
//
//   npm run migrer:fiches-articles                            émulateurs : montre ce qui serait fait
//   npm run migrer:fiches-articles -- --ecrire                émulateurs : le fait
//   npm run migrer:fiches-articles -- --projet essai --ecrire
//   npm run migrer:fiches-articles -- --projet prod --ecrire  (confirmation demandée)
//   Relançable sans risque : une fiche déjà à jour n'est pas réécrite.
//
// Pour un vrai projet : clé de compte de service HORS du dépôt (set GOOGLE_APPLICATION_CREDENTIALS=C:\…\cle.json).
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { ficheDepuisArticle, idFicheArticle, ORIGINE_AUTO } from '../functions/biblio-articles-outils.js';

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
    const ok = (await rl.question('Production : créer les fiches automatiques des articles publiés ? (oui/non) ')).trim().toLowerCase() === 'oui';
    rl.close();
    if (!ok) arreter('Annulé.');
  }
}
const db = getFirestore(app);

const meme = (a, b) => JSON.stringify(a, (k, v) => (v?.toMillis ? v.toMillis() : v)) === JSON.stringify(b, (k, v) => (v?.toMillis ? v.toMillis() : v));
let vus = 0; let crees = 0; let maj = 0; let retires = 0;
const attendues = new Set();
for (const d of (await db.collection('articles').get()).docs) {
  const fiche = ficheDepuisArticle(d.id, d.data());
  if (!fiche) continue;
  vus++;
  const id = idFicheArticle(d.id);
  attendues.add(id);
  const ref = db.collection('biblio').doc(id);
  const actuelle = await ref.get();
  if (actuelle.exists && meme(actuelle.data(), fiche)) continue;
  if (actuelle.exists) maj++; else crees++;
  console.log(`${actuelle.exists ? 'mise à jour' : 'création'} : ${id} « ${fiche.titre} »`);
  if (ecrire) await ref.set(fiche);
}
for (const d of (await db.collection('biblio').where('origine', '==', ORIGINE_AUTO).get()).docs) {
  if (attendues.has(d.id)) continue;
  retires++;
  console.log(`retrait : ${d.id} (l'article n'est plus en ligne)`);
  if (ecrire) await d.ref.delete();
}
console.log(`${vus} article(s) en ligne : ${crees} fiche(s) à créer, ${maj} à mettre à jour, ${retires} à retirer${ecrire ? ' : fait.' : ' (rien écrit : ajoutez --ecrire).'}`);
process.exit(0);
