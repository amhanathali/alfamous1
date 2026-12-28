// Règles de la carte des thèmes (docs/MODELE-DONNEES.md) : npm run test:regles
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, collection, setDoc, deleteDoc, writeBatch, serverTimestamp, Timestamp, setLogLevel } from 'firebase/firestore';

setLogLevel('silent');

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-alfamous1',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8085 },
  });
});
after(async () => { await env?.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); });

const ctx = (uid, niveau = 1, verifie = true) => (uid ? env.authenticatedContext(uid, { email_verified: verifie, niveau }) : env.unauthenticatedContext());
const db = (uid, niveau, verifie) => ctx(uid, niveau, verifie).firestore();
const carte = (extra = {}) => ({
  grands: { A: 'Allah et la création' }, themes: { lou: { nom: 'Tasbīḥ et ḥamd', grand: 'A' }, dua: { nom: 'Duʿāʾ', grand: 'A' } },
  sourates: { 1: '1-4 lou;5-7 dua' }, versets: {}, relu: { 1: 'debut' }, version: 1, majLe: serverTimestamp(), majPar: 'admin', ...extra,
});
const ligne = (extra = {}) => ({ genre: 'installation', cible: 'carte', avant: {}, apres: { sourates: { 1: '1-4 lou;5-7 dua' } }, raison: 'Départ', par: 'admin', le: serverTimestamp(), ...extra });
const semer = () => env.withSecurityRulesDisabled(async (c) => {
  await setDoc(doc(c.firestore(), 'carteThemes/carte'), { ...carte(), majLe: Timestamp.now() });
  await setDoc(doc(c.firestore(), 'carteThemes/carte/journal/1'), { ...ligne(), le: Timestamp.now() });
});
// Une écriture complète : la carte et sa ligne du journal dans le même lot.
const ecrire = (d, c, l, version = c.version) => { const b = writeBatch(d); b.set(doc(d, 'carteThemes/carte'), c); b.set(doc(d, `carteThemes/carte/journal/${version}`), l); return b.commit(); };

test('lecture : la fiche est publique (get) ; ni liste, ni journal, ni écriture pour un visiteur ou un membre ; le journal est pour l\'admin', async () => {
  await semer();
  await assertSucceeds(getDoc(doc(db('m', 1), 'carteThemes/carte')));
  await assertSucceeds(getDoc(doc(db('mod', 2), 'carteThemes/carte')));
  await assertSucceeds(getDoc(doc(db(null), 'carteThemes/carte'))); // visiteur (28 déc. 2026)
  await assertSucceeds(getDoc(doc(db('nv', 1, false), 'carteThemes/carte'))); // courriel non vérifié
  // Pas de liste de la collection : on ne peut que lire la fiche « carte ».
  await assertFails(getDocs(collection(db(null), 'carteThemes')));
  await assertFails(getDocs(collection(db('m', 1), 'carteThemes')));
  // Le journal reste à l'admin ; visiteur et membre n'écrivent rien.
  await assertFails(getDoc(doc(db(null), 'carteThemes/carte/journal/1')));
  await assertFails(getDoc(doc(db('m', 1), 'carteThemes/carte/journal/1')));
  await assertFails(getDoc(doc(db('mod', 2), 'carteThemes/carte/journal/1')));
  await assertFails(getDocs(collection(db(null), 'carteThemes/carte/journal')));
  await assertFails(setDoc(doc(db(null), 'carteThemes/carte'), carte({ version: 3 })));
  await assertFails(setDoc(doc(db('m', 1), 'carteThemes/carte'), carte({ version: 3, majPar: 'm' })));
  await assertSucceeds(getDoc(doc(db('admin', 3), 'carteThemes/carte/journal/1')));
});

test('création : l\'admin seulement, version 1, avec la ligne 1 du journal', async () => {
  for (const [uid, n] of [['m', 1], ['mod', 2]]) await assertFails(ecrire(db(uid, n), carte({ majPar: uid }), ligne({ par: uid })));
  await assertFails(ecrire(db(null), carte(), ligne()));
  await assertFails(setDoc(doc(db('admin', 3), 'carteThemes/carte'), carte())); // sans journal
  await assertFails(ecrire(db('admin', 3), carte({ version: 2 }), ligne(), 2));
  await assertSucceeds(ecrire(db('admin', 3), carte(), ligne()));
});

test('une carte mal formée est refusée', async () => {
  const d = db('admin', 3);
  await assertFails(ecrire(d, carte({ intrus: 1 }), ligne()));
  await assertFails(ecrire(d, carte({ sourates: 'texte' }), ligne()));
  await assertFails(ecrire(d, carte({ majPar: 'quelquun' }), ligne()));
  await assertFails(ecrire(d, carte({ themes: {} }), ligne()));
  await assertFails(ecrire(d, carte({ sourates: Object.fromEntries(Array.from({ length: 115 }, (_, i) => [i + 1, '1-1 lou'])) }), ligne()));
  await assertFails(ecrire(d, carte({ relu: 'x' }), ligne()));
});

test('modifier : version + 1 et ligne du journal dans le même lot', async () => {
  await semer();
  const d = db('admin', 3); const apres = carte({ version: 2, sourates: { 1: '1-3 lou;4 lou;5-7 dua' } });
  await assertFails(setDoc(doc(d, 'carteThemes/carte'), apres)); // sans journal
  await assertFails(ecrire(d, carte({ version: 3 }), ligne({ genre: 'couper' }), 3)); // version sautée
  await assertFails(ecrire(d, carte({ version: 1 }), ligne({ genre: 'couper' }), 1)); // même version
  await assertFails(ecrire(d, apres, ligne({ genre: 'couper' }), 3)); // journal d'une autre version
  await assertFails(ecrire(d, apres, ligne({ genre: 'couper', raison: '' }), 2)); // raison vide
  await assertFails(ecrire(d, apres, ligne({ genre: 'inconnu' }), 2));
  await assertFails(ecrire(d, apres, ligne({ genre: 'couper', par: 'quelquun' }), 2));
  await assertFails(ecrire(d, apres, ligne({ genre: 'couper', intrus: 1 }), 2));
  await assertSucceeds(ecrire(d, apres, ligne({ genre: 'couper', cible: 'sourate 1, verset 4', avant: { sourates: { 1: '1-4 lou;5-7 dua' } } }), 2));
  // un membre ou un modérateur ne modifie rien
  for (const [uid, n] of [['m', 1], ['mod', 2]]) await assertFails(ecrire(db(uid, n), carte({ version: 3, majPar: uid }), ligne({ genre: 'couper', par: uid }), 3));
});

test('le journal n\'est jamais modifié ni supprimé ; la carte n\'est jamais supprimée', async () => {
  await semer();
  const d = db('admin', 3);
  await assertFails(setDoc(doc(d, 'carteThemes/carte/journal/1'), ligne({ raison: 'changée' })));
  await assertFails(deleteDoc(doc(d, 'carteThemes/carte/journal/1')));
  await assertFails(deleteDoc(doc(d, 'carteThemes/carte')));
  await assertFails(setDoc(doc(d, 'carteThemes/autre'), carte()));
  await assertFails(setDoc(doc(d, 'carteThemes/carte/journal/9'), ligne())); // une ligne seule, sans la carte
});

// La vraie carte (114 sourates, 59 thèmes) et les vraies corrections de la page : mêmes calculs, mêmes lignes du journal.
test('carte réelle : installer, couper, lire le journal, annuler : la carte est identique à celle d\'avant', async () => {
  const T = await import('../../src/js/themes-outils.js'); const C = await import('../../src/js/themes-corriger-outils.js');
  const { planInstaller } = await import('../../scripts/lib/carte-themes-plan.mjs');
  const nb = Object.fromEntries(JSON.parse(readFileSync('donnees/sourates.json', 'utf8')).map((x) => [String(x.n), x.versets]));
  const depart = planInstaller(readFileSync('scripts/lib/carte-themes-v1.txt', 'utf8'), null, nb).carte;
  const admin = db('admin', 3); const uid = 'admin';
  const ecrireReel = async (avant, apres, version, info) => {
    const b = writeBatch(admin);
    b.set(doc(admin, 'carteThemes/carte'), { grands: apres.grands, themes: apres.themes, sourates: apres.sourates, versets: apres.versets, relu: apres.relu, version, majLe: serverTimestamp(), majPar: uid });
    b.set(doc(admin, `carteThemes/carte/journal/${version}`), { ...C.ligneJournal(info, avant, apres, uid), le: serverTimestamp() });
    return b.commit();
  };
  await assertSucceeds(ecrireReel({ ...depart, sourates: {}, themes: {}, grands: {}, versets: {}, relu: {} }, depart, 1, { genre: 'installation', cible: 'carte de départ', raison: 'Départ' }));
  const coupee = C.couperIci(depart, 11, 90); assert.ok(coupee);
  await assertSucceeds(ecrireReel(depart, coupee, 2, { genre: 'couper', cible: 'sourate 11, verset 90', raison: 'Test' }));
  const ligne = (await getDoc(doc(admin, 'carteThemes/carte/journal/2'))).data();
  assert.deepEqual(Object.keys(ligne.avant.sourates), ['11']);
  const lue = (await getDoc(doc(admin, 'carteThemes/carte'))).data();
  assert.equal(C.peutAnnuler(lue, ligne).ok, true);
  const retour = C.appliquer(lue, ligne.avant);
  await assertSucceeds(ecrireReel(lue, retour, 3, { genre: 'annulation', cible: 'annulation de la version 2', raison: 'Annulation' }));
  const fin = (await getDoc(doc(admin, 'carteThemes/carte'))).data();
  for (const p of ['grands', 'themes', 'sourates', 'versets', 'relu']) assert.deepEqual(fin[p], depart[p], p);
  // un import de toutes les sourates tient dans une ligne du journal (≤ 6 parties, bien sous 1 Mo)
  const tout = C.ligneJournal({ genre: 'import', cible: 'tout', raison: 'x' }, { ...depart, sourates: {} }, depart, uid); assert.ok(JSON.stringify(tout).length < 100000);
});
