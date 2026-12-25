// Éprouver un sens (lot F) : le dépôt des versets restants (79 pour سلم après 48 versets étudiés), le contrôle au retour, les boutons.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { indexerTexte, croiserRacine, versetsDe } from '../src/js/croiser-outils.js';
import { assemblerEpreuve, choisirPreuves, depotPourControle, preuvesAttendues } from '../src/js/depot-croise-outils.js';
import { controlesDepot, epreuveProposee, resumeEpreuve, verifierRubriques } from '../src/js/retour-controle-outils.js';
import { lireReponse } from '../src/js/retour-ia-outils.js';
import { dejaEtudies } from '../src/js/epreuve.js';
import { CONSIGNES_DEPART } from '../scripts/lib/consignes-depart.mjs';
import { valeursConsignes, assemblerConsignes } from '../src/js/consignes-outils.js';

const T = new Map();
for (let s = 1; s <= 114; s++) T.set(s, JSON.parse(readFileSync(new URL(`../donnees/texte/${String(s).padStart(3, '0')}.json`, import.meta.url), 'utf8')));
const idx = indexerTexte(T);
const etude = croiserRacine(idx, 'سلم', ['أمن', 'كفر', 'شرك', 'ظلم', 'جرم']).versets;
const tous = versetsDe(idx, 'سلم').map((i) => idx.liste[i]);
const refsEtude = new Set(etude.map((v) => v.ref));
const restants = tous.filter((v) => !refsEtude.has(v.ref)).map((v) => ({ ref: v.ref, ar: v.ar }));
const sens = 'Mettre en paix en se plaçant du côté de ce qui préserve.';

test('versets restants de سلم : 127 moins les 48 étudiés = 79, sans aucun étudié', () => {
  assert.equal(tous.length, 127); assert.equal(etude.length, 48); assert.equal(restants.length, 79);
  assert.ok(restants.every((v) => !refsEtude.has(v.ref)));
});

test('dépôt de l\'épreuve : sens, inventaire, versets numérotés n° 1 à n° 79, preuves, code de fin', () => {
  const preuves = choisirPreuves(restants.length, () => 0.5);
  const t = assemblerEpreuve({ date: '25 déc.', racine: 'سلم', sens, totalRacine: 127, versets: restants, etudies: 48, tous: false, code: 'ABC-1234', preuves });
  assert.ok(t.indexOf('## SENS À ÉPROUVER') < t.indexOf('## INVENTAIRE') && t.indexOf('PREUVES DEMANDÉES') < t.indexOf('#### n° 1 '));
  assert.ok(t.includes(sens));
  assert.match(t, /79 versets annoncés, dont le texte arabe est joint/);
  assert.match(t, /48 versets ont déjà servi à trouver ce sens : ils ne sont pas joints/);
  assert.match(t, /#### n° 79 — \d+\.\d+/);
  assert.ok(!/\[\d+\/\d+\]/.test(t));
  assert.ok(t.trimEnd().endsWith('FIN DU DOSSIER. Code : ABC-1234'));
  assert.match(t, /PREUVES DEMANDÉES : versets n° \d+, n° \d+ et n° \d+\./);
});

test('épreuve sur tous les versets : dit que c\'est une conversation neuve ; sans sens, le dossier le signale', () => {
  const t = assemblerEpreuve({ date: 'x', racine: 'سلم', sens: '', totalRacine: 127, versets: tous.map((v) => ({ ref: v.ref, ar: v.ar })), etudies: 0, tous: true, code: 'ABC-1234', preuves: [], incomplets: ['dossier d\'étude introuvable'] });
  assert.match(t, /Épreuve sur tous les versets de la racine.*conversation neuve/);
  assert.match(t, /\(aucun sens donné\)/);
  assert.match(t, /## ⚠ Dépôt incomplet\n- dossier d'étude introuvable/);
  assert.match(t, /#### n° 127 — /);
});

test('consigne « Éprouver un sens » : {choix} reçoit le sens, jamais la racine', () => {
  const p = CONSIGNES_DEPART.find((c) => c.id === 'eprouver');
  assert.match(p.texte, /Sens à éprouver : \{choix\}/);
  const v = valeursConsignes({ tache: 'eprouver', texte: 'T', racines: ['سلم'] }); v.choix = sens;
  const texte = assemblerConsignes({ liste: CONSIGNES_DEPART, tache: 'eprouver', valeurs: v });
  assert.ok(texte.includes(`Sens à éprouver : ${sens}`) && texte.includes('[ÉPREUVE عبد]'));
});

const bloc = (extra = {}) => `SENS ÉPROUVÉ : ${sens}\nTIENT : ${extra.tient ?? restants.slice(0, 70).map((v) => v.ref.replace(':', '.')).join(', ')}\nRÉSISTE :\n${extra.resiste ?? restants.slice(70, 75).map((v) => `- ${v.ref.replace(':', '.')} : raison`).join('\n')}\nNE SAIS PAS : ${extra.nsp ?? restants.slice(75).map((v) => v.ref.replace(':', '.')).join(', ')}\nLES PLUS FAIBLES : 2.1\nAVIS : ${extra.avis ?? 'préciser'}\nSENS PRÉCISÉ : ${extra.precis ?? 'une phrase plus fine'}`;
const depotEp = () => ({ ...depotPourControle('epreuve', { code: 'ABC-1234', preuves: [1, 40, 79], versets: restants, racine: 'سلم', etudies: 48 }) });

test('retour de l\'épreuve : 79 sur 79 comptés par Alfamous, avec les 48 déjà étudiés = 127 ; absent et double nommés', () => {
  const dep = depotEp();
  const ok = controlesDepot({ type: 'ÉPREUVE', cle: 'سلم', corps: bloc() }, dep);
  assert.ok(ok.some((n) => n.niveau === 'ok' && /79 versets éprouvés sur 79 : 70 tiennent, 5 résistent, 4 ne se décident pas ; avis : préciser/.test(n.texte)), JSON.stringify(ok));
  assert.ok(ok.some((n) => /confronté aux 127 versets de la racine ; 5 résistent/.test(n.texte)));
  assert.ok(verifierRubriques(bloc(), 'ÉPREUVE').ok);
  const manque = controlesDepot({ type: 'ÉPREUVE', cle: 'سلم', corps: bloc({ nsp: 'rien' }) }, dep);
  assert.ok(manque.some((n) => n.renvoi && /TIENT, RÉSISTE ou NE SAIS PAS/.test(n.renvoi)));
  const double = controlesDepot({ type: 'ÉPREUVE', cle: 'سلم', corps: bloc({ nsp: `${restants[0].ref.replace(':', '.')}` }) }, dep);
  assert.ok(double.some((n) => /plus d'une fois/.test(n.texte)));
  const sans = controlesDepot({ type: 'ÉPREUVE', cle: 'سلم', corps: 'SENS ÉPROUVÉ : x\nTIENT : 2.1' }, dep);
  assert.ok(sans.some((n) => /Il manque les rubriques/.test(n.texte)));
});

test('boutons : un sens trouvé s\'éprouve sur les restants ; un sens précisé, sur tous ; rien sans sens ni après une erreur', () => {
  const lex = { type: 'LEXIQUE', cle: 'سلم', corps: `SENS : ${sens}\nFAMILLES : x` };
  assert.deepEqual(epreuveProposee(lex), { racine: 'سلم', sens, tous: false, libelle: 'Éprouver ce sens sur les versets restants' });
  assert.equal(epreuveProposee({ ...lex, corps: 'SENS : pas de sens unique trouvé\nFAMILLES : x' }), null);
  assert.equal(epreuveProposee({ ...lex, corps: 'FAMILLES : x' }), null);
  const e = epreuveProposee({ type: 'ÉPREUVE', cle: 'سَلْم', corps: bloc() });
  assert.deepEqual([e.racine, e.sens, e.tous], ['سلم', 'une phrase plus fine', true]);
  assert.equal(epreuveProposee({ type: 'ÉPREUVE', cle: 'سلم', corps: bloc({ precis: 'rien', avis: 'garder' }) }), null);
  assert.equal(epreuveProposee({ type: 'VERSET', cle: '2.1', corps: 'x' }), null);
});

test('versets déjà étudiés : ceux du dépôt d\'étude le plus récent de la racine, sinon on ne sait pas (null)', () => {
  const etu = depotPourControle('croisement', { code: 'AAA-1111', preuves: [1], versets: etude, racine: 'سلم', mots: [] });
  assert.equal(dejaEtudies('سلم', [etu]).length, 48);
  assert.equal(dejaEtudies('جرم', [etu]), null);
  assert.equal(dejaEtudies('سلم', [{ ...etu, genre: 'epreuve' }]), null, 'un dépôt d\'épreuve n\'est pas une étude');
  assert.equal(preuvesAttendues(restants, [1])[0].ref, restants[0].ref.replace(':', '.'));
});

test('lecture de la réponse : le bloc [ÉPREUVE سلم] est lu entier, sans verset ni arabe publié', () => {
  const r = lireReponse(`[ÉPREUVE سلم]\n${bloc()}\n[FIN]`);
  assert.equal(r.blocs.length, 1);
  assert.equal(r.blocs[0].type, 'ÉPREUVE'); assert.equal(r.blocs[0].ferme, true);
  assert.equal(resumeEpreuve(r.blocs[0].corps).tient, 70);
});

test('câblage : boutons du retour, lancerEpreuve, fenêtre « tous les versets ont servi », sens dans les consignes', () => {
  const lire = (f) => readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8');
  assert.match(lire('retour-ia.js'), /data-epreuve=/);
  assert.match(lire('retour-ia.js'), /Tous les versets ont servi/);
  assert.match(lire('retour-ia.js'), /nouvelle conversation/);
  assert.match(lire('atelier-dossier.js'), /export async function lancerEpreuve/);
  assert.match(lire('atelier-dossier.js'), /preparerEpreuve\(etat, etat\.epreuve\)/);
  assert.match(lire('consignes.js'), /valeurs\.choix = etat\.epreuve\.sens/);
});
