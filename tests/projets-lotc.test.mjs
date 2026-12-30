// Lot C des types de projet : résultat d'un projet Mot ou Verset, avancement d'un livre, éléments joints et projet Contenu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tacheAffichee, tacheDeProjet, phraseChoisir } from '../src/js/projets-depart-outils.js';
import { blocContenu, contenuSansVerset, typeBiblioDuFormat, compteScript, phraseDepassement } from '../src/js/projets-elements-outils.js';
import { CONSIGNES_V57 } from '../scripts/lib/consignes-depart-v57.mjs';
import { planifier } from '../scripts/lib/consignes-miseajour.mjs';
import { CONSIGNES_DEPART } from '../scripts/lib/consignes-depart.mjs';
import { normaliserProjet, fusionnerProjets } from '../src/js/projets-outils.js';
import { devientResultat, phraseAvancement } from '../src/js/projets-resultat-outils.js';
import { elementsJoints, elementsDuDossier, joindreElement, retirerElement, cocherElement, blocElements, insererBloc, ELEMENTS_MAX, BLOC_MAX, normaliserContenu } from '../src/js/projets-elements-outils.js';
import { choixTypeHtml } from '../src/js/projets-types.js';
import { signatureDossier } from '../src/js/atelier-dossier-outils.js';

const p = (x) => normaliserProjet({ auteurUid: 'u', titre: 'T', ...x });
const verset = p({ type: 'verset', question: { type: 'verset', ref: '2:5' } });
const mot = p({ type: 'mot', question: { type: 'racine', racine: 'سلم' } });

test('Verset : seule l’interprétation de son verset devient le résultat', () => {
  assert.equal(devientResultat(verset, { genre: 'interpretation', cle: '2:5' }), true);
  assert.equal(devientResultat(verset, { genre: 'interpretation', cle: '2:6' }), false);
  assert.equal(devientResultat(verset, { genre: 'lexique', cle: 'سلم' }), false);
});
test('Mot : l’interprétation au lexique de sa racine, voyelles ignorées', () => {
  assert.equal(devientResultat(mot, { genre: 'lexique', cle: 'سَلَم' }), true);
  assert.equal(devientResultat(mot, { genre: 'lexique', cle: 'كتب' }), false);
  assert.equal(devientResultat(mot, { genre: 'interpretation', cle: '2:5' }), false);
});
test('Un projet, un résultat : jamais remplacé ; une exploration n’en reçoit pas', () => {
  assert.equal(devientResultat({ ...verset, resultat: { genre: 'interpretation', id: 'x' } }, { genre: 'interpretation', cle: '2:5' }), false);
  assert.equal(devientResultat(p({ type: 'exploration' }), { genre: 'interpretation', cle: '2:5' }), false);
});
test('Avancement d’un livre : d’après les statuts des chapitres', () => {
  assert.equal(phraseAvancement({ brut: 2, revision: 1, valide: 3 }), '3 / 6 chapitres validés · 1 en révision · 2 bruts');
  assert.equal(phraseAvancement({}), 'Aucun chapitre.');
});
test('Éléments joints : une note privée n’est pas dans le dossier tant qu’on ne la coche pas', () => {
  let x = joindreElement(p({}), { g: 'note', r: 'n1', n: 'Privée', prive: true }, 1).projet;
  x = joindreElement(x, { g: 'article', r: 'a1', n: 'Article' }, 2).projet;
  assert.equal(elementsJoints(x).length, 2);
  assert.deepEqual(elementsDuDossier(x).map((e) => e.r), ['a1']);
  assert.deepEqual(elementsDuDossier(cocherElement(x, 'note:n1', true, 3)).map((e) => e.r), ['n1', 'a1']);
});
test('Éléments joints : un retrait suit d’un appareil à l’autre ; la limite est tenue', () => {
  const avec = joindreElement(p({}), { g: 'lexique', r: 'سلم', n: 'سلم' }, 1).projet;
  const sans = retirerElement(avec, 'lexique:سلم', 2);
  assert.equal(elementsJoints(fusionnerProjets(avec, sans)).length, 0);
  assert.equal(elementsJoints(fusionnerProjets(sans, avec)).length, 0);
  assert.equal(elementsJoints(normaliserProjet(avec)).length, 1);
  let plein = p({}); for (let i = 0; i < ELEMENTS_MAX; i++) plein = joindreElement(plein, { g: 'article', r: `a${i}`, n: 'x' }, i).projet;
  assert.equal(joindreElement(plein, { g: 'article', r: 'de-trop', n: 'x' }).plein, true);
});
test('Contenu : format et script gardés, le plus récent l’emporte ; le carrousel est un format', () => {
  const a = p({ type: 'contenu', contenu: { format: 'audio', script: 'ancien', t: 1 } });
  const b = p({ type: 'contenu', contenu: { format: 'video', script: 'neuf', t: 2 } });
  assert.equal(fusionnerProjets(a, b).contenu.script, 'neuf');
  assert.equal(fusionnerProjets(b, a).contenu.script, 'neuf');
  assert.equal(normaliserContenu({ format: 'carrousel' }).format, 'carrousel');
  assert.equal(normaliserContenu({ format: 'pdf' }).format, '');
  assert.equal('contenu' in p({}), false);
});
test('Dossier : le bloc des éléments est borné et posé avant la fin', () => {
  assert.equal(blocElements([]), '');
  const long = blocElements(Array.from({ length: 10 }, (_, i) => ({ g: 'note', n: `n${i}`, texte: 'x'.repeat(5000) })));
  assert.ok(long.length < BLOC_MAX + 1500);
  const d = insererBloc('A\n\nPREUVES DEMANDÉES : aucune.\nFIN DU DOSSIER. Code : X', 'BLOC');
  assert.ok(d.indexOf('BLOC') < d.indexOf('PREUVES') && d.endsWith('Code : X'));
  const etat = { texte: '', source: {}, dossier: { joints: 'note:n1' } };
  assert.notEqual(signatureDossier(etat, ''), signatureDossier({ ...etat, dossier: { joints: '' } }, ''));
});
test('Livre et Contenu : offerts seulement à qui peut publier', () => {
  assert.equal(/value="(livre|contenu)"/.test(choixTypeHtml()), false);
  assert.equal(choixTypeHtml('livre', { article: true }).match(/type="radio"/g).length, 6);
});

// ---------- Essai d'usage du lot C (30 déc. 2026) : les huit points ----------
const src = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const contenu = p({ type: 'contenu', titre: 'Essai', contenu: { format: 'carrousel', script: 'Page 1', t: 1 }, recherches: [] });

test('1. Depuis un projet, la Biblio ouvre « Un fichier » et garde le type du format', () => {
  const b = src('src/js/biblio.js');
  assert.match(b, /montrer\(projet \? 'fichier' :/);
  assert.match(b, /const typeChoisi = projet \? type :/);
  assert.equal(typeBiblioDuFormat('carrousel'), 'image');
  assert.equal(typeBiblioDuFormat('audio'), 'audio');
  assert.match(b, /carrousel \? '\.pdf,application\/pdf'/);
  assert.match(src('firestore.rules'), /format in \['', 'carrousel', 'image', 'audio', 'video'\]/);
});
test('2. Projet Contenu : tâche « Préparer un contenu », format et script dans le dossier', () => {
  assert.deepEqual(tacheAffichee(contenu), { id: 'contenu', libelle: 'Préparer un contenu' });
  assert.equal(tacheDeProjet(contenu).tache, 'contenu');
  assert.match(blocContenu(contenu), /^CONTENU À PRÉPARER\nFormat : Carrousel\n[\s\S]*Page 1$/);
  assert.match(blocContenu(p({ type: 'contenu' })), /Format : à choisir\nScript actuel : aucun\./);
  assert.equal(blocContenu(mot), '');
  const c = CONSIGNES_DEPART.find((x) => x.id === 'contenu');
  assert.equal(c.genre, 'tache');
  for (const x of ['vient du dossier', 'copiés tels quels', 'Carrousel', '[SCRIPT]']) assert.ok(c.texte.includes(x), x);
});
test('2. Sans verset, le dossier d’un contenu demande un élément coché ou un script', () => {
  const vide = p({ type: 'contenu' });
  assert.equal(contenuSansVerset(vide), false);
  assert.equal(contenuSansVerset(vide, 'un script'), true);
  assert.equal(contenuSansVerset(contenu), true);
  const joint = joindreElement(vide, { g: 'article', r: 'a1', n: 'A' }, 5).projet;
  assert.equal(contenuSansVerset(joint), true);
  assert.equal(contenuSansVerset(cocherElement(joint, 'article:a1', false, 6)), false);
  assert.equal(contenuSansVerset(p({ type: 'mot', contenu: { script: 'x' } })), false);
});
test('3 et 8. Le message et le curseur du script survivent au nouveau dessin de la page', () => {
  assert.match(src('src/js/projets-resultat.js'), /messageScript\.id === id && Date\.now\(\) - messageScript\.le < MESSAGE_MS/);
  assert.match(src('src/js/projet-page.js'), /champ\.setSelectionRange\(saisie\.de, saisie\.a\)/);
});
test('4. Boutons du script alignés ; « Mes recherches » relue pour un projet créé depuis la barre', () => {
  assert.match(src('src/js/projets-resultat.js'), /<div class="proj-boutons">/);
  assert.match(src('src/css/selection.css'), /\.proj-boutons \{ display: flex;/);
  assert.match(src('src/js/atelier-sources.js'), /!s\.liste\.some\(\(x\) => x\.projetId === id\)\) contenu\.dispatchEvent\(new CustomEvent\('atelier:recherches'\)\)/);
});
test('5. Résultat supprimé : le plus récent l’emporte à la fusion, l’ancien ne revient pas', () => {
  const ancien = p({ type: 'verset', resultat: { genre: 'interpretation', id: 'a' } });
  const neuf = p({ type: 'verset', resultat: { genre: 'interpretation', id: 'b', t: 10 } });
  assert.equal(fusionnerProjets(ancien, neuf).resultat.id, 'b');
  assert.equal(fusionnerProjets(neuf, ancien).resultat.id, 'b');
  assert.match(src('firestore.rules'), /resultat\.keys\(\)\.hasOnly\(\['genre', 'id', 't'\]\)/);
  assert.match(src('src/js/projets-resultat.js'), /if \(html === null\) \{ perdus\.add/);
});
test('6. Projet Livre : le titre du livre passe au projet, « Renommer » part du livre', () => {
  assert.match(src('src/js/projets-resultat.js'), /type: 'livre', resultat, titre: titre\.slice\(0, LIMITES\.titre\)/);
  assert.match(src('src/js/projet-page.js'), /titreDuLivre\(projetCourant\(\)\.id, livre\)/);
  assert.match(src('src/js/projet-page.js'), /renommerLivre\(projetCourant\(\)\.id, p, titre\);/);
});
test('7. « Préparer un contenu » reprend les éléments joints', () => {
  assert.match(src('src/js/projets-resultat.js'), /recherches: p\.recherches, elements: joints,/);
});

// ---------- Deuxième essai d'usage (30 déc. 2026) : cinq retouches ----------
test('R1. Script : compteur, et la fin coupée est dite', () => {
  assert.equal(compteScript(120).replace(/\s/g, ' '), '120 / 5 000 caractères');
  assert.equal(phraseDepassement(5000), '');
  assert.match(phraseDepassement(5001), /n’a pas été gardée \(1 caractère en trop\)/);
  assert.match(phraseDepassement(5200), /200 caractères en trop/);
  assert.match(src('src/js/projet-page.js'), /\['paste', \(e\) => e\.clipboardData\], \['drop'/);
});
test('R2. Consigne : limites par format, verset arabe à part, 4 500 caractères ; l’ancienne est reconnue', () => {
  const t = CONSIGNES_DEPART.find((c) => c.id === 'contenu').texte;
  for (const x of ['40 mots au plus par page, sans compter le verset arabe ni sa référence', '30 mots au plus, sans compter le verset arabe ni sa référence', '3 minutes au plus', '90 secondes au plus', 'Jamais coupé en silence', 'vise 4 500 caractères au plus, bloc [SCRIPT] compris']) assert.ok(t.includes(x), x);
  const avant = CONSIGNES_V57[0].texte;
  assert.equal(planifier({ existante: { texte: avant, version: 1 }, precedents: [{ texte: avant, versionMax: 1 }], nouveau: t }).action, 'mettre');
  assert.match(src('scripts/installer-consignes.mjs'), /\[CONSIGNES_V57, 1\]/);
});
test('R3 et R4. Tâche contenu : le script va dans le projet ; sans verset, rien n’est présenté comme une erreur', () => {
  const d = src('src/js/atelier-dossier.js');
  assert.match(d, /Copie le script et colle-le dans le champ Script de ton projet\. <a href="#\/projet\//);
  assert.match(d, /Aucun verset : le dossier porte le format, le script et les éléments cochés\./);
});
test('R5. Accords : « 1 repéré » ; « plusieurs recherches » seulement à partir de deux', () => {
  assert.match(src('src/js/atelier-dossier.js'), /repéré\$\{l\.length > 1 \? 's' : ''\}/);
  assert.doesNotMatch(phraseChoisir('liste', 1, 1), /plusieurs/);
  assert.match(phraseChoisir('liste', 1, 2), /plusieurs recherches/);
  assert.match(src('src/js/projet-page.js'), /Tes recherches, versets, commentaires, script et éléments joints restent\./);
});
