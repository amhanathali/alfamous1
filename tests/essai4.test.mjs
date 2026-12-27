// Quatrième essai (25-26 déc. 2026) : dossier d'un verset sous 40 000 caractères, comptes par mot, dossier d'avant, consigne verset 5.4.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { indexerTexte, versetsDe, AVERTISSEMENT_TAILLE } from '../src/js/croiser-outils.js';
import { assemblerVerset, choisirPreuves, repartirArticlesVerset, RESERVE_CONSIGNES, LIMITE_ARTICLES } from '../src/js/depot-croise-outils.js';
import { croiserVerset } from '../src/js/croiser-verset-outils.js';
import { signatureDossier, tailleDossier, limiteDossier } from '../src/js/atelier-dossier-outils.js';
import { CONSIGNES_DEPART } from '../scripts/lib/consignes-depart.mjs';
import { CONSIGNES_V53 } from '../scripts/lib/consignes-depart-v53.mjs';
import { CONSIGNES_V54 } from '../scripts/lib/consignes-depart-v54.mjs';
import { planifier } from '../scripts/lib/consignes-miseajour.mjs';

const lire = (f) => readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8');
const T = new Map();
for (let s = 1; s <= 114; s++) T.set(s, JSON.parse(readFileSync(new URL(`../donnees/texte/${String(s).padStart(3, '0')}.json`, import.meta.url), 'utf8')));
const idx = indexerTexte(T);
const REF = '68:35'; const TROIS = ['سلم', 'جرم', 'جعل'];
const verset = (extra = {}) => {
  const c = croiserVerset(idx, REF, TROIS);
  return { c, d: { date: 'x', ref: REF, mots: TROIS.map((m) => ({ mot: m, total: versetsDe(idx, m).length, rare: false })), versets: c.versets, contexte: c.contexte, paires: c.paires, lexiques: [], interpretations: [], articles: [], mesCommentaires: '', code: 'QAF-7315', preuves: choisirPreuves(c.versets.length), incomplets: [], ...extra } };
};
const art = (titre, racines, nb, versets = []) => ({ titre, resume: 'Résumé.', adresse: `https://alfamous.ca/articles/${titre}/`, racines, versets, texte: `${titre} `.repeat(Math.ceil(nb / (titre.length + 1))).slice(0, nb) });

// ---------- 1 : la limite porte sur le dossier entier ----------
test('articles du verset : ceux qui citent le verset d\'abord, trois textes au plus, les autres avec titre et adresse', () => {
  const r = repartirArticlesVerset([art('mot1', ['سلم'], 100), art('cite1', [], 100, [REF]), art('mot2', ['جرم'], 100), art('cite2', ['سلم'], 100, [REF]), art('mot3', ['جعل'], 100), art('hors', ['كفر'], 100)], TROIS, REF, 50000);
  assert.deepEqual(r.etudient.map((x) => x.titre), ['cite1', 'cite2', 'mot1', 'mot2', 'mot3']);
  assert.deepEqual(r.etudient.map((x) => !!x.texte), [true, true, true, false, false]); // trois textes au plus
  assert.equal(r.autres, 1); assert.equal(r.coupes, 2); assert.equal(r.cites, 2);
});
test('articles du verset : le budget restant du dossier coupe les textes trop longs (le plus utile reste joint)', () => {
  const r = repartirArticlesVerset([art('cite', [], 9000, [REF]), art('mot', ['سلم'], 9000)], TROIS, REF, 10000);
  assert.deepEqual(r.etudient.map((x) => !!x.texte), [true, false]); assert.ok(r.caracteres <= 10000);
});
test('dossier de 68.35 avec sept longs articles : le dossier entier, consignes comprises, reste sous 40 000 caractères', () => {
  const sept = Array.from({ length: 7 }, (_, i) => art(`a${i}`, ['سلم'], 7000, i < 2 ? [REF] : []));
  const t = assemblerVerset(verset({ articles: sept }).d);
  assert.ok(t.length + RESERVE_CONSIGNES <= LIMITE_ARTICLES, `${t.length} + ${RESERVE_CONSIGNES}`);
  assert.equal((t.match(/^### a\d/gm) || []).length, 7); // les sept titres sont là
  assert.equal((t.match(/\(texte non joint, non exigé/g) || []).length >= 4, true);
  assert.match(t, /7 articles se rapportent à ce verset ou à ses mots décisifs \(2 le citent, les autres étudient un mot\) ; texte entier joint pour \d articles \(3 au plus, dans la limite de taille\), \d autres? avec titre et adresse seulement, non exigés?/);
  // les articles qui citent le verset sont ceux dont le texte est joint
  assert.ok(t.includes('a0 a0') && t.includes('a1 a1'));
});
test('dossier sans article : inchangé', () => {
  assert.match(assemblerVerset(verset({ articles: [] }).d), /- Articles : aucun article relié à ces mots, et aucun ne cite ce verset\./);
});
test('avertissement de taille : 40 000 pour tous les dossiers (27 déc. 2026), sous le champ', () => {
  assert.equal(limiteDossier({ depot: { code: 'X' } }), AVERTISSEMENT_TAILLE); assert.equal(limiteDossier({ depot: null }), AVERTISSEMENT_TAILLE);
  assert.equal(tailleDossier('x'.repeat(40001), limiteDossier({ depot: {} })).long, true);
  assert.equal(tailleDossier('x'.repeat(40001), limiteDossier({})).long, true);
  assert.equal(tailleDossier('x'.repeat(40000), limiteDossier({})).long, false);
  assert.match(lire('consignes.js'), /tailleDossier\(z\.value, limiteDossier\(etat\.dossier\)\)/);
  assert.match(lire('atelier-dossier.js'), /tailleDossier\(d\.texte, limiteDossier\(d\)\)/);
});

// ---------- 2 : comptes par mot ----------
test('inventaire : « جرم : dans 5 des 12 versets joints (65 dans le Coran) »', () => {
  const { c, d } = verset(); const t = assemblerVerset(d);
  for (const m of TROIS) {
    const k = c.versets.filter((v) => v.via.includes(m)).length;
    assert.ok(t.includes(`${m} : dans ${k} des ${c.versets.length} versets joints (${versetsDe(idx, m).length} dans le Coran`), m);
  }
  assert.match(t, /جرم : dans 5 des 12 versets joints \(65 dans le Coran\)/);
  assert.match(t, /سلم : dans 8 des 12 versets joints \(127 dans le Coran\)/);
});

// ---------- 3 : dossier d'avant ----------
test('dossier d\'avant : la signature change avec la source, la tâche ou le texte', () => {
  const e = () => ({ texte: 'a', source: { type: 'texte', ref: '', depot: null }, epreuve: null, dossier: { options: { lexique: true }, format: 'court' } });
  const s0 = signatureDossier(e(), 'etudier');
  assert.equal(signatureDossier(e(), 'etudier'), s0);
  assert.notEqual(signatureDossier(e(), 'verset'), s0);
  assert.notEqual(signatureDossier({ ...e(), texte: 'b' }, 'etudier'), s0);
  assert.notEqual(signatureDossier({ ...e(), source: { type: 'recherches', ref: '', depot: { racine: 'جرم' } } }, 'etudier'), s0);
});
test('dossier d\'avant : bandeau au-dessus du champ, signature posée au rassemblement', () => {
  const s = lire('atelier-dossier.js');
  assert.match(s, /data-dossier-ancien role="status" hidden>Dossier d’avant/);
  assert.equal((s.match(/marquer\(etat\)/g) || []).length, 2);
  assert.match(s, /a\.hidden = d\.signature === signatureDossier\(etat, tacheEffective\(etat\)\)/);
});

// ---------- consigne verset 5.4 ----------
const verset54 = CONSIGNES_V54.find((x) => x.id === 'verset').texte;
test('consigne verset 5.4 : les articles joints ont une place (DÉJÀ DANS ALFAMOUS, première étape) et le contradictoire se dit en AUTRE LECTURE', () => {
  assert.match(verset54, /1\. DÉJÀ DANS ALFAMOUS : chaque interprétation du verset, avec son auteur et sa date ; puis, pour chaque article joint, une ligne/);
  assert.match(verset54, /Si ta lecture contredit un article joint, dis-le ici\./);
  assert.match(verset54, /7\. QUESTIONS : trois au plus/);
  assert.match(verset54, /DONNÉES MANQUANTES/); assert.match(verset54, /4 000 caractères au plus/);
  assert.ok(!/\{(?!choix\})[a-z]+\}/.test(verset54));
});
test('consigne verset : la 5.3 installée reste reconnue (passe à la 5.4), une 5.3 modifiée est laissée', () => {
  const v53 = CONSIGNES_V53.find((x) => x.id === 'verset').texte;
  assert.notEqual(v53, verset54);
  assert.equal(planifier({ existante: { texte: v53, version: 9 }, noteTexte: null, precedents: [{ texte: v53, versionMax: 10 }], nouveau: verset54 }).action, 'mettre');
  assert.equal(planifier({ existante: { texte: `${v53} modifiée`, version: 10 }, noteTexte: null, precedents: [{ texte: v53, versionMax: 10 }], nouveau: verset54 }).action, 'garder');
});
