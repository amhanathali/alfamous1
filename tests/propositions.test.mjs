// Propositions de modification d'un article (lot 5b) : fonctions pures de src/js/propositions-outils.js et gardes de câblage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  idProposition, peutProposer, peutDecider, lignesDuHtml, diffLignes, lignesChangees, diffHtml, verifierProposition,
  documentProposition, articleChange, creditTexte, CHAMPS_PROPOSITION, LIMITE_POURQUOI,
} from '../src/js/propositions-outils.js';
import { TYPES, REGLAGES_DEFAUT } from '../functions/notifs-outils.js';

const art = { id: 'a1', titre: 'Ṣabr', corps: '<p>Un.</p><p>Deux.</p>', auteurUid: 'amha', auteurNom: 'Amha', slug: 'sabr', statut: 'publie', nbVersions: 2 };
const moi = (uid, niveau = 1) => ({ utilisateur: { uid }, niveau });

test('identifiant fixe : un document par membre et par article', () => {
  assert.equal(idProposition('a1', 'sam'), 'a1_sam');
});

test('qui peut proposer, qui peut décider', () => {
  assert.equal(peutProposer(art, moi('sam')), true);
  assert.equal(peutProposer(art, moi('amha')), false, 'pas sur son propre article');
  assert.equal(peutProposer(art, moi('sam', 0)), false, 'courriel non vérifié');
  assert.equal(peutProposer(art, { utilisateur: null, niveau: 0 }), false, 'visiteur');
  assert.equal(peutProposer({ ...art, statut: 'brouillon' }, moi('sam')), false, 'article non publié');
  assert.equal(peutDecider(art, moi('amha')), true);
  assert.equal(peutDecider(art, moi('admin', 3)), true, 'rattrapage de l’admin');
  assert.equal(peutDecider(art, moi('modo', 2)), false, 'pas les modérateurs');
  assert.equal(peutDecider(art, moi('sam')), false);
});

test('texte en lignes : un paragraphe = une ligne, balises et entités retirées', () => {
  assert.deepEqual(lignesDuHtml('<h2>Titre</h2><p>Un &amp; deux<br>trois</p><ul><li>a</li><li>b</li></ul>'), ['Titre', 'Un & deux', 'trois', 'a', 'b']);
  assert.deepEqual(lignesDuHtml(''), []);
  assert.deepEqual(lignesDuHtml('<p>  </p>'), []);
});

test('comparaison : lignes gardées, retirées, ajoutées', () => {
  const d = diffLignes('<p>A</p><p>B</p><p>C</p>', '<p>A</p><p>B2</p><p>C</p><p>D</p>');
  assert.deepEqual(d.map((x) => x.t + x.s), ['=A', '-B', '+B2', '=C', '+D']);
  assert.equal(lignesChangees(d), 3);
  assert.equal(lignesChangees(diffLignes('<p>A</p>', '<p>A</p>')), 0);
});

test('comparaison très longue : tout est montré changé, sans calcul lourd', () => {
  const grand = Array.from({ length: 1600 }, (_, i) => `ligne ${i}`);
  const d = diffLignes(grand, grand);
  assert.equal(lignesChangees(d), 3200);
});

test('comparaison affichée : texte échappé, signes annoncés', () => {
  const h = diffHtml(diffLignes('<p>A</p>', '<p>&lt;b&gt;x&lt;/b&gt;</p>'));
  assert.ok(!h.includes('<b>x</b>'));
  assert.match(h, /&lt;b&gt;x&lt;\/b&gt;/);
  assert.match(h, /aria-label="ajoutée"/);
  assert.match(h, /prop-moins/);
});

test('contrôle avant l’envoi : les messages disent quoi faire', () => {
  const ok = { article: art, titre: 'Ṣabr, la patience', corps: art.corps, pourquoi: 'Faute.' };
  assert.equal(verifierProposition(ok), '');
  assert.match(verifierProposition({ ...ok, titre: ' ' }), /titre/i);
  assert.match(verifierProposition({ ...ok, corps: '<p> </p>' }), /texte/i);
  assert.match(verifierProposition({ ...ok, titre: art.titre }), /rien changé/);
  assert.match(verifierProposition({ ...ok, pourquoi: '  ' }), /pourquoi/i);
  assert.match(verifierProposition({ ...ok, pourquoi: 'x'.repeat(LIMITE_POURQUOI + 1) }), /trop longue/);
  assert.match(verifierProposition({ ...ok, existante: { statut: 'attente' } }), /déjà une proposition en attente/);
  assert.equal(verifierProposition({ ...ok, existante: { statut: 'refusee' } }), '', 'une ancienne décision n’empêche pas');
  // Changer seulement le texte suffit.
  assert.equal(verifierProposition({ ...ok, titre: art.titre, corps: '<p>Un.</p><p>Trois.</p>' }), '');
});

test('document écrit : exactement les champs des règles', () => {
  const d = documentProposition({ article: art, titre: ' Nouveau ', corps: '<p>x</p>', pourquoi: ' Parce que ', uid: 'sam', nom: 'Sam' }, 'T');
  assert.deepEqual(Object.keys(d).sort(), [...CHAMPS_PROPOSITION].sort());
  assert.equal(d.titre, 'Nouveau');
  assert.equal(d.statut, 'attente');
  assert.equal(d.baseVersions, 2);
  assert.equal(d.articleAuteurUid, 'amha');
  const regles = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  for (const c of CHAMPS_PROPOSITION) assert.ok(regles.includes(`'${c}'`), `champ « ${c} » absent des règles`);
});

test('l’article a-t-il changé depuis la proposition ?', () => {
  assert.equal(articleChange({ baseVersions: 2 }, art), false);
  assert.equal(articleChange({ baseVersions: 1 }, art), true);
});

test('crédit : un nom, plusieurs (récents d’abord), au plus cinq, sans doublon', () => {
  assert.equal(creditTexte([]), '');
  assert.equal(creditTexte([{ parNom: 'Sam', leMs: 1 }]), 'Amélioré avec la proposition de Sam');
  assert.equal(creditTexte([{ parNom: 'Sam', leMs: 1 }, { parNom: 'Lina', leMs: 2 }]), 'Amélioré avec les propositions de Lina et Sam');
  assert.equal(creditTexte([{ parNom: 'Sam', leMs: 1 }, { parNom: 'Sam', leMs: 2 }]), 'Amélioré avec la proposition de Sam');
  const sept = Array.from({ length: 7 }, (_, i) => ({ parNom: `M${i}`, leMs: i }));
  assert.match(creditTexte(sept), /M6, M5, M4, M3 et M2 \(\+ 2\)$/);
});

test('notification : le type « proposition » est connu du serveur et de la page', () => {
  assert.ok(TYPES.includes('proposition'));
  assert.equal(REGLAGES_DEFAUT.proposition, true);
  const page = readFileSync(new URL('../src/js/notifications.js', import.meta.url), 'utf8');
  assert.match(page, /\['proposition',/);
  const regles = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  assert.match(regles, /'moderation', 'proposition', 'tout'/);
});

test('câblage : route, menu, style, déclencheur, suppression d’article', () => {
  const lire = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  assert.match(lire('src/js/app.js'), /location\.hash === '#\/propositions'/);
  assert.match(lire('src/js/services.js'), /adr: '#\/propositions'/);
  assert.match(lire('src/index.html'), /css\/propositions\.css/);
  assert.match(lire('functions/index.js'), /notifProposition/);
  assert.match(lire('src/js/articles.js'), /'signalements', 'credits'/);
  assert.match(lire('src/js/articles.js'), /data-propositions/);
});
