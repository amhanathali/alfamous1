#!/usr/bin/env node
// Ménage de Storage (lot F de l'audit, constat S4) : montre, ou efface, les dossiers de fichiers sans document
// (notes, Biblio, livres de travail, articles) dont le fichier le plus récent a plus de 3 jours. La fonction
// menageFichiers fait la même chose chaque nuit ; ce script sert à contrôler avant, ou à faire le ménage à la main.
//
//   npm run menage:stockage -- --projet essai             montre ce qui serait effacé (rien n'est touché)
//   npm run menage:stockage -- --projet prod --effacer    efface (confirmation demandée)
//
// Clé de compte de service HORS du dépôt (set GOOGLE_APPLICATION_CREDENTIALS=C:\…\cle.json).
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { menageStockage } from '../functions/menage-stockage.js';

const args = process.argv.slice(2);
const iProjet = args.indexOf('--projet');
const alias = iProjet >= 0 ? args[iProjet + 1] : null;
const effacer = args.includes('--effacer');
const arreter = (m) => { console.error(m); process.exit(1); };

const projectId = JSON.parse(readFileSync(new URL('../.firebaserc', import.meta.url))).projects[alias];
if (!projectId) arreter('Indiquez --projet essai ou --projet prod.');
if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) arreter('Indiquez la clé de service : set GOOGLE_APPLICATION_CREDENTIALS=C:\\chemin\\hors\\depot\\cle.json');
const config = JSON.parse(readFileSync(new URL(`../src/config/firebase-${alias === 'prod' ? 'atelier' : 'essai'}.json`, import.meta.url)));
initializeApp({ credential: applicationDefault(), projectId, storageBucket: config.storageBucket });
console.log(`Cible : ${projectId} (${config.storageBucket}).`);
if (effacer && alias === 'prod') {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const ok = (await rl.question('Production : effacer les dossiers orphelins ? (oui/non) ')).trim().toLowerCase() === 'oui';
  rl.close();
  if (!ok) arreter('Annulé.');
}
const orphelins = await menageStockage({ effacer, bucket: getStorage().bucket(), db: getFirestore() });
for (const o of orphelins) console.log(`  ${o.prefixe} (${o.fichiers} fichier${o.fichiers > 1 ? 's' : ''})`);
console.log(`${orphelins.length} dossier(s) orphelin(s)${effacer ? ' effacé(s)' : ' (rien effacé : ajoutez --effacer)'}.`);
