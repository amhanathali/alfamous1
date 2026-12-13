#!/usr/bin/env node
// Sections hors texte (maquette docs/maquettes/livres-hors-texte.html, validée le 12 déc. 2026) : les livres importés
// avant ce chantier ont « Mots clés » et « Résumé » en liminaire. Ce script les passe hors texte, comme l'import le
// propose désormais (Mots clés, Résumé, Quatrième de couverture, À propos de l'auteur), et retire du chapitre « Mots clés »
// la ligne d'essai « juste pour tester la fonction ajouter remarque » laissée par l'auteur (Comment savoir Dieu).
// L'état précédent de chaque chapitre retouché est gardé dans son Historique (versions), comme dans l'application.
//
//   npm run migrer:hors-texte                            émulateurs : montre ce qui serait fait
//   npm run migrer:hors-texte -- --ecrire                émulateurs : le fait
//   npm run migrer:hors-texte -- --projet essai --ecrire
//   npm run migrer:hors-texte -- --projet prod --ecrire  (confirmation demandée)
//   Relançable sans risque : une section déjà hors texte, ou sans la ligne d'essai, n'est pas touchée.
//
// Pour un vrai projet : clé de compte de service HORS du dépôt (set GOOGLE_APPLICATION_CREDENTIALS=C:\…\cle.json).
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { typeParDefaut, compterMots } from '../src/js/livres-outils.js';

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
    const ok = (await rl.question('Production : passer Mots clés et Résumé hors texte ? (oui/non) ')).trim().toLowerCase() === 'oui';
    rl.close();
    if (!ok) arreter('Annulé.');
  }
}
const db = getFirestore(app);

// Ligne d'essai : un paragraphe dont tout le texte est cette phrase (ponctuation et casse indifférentes).
const ESSAI = 'juste pour tester la fonction ajouter remarque';
const texte = (html) => String(html).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&[a-z]+;|&#\d+;/g, ' ');
const simple = (t) => texte(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim();
const sansLigneEssai = (html) => String(html).replace(/<p\b[^>]*>(?:(?!<\/p>)[\s\S])*<\/p>/g, (p) => (simple(p) === ESSAI ? '' : p));

let vus = 0; let changes = 0;
for (const livre of (await db.collection('livresTravail').get()).docs) {
  for (const ch of (await livre.ref.collection('chapitres').get()).docs) {
    const c = ch.data(); vus++;
    const maj = {};
    if (c.type !== 'horstexte' && typeParDefaut(c.titre || '') === 'horstexte') maj.type = 'horstexte';
    if (/^mots[ -]cl/i.test(String(c.titre).trim()) && typeof c.travail === 'string') {
      const t = sansLigneEssai(c.travail);
      if (t !== c.travail) { maj.travail = t; maj.mots = compterMots(texte(t)); }
    }
    if (!Object.keys(maj).length) continue;
    changes++;
    console.log(`${livre.id} « ${livre.data().titre} » › ${ch.id} « ${c.titre} » : ${[maj.type && `${c.type} → hors texte`, maj.travail && 'ligne d\'essai retirée'].filter(Boolean).join(', ')}`);
    if (!ecrire) continue;
    if (maj.travail) await ch.ref.collection('versions').add({ travail: c.travail, mots: c.mots ?? 0, quand: FieldValue.serverTimestamp() });
    await ch.ref.update({ ...maj, modifieLe: FieldValue.serverTimestamp() });
  }
}
console.log(`${vus} section(s) lue(s), ${changes} à changer${ecrire ? ' : fait.' : ' (rien écrit : ajoutez --ecrire).'}`);
process.exit(0);
