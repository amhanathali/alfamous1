// Dépôt version 4 d'une racine croisée et contrôle du retour de l'IA (lot E) : fonctions pures, vraies données du Coran.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { indexerTexte, croiserRacine, chiffresMot, versetsDe } from '../src/js/croiser-outils.js';
import { assemblerCroise, genererCode, choisirPreuves, phrasePreuves, preuvesAttendues, dernierMot } from '../src/js/depot-croise-outils.js';
import { lireRubriques, verifierRubriques, referencesDe, verifierControle, couverture, demandeRenvoi, statutLu, controlesDepot } from '../src/js/retour-controle-outils.js';
import { lireReponse } from '../src/js/retour-ia-outils.js';

const T = new Map();
for (let s = 1; s <= 114; s++) T.set(s, JSON.parse(readFileSync(new URL(`../donnees/texte/${String(s).padStart(3, '0')}.json`, import.meta.url), 'utf8')));
const idx = indexerTexte(T);
const croise = croiserRacine(idx, 'سلم', ['أمن', 'كفر', 'شرك', 'ظلم', 'جرم'], { voisins: 1 });
const mots = ['أمن', 'كفر', 'شرك', 'ظلم', 'جرم'].map((m) => ({ mot: m, marque: m === 'جرم' ? 'opposé' : 'proche', ...chiffresMot(idx, 'سلم', m) }));
const aleaFixe = (...v) => { let i = 0; return () => v[i++ % v.length]; };

test('code de fin : trois lettres, tiret, quatre chiffres, sans I ni O', () => {
  for (let i = 0; i < 200; i++) assert.match(genererCode(), /^[A-HJ-NP-Z]{3}-\d{4}$/);
  assert.equal(genererCode(aleaFixe(0, 0, 0, 0.5, 0.5, 0.5, 0.5)), 'AAA-5555');
});

test('preuves : un numéro dans chaque tiers, tous si moins de quatre versets, aucun sans verset', () => {
  for (let i = 0; i < 200; i++) {
    const [a, b, c] = choisirPreuves(127);
    assert.ok(a >= 1 && a <= 42 && b >= 43 && b <= 84 && c >= 85 && c <= 127, `${a} ${b} ${c}`);
  }
  assert.deepEqual(choisirPreuves(0), []);
  assert.deepEqual(choisirPreuves(2), [1, 2]);
  assert.equal(phrasePreuves([40, 88, 121]), 'versets numérotés 40, 88 et 121');
  assert.equal(phrasePreuves([1]), 'versets numérotés 1');
});

const dossier = (extra = {}) => {
  const preuves = choisirPreuves(croise.versets.length, aleaFixe(0.3));
  return { d: { date: '25 déc. 2026', racine: 'سلم', totalRacine: versetsDe(idx, 'سلم').length, mots, voisins: 1, versets: croise.versets, nbCroisement: croise.versets.length, horsListe: 0,
    lexiques: [{ racine: 'سلم', defs: [{ auteurNom: 'Amha', date: '1 déc. 2026', texte: 'un sens' }] }, { racine: 'أمن', defs: [] }, { racine: 'كفر', defs: [], erreur: 'hors ligne' }], articles: [{ titre: 'muslim VS mujrim', resume: '', adresse: 'https://alfamous.ca/articles/x/' }], mesCommentaires: '', code: 'QAF-7315', preuves, ...extra }, preuves };
};

test('dépôt : inventaire en tête, versets numérotés, preuves, voisins marqués, code à la dernière ligne', () => {
  const { d } = dossier(); const t = assemblerCroise(d); const n = croise.versets.length;
  assert.ok(n > 40);
  assert.ok(t.indexOf('## INVENTAIRE') < t.indexOf('PREUVES DEMANDÉES') && t.indexOf('PREUVES DEMANDÉES') < t.indexOf('#### [1/'));
  assert.match(t, new RegExp(`#### \\[1/${n}\\] \\d+\\.\\d+`));
  assert.match(t, new RegExp(`#### \\[${n}/${n}\\] \\d+\\.\\d+`));
  assert.ok(t.trimEnd().endsWith('FIN DU DOSSIER. Code : QAF-7315'));
  assert.match(t, /Racine سلم : 127 versets dans le Coran ; \d+ versets annoncés/);
  assert.match(t, /Lexique سلم : 1 sens publié/);
  assert.match(t, /Lexique أمن : vide : aucun sens publié/);
  assert.match(t, /Lexique كفر : non lu \(hors ligne\)/, '« vide » et « non lu » sont deux choses différentes');
  assert.match(t, /جرم : opposé/);
  assert.match(t, /hypothèse de départ du membre, jamais un fait/);
  assert.ok(t.includes('Voisin, pour le contexte, non compté : 36.59 (contient جرم)'));
  assert.ok(!/ZARB|translittération/i.test(t));
  assert.ok(t.includes('muslim VS mujrim — https://alfamous.ca/articles/x/'));
  // références au format 2.178 : jamais 2:178 dans les en-têtes
  assert.ok(!/#### \[\d+\/\d+\] \d+:\d+/.test(t));
});

test('dépôt : choisis hors du croisement dits non joints, mots sans marque, dossier sans verset signalé', () => {
  const t1 = assemblerCroise(dossier({ horsListe: 7 }).d);
  assert.match(t1, /7 versets choisis par ailleurs \(autre recherche\) ne sont pas joints/);
  const t2 = assemblerCroise(dossier({ mots: [{ mot: 'أمن', marque: '', communs: 31, total: 722 }] }).d);
  assert.match(t2, /أمن : sans hypothèse/);
  const t3 = assemblerCroise(dossier({ versets: [], preuves: [], incomplets: ['Aucun verset choisi.'] }).d);
  assert.match(t3, /## ⚠ Dépôt incomplet\n- Aucun verset choisi\./);
  assert.match(t3, /PREUVES DEMANDÉES : aucune/);
});

test('preuves attendues : référence au format 2.178 et dernier mot arabe copié des données', () => {
  const { d, preuves } = dossier(); const att = preuvesAttendues(d.versets, preuves);
  assert.equal(att.length, 3);
  for (const p of att) { assert.match(p.ref, /^\d+\.\d+$/); assert.ok(p.dernierMot.length > 0); }
  assert.equal(dernierMot('بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ'), 'ٱلرَّحْمَٰنِ');
});

// ---------- Retour : fiche [CONTRÔLE] ----------
const depotAttendu = () => { const { d, preuves } = dossier(); return { code: d.code, preuves: preuvesAttendues(d.versets, preuves), nbVersets: d.versets.length, refs: d.versets.map((v) => v.ref), racine: 'سلم', contientRacine: (r) => versetsDe(idx, 'سلم').includes(idx.pos.get(r)) }; };
const fiche = (code, preuves, versets) => `CODE DE FIN : ${code}\nPREUVES DE LECTURE : ${preuves}\nÀ ÉTUDIER : سلم\nHORS TÂCHE : rien\nVERSETS : ${versets}\nLEXIQUE : lu\nINTERPRÉTATIONS : vides\nARTICLES : résumé seulement\nPAGES OUVERTES SUR LE WEB : aucune\nMANQUE : rien\nDÉCISION : COMPLET`;

test('fiche [CONTRÔLE] : bon code et bonnes preuves = ok ; mauvais code, preuve fausse ou « pas trouvé » = écart nommé', () => {
  const dep = depotAttendu();
  const bonnes = dep.preuves.map((p) => `n° ${p.n} : ${p.ref} ${p.dernierMot}`).join('\n');
  const n = dep.nbVersets;
  assert.deepEqual(verifierControle(fiche('QAF-7315', bonnes, `${n} sur ${n}`), dep).problemes, []);
  assert.match(verifierControle(fiche('pas trouvé', bonnes, `${n} sur ${n}`), dep).problemes[0], /n'a pas trouvé le code de fin/);
  assert.match(verifierControle(fiche('QAF-0000', bonnes, `${n} sur ${n}`), dep).problemes[0], /QAF-0000.*QAF-7315/);
  const fausse = dep.preuves.map((p, i) => `n° ${p.n} : ${p.ref} ${i === 0 ? 'خطأ' : p.dernierMot}`).join('\n');
  assert.match(verifierControle(fiche('QAF-7315', fausse, `${n} sur ${n}`), dep).problemes[0], /Preuve fausse pour/);
  assert.match(verifierControle(fiche('QAF-7315', bonnes, `90 sur ${n}`), dep).problemes[0], new RegExp(`annonce 90 versets sur ${n}, le dossier en contient ${n}`));
  assert.equal(verifierControle(fiche('QAF-7315', 'pas trouvé', ''), dep).ok, false);
});

test('lecture de la réponse : [ÉPREUVE racine] et [CONTRÔLE] reconnus, avec ou sans accent', () => {
  const r = lireReponse('[CONTRÔLE]\nCODE DE FIN : QAF-7315\n[FIN]\n```txt\n[ÉPREUVE سلم]\nTIENT : 2.1\n[FIN]\n```\n[EPREUVE عبد]\nTIENT : 3.1\n[FIN]\n[controle]\nx\n[FIN]');
  assert.deepEqual(r.blocs.map((b) => [b.type, b.cle]), [['CONTRÔLE', ''], ['ÉPREUVE', 'سلم'], ['ÉPREUVE', 'عبد'], ['CONTRÔLE', '']]);
  assert.ok(r.blocs.every((b) => b.ferme));
});

// ---------- Retour : rubriques et couverture ----------
const bloc = (extra = '') => `SENS : un sens.\nBASE : 48 sur 127\nCROISEMENTS :\n- أمن : proche ; 2.208\nFAMILLES :\n- paix : 2.208, 2.112\nRÉSISTE : rien\nNON CLASSÉS : 3.19\nÉCARTS : rien\nDONNÉES MANQUANTES : rien\nSTATUT : ${extra || 'provisoire'}`;

test('rubriques : manquante nommée avec la phrase à renvoyer, désordre signalé, anciennes consignes (APPUIS) acceptées', () => {
  assert.ok(verifierRubriques(bloc(), 'LEXIQUE').ok);
  const sans = bloc().replace(/RÉSISTE : rien\n/, '');
  const v = verifierRubriques(sans, 'LEXIQUE');
  assert.deepEqual(v.manquantes, ['RÉSISTE']);
  assert.match(v.problemes[0], /Il manque la rubrique RÉSISTE\. Redonne le bloc entier\./);
  const desordre = verifierRubriques('SENS : x\nFAMILLES : y\nNON CLASSÉS : rien\nRÉSISTE : rien\nÉCARTS : rien\nDONNÉES MANQUANTES : rien\nSTATUT : provisoire', 'LEXIQUE');
  assert.equal(desordre.desordre, true);
  const v4 = 'SENS : x\nFAMILLES : y\nAPPUIS : z\nRÉSISTE : rien\nNON CLASSÉS : rien\nÉCARTS : rien\nDONNÉES MANQUANTES : rien\nSTATUT : à valider';
  assert.ok(verifierRubriques(v4, 'LEXIQUE').ok, 'la version 4 reste lue');
  assert.deepEqual(lireRubriques('resiste : a\nTIENT : b', 'ÉPREUVE').map((x) => x.nom), ['RÉSISTE', 'TIENT'], 'accents ignorés');
});

test('références : 2.178, 2:178 et plages 2.178-180 ; la couverture compte les versets classés ici, jamais l\'IA', () => {
  assert.deepEqual(referencesDe('voir 2.178, 3:5 et 4.10-12 ; pas 1.2.3 ni 200'), ['2:178', '3:5', '4:10', '4:11', '4:12']);
  const refs = ['2:208', '2:112', '3:19', '4:92'];
  const c = couverture(bloc(), 'LEXIQUE', ['FAMILLES', 'NON CLASSÉS'], refs);
  assert.deepEqual(c.manquants, ['4:92']);
  assert.equal(c.phrase, '3 versets classés sur 4');
  assert.equal(c.complet, false);
  assert.match(demandeRenvoi(c.manquants, 'LEXIQUE'), /Il manque 1 verset dans FAMILLES ou NON CLASSÉS : 4\.92\. Redonne le bloc entier/);
  const e = couverture('TIENT : 2.208, 2.112\nRÉSISTE :\n- 2.208 : raison\nNE SAIS PAS : 3.19, 4.92', 'ÉPREUVE', ['TIENT', 'RÉSISTE', 'NE SAIS PAS'], refs);
  assert.deepEqual(e.doubles, ['2:208'], 'un verset classé deux fois');
  const hors = couverture(bloc(), 'LEXIQUE', ['FAMILLES', 'NON CLASSÉS'], ['2:208'], { contientRacine: () => false });
  assert.deepEqual(hors.hors.sort(), ['2:112', '3:19']);
  assert.deepEqual(hors.sansRacine, ['2:208']);
});

test('statut : « établi » écrit par une IA est lu « à valider »', () => {
  assert.deepEqual(statutLu(bloc('établi')), { statut: 'à valider', corrige: true });
  assert.deepEqual(statutLu(bloc('Etabli')), { statut: 'à valider', corrige: true });
  assert.deepEqual(statutLu(bloc()), { statut: 'provisoire', corrige: false });
});

test('contrôles d\'un bloc : sans dépôt rien ; avec dépôt, couverture et statut, sans jamais bloquer', () => {
  const b = { type: 'LEXIQUE', cle: 'سلم', corps: bloc('établi') };
  assert.deepEqual(controlesDepot(b, null), []);
  const dep = { code: 'AAA-0001', preuves: [], nbVersets: 4, refs: ['2:208', '2:112', '3:19', '4:92'], racine: 'سلم' };
  const notes = controlesDepot(b, dep);
  assert.ok(notes.some((n) => /3 versets classés sur 4/.test(n.texte)));
  assert.ok(notes.some((n) => n.renvoi && /4\.92/.test(n.renvoi)));
  assert.ok(notes.some((n) => /« établi »/.test(n.texte)));
  assert.ok(notes.every((n) => ['ok', 'avert'].includes(n.niveau)));
  const sansRub = controlesDepot({ type: 'LEXIQUE', cle: 'سلم', corps: 'SENS : x' }, dep);
  assert.ok(sansRub.some((n) => /Il manque les rubriques/.test(n.texte)));
});

test('câblage : source « Mes recherches », dépôt d\'un croisement, code de fin du dossier ordinaire, bouton de renvoi', () => {
  const lire = (f) => readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8');
  assert.match(lire('atelier-sources.js'), /\['recherches', 'Mes recherches'\]/);
  assert.match(lire('atelier-sources.js'), /Choisir les \$\{liste\.length\}/);
  assert.match(lire('atelier-dossier.js'), /lireDepotCroise\(etat, incomplets\)/);
  assert.match(lire('atelier-dossier.js'), /FIN DU DOSSIER\. Code :/);
  assert.match(lire('consignes.js'), /etat\.source\?\.depot/);
  assert.match(lire('retour-ia.js'), /controlesDepot\(b, etat\.dossier\?\.depot\)/);
  assert.match(lire('depot-croise.js'), /MAX_RECHERCHES = 50/);
});
