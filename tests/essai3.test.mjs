// Troisième essai réel (25 déc. 2026) : lot D et « mon propre sens », sept corrections et consignes version 5.3.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { indexerTexte, croiserRacine, versetsDe } from '../src/js/croiser-outils.js';
import { assemblerEpreuve, decouperBlocs, assemblerVerset, choisirPreuves, depotPourControle, repartirArticles } from '../src/js/depot-croise-outils.js';
import { croiserVerset, phrasePaire, peutCroiser, motsDecisifs, TRES_FREQUENT } from '../src/js/croiser-verset-outils.js';
import { controler, lireReponse, LIMITE_BLOC, LIMITE_EPREUVE } from '../src/js/retour-ia-outils.js';
import { controlesDepot } from '../src/js/retour-controle-outils.js';
import { CONSIGNES_DEPART } from '../scripts/lib/consignes-depart.mjs';
import { CONSIGNES_V52 } from '../scripts/lib/consignes-depart-v52.mjs';
import { CONSIGNES_V54 } from '../scripts/lib/consignes-depart-v54.mjs';
import { planifier } from '../scripts/lib/consignes-miseajour.mjs';

const lire = (f) => readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8');
const T = new Map();
for (let s = 1; s <= 114; s++) T.set(s, JSON.parse(readFileSync(new URL(`../donnees/texte/${String(s).padStart(3, '0')}.json`, import.meta.url), 'utf8')));
const idx = indexerTexte(T);
const REF = '68:35'; const TROIS = ['سلم', 'جرم', 'جعل'];
const tous = versetsDe(idx, 'سلم').map((i) => ({ ref: idx.liste[i].ref, ar: idx.liste[i].ar }));

// ---------- 1 : épreuve par blocs ----------
test('blocs : 40 versets ou moins = un seul bloc ; 127 = 4 blocs de 32 au plus, sans trou ni recouvrement', () => {
  assert.deepEqual(decouperBlocs(40), [[0, 40]]); assert.deepEqual(decouperBlocs(10), [[0, 10]]);
  assert.deepEqual(decouperBlocs(127), [[0, 32], [32, 64], [64, 96], [96, 127]]);
  for (const n of [41, 64, 65, 79, 100, 127, 300]) {
    const b = decouperBlocs(n); assert.ok(b.every(([x, y]) => y - x <= 32 && y > x), String(n)); assert.equal(b[0][0], 0); assert.equal(b.at(-1)[1], n);
    b.forEach((x, i) => i && assert.equal(x[0], b[i - 1][1]));
  }
});
test('dépôt d\'épreuve : « Bloc k sur K (n° a à b) », tous les n° une fois, un seul dépôt, code en dernière ligne', () => {
  const d = { date: 'x', racine: 'سلم', sens: 'un sens', totalRacine: 127, versets: tous, etudies: 0, tous: true, code: 'AAA-1111', preuves: choisirPreuves(127), incomplets: [] };
  const t = assemblerEpreuve(d);
  assert.match(t, /### Bloc 1 sur 4 \(n° 1 à 32\)/); assert.match(t, /### Bloc 4 sur 4 \(n° 97 à 127\)/);
  assert.match(t, /rangés en 4 blocs de 32 au plus : traite un seul bloc par message/);
  for (let i = 1; i <= 127; i++) assert.equal((t.match(new RegExp(`#### n° ${i} — `, 'g')) || []).length, 1, `n° ${i}`);
  assert.ok(t.indexOf('### Bloc 2 sur 4') < t.indexOf('#### n° 33 —') && t.indexOf('#### n° 32 —') < t.indexOf('### Bloc 2 sur 4'));
  assert.ok(/FIN DU DOSSIER\. Code : AAA-1111$/.test(t));
  const petit = assemblerEpreuve({ ...d, versets: tous.slice(0, 40), preuves: choisirPreuves(40) });
  assert.ok(!petit.includes('### Bloc') && !petit.includes('rangés en'), 'jusqu\'à 40 versets : un seul bloc, rien de plus');
});

// ---------- 2 : limite de l'épreuve ----------
test('limite des blocs : 12 000 caractères pour l\'ÉPREUVE (non publiée), 4 000 pour les autres', () => {
  assert.equal(LIMITE_BLOC, 4000); assert.equal(LIMITE_EPREUVE, 12000);
  const ctx = { racines: new Set(['سلم']), sourates: [] };
  const bloc = (type, n) => ({ type, cle: 'سلم', corps: 'x'.repeat(n), html: '', ferme: true });
  assert.deepEqual(controler(bloc('ÉPREUVE', 7583), ctx), []);
  assert.deepEqual(controler(bloc('ÉPREUVE', 12000), ctx), []);
  assert.match(controler(bloc('ÉPREUVE', 12001), ctx).join(' '), /12\s?001 caractères : 12\s?000 au plus/);
  assert.match(controler(bloc('LEXIQUE', 4001), ctx).join(' '), /4\s?000 au plus/);
});

// ---------- 3 : paires et mot très fréquent ----------
test('68.35 : سلم + جرم = seulement le verset étudié ; سلم + جعل : 7 autres ; جرم + جعل : 4 autres', () => {
  const c = croiserVerset(idx, REF, TROIS);
  const p = Object.fromEntries(c.paires.map((x) => [`${x.a}+${x.b}`, x.autres]));
  assert.equal(p['سلم+جرم'], 0); assert.equal(p['سلم+جعل'], 7); assert.equal(p['جرم+جعل'], 4);
  assert.equal(phrasePaire(c.paires[0]), 'سلم + جرم : seulement le verset étudié (aucun autre verset ne les réunit)');
  assert.equal(phrasePaire({ a: 'سلم', b: 'جعل', autres: 7 }), 'سلم + جعل : 7 autres versets');
  assert.equal(phrasePaire({ a: 'a', b: 'b', autres: 1 }), 'a + b : 1 autre verset');
  assert.equal(motsDecisifs(idx, REF).find((m) => m.racine === 'جعل').total > TRES_FREQUENT, true);
});
const verset = (extra = {}) => {
  const c = croiserVerset(idx, REF, TROIS);
  return { c, d: { date: 'x', ref: REF, mots: TROIS.map((m) => ({ mot: m, total: versetsDe(idx, m).length, rare: false })), versets: c.versets, contexte: c.contexte, paires: c.paires, lexiques: [], interpretations: [], articles: [], mesCommentaires: '', code: 'QAF-7315', preuves: choisirPreuves(c.versets.length), incomplets: [], ...extra } };
};
test('dépôt du verset : paires comptées et mot très fréquent dits dans l\'inventaire', () => {
  const t = assemblerVerset(verset().d);
  assert.match(t, /Versets qui réunissent chaque paire de mots, en plus du verset étudié : سلم \+ جرم : seulement le verset étudié \(aucun autre verset ne les réunit\) ; سلم \+ جعل : 7 autres versets ; جرم \+ جعل : 4 autres versets\./);
  assert.match(t, /Mot très fréquent : جعل \(311 versets\) rapproche peu/);
  assert.ok(!/Mot très fréquent : (سلم|جرم)/.test(t));
});

// ---------- 4 : articles du verset ----------
const art = (titre, racines, texte) => ({ titre, resume: 'Résumé à ne pas joindre.', adresse: `https://alfamous.ca/articles/${titre}/`, racines, texte });
test('dépôt du verset : texte entier des articles qui étudient un des mots décisifs, les autres comptés ; l\'inventaire le dit', () => {
  const r = repartirArticles([art('a', ['سلم'], 'TEXTE A'), art('b', ['جرم', 'x'], 'TEXTE B'), art('c', ['كفر'], 'TEXTE C')], TROIS);
  assert.deepEqual(r.etudient.map((x) => x.titre), ['a', 'b']); assert.equal(r.autres, 1);
  const t = assemblerVerset(verset({ articles: [art('a', ['سلم'], 'TEXTE A'), art('b', ['جرم'], 'TEXTE B'), art('c', ['كفر'], 'TEXTE C')] }).d);
  assert.match(t, /- Articles : 2 articles se rapportent à ce verset ou à ses mots décisifs \(0 le cite, les autres étudient un mot\) ; texte entier joint pour 2 articles \(3 au plus, dans la limite de taille\), aucun autre, et 1 article sans lien avec le verset ni ses mots \(non joint, non exigé\)\./);
  assert.match(t, /## Articles qui étudient un des mots décisifs[^\n]*\n\n### a — [^\n]*\nTEXTE A\n\n### b — [^\n]*\nTEXTE B/);
  assert.ok(!t.includes('TEXTE C') && !t.includes('Résumé à ne pas joindre'));
  assert.match(assemblerVerset(verset({ articles: [] }).d), /- Articles : aucun article relié à ces mots, et aucun ne cite ce verset\./);
  assert.match(assemblerVerset(verset({ articles: null }).d), /- Articles : non demandés\./);
  assert.match(lire('depot-croise.js'), /articlesLies\(\{ racines: ce\.mots, refs: \[ref\] \}\)/);
});

// ---------- 5 : un seul mot ----------
test('un seul mot coché : « Coche un deuxième mot », sauf un mot rare qui apporte tous ses versets', () => {
  const non = motsDecisifs(idx, REF).find((m) => !m.rare).racine;
  assert.equal(peutCroiser(croiserVerset(idx, REF, [non]), [non]), false);
  assert.equal(peutCroiser(croiserVerset(idx, REF, TROIS), TROIS), true);
  let rare = null; let ref = ''; for (const v of idx.liste) { rare = motsDecisifs(idx, v.ref).find((x) => x.rare && x.total > 3 && x.total < 20); if (rare) { ref = v.ref; break; } }
  assert.equal(peutCroiser(croiserVerset(idx, ref, [rare.racine]), [rare.racine]), true);
  assert.equal(peutCroiser(croiserVerset(idx, ref, [rare.racine], { rareTous: false }), [rare.racine]), false);
  const p = lire('croiser-verset.js');
  assert.match(p, /Coche un deuxième mot pour croiser/); assert.match(p, /disabled = !pret/); assert.match(p, /mot très fréquent/);
});

// ---------- 6 : « Remplacer » principal depuis Mes recherches ----------
test('« Il y a déjà du texte » : depuis Mes recherches, Remplacer est le bouton principal ; ailleurs rien ne change', () => {
  const s = lire('atelier-source.js');
  assert.match(s, /remplacerD \? '<button type="button" class="btn" data-choix="ajouter">Ajouter à la suite<\/button><button type="button" class="btn principal" data-choix="remplacer">Remplacer<\/button>'/);
  assert.match(s, /class="btn danger" data-choix="remplacer">Remplacer<\/button><button type="button" class="btn principal" data-choix="ajouter">/);
  assert.equal((s.match(/btn principal/g) || []).length >= 2, true);
  const a = lire('atelier-sources.js');
  assert.match(a, /\{ remplacerD: true \}/);
});

// ---------- 7 : contrôle du bloc [VERSET] ----------
test('bloc [VERSET] : mot moitié latin moitié arabe et références hors dossier signalés, sans bloquer', () => {
  const { c, d } = verset();
  const dep = depotPourControle('verset', { code: 'QAF-7315', preuves: choisirPreuves(c.versets.length), versets: c.versets, racine: REF, mots: [], contexte: c.contexte });
  assert.ok(dep.contexte.includes('68:34') || dep.contexte.length === 4);
  const corps = 'LECTURE : x\nMOTS DÉCISIFS :\n- jرم (jurm) : agit ; 68.35, 68.36, 5.111\nAPPUIS : 68.35\nCONTEXTE : 68.34\nAUTRE LECTURE : rien\nDONNÉES MANQUANTES : rien\nSTATUT : à valider';
  const notes = controlesDepot({ type: 'VERSET', cle: '68.35', corps }, dep);
  const t = notes.map((n) => n.texte).join('\n');
  assert.match(t, /Mot moitié en lettres latines, moitié en arabe \(copie ratée\) : « jرم »/);
  assert.match(t, /Références qui ne sont pas dans le dossier : 5:111/);
  assert.ok(!/Références qui ne sont pas dans le dossier : [^\n]*68\.3[4-6]/.test(t), 'les versets joints et le contexte sont connus');
  assert.ok(notes.filter((n) => n.niveau === 'avert' && n.renvoi).length >= 2);
  const propre = controlesDepot({ type: 'VERSET', cle: '68.35', corps: 'LECTURE : x\nMOTS DÉCISIFS :\n- جرم (jurm) : agit ; 68.35\nAPPUIS : 68.35\nCONTEXTE : 68.34\nAUTRE LECTURE : rien\nDONNÉES MANQUANTES : rien\nSTATUT : à valider' }, dep);
  assert.ok(propre.every((n) => !/latines|ne sont pas dans le dossier/.test(n.texte)));
  assert.deepEqual(controlesDepot({ type: 'VERSET', cle: '2.178', corps }, { code: 'x', refs: [], nbVersets: 0 }).filter((n) => /latines|dossier/.test(n.texte)), [], 'dossier classique : rien à comparer');
});

// ---------- consignes 5.3 ----------
test('consignes 5.3 : seules « verset » et « éprouver » changent ; la 5.2 intacte passe à la 5.3, une consigne ou une note modifiée est gardée', () => {
  const par = (l, id) => l.find((c) => c.id === id).texte;
  for (const c of CONSIGNES_V54) if (!['verset', 'eprouver'].includes(c.id)) assert.equal(c.texte, par(CONSIGNES_V52, c.id), c.id);
  assert.notEqual(par(CONSIGNES_V54, 'verset'), par(CONSIGNES_V52, 'verset')); assert.notEqual(par(CONSIGNES_V54, 'eprouver'), par(CONSIGNES_V52, 'eprouver'));
  const v = par(CONSIGNES_V54, 'verset'); const e = par(CONSIGNES_V54, 'eprouver');
  assert.match(v, /^TÂCHE : interpréter un verset par croisement/); assert.match(v, /Les versets croisés sont ta matière principale, pas du hors tâche/);
  assert.match(v, /3\. CROISEMENTS : pour chaque paire de mots[^\n]*aucun autre verset ne la confirme/); assert.match(v, /moitié en lettres latines, moitié en arabe/);
  assert.match(v, /\nCONTEXTE : références, ou « rien »\./);
  assert.match(e, /PHASE 2, par blocs\. Le dossier range les versets en blocs de 32 au plus/); assert.match(e, /Bloc 1 sur 4 terminé/);
  assert.match(e, /10 000 caractères au plus/); assert.match(e, /Accorde le sens à la phrase/);
  const precedents = [{ texte: par(CONSIGNES_V52, 'verset'), versionMax: 8 }];
  const n = par(CONSIGNES_V54, 'verset');
  assert.equal(planifier({ existante: { texte: par(CONSIGNES_V52, 'verset'), version: 3 }, noteTexte: par(CONSIGNES_V52, 'verset'), precedents, nouveau: n }).action, 'mettre');
  assert.equal(planifier({ existante: { texte: 'modifiée', version: 3 }, precedents, nouveau: n }).action, 'garder');
  assert.match(planifier({ existante: { texte: par(CONSIGNES_V52, 'verset'), version: 3 }, noteTexte: 'ma note', precedents, nouveau: n }).pourquoi, /note Skill_/);
  assert.match(readFileSync(new URL('../scripts/installer-consignes.mjs', import.meta.url), 'utf8'), /\[CONSIGNES_V52, 8\]/);
});

test('retour de l\'IA : références « 2:3 » et « 2.3 » acceptées, dans les blocs comme dans le dépôt (anciennes réponses)', () => {
  const corps = (r) => `LECTURE : x\nMOTS DÉCISIFS :\n- جرم (jurm) : agit ; ${r(35)}\nAPPUIS : ${r(35)}\nCONTEXTE : ${r(34)}\nAUTRE LECTURE : rien\nDONNÉES MANQUANTES : rien\nSTATUT : à valider`;
  const dep = { code: 'x', verset: '68:35', refs: ['68:35'], contexte: ['68:34'], nbVersets: 1 };
  for (const cle of ['68:35', '68.35']) {
    for (const r of [(v) => `68:${v}`, (v) => `68.${v}`]) {
      assert.deepEqual(controlesDepot({ type: 'VERSET', cle, corps: corps(r) }, dep).filter((n) => /ne sont pas dans le dossier/.test(n.texte)), [], cle);
      const lu = lireReponse(`[VERSET ${cle}]\n${corps(r)}\n[FIN]`).blocs[0];
      assert.equal(lu.type, 'VERSET'); assert.equal(lu.cle.replace('.', ':'), '68:35');
    }
  }
});
