#!/usr/bin/env node
// Plus de commentaires de versets (10 déc. 2026) : ceux qui existent rejoignent l'interprétation de leur auteur sur ce
// verset ; les interprétations du lexique en double (même auteur, même entrée) sont réunies en une.
//
//   npm run reunir:commentaires                                   émulateurs, à blanc : rapport, rien n'est écrit
//   npm run reunir:commentaires -- --projet essai [--ecrire]      alfamous-essai
//   npm run reunir:commentaires -- --projet prod --ecrire         alfamous-atelier (confirmation PROD demandée)
//   --compte "Amha Nathali"   (répétable) tout ce qui est signé de ce nom rejoint le compte qui porte ce nom.
//
// Avant d'écrire : copie complète des deux collections, avec leurs historiques, dans import/sauvegardes/ (hors Git). Une
// interprétation complétée garde sa version précédente dans son historique. Relançable sans risque.
// À lancer après la mise en ligne de l'application et des règles qui refusent les commentaires de versets.
// Pour un vrai projet : clé de compte de service HORS du dépôt (GOOGLE_APPLICATION_CREDENTIALS).
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { planifier } from './lib/reunir-commentaires.mjs';

const args = process.argv.slice(2);
const apres = (nom) => args.flatMap((a, i) => (a === nom ? [args[i + 1]] : []));
const [alias] = apres('--projet');
const ecrire = args.includes('--ecrire');
const arreter = (m) => { console.error(m); process.exit(1); };
let app; let projectId = 'demo-alfamous1';
if (!alias) {
  process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8085';
  app = initializeApp({ projectId });
} else {
  projectId = JSON.parse(readFileSync(new URL('../.firebaserc', import.meta.url))).projects[alias];
  if (!projectId) arreter(`Projet inconnu : ${alias} (essai ou prod).`);
  if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) arreter('Indiquez la clé de service : GOOGLE_APPLICATION_CREDENTIALS=C:\\chemin\\hors\\depot\\cle.json');
  app = initializeApp({ credential: applicationDefault(), projectId });
}
console.log(`Cible : ${projectId}${ecrire ? '' : ' (à blanc)'}.`);
const db = getFirestore(app);
const lire = async (nom) => (await db.collection(nom).get()).docs.map((d) => ({ id: d.id, ...d.data() }));
const [interpretations, commentaires, profils] = await Promise.all([lire('interpretations'), lire('commentaires'), lire('profils')]);

const comptes = new Map();
for (const nom of apres('--compte')) {
  const p = profils.filter((x) => x.nom === nom);
  if (p.length !== 1) arreter(`${p.length} compte(s) portent le nom « ${nom} » : il en faut un seul.`);
  comptes.set(nom, p[0].id);
  console.log(`Tout ce qui est signé « ${nom} » → compte ${p[0].id.slice(0, 6)}…`);
}

const plan = planifier({ interpretations, commentaires, comptes });
const somme = (l, f) => l.reduce((n, x) => n + f(x), 0);
console.log(`Versets : ${somme(plan.interpretations, (x) => x.commentaires.length)} commentaires réunis ; ${plan.interpretations.filter((x) => !x.base).length} interprétations créées, ${plan.interpretations.filter((x) => x.base?.id === x.cible && x.texte !== x.base.texte).length} complétées, ${somme(plan.interpretations, (x) => x.retirer.length)} changées de compte ou réunies.`);
console.log(`Lexique : ${somme(plan.lexique, (x) => x.supprimer.length)} doublons retirés ; ${plan.lexique.filter((x) => x.uid !== (x.garder.auteurUid ?? null)).length} entrées rattachées à un compte ; ${plan.lexique.filter((x) => x.supprimer.length && x.texte !== x.garder.texte).length} textes réunis.`);
for (const x of plan.ignores) console.log(`  laissé tel quel : ${x.id} (${x.raison})`);
if (!ecrire) { console.log('Rien n\'est écrit : ajoutez --ecrire.'); process.exit(0); }
if (alias === 'prod') {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const ok = (await rl.question('Écrire en production ? Tapez PROD : ')).trim() === 'PROD';
  rl.close();
  if (!ok) arreter('Annulé.');
}

// Sauvegarde, historiques compris.
const complet = async (nom) => {
  const sortie = [];
  for (const d of (await db.collection(nom).get()).docs) {
    const sous = {};
    for (const c of await d.ref.listCollections()) sous[c.id] = (await c.get()).docs.map((x) => ({ id: x.id, ...x.data() }));
    sortie.push({ id: d.id, ...d.data(), ...(Object.keys(sous).length ? { _sous: sous } : {}) });
  }
  return sortie;
};
const dossier = new URL('../import/sauvegardes/', import.meta.url);
mkdirSync(dossier, { recursive: true });
const fichier = `${projectId}-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
const dates = (k, v) => (v && typeof v === 'object' && '_seconds' in v ? new Date(v._seconds * 1000 + v._nanoseconds / 1e6).toISOString() : v);
writeFileSync(new URL(fichier, dossier), JSON.stringify({ interpretations: await complet('interpretations'), commentaires: await complet('commentaires'), interpretes: await lire('interpretes') }, dates, 1));
console.log(`Sauvegarde : import/sauvegardes/${fichier}`);

const uidsTouches = new Map(); // uid → { nom, dernier }
const perdants = new Set();
for (const x of plan.interpretations) {
  const ref = db.doc(`interpretations/${x.cible}`);
  const { base } = x;
  const lot = db.batch();
  if (!base) {
    const { creeLe } = x.commentaires[0];
    lot.set(ref, { cle: x.cle, auteurUid: x.uid, auteurNom: x.nom, texte: x.texte, creeLe, modifieLe: null, nbVersions: 1, masque: null });
  } else {
    const { id, ...donnees } = base;
    const neuf = { ...donnees, auteurUid: x.uid };
    if (id !== x.cible) { // changement de compte : l'historique suit
      for (const c of await db.doc(`interpretations/${id}`).listCollections()) {
        for (const d of (await c.get()).docs) lot.set(ref.collection(c.id).doc(d.id), d.data());
      }
    }
    if (x.texte !== base.texte) {
      lot.set(ref.collection('versions').doc(String(base.nbVersions)), { texte: base.texte, le: base.modifieLe ?? base.creeLe });
      Object.assign(neuf, { texte: x.texte, modifieLe: FieldValue.serverTimestamp(), nbVersions: base.nbVersions + 1 });
    }
    lot.set(ref, neuf);
  }
  await lot.commit();
  // L'ancien n'est effacé qu'une fois le nouveau écrit.
  for (const d of x.retirer) { await db.recursiveDelete(db.doc(`interpretations/${d.id}`)); perdants.add(d.auteurUid); }
  for (const c of x.commentaires) await db.recursiveDelete(db.doc(`commentaires/${c.id}`));
  uidsTouches.set(x.uid, { nom: x.nom, dernier: x.cible });
}
for (const x of plan.lexique) {
  const ref = db.doc(`commentaires/${x.garder.id}`);
  const lot = db.batch();
  const maj = { auteurUid: x.uid };
  if (x.texte !== x.garder.texte) {
    lot.set(ref.collection('versions').doc(String(x.garder.nbVersions)), { texte: x.garder.texte, le: x.garder.modifieLe ?? x.garder.creeLe });
    Object.assign(maj, { texte: x.texte, modifieLe: FieldValue.serverTimestamp(), nbVersions: x.garder.nbVersions + 1 });
  }
  lot.update(ref, maj);
  await lot.commit();
  for (const d of x.supprimer) await db.recursiveDelete(db.doc(`commentaires/${d.id}`));
}
// Annuaire des interprètes (menu de l'en-tête).
const annuaire = new Map((await lire('interpretes')).map((x) => [x.id, x]));
for (const [uid, x] of uidsTouches) if (!annuaire.has(uid) || comptes.get(x.nom) === uid) await db.doc(`interpretes/${uid}`).set({ ...x, majLe: FieldValue.serverTimestamp() });
for (const uid of perdants) {
  const reste = await db.collection('interpretations').where('auteurUid', '==', uid).limit(1).get();
  if (reste.empty) await db.doc(`interpretes/${uid}`).delete();
}
console.log('Terminé.');
