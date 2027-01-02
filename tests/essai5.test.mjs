// Atelier d'interprétation, consignes version 5.5 (26 déc. 2026) : un mot étudié reçoit un sens, une donnée non exigée
// n'arrête plus, le bloc VERSET a une rubrique INTERPRÉTATION.
import { CONSIGNES_V59 } from '../scripts/lib/consignes-depart-v59.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONSIGNES_DEPART } from '../scripts/lib/consignes-depart.mjs';
import { CONSIGNES_V54 } from '../scripts/lib/consignes-depart-v54.mjs';
import { planifier } from '../scripts/lib/consignes-miseajour.mjs';

const par = (l, id) => l.find((c) => c.id === id).texte;
const CHANGEES = ['commune', 'etudier', 'etudier-mot', 'verset', 'reviser', 'ecrire'];

test('consignes 5.5 : six consignes changent, « éprouver » et « publier » restent celles de la 5.4', () => {
  const anciennes = CONSIGNES_V59.filter((c) => c.id !== 'contenu'); // « contenu » : ajoutée le 30 déc. 2026
  assert.equal(anciennes.length, CONSIGNES_V54.length);
  for (const c of anciennes) {
    if (CHANGEES.includes(c.id)) assert.notEqual(c.texte, par(CONSIGNES_V54, c.id), c.id);
    else assert.equal(c.texte, par(CONSIGNES_V54, c.id), c.id);
  }
});

test('consignes 5.5 : règles communes (sens déduit, arrêt pour une donnée exigée, mot rare, plus fin, mot étudié)', () => {
  const t = par(CONSIGNES_DEPART, 'commune');
  assert.match(t, /Un sens déduit des versets que tu as lus n'est pas une supposition/);
  assert.match(t, /qu'il manque une donnée exigée par la TÂCHE/);
  assert.match(t, /MOT RARE, PAIRE UNIQUE[\s\S]*Paire unique[\s\S]*Mot rare[\s\S]*Emploi unique[\s\S]*emploi unique : sens tiré du seul contexte/);
  assert.match(t, /Si je demande plus fin après le bloc/);
  assert.match(t, /un mot étudié reçoit un sens, même provisoire/);
  assert.ok(t.length > 6375); // 5.5 : 6 375 caractères ; la 5.6 y ajoute la place du mot (emploi unique)
});

test('consignes 5.5 : « verset » demande un sens de travail et une INTERPRÉTATION, sans arrêt pour la paire unique', () => {
  const t = par(CONSIGNES_DEPART, 'verset');
  assert.match(t, /SENS DE TRAVAIL\. Le dossier ne contient pas tous les emplois/);
  assert.match(t, /6\. INTERPRÉTATION : trois à six phrases/);
  assert.match(t, /\nLECTURE : [^\n]*\nINTERPRÉTATION : trois à six phrases, avec leurs références[^\n]*\nMOTS DÉCISIFS :/);
  assert.match(t, /APPUIS : [^\n]*\nCONTEXTE : /);
  assert.match(t, /l'interprétation reste due/);
  assert.match(t, /La ligne STATUT ne change jamais/);
  assert.ok(!/\{(?!choix\})[a-z]+\}/.test(t));
  assert.ok(t.length > 3406); // 5.5 : 3 406 caractères ; la 5.6 y ajoute des précisions sur la LECTURE
});

test('consignes 5.5 : lexique, interprétations, commentaires et versets non joints n\'arrêtent plus', () => {
  assert.match(par(CONSIGNES_DEPART, 'etudier'), /Un lexique vide se note dans MANQUE et ne t'arrête pas/);
  assert.match(par(CONSIGNES_DEPART, 'etudier'), /Un seul verset commun est un indice, pas une preuve/);
  assert.match(par(CONSIGNES_DEPART, 'etudier'), /seule une famille que tu nommes peut bloquer/);
  assert.match(par(CONSIGNES_DEPART, 'etudier-mot'), /jamais la seule translittération/);
  assert.match(par(CONSIGNES_DEPART, 'reviser'), /dis que ta critique est partielle, et continue/);
  assert.match(par(CONSIGNES_DEPART, 'reviser'), /écris la phrase ou le sens que tu proposes à la place/);
  assert.match(par(CONSIGNES_DEPART, 'ecrire'), /reçoit un sens déduit des versets joints, marqué « à valider »/);
});

test('consignes 5.5 : la 5.4 installée passe à la 5.5, une consigne modifiée est laissée ; le script connaît la 5.4', () => {
  const precedents = [{ texte: par(CONSIGNES_V54, 'verset'), versionMax: 12 }];
  const n = par(CONSIGNES_V59, 'verset');
  assert.equal(planifier({ existante: { texte: par(CONSIGNES_V54, 'verset'), version: 11 }, noteTexte: null, precedents, nouveau: n }).action, 'mettre');
  assert.equal(planifier({ existante: { texte: `${par(CONSIGNES_V54, 'verset')} modifiée`, version: 11 }, noteTexte: null, precedents, nouveau: n }).action, 'garder');
  const s = readFileSync(new URL('../scripts/installer-consignes.mjs', import.meta.url), 'utf8');
  assert.match(s, /\[CONSIGNES_V54, 12\]/); assert.match(s, /CONSIGNES_V53, CONSIGNES_V54, CONSIGNES_V55(, CONSIGNES_V56)?(, CONSIGNES_5_7)?\]\.some/);
});

// ---------- contrôle du retour : bloc VERSET 5.5 ----------
import { lireRubriques, verifierRubriques, couvertureMotsDecisifs, controlesDepot } from '../src/js/retour-controle-outils.js';

const BLOC = `LECTURE : Allons-Nous traiter pareil ceux qui ont choisi la paix et ceux qui agissent en ennemis ?
INTERPRÉTATION : Le verset refuse de donner le même sort à deux conduites (68.35). La suite vise le jugement (68.36).
MOTS DÉCISIFS :
- سلم (slm) : choisir la paix ; 2.128, 4.90, 4.91, 16.81, 22.34, 22.78, 68.35
- جرم (jrm) : agir en ennemi ; 6.123, 6.124, 25.31, 68.35
APPUIS : 6.123 à 6.125, avec la raison.
CONTEXTE : 68.34, 68.36
AUTRE LECTURE : rien
DONNÉES MANQUANTES : rien
STATUT : à valider`;

test('contrôle VERSET 5.5 : INTERPRÉTATION et CONTEXTE sont des rubriques, plus la suite de la rubrique d\'avant', () => {
  const r = Object.fromEntries(lireRubriques(BLOC, 'VERSET').map((x) => [x.nom, x.texte]));
  assert.match(r['INTERPRÉTATION'], /^Le verset refuse/); assert.ok(!/MOTS DÉCISIFS/.test(r['INTERPRÉTATION']));
  assert.equal(r.APPUIS, '6.123 à 6.125, avec la raison.'); assert.equal(r.CONTEXTE, '68.34, 68.36');
  assert.deepEqual(lireRubriques(BLOC, 'VERSET').map((x) => x.nom), ['LECTURE', 'INTERPRÉTATION', 'MOTS DÉCISIFS', 'APPUIS', 'CONTEXTE', 'AUTRE LECTURE', 'DONNÉES MANQUANTES', 'STATUT']);
  assert.ok(verifierRubriques(BLOC, 'VERSET').ok);
});

test('contrôle VERSET : un ancien bloc sans INTERPRÉTATION reste lu, avec un avertissement qui ne bloque pas', () => {
  const ancien = BLOC.replace(/INTERPRÉTATION : [^\n]*\n/, '').replace(/CONTEXTE : [^\n]*\n/, '');
  assert.ok(verifierRubriques(ancien, 'VERSET').ok);
  const depot = { genre: 'verset', refs: ['68:35'], racine: '68:35' };
  const notes = controlesDepot({ type: 'VERSET', corps: ancien }, depot);
  assert.ok(notes.some((n) => n.niveau === 'avert' && /INTERPRÉTATION/.test(n.texte) && /INTERPRÉTATION/.test(n.renvoi)));
  assert.ok(!controlesDepot({ type: 'VERSET', corps: BLOC }, depot).some((n) => /rubrique INTERPRÉTATION/.test(n.texte)));
});

test('contrôle VERSET : سلم dans 8 des 12 versets joints, 7 cités, 6.125 est signalé (cas réel de 68.35)', () => {
  const joints = ['68:35', '6:123', '6:124', '6:125', '25:31', '2:128', '4:90', '4:91', '16:81', '22:34', '22:78', '5:2'];
  const racines = {
    سلم: ['2:128', '4:90', '4:91', '6:125', '16:81', '22:34', '22:78', '68:35', '9:9'],
    جرم: ['6:123', '6:124', '25:31', '68:35', '7:7'],
    جعل: Array.from({ length: 300 }, (_, i) => `${i % 114 + 1}:${i}`),
  };
  const versetsDe = (m) => racines[m] || null;
  const x = couvertureMotsDecisifs(BLOC, joints, versetsDe);
  assert.deepEqual(x, [{ mot: 'سلم', manquants: ['6:125'], total: 8, nombreDit: false }]); // consigne 5.7 : 8 versets joints, le nombre n'est pas dit
  // Mot très fréquent : exempté ; racine inconnue : ignorée ; ligne complète : rien à signaler.
  assert.deepEqual(couvertureMotsDecisifs('MOTS DÉCISIFS :\n- جعل (jʿl) : mettre ; 1.1\nAPPUIS : x', joints, versetsDe), []);
  assert.deepEqual(couvertureMotsDecisifs('MOTS DÉCISIFS :\n- كلمة (klm) : x ; 1.1\nAPPUIS : x', joints, versetsDe), []);
  assert.deepEqual(couvertureMotsDecisifs(BLOC.replace('4.91, ', '4.91, 6.125, '), joints, versetsDe), []);
  const notes = controlesDepot({ type: 'VERSET', corps: BLOC }, { genre: 'verset', refs: joints, racine: '68:35', versetsDeRacine: versetsDe });
  const n = notes.find((y) => /MOTS DÉCISIFS : pour سلم/.test(y.texte));
  assert.equal(n.niveau, 'avert'); assert.match(n.texte, /nombre total/); assert.match(n.renvoi, /\(8\)/);
});

// ---------- taille du dossier d'un verset ----------
import { RESERVE_CONSIGNES, LIMITE_ARTICLES } from '../src/js/depot-croise-outils.js';
test('taille : la réserve couvre les règles communes et la consigne du verset ; le dossier garde ses 40 000 caractères', () => {
  const t = (id) => par(CONSIGNES_DEPART, id).length;
  assert.ok(RESERVE_CONSIGNES >= t('commune') + t('verset'), `${RESERVE_CONSIGNES} < ${t('commune') + t('verset')} : agrandir RESERVE_CONSIGNES`);
  assert.equal(LIMITE_ARTICLES, 40000);
});

// ---------- point 5 : paire unique et emploi unique (vraies données du Coran) ----------
import { indexerTexte } from '../src/js/croiser-outils.js';
import { croiserVerset, MAX_ENDROITS } from '../src/js/croiser-verset-outils.js';
import { assemblerVerset } from '../src/js/depot-croise-outils.js';
const T = new Map();
for (let s = 1; s <= 114; s++) T.set(s, JSON.parse(readFileSync(new URL(`../donnees/texte/${String(s).padStart(3, '0')}.json`, import.meta.url), 'utf8')));
const idx = indexerTexte(T);
const base = (c, ref, mots) => ({ date: 'x', ref, mots: mots.map((m) => ({ mot: m, total: 1 })), versets: c.versets, contexte: c.contexte, proches: c.proches, endroits: c.endroits, endroitsTotal: c.endroitsTotal, uniques: c.uniques, voisins: c.voisins, paires: c.paires, lexiques: [], interpretations: null, articles: null, code: 'ABC-1234', preuves: [], incomplets: [], nbCroises: c.nbCroises });

test('paire unique 68.35 (سلم + جرم) : les six endroits où les deux racines se suivent sont trouvés, 8 au plus', () => {
  const c = croiserVerset(idx, '68:35', ['سلم', 'جرم']);
  assert.equal(c.paires[0].autres, 0);
  const libelles = c.endroits.map((e) => e.libelle);
  for (const l of ['5.2-3', '6.54-55', '6.123-125', '10.82-84', '30.53-55', '36.58-59']) assert.ok(libelles.includes(l), `${l} absent de ${libelles}`);
  assert.ok(c.endroits.length <= MAX_ENDROITS);
  assert.ok(c.endroits.every((e) => !e.refs.includes('68:35')));
  const deja = new Set([...c.versets.map((x) => x.ref), ...c.contexte.map((x) => x.ref)]);
  assert.ok(c.proches.every((x) => !deja.has(x.ref)) && c.proches.length > 0);
  const t = assemblerVerset(base(c, '68:35', ['سلم', 'جرم']));
  assert.match(t, /Paire unique, endroits où les deux mots se suivent à deux versets au plus : [^\n]*5\.2-3/);
  assert.match(t, /À proximité, non compté : /); assert.ok(!/Emploi unique/.test(t));
});

test('emploi unique 2.185 (رمض) : signalé dans l\'inventaire, contexte de 4 versets de chaque côté, pas d\'endroit', () => {
  const c = croiserVerset(idx, '2:185', ['رمض']);
  assert.deepEqual(c.uniques, ['رمض']); assert.equal(c.voisins, 4);
  assert.equal(c.contexte.length, 8); assert.deepEqual(c.endroits, []); assert.deepEqual(c.proches, []);
  const t = assemblerVerset(base(c, '2:185', ['رمض']));
  assert.match(t, /- Emploi unique : رمض n'est que dans un verset/); assert.match(t, /jusqu'à 4 versets de chaque côté/);
  assert.match(t, /Contexte : 8 versets/);
  // Sans emploi unique, le contexte reste à deux versets de chaque côté.
  assert.equal(croiserVerset(idx, '68:35', ['سلم', 'جرم']).voisins, 2);
});
