// Firestore bloqué, étape 1 (src/js/connexion-bloquee-outils.js, connexion-bloquee.js). npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  creerSuivi, champGardable, clesChamps, saisiesAGarder, garderSaisies, saisiesARemettre, oublierSaisies, reglageSansCopie, reglageNormal, planRemise,
  CLE_SAISIES, GARDE_SAISIES_MS, TEXTE_SANS_COPIE, TAILLE_SAISIE_MAX,
} from '../src/js/connexion-bloquee-outils.js';

const faux = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), get length() { return m.size; } }; };
const zone = (name, value, extra = {}) => ({ tag: 'textarea', name, value, ...extra });

test('suivi : parle une seule fois, au deuxième échec de suite ; une lecture réussie remet à zéro', () => {
  const s = creerSuivi();
  assert.equal(s.echec(), false);
  assert.equal(s.echec(), true);
  assert.equal(s.echec(), false); // déjà dit
  s.succes();
  assert.equal(s.compte, 0);
  assert.equal(s.echec(), false);
  assert.equal(s.echec(), true); // peut reparler après une réussite
});

test('suivi : un succès entre deux échecs empêche de parler', () => {
  const s = creerSuivi();
  s.echec(); s.succes();
  assert.equal(s.echec(), false);
});

test('champs gardés : texte libre seulement, jamais mot de passe, fichier, case ni champ caché', () => {
  assert.equal(champGardable(zone('texte', 'x')), true);
  assert.equal(champGardable({ tag: 'input', type: 'text' }), true);
  assert.equal(champGardable({ tag: 'input', type: 'email' }), true);
  for (const type of ['password', 'file', 'hidden', 'checkbox', 'radio', 'submit']) assert.equal(champGardable({ tag: 'input', type }), false, type);
  assert.equal(champGardable({ tag: 'select' }), false);
});

test('clés : le rang départage deux champs de même nom ; même calcul à la sauvegarde et à la remise', () => {
  const l = [zone('texte', 'a'), { tag: 'input', type: 'password', name: 'mdp', value: 'secret' }, zone('texte', 'b'), { tag: 'input', type: 'text', id: 'q', value: 'c' }];
  assert.deepEqual(clesChamps(l), ['texte#0', 'mdp#0', 'texte#1', 'q#0']);
});

test('saisies à garder : non vides, sans mot de passe, tronquées', () => {
  const l = [zone('texte', 'Bonjour'), zone('autre', '   '), { tag: 'input', type: 'password', name: 'mdp', value: 'secret' }, zone('long', 'x'.repeat(TAILLE_SAISIE_MAX + 50))];
  const g = saisiesAGarder(l);
  assert.deepEqual(g.map((x) => x.k), ['texte#0', 'long#0']);
  assert.equal(g[1].v.length, TAILLE_SAISIE_MAX);
  assert.ok(!JSON.stringify(g).includes('secret'));
});

test('garder puis remettre : même page, une seule fois ; autre page ou trop ancien : rien', () => {
  const s = faux();
  assert.equal(garderSaisies(s, '#/lexique/x', [zone('texte', 'Mon brouillon')], 1000), 1);
  assert.deepEqual(saisiesARemettre(s, '#/lexique/x', 2000), [{ k: 'texte#0', v: 'Mon brouillon' }]);
  assert.deepEqual(saisiesARemettre(s, '#/autre', 2000), []);
  assert.equal(s.length, 0, 'autre page : effacé');
  garderSaisies(s, '#/a', [zone('texte', 'v')], 0);
  assert.deepEqual(saisiesARemettre(s, '#/a', GARDE_SAISIES_MS + 1), []);
  garderSaisies(s, '#/a', [zone('texte', 'v')], 0);
  oublierSaisies(s);
  assert.equal(s.getItem(CLE_SAISIES), null);
});

test('rien à garder : l\'ancienne réserve est effacée ; stockage en panne : jamais d\'erreur', () => {
  const s = faux(); garderSaisies(s, '#/a', [zone('t', 'v')]);
  assert.equal(garderSaisies(s, '#/a', [zone('t', '')]), 0);
  assert.equal(s.length, 0);
  const casse = { getItem() { throw new Error('non'); }, setItem() { throw new Error('non'); }, removeItem() { throw new Error('non'); } };
  assert.doesNotThrow(() => { garderSaisies(casse, '#/a', [zone('t', 'v')]); saisiesARemettre(casse, '#/a'); oublierSaisies(casse); });
  const s2 = faux(); s2.setItem(CLE_SAISIES, '{pas du json');
  assert.deepEqual(saisiesARemettre(s2, '#/a'), []);
});

test('réglage : « sans copie » ne change que la copie ; « normal » la remet et garde le reste', () => {
  const defaut = { cache: 'onglets', canal: 'continu', session: 'indexeddb' };
  assert.deepEqual(reglageSansCopie(defaut), { cache: 'aucune', canal: 'continu', session: 'indexeddb' });
  assert.equal(reglageNormal({ ...defaut, cache: 'aucune' }, defaut), null);
  assert.deepEqual(reglageNormal({ cache: 'aucune', canal: 'interrogation', session: 'indexeddb' }, defaut), { cache: 'onglets', canal: 'interrogation', session: 'indexeddb' });
});

test('le message dit que la lecture et l\'écriture hors connexion sont coupées, et que le réglage se remet', () => {
  assert.match(TEXTE_SANS_COPIE, /lecture et l'écriture hors connexion sont coupées/);
  assert.match(TEXTE_SANS_COPIE, /remettre le réglage normal/);
});

test('branchement : avecRelance compte les échecs de lecture et ouvre la fenêtre ; app.js remet les saisies', () => {
  const fb = readFileSync(new URL('../src/js/firebase.js', import.meta.url), 'utf8');
  assert.match(fb, /suiviLectures\.echec\(/);
  assert.match(fb, /import\('\.\/connexion-bloquee\.js'\)/);
  const app = readFileSync(new URL('../src/js/app.js', import.meta.url), 'utf8');
  assert.match(app, /initConnexionBloquee\(\)/);
  const ecran = readFileSync(new URL('../src/js/connexion-bloquee.js', import.meta.url), 'utf8');
  assert.doesNotMatch(ecran, /\b(alert|confirm|prompt)\(/);
  assert.match(ecran, /Réessayer/); assert.match(ecran, /Recharger sans copie locale/);
});

test('remise : champ vide ou identique, brouillon plus ancien, champ retapé', () => {
  assert.deepEqual(planRemise('', 'Mon texte', false), { action: 'remettre', ecarte: null });
  assert.deepEqual(planRemise('Mon texte', 'Mon texte', false), { action: 'deja' });
  // brouillon plus ancien, début du texte gardé : la saisie gardée l'emporte
  assert.deepEqual(planRemise('Mon texte', 'Mon texte et la suite', false), { action: 'remettre', ecarte: null });
  // rien en commun : la saisie gardée l'emporte, l'ancien texte est gardé à part pour être proposé
  assert.deepEqual(planRemise('Autre chose', 'Mon texte', false), { action: 'remettre', ecarte: 'Autre chose' });
  // la personne a déjà retapé : on n'y touche, la saisie gardée est proposée
  assert.deepEqual(planRemise('Ma nouvelle frappe', 'Mon texte', true), { action: 'proposer' });
});

test('règle : aucune lecture ne passe par avecDelai (lireDelai la compte), sauf le diagnostic de firebase.js', async () => {
  const { readdirSync } = await import('node:fs');
  const dossier = new URL('../src/js/', import.meta.url);
  const fautifs = [];
  for (const f of readdirSync(dossier).filter((x) => x.endsWith('.js') && x !== 'firebase.js')) {
    const t = readFileSync(new URL(f, dossier), 'utf8');
    if (/avecDelai\(\s*F\.(getDocs?|getDocsFromServer|getDocFromServer|getCountFromServer)\(/.test(t)) fautifs.push(f);
  }
  assert.deepEqual(fautifs, [], 'lecture par avecDelai : utiliser lireDelai (firebase.js)');
  const fb = readFileSync(new URL('../src/js/firebase.js', import.meta.url), 'utf8');
  assert.match(fb, /export async function lireDelai/);
});

test('fenêtre du texte non remis : « Copier » et jamais « remis » sans l\'être', () => {
  const ecran = readFileSync(new URL('../src/js/connexion-bloquee.js', import.meta.url), 'utf8');
  assert.match(ecran, /montrerNonRemis/); assert.match(ecran, />Copier</);
  assert.match(ecran, /if \(!nonRemis\.length && !ecartes\.length\)/);
});

test('suivi : deux lectures lancées ensemble ne font qu\'un échec ; une lecture lancée après le premier échec compte', () => {
  const s = creerSuivi();
  // A et B partent à 0 ; A échoue à 8000, B à 8010 : même vague
  assert.equal(s.echec(0, 8000), false);
  assert.equal(s.echec(0, 8010), false);
  assert.equal(s.compte, 1);
  // C est lancée à 9000 (après le premier échec) et échoue à 17000 : deuxième échec de suite
  assert.equal(s.echec(9000, 17000), true);
  s.succes();
  assert.equal(s.echec(0, 100), false); // tout est remis à zéro par une réussite
});
test('suivi : la lecture de la fenêtre passe ses instants de départ et de fin', () => {
  const fb = readFileSync(new URL('../src/js/firebase.js', import.meta.url), 'utf8');
  assert.match(fb, /suiviLectures\.echec\(debut, performance\.now\(\)\)/);
  assert.equal((fb.match(/catch \(e\) \{ lectureEchouee\(e, debut\)/g) || []).length, 2, 'avecRelance et lireDelai');
});

test('étape 2 : la copie locale est réservée à un onglet par défaut, partout', () => {
  const fb = readFileSync(new URL('../src/js/firebase.js', import.meta.url), 'utf8');
  assert.match(fb, /export const REGLAGE_DEFAUT = \{ cache: 'un', canal: 'continu', session: 'indexeddb' \}/);
  assert.doesNotMatch(fb, /INSTALLEE/);
  assert.match(fb, /persistentSingleTabManager\(\{ forceOwnership: true \}\)/);
});
