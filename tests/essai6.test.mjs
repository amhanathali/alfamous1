// Atelier d'interprétation, essais réels du 26 déc. 2026 : dossier allégé (A), consignes 5.6 (B, C), corrections (D), retour (E).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONSIGNES_DEPART } from '../scripts/lib/consignes-depart.mjs';
import { CONSIGNES_V55 } from '../scripts/lib/consignes-depart-v55.mjs';
import { planifier } from '../scripts/lib/consignes-miseajour.mjs';
import { indexerTexte } from '../src/js/croiser-outils.js';
import { croiserVerset } from '../src/js/croiser-verset-outils.js';
import { assemblerVerset, assemblerCroise, RESERVE_CONSIGNES } from '../src/js/depot-croise-outils.js';
import { lectureAvecArabe, controlesDepot } from '../src/js/retour-controle-outils.js';

const lire = (f) => readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8');
const par = (l, id) => l.find((c) => c.id === id).texte;
const T = new Map();
for (let s = 1; s <= 114; s++) T.set(s, JSON.parse(readFileSync(new URL(`../donnees/texte/${String(s).padStart(3, '0')}.json`, import.meta.url), 'utf8')));
const idx = indexerTexte(T);
const longs = [
  { id: 'a1', titre: 'Premier', adresse: 'https://alfamous.ca/articles/premier/', racines: ['سلم'], versets: ['68:35'], texte: 'TEXTE-LONG-UN '.repeat(50), resume: 'R1' },
  { id: 'a2', titre: 'Second', adresse: 'https://alfamous.ca/articles/second/', racines: ['جرم'], versets: [], texte: 'TEXTE-LONG-DEUX '.repeat(50), resume: 'R2' },
];
const baseV = (c, ref, mots, plus = {}) => ({ date: 'x', ref, mots: mots.map((m) => ({ mot: m, total: 9 })), versets: c.versets, contexte: c.contexte, proches: c.proches, endroits: c.endroits, endroitsTotal: c.endroitsTotal, uniques: c.uniques, voisins: c.voisins, paires: c.paires, lexiques: [], interpretations: null, articles: longs, code: 'ABC-1234', preuves: [1], incomplets: [], nbCroises: c.nbCroises, horsListe: 7, ...plus });

test('A : dossier allégé d\'un verset : titre et adresse des articles, jamais leur texte ; inventaire « tous avec titre et adresse seulement »', () => {
  const c = croiserVerset(idx, '68:35', ['سلم', 'جرم']);
  const t = assemblerVerset(baseV(c, '68:35', ['سلم', 'جرم'], { allege: true }));
  assert.ok(!t.includes('TEXTE-LONG')); assert.match(t, /### Premier — https:\/\/alfamous\.ca\/articles\/premier\//);
  assert.match(t, /tous avec titre et adresse seulement, non exigés/);
  assert.match(t, /\(texte non joint, non exigé : ouvre l'adresse si tu as accès au web ; sinon, continue sans\)/);
  const complet = assemblerVerset(baseV(c, '68:35', ['سلم', 'جرم'], { allege: false }));
  assert.ok(complet.includes('TEXTE-LONG-UN')); assert.ok(complet.length > t.length);
});

test('A : dossier allégé d\'une racine croisée, mêmes règles ; sans l\'option, le texte reste joint', () => {
  const d = (allege) => ({ date: 'x', racine: 'سلم', totalRacine: 2, allege, mots: [], versets: [{ ref: '2:128', ar: 'ا', via: [] }], lexiques: [], articles: longs, code: 'ABC-1234', preuves: [1], incomplets: [] });
  const a = assemblerCroise(d(true)); const b = assemblerCroise(d(false));
  assert.ok(!a.includes('TEXTE-LONG')); assert.match(a, /tous avec titre et adresse seulement, non exigés/);
  assert.ok(b.includes('TEXTE-LONG-UN'));
});

test('A : l\'option « Joindre le texte des articles » existe, décochée, pour un croisement seulement ; réviser et écrire gardent leurs articles', () => {
  const s = lire('atelier-dossier.js');
  assert.match(s, /textesArticles: false/); assert.match(s, /\['textesArticles', 'Joindre le texte des articles'\]/);
  assert.match(s, /etat\.source\?\.depot \? \[CASE_TEXTES\] : \[\]/);
  assert.match(lire('depot-croise.js'), /const allege = !d\.options\.textesArticles/);
  assert.ok(!/d\.allege\b/.test(lire('atelier-dossier-outils.js')), 'le dossier classique garde ses articles : seul l\'allègement de taille les résume');
});

test('A : le dossier de 68.35 allégé reste sous 25 000 caractères, consignes comprises', () => {
  const c = croiserVerset(idx, '68:35', ['سلم', 'جرم', 'جعل']);
  const t = assemblerVerset(baseV(c, '68:35', ['سلم', 'جرم', 'جعل'], { allege: true, articles: [...longs, ...longs.map((a, i) => ({ ...a, id: `z${i}`, titre: `Z${i}` }))] }));
  assert.ok(t.length + RESERVE_CONSIGNES < 25000, `${t.length} + ${RESERVE_CONSIGNES}`);
});

test('B : consigne verset 5.6 (LECTURE sans arabe ni translittération, INTERPRÉTATION dans les sens de travail, relecture)', () => {
  const v = par(CONSIGNES_DEPART, 'verset');
  assert.match(v, /5\. LECTURE : le verset en français, avec les sens de travail à la place des mots, sans translittération\./);
  assert.match(v, /LECTURE : le verset en français, une phrase\. Ni mot arabe ni translittération : écris à la place de chaque mot décisif son sens de travail\./);
  assert.match(v, /INTERPRÉTATION : trois à six phrases, avec leurs références, dans les mots de tes sens de travail, sans mot arabe et sans traduction courante \(« criminels », « croyants », « islam »\)\./);
  assert.match(v, /la référence suffit\. Avant de rendre le bloc, relis chaque verset cité : dit-il vraiment ce que tu lui fais dire \?$/);
});

test('C : emploi unique : la place du mot, et un sens du lexique est nommé comme tel', () => {
  assert.match(par(CONSIGNES_DEPART, 'commune'), /dis cela et rien de plus : « le nom de cette période »\. Un sens pris dans le lexique ou une interprétation est nommé comme tel, avec son auteur ; il n'est pas « tiré du contexte »\./);
});

test('consignes 5.6 : seules « commune » et « verset » changent ; la 5.5 installée passe à la 5.6, une modifiée est laissée', () => {
  for (const c of CONSIGNES_DEPART.filter((x) => x.id !== 'contenu')) { if (['commune', 'verset'].includes(c.id)) assert.notEqual(c.texte, par(CONSIGNES_V55, c.id)); else assert.equal(c.texte, par(CONSIGNES_V55, c.id), c.id); }
  const precedents = [{ texte: par(CONSIGNES_V55, 'verset'), versionMax: 14 }]; const n = par(CONSIGNES_DEPART, 'verset');
  assert.equal(planifier({ existante: { texte: par(CONSIGNES_V55, 'verset'), version: 13 }, noteTexte: null, precedents, nouveau: n }).action, 'mettre');
  assert.equal(planifier({ existante: { texte: 'modifiée', version: 13 }, noteTexte: null, precedents, nouveau: n }).action, 'garder');
  const s = readFileSync(new URL('../scripts/installer-consignes.mjs', import.meta.url), 'utf8');
  assert.match(s, /\[CONSIGNES_V55, 14\]/); assert.match(s, /CONSIGNES_V54, CONSIGNES_V55(, CONSIGNES_V56)?\]\.some/);
  const t = (id) => par(CONSIGNES_DEPART, id).length; assert.ok(RESERVE_CONSIGNES >= t('commune') + t('verset'));
});

test('D1 : « Cite toujours la référence » donne le verset étudié ; D3 : plus de ligne « choisis par ailleurs »', () => {
  const c = croiserVerset(idx, '2:185', ['رمض']);
  const t = assemblerVerset(baseV(c, '2:185', ['رمض'], { allege: true }));
  assert.match(t, /Cite toujours la référence \(2\.185\), jamais le numéro\./); assert.ok(!/68\.35\), jamais/.test(t));
  assert.ok(!/par ailleurs/.test(t));
});

test('D4 : un seul verset joint : « le seul verset » et pas de titre de paire', () => {
  const c = croiserVerset(idx, '2:185', ['رمض']);
  const t = assemblerVerset(baseV(c, '2:185', ['رمض'], { versets: [c.versets[0]], allege: true }));
  assert.match(t, /Le seul verset joint est le verset étudié, n° 1\./); assert.ok(!/de n° 1 à n° 1/.test(t));
  assert.ok(!/Versets qui réunissent chaque paire/.test(t));
});

test('D2 : 6.123-125 et 6.124-125 : le plus large seulement, six endroits pour 68.35', () => {
  const c = croiserVerset(idx, '68:35', ['سلم', 'جرم']);
  const l = c.endroits.map((e) => e.libelle);
  assert.ok(l.includes('6.123-125') && !l.includes('6.124-125') && !l.includes('6.123-124'), l.join(' '));
  assert.equal(c.endroits.length, 6, l.join(' '));
});

test('D5 : « Mes recherches » est relue à chaque ouverture de l\'Atelier et à chaque clic', () => {
  assert.match(lire('atelier.js'), /atelier:recherches/);
  const s = lire('atelier-sources.js');
  assert.match(s, /addEventListener\('atelier:recherches'/); assert.match(s, /type === 'recherches'\)/);
});

test('E : une LECTURE qui garde de l\'arabe ou une translittération est signalée, sans bloquer', () => {
  const bloc = (lecture) => `LECTURE : ${lecture}\nINTERPRÉTATION : x (68.35).\nMOTS DÉCISIFS :\n- سلم (slm) : paix ; 68.35\nAPPUIS : 68.35\nCONTEXTE : rien\nAUTRE LECTURE : rien\nDONNÉES MANQUANTES : rien\nSTATUT : à valider`;
  assert.deepEqual(lectureAvecArabe(bloc('Traiterons-Nous les muslimīn comme les mujrimūn ?')), ['muslimīn', 'mujrimūn']);
  assert.deepEqual(lectureAvecArabe(bloc('Traiterons-Nous ceux qui ont choisi la paix comme ceux qui agissent en ennemis ?')), []);
  assert.deepEqual(lectureAvecArabe(bloc('Ceux qui disent « سلم » ?')), ['سلم']);
  const depot = { genre: 'verset', refs: ['68:35'], racine: '68:35' };
  const n = controlesDepot({ type: 'VERSET', corps: bloc('les muslimīn') }, depot).find((x) => /LECTURE garde/.test(x.texte));
  assert.equal(n.niveau, 'avert'); assert.match(n.texte, /muslimīn/); assert.match(n.renvoi, /Dans LECTURE/);
  assert.ok(!controlesDepot({ type: 'VERSET', corps: bloc('la paix') }, depot).some((x) => /LECTURE garde/.test(x.texte)));
});
