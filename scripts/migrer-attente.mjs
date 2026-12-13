#!/usr/bin/env node
// Contributions des membres (maquette docs/maquettes/contributions-membres.html, validée le 13 déc. 2026) : un fil du
// forum publié porte désormais « attente » (true tant qu'un modérateur n'a pas accepté le fil d'un membre). Les
// visiteurs ne lisent que les fils où attente == false (règles Firestore) : ce script marque les fils publiés avant ce
// chantier comme acceptés, pour qu'ils restent visibles des visiteurs. À lancer juste après la mise en ligne.
//
//   npm run migrer:attente                            émulateurs : montre ce qui serait fait
//   npm run migrer:attente -- --ecrire                émulateurs : le fait
//   npm run migrer:attente -- --projet essai --ecrire
//   npm run migrer:attente -- --projet prod --ecrire  (confirmation demandée)
//   Relançable sans risque : un fil qui porte déjà « attente » n'est pas touché.
//
// Pour un vrai projet : clé de compte de service HORS du dépôt (set GOOGLE_APPLICATION_CREDENTIALS=C:\…\cle.json).
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';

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
    const ok = (await rl.question('Production : marquer les fils publiés comme acceptés (attente: false) ? (oui/non) ')).trim().toLowerCase() === 'oui';
    rl.close();
    if (!ok) arreter('Annulé.');
  }
}
const db = getFirestore(app);

let vus = 0; let changes = 0;
for (const d of (await db.collection('notes').where('publie', '==', true).get()).docs) {
  vus++;
  if (d.data().attente !== undefined) continue;
  changes++;
  console.log(`${d.id} « ${d.data().titre} » : accepté (attente: false)`);
  if (ecrire) await d.ref.update({ attente: false }); // modifieLe inchangé : ce n'est pas une modification du fil
}
console.log(`${vus} fil(s) publié(s), ${changes} à marquer${ecrire ? ' : fait.' : ' (rien écrit : ajoutez --ecrire).'}`);
process.exit(0);
