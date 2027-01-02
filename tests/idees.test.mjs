// Page « Idées de projets » : calculs purs (écran et compteur du serveur).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { versetsDe, lireRefs, lireRacines, citesAussi, requeteDe, validerIdee, lireFiche, correspond, indications, idIdeeMembre, ideeMembre, rassemblerIdees, etatIdee, validerIdeeMembre, ID_IDEE } from '../src/js/idees-outils.js';
import { ideesAReconter, nbMembres, visibleDeTous } from '../functions/idees-outils.js';
import { normaliserProjet, fusionnerProjets } from '../src/js/projets-outils.js';

const json = (c) => JSON.parse(readFileSync(new URL(`../donnees/${c}`, import.meta.url), 'utf8'));
const longueurs = Object.fromEntries(json('sourates.json').map((s) => [s.n, s.versets]));
const racines = new Set(Object.keys(json('racines.json')));
const rubriques = [{ n: 1, titre: 'Les mots' }];
const ctx = { longueurs, racines, rubriques };
const idee = { r: 1, o: 1, titre: 'kufr (كفر) et īmān (إيمان)', question: 'Que dit 2:108 ? Et 2.109 ?', refs: ['2.108'], racines: ['كفر', 'أمن'] };

test('références : plages, deux-points, versets qui n’existent pas', () => {
  assert.deepEqual(versetsDe('92.1-2', longueurs), ['92:1', '92:2']);
  assert.deepEqual(versetsDe('2.999', longueurs), []);
  assert.deepEqual(versetsDe('115.1', longueurs), []);
  assert.deepEqual(lireRefs('2:61, 92.1-2 ; 3.7'), ['2.61', '92.1-2', '3.7']);
  assert.deepEqual(lireRacines('كفر + أمن'), ['كفر', 'أمن']);
});

test('versets cités dans la question, absents de la liste', () => {
  assert.deepEqual(citesAussi({ refs: ['2.108'], question: 'Voir 2.108, 2.109 et 63.1.' }, longueurs), ['2.109', '63.1']);
  assert.deepEqual(citesAussi({ refs: ['92.1-2'], question: '92.1 et 92.2' }, longueurs), []);
});

test('recherche de départ d’un projet : racines, versets, et نور qui contient nār', () => {
  assert.equal(requeteDe(idee, longueurs), 'r:كفر r:أمن');
  assert.equal(requeteDe({ racines: ['ظلم', 'نور'], refs: ['2.257', '6.1'], question: '' }, longueurs), '2.257, 6.1');
  assert.equal(requeteDe({ refs: [], question: 'Lis 34.2.' }, longueurs), '34.2');
});

test('une idée avec un verset ou une racine qui n’existe pas est refusée', () => {
  assert.equal(validerIdee(idee, ctx), '');
  assert.match(validerIdee({ ...idee, refs: ['2.999'] }, ctx), /verset n’existe pas : 2\.999/);
  assert.match(validerIdee({ ...idee, racines: ['ققق'] }, ctx), /racine n’existe pas/);
  assert.match(validerIdee({ ...idee, question: '' }, ctx), /question/);
  assert.match(validerIdee({ ...idee, question: 'a'.repeat(301) }, ctx), /300/);
});

test('import : un fichier sain passe, une référence fausse l’arrête', () => {
  const f = { intro: 'i', chapeau: 'c', ouverture: [{ ref: '39.28' }], comment: [], rubriques, idees: { O1: idee } };
  assert.equal(lireFiche(f, ctx).erreurs.length, 0);
  assert.match(lireFiche({ ...f, idees: { O1: { ...idee, refs: ['1.99'] } } }, ctx).erreurs[0], /O1/);
  assert.match(lireFiche({ ...f, ouverture: [{ ref: '1.99' }] }, ctx).erreurs[0], /ouverture/);
  assert.ok(lireFiche({}, ctx).erreurs.length);
});

test('recherche dans la page : sans voyelles, « 2:108 » comme « 2.108 »', () => {
  assert.ok(correspond(idee, '2:108'));
  assert.ok(correspond(idee, 'iman'));
  assert.ok(!correspond(idee, 'zzz'));
});

test('recherche d’un verset : la référence entière, plages comprises', () => {
  const avec = (refs, question = '') => ({ titre: 'x', question, refs });
  for (const t of ['2.61', '2:61']) {
    assert.ok(correspond(avec(['2.61']), t));
    assert.ok(correspond(avec(['2.60-62']), t), 'verset compris dans une plage');
    assert.ok(correspond(avec([], 'Voir 2.61.'), t), 'référence citée dans la question');
    assert.ok(!correspond(avec(['22.61']), t));
    assert.ok(!correspond(avec(['2.610', '2.6', '12.61']), t));
    assert.ok(!correspond(avec([], 'Voir 22.61'), t));
  }
  assert.ok(correspond(avec(['2.61']), '2.60-62'));
});

test('projet en cours : les deux indications, sans nom', () => {
  assert.deepEqual(indications(true, 3), ['Ton projet est en cours', 'En cours chez 3 membres']);
  assert.deepEqual(indications(false, 1), ['En cours chez 1 membre']);
  assert.deepEqual(indications(false, undefined), []);
});

test('compteur : on recompte quand un projet naît, part ou change d’idée ; un membre compte une fois', () => {
  assert.deepEqual(ideesAReconter(undefined, { idee: 'O1' }), ['O1']);
  assert.deepEqual(ideesAReconter({ idee: 'O1' }, undefined), ['O1']);
  assert.deepEqual(ideesAReconter({ idee: 'O1', titre: 'a' }, { idee: 'O1', titre: 'b' }), []);
  assert.deepEqual(ideesAReconter(undefined, {}), []);
  assert.equal(nbMembres([{ auteurUid: 'a' }, { auteurUid: 'a' }, { auteurUid: 'b' }]), 2);
});

test('le projet garde son idée, y compris après une fusion entre appareils', () => {
  const p = normaliserProjet({ auteurUid: 'a', titre: 't', idee: 'A1-1' });
  assert.equal(p.idee, 'A1-1');
  assert.equal(fusionnerProjets(p, normaliserProjet({ auteurUid: 'a', titre: 't' })).idee, 'A1-1');
  assert.equal(normaliserProjet({ idee: 'x/y' }).idee, undefined);
});

// Sans cela, le champ de fichier caché prend toute la largeur et la fenêtre défile de côté.
test('fenêtres : le champ de fichier caché (.sr-seul) n’est pas élargi', () => {
  const css = readFileSync(new URL('../src/css/app.css', import.meta.url), 'utf8');
  assert.match(css, /\.fenetre input:where\(:not\(\.sr-seul\)\), \.fenetre textarea \{/);
});

test('idées des membres : identifiant, mêmes contrôles sans rubrique, fiche remise au propre', () => {
  const id = idIdeeMembre(1800000000000, 0.5);
  assert.equal(id, 'M1800000000000-5500');
  assert.ok(ID_IDEE.test(id));
  const ctx = { longueurs: { 2: 286 }, racines: new Set(['سلم']) };
  const bonne = { titre: 't', question: 'q ?', racines: ['سلم'], refs: ['2.16'] };
  assert.equal(validerIdeeMembre(bonne, ctx), '');
  assert.match(validerIdeeMembre({ ...bonne, titre: '' }, ctx), /titre/);
  assert.match(validerIdeeMembre({ ...bonne, refs: ['2.999'] }, ctx), /n’existe pas/);
  assert.match(validerIdeeMembre({ ...bonne, racines: Array(11).fill('سلم') }, ctx), /10 racines/);
  const i = ideeMembre(id, { titre: 't', refs: 'pas une liste', publiee: 'oui' });
  assert.deepEqual([i.refs, i.publiee, etatIdee(i)], [[], false, 'privée']);
  assert.equal(etatIdee({ publiee: true, masquee: true }), 'masquée');
  // Fiche forgée : ni exception ni objet dans la page ; seules les chaînes courtes restent.
  const forgee = ideeMembre(id, { titre: { toString: 1 }, question: 5, auteurNom: 'n'.repeat(500), racines: ['سلم', { toString: 1 }, null, 'x'.repeat(5000)], refs: [['2.1'], 2.16, '2.16', '9'.repeat(99)] });
  assert.deepEqual([forgee.titre, forgee.question, forgee.auteurNom.length, forgee.racines, forgee.refs], ['', '', 60, ['سلم'], ['2.16']]);
  assert.deepEqual([...rassemblerIdees([{ id: 'a', cree: 1 }, { id: 'b', cree: 2 }], [{ id: 'a', cree: 1 }]).keys()], ['b', 'a']);
});

test('« En cours chez N membres » : une idée de membre ne compte que visible de tous', () => {
  assert.equal(visibleDeTous(undefined), false);
  assert.equal(visibleDeTous({ publiee: false }), false);
  assert.equal(visibleDeTous({ publiee: true, masquee: true }), false);
  assert.equal(visibleDeTous({ publiee: true, masquee: false }), true);
});
