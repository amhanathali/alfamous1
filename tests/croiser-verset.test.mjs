// Lot D : croiser les mots d'un verset (68.35), vraies données du Coran.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { indexerTexte } from '../src/js/croiser-outils.js';
import { croiserVerset, motsDecisifs, normaliserEtatVerset, VOISINS_VERSET } from '../src/js/croiser-verset-outils.js';
import { assemblerVerset, choisirPreuves, depotPourControle, preuvesAttendues } from '../src/js/depot-croise-outils.js';
import { CONSIGNES_DEPART } from '../scripts/lib/consignes-depart.mjs';
import { valeursConsignes } from '../src/js/consignes-outils.js';

const lire = (f) => readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8');
const T = new Map();
for (let s = 1; s <= 114; s++) T.set(s, JSON.parse(readFileSync(new URL(`../donnees/texte/${String(s).padStart(3, '0')}.json`, import.meta.url), 'utf8')));
const idx = indexerTexte(T);
const REF = '68:35';

test('mots décisifs de 68.35 : les mots significatifs, les plus rares d\'abord, sans mot de liaison', () => {
  const m = motsDecisifs(idx, REF);
  assert.ok(m.length >= 2);
  assert.ok(m.every((x, i) => i === 0 || m[i - 1].total <= x.total));
  assert.ok(m.every((x) => x.rare === (x.total <= 50)));
  assert.ok(m.some((x) => x.racine === 'سلم') && m.some((x) => x.racine === 'جرم'));
});

const TROIS = ['سلم', 'جرم', 'جعل']; // les trois mots décisifs de 68.35 : paires de 8, 5 et 1 versets, 12 versets réunis
test('croiser les trois mots de 68.35 : le verset étudié est en tête (et non plus en 12e), jamais en double, avec son contexte (±2)', () => {
  const c = croiserVerset(idx, REF, TROIS);
  assert.equal(c.versets[0].ref, REF); assert.equal(c.versets[0].etude, true);
  assert.equal(c.versets.filter((x) => x.ref === REF).length, 1);
  assert.ok(c.versets.slice(1).every((x) => !x.etude));
  // ordre du Coran après la tête
  const pos = c.versets.slice(1).map((x) => idx.pos.get(x.ref)); assert.deepEqual(pos, [...pos].sort((a, b) => a - b));
  assert.deepEqual(c.paires.map((p) => p.n).sort((a, b) => b - a), [8, 5, 1]);
  assert.equal(c.versets.length, 12, '12 versets réunis, le verset étudié compris'); assert.equal(c.nbCroises, 11);
  assert.equal(idx.pos.get(REF) > idx.pos.get(c.versets[1].ref), true, '68.35 arrive après les autres dans le Coran, mais il est en tête de la liste');
  // contexte : 68.33, 68.34, 68.36, 68.37 sauf ceux déjà croisés ; jamais le verset étudié
  assert.ok(c.contexte.every((x) => x.ref.startsWith('68:') && Math.abs(Number(x.ref.split(':')[1]) - 35) <= VOISINS_VERSET && x.ref !== REF));
  const refs = new Set(c.versets.map((x) => x.ref)); assert.ok(c.contexte.every((x) => !refs.has(x.ref)), 'le contexte n\'est pas déjà compté');
  assert.equal(c.contexte.length + c.versets.filter((x) => Math.abs(Number(x.ref.split(':')[1]) - 35) <= 2 && x.ref.startsWith('68:') && !x.etude).length, 4);
});

test('le verset étudié reste dans le résultat même sans aucun croisement ; un seul mot non rare ne croise rien', () => {
  const m = motsDecisifs(idx, REF).find((x) => !x.rare);
  const c = croiserVerset(idx, REF, [m.racine]);
  assert.equal(c.versets.length, 1); assert.equal(c.versets[0].ref, REF); assert.equal(c.nbCroises, 0);
  const vide = croiserVerset(idx, REF, []); assert.equal(vide.versets.length, 1);
  assert.deepEqual(croiserVerset(idx, '999:1', ['سلم']).versets, []);
});

test('mot rare : tous ses versets sont joints, sauf si on décoche « mot rare »', () => {
  let ref = ''; let rare = null;
  for (const v of idx.liste) { rare = motsDecisifs(idx, v.ref).find((x) => x.rare && x.total > 3 && x.total < 20); if (rare) { ref = v.ref; break; } }
  assert.ok(rare, 'un verset avec un mot rare');
  const avec = croiserVerset(idx, ref, [rare.racine], { rareTous: true }); const sans = croiserVerset(idx, ref, [rare.racine], { rareTous: false });
  assert.ok(avec.versets.length >= rare.total && avec.rares.includes(rare.racine)); assert.equal(sans.versets.length, 1);
});

test('état de session : mots du verset seulement, sans doublon, abîmé → état valide', () => {
  const ok = motsDecisifs(idx, REF).map((x) => x.racine);
  assert.deepEqual(normaliserEtatVerset({ mots: [ok[0], ok[0], 'xx', 5], rareTous: false, resultats: 1 }, ok), { mots: [ok[0]], rareTous: false, resultats: true, passage: false });
  assert.equal(normaliserEtatVerset({ mots: [], passage: true }).passage, true); assert.equal(normaliserEtatVerset({ passage: 'oui' }).passage, false); // le contexte « passage » : vrai seulement si c'est vrai
  assert.deepEqual(normaliserEtatVerset('abîmé'), { mots: [], rareTous: true, resultats: false, passage: false });
});

const dossier = (extra = {}) => {
  const c = croiserVerset(idx, REF, TROIS); const preuves = choisirPreuves(c.versets.length, () => 0.3);
  return { c, preuves, d: { date: '25 déc. 2026', ref: REF, mots: [{ mot: 'سلم', total: 127, rare: false }, { mot: 'جرم', total: 65, rare: false }, { mot: 'جعل', total: 311, rare: false }], versets: c.versets, contexte: c.contexte,
    lexiques: [{ racine: 'سلم', defs: [{ auteurNom: 'Amha', date: '1 déc. 2026', texte: 'un sens' }] }, { racine: 'جرم', defs: [], erreur: 'hors ligne' }],
    interpretations: [{ auteurNom: 'Azemni', date: '3 déc. 2026', texte: 'mot à mot signé' }], mesCommentaires: '', code: 'QAF-7315', preuves, incomplets: [], ...extra } };
};
test('dépôt du verset : 68.35 en n° 1, contexte marqué et non compté, inventaire, preuves, code à la dernière ligne', () => {
  const { c, d } = dossier(); const t = assemblerVerset(d); const n = c.versets.length;
  assert.match(t, /^# Dépôt — verset 68\.35 croisé avec سلم, جرم, جعل/);
  assert.ok(t.includes('- Verset étudié : 68.35, toujours joint, en tête (n° 1).'));
  assert.match(t, new RegExp(`#### n° 1 — 68\\.35 \\(verset étudié\\)`));
  assert.match(t, new RegExp(`#### n° ${n} — \\d+\\.\\d+`)); assert.ok(!t.includes(`#### n° ${n + 1} `));
  assert.ok(t.indexOf('#### n° 1 —') < t.indexOf('Contexte, non compté :') && t.indexOf('Contexte, non compté :') < t.indexOf('#### n° 2 —'));
  assert.equal((t.match(/Contexte, non compté : /g) || []).length, c.contexte.length);
  assert.match(t, /Contexte : \d+ versets? d'avant et d'après, dans la même sourate \(jusqu'à 2 de chaque côté\)/);
  assert.match(t, /Lexique جرم : non lu \(hors ligne\)/); assert.match(t, /1 interprétation jointe, avis signés : le mot à mot qu'elles contiennent n'est pas une donnée établie/);
  assert.match(t, /## Interprétations du verset \(avis signés, pas des preuves\)\n- Azemni, 3 déc\. 2026 : mot à mot signé/);
  assert.match(t, /PREUVES DEMANDÉES : versets? n° /);
  assert.ok(/FIN DU DOSSIER\. Code : QAF-7315$/.test(t));
  assert.ok(!/#### n° \d+ — \d+:\d+/.test(t), 'références au format 68.35');
});
test('dépôt du verset : preuves attendues sur les versets joints, le dépôt gardé pour le contrôle porte le genre « verset »', () => {
  const { c, preuves } = dossier();
  const dep = depotPourControle('verset', { code: 'QAF-7315', preuves, versets: c.versets, racine: REF, mots: [] });
  assert.equal(dep.genre, 'verset'); assert.equal(dep.nbVersets, c.versets.length); assert.equal(dep.refs[0], REF);
  assert.equal(preuvesAttendues(c.versets, preuves)[0].ref.replace('.', ':'), c.versets[preuves[0] - 1].ref);
  assert.match(lire('retour-ia.js'), /VERSET: \['verset', 'croisement', 'classique'\]/);
});
test('consigne « interpréter un verset » : le verset est la valeur de {choix}, au format 68.35', () => {
  assert.equal(valeursConsignes({ tache: 'verset', texte: 'T', versets: [REF] }).choix, '68.35');
  assert.match(CONSIGNES_DEPART.find((c) => c.id === 'verset').texte, /versets « contexte » servent à comprendre la phrase/);
});

test('câblage : fiche Tafsir, Mes recherches, Atelier, consignes', () => {
  assert.match(lire('tafsir.js'), /croiser-verset-zone[\s\S]*import\('\.\/croiser-verset\.js'\)\.then\(\(m\) => m\.initCroiserVerset/);
  const p = lire('croiser-verset.js');
  assert.equal((p.match(/btn principal/g) || []).length, 1); assert.match(p, /ampouleTitre/); assert.match(p, /Réessayer/); assert.match(p, /aria-label="Versets croisés"/);
  assert.match(p, /reajusterListe\(origine/); assert.match(p, /selection-changee/);
  assert.match(p, /const cle = \(ref\) => `croiserV:\$\{ref\}`/);
  const d = lire('depot-croise.js');
  assert.match(d, /croiseV: c/); assert.match(d, /if \(etat\.source\.depot\.verset\) return lireDepotVerset/); assert.match(d, /\[calcul\.versets\[0\], \.\.\.choisis\.filter\(\(x\) => !x\.etude\)\]/);
  assert.match(lire('atelier-sources.js'), /p\?\.type === 'verset'/); // le projet choisit le dépôt : verset croisé ou racine croisée
  const c = lire('consignes.js') + lire('consignes-outils.js'); assert.match(c, /etat\.source\.depot\.verset \? 'verset' : 'etudier'/); assert.match(c, /etat\.source\.depot\.verset \? 'verset' : 'etudier'/);
});

test('K : le passage du verset remplace les versets d\'avant et d\'après ; sans passage, rien ne change', () => {
  const mots = ['سلم', 'جرم'];
  const voisins = croiserVerset(idx, REF, mots);
  assert.equal(voisins.contextePassage, false); assert.ok(voisins.contexte.length > 0);
  const passage = ['68:30', '68:31', '68:33', '68:34', '68:36', '68:37', '68:99']; // 68:99 n'existe pas : ignoré ; 68:35 n'est jamais son propre contexte
  const c = croiserVerset(idx, REF, mots, { passage: [...passage, REF] });
  assert.equal(c.contextePassage, true);
  assert.deepEqual(c.contexte.map((x) => x.ref).filter((r) => r !== '68:36' && r !== '68:34').every((r) => passage.includes(r)), true);
  assert.ok(c.contexte.every((x) => x.ref !== REF && x.ref !== '68:99' && x.ar), 'jamais le verset étudié, jamais un verset inconnu, toujours l\'arabe copié des données');
  assert.ok(c.contexte.some((x) => x.ref === '68:30'), 'le passage va plus loin que deux versets de chaque côté');
  assert.equal(croiserVerset(idx, REF, mots, { passage: [] }).contexte.length, 0, 'passage d\'un seul verset : aucun contexte');
  assert.deepEqual(croiserVerset(idx, REF, mots, { passage: null }).contexte, voisins.contexte, 'carte illisible : les voisins, comme avant');
  assert.deepEqual(c.versets.map((x) => x.ref), voisins.versets.map((x) => x.ref), 'les versets croisés ne changent pas');
  const t = assemblerVerset({ date: 'x', ref: REF, mots: [], versets: c.versets, contexte: c.contexte, contextePassage: true, proches: [], endroits: [], code: 'ABC', preuves: [] });
  assert.match(t, /du passage du verset étudié \(carte des thèmes/); assert.doesNotMatch(t, /d'avant et d'après, dans la même sourate/);
});
