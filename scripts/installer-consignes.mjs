#!/usr/bin/env node
// Atelier d'interprétation, lot 3 : installe les six consignes de départ dans la collection « consignes », ou les passe à la
// version 5 (protocole strict, croisement des mots) quand elles n'ont jamais été modifiées (une consigne modifiée par l'admin n'est jamais écrasée).
//
//   npm run installer:consignes                            émulateurs : montre ce qui serait fait
//   npm run installer:consignes -- --ecrire                émulateurs : le fait
//   npm run installer:consignes -- --projet essai --ecrire
//   npm run installer:consignes -- --projet prod --ecrire  (confirmation demandée)
//   Relançable sans risque : une consigne déjà à jour est laissée telle quelle ; une consigne modifiée est montrée, jamais écrasée.
//
// Pour un vrai projet : clé de compte de service HORS du dépôt (set GOOGLE_APPLICATION_CREDENTIALS=C:\…\cle.json).
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { CONSIGNES_DEPART, RAISON_V5 } from './lib/consignes-depart.mjs';
import { CONSIGNES_V1 } from './lib/consignes-depart-v1.mjs';
import { CONSIGNES_V2 } from './lib/consignes-depart-v2.mjs';
import { CONSIGNES_V5 } from './lib/consignes-depart-v5.mjs';
import { CONSIGNES_V51 } from './lib/consignes-depart-v51.mjs';
import { CONSIGNES_V52 } from './lib/consignes-depart-v52.mjs';
import { CONSIGNES_V53 } from './lib/consignes-depart-v53.mjs';
import { CONSIGNES_V54 } from './lib/consignes-depart-v54.mjs';
import { CONSIGNES_V55 } from './lib/consignes-depart-v55.mjs';
import { CONSIGNES_V56 } from './lib/consignes-depart-v56.mjs';
import { CONSIGNES_V57 } from './lib/consignes-depart-v57.mjs';
import { CONSIGNES_5_7 } from './lib/consignes-depart-5-7.mjs';
import { CONSIGNES_V58 } from './lib/consignes-depart-v58.mjs';
import { planifier } from './lib/consignes-miseajour.mjs';
import { CONSIGNES_IA } from './lib/consignes-depart-ia.mjs';
import { CONSIGNES_V59 } from './lib/consignes-depart-v59.mjs';
import { CONSIGNES_IA_V1 } from './lib/consignes-depart-ia-v1.mjs';
import { CONSIGNES_V60 } from './lib/consignes-depart-v60.mjs';
import { comparer, nbChangements } from '../src/js/consignes-version-outils.js';

const args = process.argv.slice(2);
const iProjet = args.indexOf('--projet');
const alias = iProjet >= 0 ? args[iProjet + 1] : null;
const ecrire = args.includes('--ecrire');
// Retour en arrière : « --version 5.7 » remet les textes 5.7 là où la 5.8 est restée telle quelle.
const version = args.includes('--version') ? args[args.indexOf('--version') + 1] : null;
if (version && version !== '5.7') { console.error('Seule version à laquelle revenir : 5.7.'); process.exit(1); }
// Les consignes des autres boutons « pour mon IA » (page Consignes) : créées si absentes, jamais écrasées.
const CIBLES = version ? CONSIGNES_5_7 : [...CONSIGNES_DEPART, ...CONSIGNES_IA];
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
    const ok = (await rl.question(`Production : installer ${CIBLES.length} consignes de départ ? (oui/non) `)).trim().toLowerCase() === 'oui';
    rl.close();
    if (!ok) arreter('Annulé.');
  }
}
const db = getFirestore(app);

const compte = { creer: 0, mettre: 0, 'a-jour': 0, garder: 0 };
for (const c of CIBLES) {
  const ref = db.collection('consignes').doc(c.id);
  const snap = await ref.get();
  const existante = snap.exists ? snap.data() : null;
  // Textes déjà posés par ce script : la version 1 (créée à 1), la version 2 (créée à 1 ou passée de 1 à 2).
  const precedents = [[CONSIGNES_V1, 1], [CONSIGNES_V2, 2], [CONSIGNES_V5, 4], [CONSIGNES_V51, 6], [CONSIGNES_V52, 8], [CONSIGNES_V53, 10], [CONSIGNES_V54, 12], [CONSIGNES_V55, 14], [CONSIGNES_V56, 16], [CONSIGNES_V57, 1], [CONSIGNES_5_7, 20], [CONSIGNES_V58, 24], [CONSIGNES_V59, 40], [CONSIGNES_V60, 44], [CONSIGNES_IA_V1, 1]].map(([l, v]) => ({ texte: l.find((x) => x.id === c.id)?.texte, versionMax: v })).filter((x) => x.texte !== undefined);
  if (version) precedents.splice(0, precedents.length, ...[...CONSIGNES_DEPART, ...CONSIGNES_V58, ...CONSIGNES_V59, ...CONSIGNES_V60].filter((x) => x.id === c.id).map((x) => ({ texte: x.texte, versionMax: Infinity })));
  const { action, pourquoi } = planifier({ existante, precedents, nouveau: c.texte });
  compte[action]++;
  if (action === 'garder') {
    const { ajoutes, retires } = nbChangements(comparer(existante.texte, c.texte));
    console.log(`${c.id} « ${c.titre} » : LAISSÉE TELLE QUELLE (${pourquoi}). Texte en service : version ${existante.version}, ${existante.texte.length} caractères ; la dernière version ajouterait ${ajoutes} ligne(s) et en retirerait ${retires}.`);
    continue;
  }
  // Titre, description, ordre et genre : mis à jour seulement s'ils sont encore ceux d'une version de départ (jamais ceux que l'admin a changés).
  const meta = (x) => `${x.genre}|${x.ordre}|${x.titre}|${x.description}`;
  const metaAJour = existante && meta(existante) !== meta(c) && [CONSIGNES_IA_V1, CONSIGNES_V1, CONSIGNES_V2, CONSIGNES_V5, CONSIGNES_V51, CONSIGNES_V52, CONSIGNES_V53, CONSIGNES_V54, CONSIGNES_V55, CONSIGNES_V56, CONSIGNES_5_7].some((l) => { const x = l.find((y) => y.id === c.id); return x && meta(x) === meta(existante); });
  const champsMeta = { genre: c.genre, ordre: c.ordre, titre: c.titre, description: c.description };
  if (action === 'a-jour') {
    console.log(`${c.id} : ${pourquoi}${metaAJour ? ` ; titre, description et ordre mis à jour (« ${c.titre} », ordre ${c.ordre})` : ''}.`);
    if (metaAJour && ecrire) await ref.update(champsMeta);
    continue;
  }
  console.log(`${c.id} « ${c.titre} » (${c.genre}, ordre ${c.ordre}) : ${action === 'creer' ? 'à installer' : 'à passer à la dernière version'}, ${c.texte.length} caractères.`);
  if (!ecrire) continue;
  if (action === 'creer') {
    await ref.set({ titre: c.titre, description: c.description, genre: c.genre, ordre: c.ordre, actif: true, texte: c.texte, ...(c.endroit ? { endroit: c.endroit } : {}), version: 1, majLe: FieldValue.serverTimestamp(), majPar: 'script' });
    continue;
  }
  // Mise à jour : l'ancien texte est gardé dans versions/{n}, dans le même lot ; la note (inchangée) reçoit le nouveau texte.
  const lot = db.batch();
  lot.set(ref.collection('versions').doc(String(existante.version)), { texte: existante.texte, le: FieldValue.serverTimestamp(), raison: version ? `Retour à la version ${version}` : RAISON_V5, par: 'script' });
  lot.update(ref, { texte: c.texte, ...(metaAJour ? champsMeta : {}), version: existante.version + 1, majLe: FieldValue.serverTimestamp(), majPar: 'script' });
  await lot.commit();
}
console.log(`${compte.creer} à installer, ${compte.mettre} à passer à la dernière version, ${compte['a-jour']} déjà à jour, ${compte.garder} laissée(s) telle(s) quelle(s)${ecrire ? ' : fait.' : ' (rien écrit : ajoutez --ecrire).'}`);
process.exit(0);
