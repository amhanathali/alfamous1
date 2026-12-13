// Mots douteux (maquette docs/maquettes/livres-pdf-suite.html, vue 2) : détection, propositions, découpage.
// Le dictionnaire réel (dictionary-fr, développé par scripts/lib/dico-fr.mjs) sert aussi : c'est lui qui est servi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { motsDe, connu, proposer, segmenter, motsDouteux, lexiqueDuLivre, casse, explication } from '../src/js/livres-douteux-outils.js';
import { developper, fichierDicoFr } from '../scripts/lib/dico-fr.mjs';

const DICO = new Set(readFileSync(fichierDicoFr(process.cwd()), 'utf8').split('\n'));

test('dictionnaire : affixes Hunspell développés (FLAG long, NEEDAFFIX, suffixes en chaîne)', () => {
  const aff = 'SET UTF-8\nFLAG long\nNEEDAFFIX ()\nSFX S. Y 1\nSFX S. 0 s .\nSFX F. Y 2\nSFX F. 0 e/S. .\nSFX F. 0 0/S. .\n';
  const dic = '3\nchat/S.\nvert/F.\nracin/()S.\n';
  assert.deepEqual(developper(aff, dic), ['chat', 'chats', 'racins', 'vert', 'verte', 'vertes', 'verts']);
  for (const m of ['pense', 'pensé', 'imagination', 'celles-ci', 'aujourd\'hui', 'chevaux', 'finissions', 'mœurs']) assert.ok(DICO.has(m), m);
  assert.ok(DICO.size > 300000);
});

test('mots d\'un texte : apostrophes, traits d\'union, places', () => {
  assert.deepEqual(motsDe('L’âme, dit-il : peut-être.').map((m) => m.mot), ['L’âme', 'dit-il', 'peut-être']);
  assert.deepEqual(motsDe('un m0t').at(-1), { mot: 'm0t', debut: 3, fin: 6 });
});

test('connu : élisions, composés, oe → œ, vocabulaire du livre, mots gardés', () => {
  for (const m of ['l’âme', 'qu’il', 'jusqu’ici', 'dit-il', 'y a-t-il', 'moeurs', 'Pense']) assert.ok(motsDe(m).every((x) => connu(x.mot, DICO)), m);
  assert.equal(connu('Mersennu', DICO), false);
  const lex = lexiqueDuLivre(['Le kofr et le chokr.', 'Kofr encore.', 'Le kofr.']);
  assert.ok(connu('kofr', DICO, lex)); assert.equal(connu('chokr', DICO, lex), false);
  assert.ok(connu('chokr', DICO, lex, new Set(['chokr'])));
});

test('propositions : confusions de l\'OCR d\'abord, puis une lettre près ; casse et apostrophe gardées', () => {
  assert.deepEqual(proposer('imaginaiion', DICO), { proposition: 'imagination', suspect: true });
  assert.deepEqual(proposer('m’êlre', DICO), { proposition: 'm’être', suspect: true });
  assert.equal(proposer('rnonde', DICO).proposition, 'monde');
  assert.equal(proposer('m0nde', DICO).proposition, 'monde');
  assert.equal(proposer('Toujouis', DICO).proposition, 'Toujours');
  assert.equal(proposer('fiéquenter', DICO).proposition, 'fréquenter');
  assert.equal(proposer('xq', DICO).proposition, '');
  assert.equal(casse('MOT', 'mot'), 'MOT'); assert.equal(casse('L’âme', 'l\'âme'), 'L’âme');
});

test('mots collés : le moins de mots, petits mots courants seulement, trait d\'union connu', () => {
  assert.equal(segmenter('nesachepointdequalitésquecelles-ciquiservent', DICO), 'ne sache point de qualités que celles-ci qui servent');
  assert.equal(segmenter('delesavoir', DICO), 'de le savoir');
  assert.equal(segmenter('certaineset', DICO), 'certaines et');
  assert.equal(segmenter('peutêtre', DICO), 'peut-être');
  assert.equal(segmenter('raisoti', DICO), '');
});

test('motsDouteux : causes, mots coupés, noms propres, occurrences, gardés', () => {
  const t = ['Il voya ger loin ; l’imaginaiion et l’imaginaiion encore.', 'Le rnonde, Mersenne et Descaries ; delesavoir. 1856, XVIe, قُلْ'];
  const d = motsDouteux(t, DICO);
  const v = Object.fromEntries(d.map((e) => [e.mot, [e.cause, e.proposition, e.places.length]]));
  assert.deepEqual(v, {
    'voya ger': ['coupe', 'voyager', 1], 'l’imaginaiion': ['suspect', 'l’imagination', 2], rnonde: ['suspect', 'monde', 1],
    Descaries: ['suspect', 'Descartes', 1], delesavoir: ['colle', 'de le savoir', 1],
  });
  assert.deepEqual(d[0].places[0], { bloc: 0, debut: 3, fin: 11 });
  assert.equal(motsDouteux(t, DICO, { gardes: new Set(['rnonde', 'voya ger']) }).length, 3);
  assert.match(explication(d[1]), /lettres suspectes ; proche de « l’imagination »/);
});
