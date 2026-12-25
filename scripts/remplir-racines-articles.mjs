#!/usr/bin/env node
// Pose les racines validées par l'auteur sur les articles (champ « racines » SEULEMENT : aucun autre champ n'est touché).
// Liste : scripts/lib/racines-articles-liste.mjs. Les articles sont retrouvés par leur titre (casse, emojis, ponctuation ignorés).
//
//   npm run remplir:racines -- --projet prod            ESSAI À BLANC : montre titre, racines et articles trouvés ; sauvegarde les valeurs actuelles ; n'écrit rien
//   npm run remplir:racines -- --projet prod --ecrire   écrit (confirmation « oui » demandée en production)
//   Sans --projet : émulateurs. Relançable sans risque (un article déjà à jour n'est pas réécrit).
//
// Les valeurs actuelles de « racines » sont toujours sauvegardées avant tout, dans %USERPROFILE%\sauvegardes\ (hors dépôt).
// Pour un vrai projet : clé de compte de service HORS du dépôt (set GOOGLE_APPLICATION_CREDENTIALS=C:\…\cle.json).
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { lireListe } from './lib/racines-articles-liste.mjs';
import { planRacines } from './lib/racines-articles-outils.mjs';

const args = process.argv.slice(2);
const iProjet = args.indexOf('--projet');
const alias = iProjet >= 0 ? args[iProjet + 1] : null;
const ecrire = args.includes('--ecrire');
const arreter = (m) => { console.error(m); process.exit(1); };

let app; let projectId = 'demo-alfamous1';
if (!alias) {
  process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8085';
  app = initializeApp({ projectId });
} else {
  projectId = JSON.parse(readFileSync(new URL('../.firebaserc', import.meta.url))).projects[alias];
  if (!projectId) arreter(`Projet inconnu : ${alias} (essai ou prod).`);
  if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) arreter('Indiquez la clé de service : set GOOGLE_APPLICATION_CREDENTIALS=C:\\chemin\\hors\\depot\\cle.json');
  app = initializeApp({ credential: applicationDefault(), projectId });
}
console.log(`Cible : ${projectId}${ecrire ? ' (ÉCRITURE)' : ' (essai à blanc : rien n\'est écrit)'}.`);
const db = getFirestore(app);

const racinesDuCoran = new Set(Object.keys(JSON.parse(readFileSync(new URL('../donnees/racines.json', import.meta.url), 'utf8'))));
const articles = (await db.collection('articles').get()).docs.map((d) => ({ id: d.id, titre: d.data().titre || '', statut: d.data().statut || '', racines: Array.isArray(d.data().racines) ? d.data().racines : [] }));
const plan = planRacines(lireListe(), articles, racinesDuCoran);

// Sauvegarde des valeurs actuelles de TOUS les articles trouvés (et de ceux qui ont déjà des racines), avant toute écriture.
const dossier = join(homedir(), 'sauvegardes'); mkdirSync(dossier, { recursive: true });
const fichier = join(dossier, `racines-articles-${alias || 'emulateurs'}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '')}.json`);
writeFileSync(fichier, JSON.stringify({ projet: projectId, le: new Date().toISOString(), articles: articles.map((a) => ({ id: a.id, titre: a.titre, statut: a.statut, racines: a.racines })) }, null, 1));
console.log(`Valeurs actuelles sauvegardées : ${fichier} (${articles.length} articles).\n`);

for (const l of plan.lignes) console.log(`${l.etat.padEnd(10)} ${l.id || '-'}\t${l.statut || '-'}\t${l.titre.slice(0, 70)}\t→ ${l.racines.join(' ')}${l.avant.length ? `   (avant : ${l.avant.join(' ')})` : ''}${l.problemes.length ? `   ⚠ ${l.problemes.join(' ; ')}` : ''}`);
console.log(`\nListe : ${plan.total} articles. Trouvés : ${plan.trouves}. À écrire : ${plan.aEcrire.length}. Déjà à jour : ${plan.dejaAJour}. Introuvables : ${plan.introuvables.length}. Ambigus : ${plan.ambigus.length}. Racines inconnues : ${plan.inconnues.length}.`);
if (plan.remplaces) console.log(`Attention : ${plan.remplaces} article(s) ont déjà des racines différentes, qui seraient remplacées (voir « avant »).`);
if (!ecrire) { console.log('\nRien n\'a été écrit. Ajoutez --ecrire pour écrire.'); process.exit(0); }
if (plan.introuvables.length || plan.ambigus.length || plan.inconnues.length) arreter('Écriture refusée : il reste des articles introuvables, ambigus ou des racines inconnues (voir ci-dessus).');
if (alias === 'prod') {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const ok = (await rl.question(`Production : poser les racines de ${plan.aEcrire.length} articles ? (oui/non) `)).trim().toLowerCase() === 'oui';
  rl.close();
  if (!ok) arreter('Annulé.');
}
let n = 0;
for (let i = 0; i < plan.aEcrire.length; i += 400) {
  const lot = db.batch();
  for (const x of plan.aEcrire.slice(i, i + 400)) { lot.update(db.collection('articles').doc(x.id), { racines: x.racines }); n++; }
  await lot.commit();
}
console.log(`Fait : ${n} articles (champ racines seulement).`);
process.exit(0);
