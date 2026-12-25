// Atelier d'interprétation, lot 5a : la réponse de l'IA revient (lecture des repères, contrôle des versets et de l'arabe).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lireReponse, lireArticle, controler, normaliserArabe, lignesCitees, indexerArabe, dansLeCoran, cleRacine, cleVerset, avecMention, texteSimple, LIMITE_BLOC } from '../src/js/retour-ia-outils.js';

const lire = (f) => JSON.parse(readFileSync(new URL(`../donnees/${f}`, import.meta.url), 'utf8'));
const sourates = lire('sourates.json');
const racines = new Set(Object.keys(lire('racines.json')));
const textes = Array.from({ length: 114 }, (_, i) => lire(`texte/${String(i + 1).padStart(3, '0')}.json`));
const index = indexerArabe(textes);
const ctx = { racines, sourates, index };
const verset = (s, v) => textes[s - 1].versets.find((x) => x.v === v).ar;
const falsifie = (t) => `${t.split(' ').slice(0, 2).join(' ')} ملك ملك العالمين`; // un verset dont on a changé des mots

test('lecture : les quatre genres de blocs, avec ou sans clé, texte hors repères compté', () => {
  const r = lireReponse(`Voici.\n[LEXIQUE عبد]\nLe sens.\nStatut : à valider.\n[FIN]\n\n[VERSET 2.178]\nLa lecture.\n[FIN]\n[COMMENTAIRE]\nTon texte.\n[FIN]\n[ARTICLE]\nTITRE : Mon titre\nTEXTE : <p>Un</p>\n<p>Deux</p>\n[FIN]\nAprès, ce qui change.`);
  assert.deepEqual(r.blocs.map((b) => [b.type, b.cle, b.ferme]), [['LEXIQUE', 'عبد', true], ['VERSET', '2.178', true], ['COMMENTAIRE', '', true], ['ARTICLE', '', true]]);
  assert.equal(r.blocs[0].corps, 'Le sens.\nStatut : à valider.');
  assert.equal(r.blocs[3].titre, 'Mon titre'); assert.equal(r.blocs[3].html, '<p>Un</p>\n<p>Deux</p>');
  assert.equal(r.hors, 2);
});

test('lecture : repères en gras, en citation ou dans un bloc de code ; [FIN] manquant signalé ; texte sans repère ignoré', () => {
  const r = lireReponse('```txt\n**[LEXIQUE عبد]**\n> Le sens.\n**[FIN]**\n```\n[commentaire]\nSans fin');
  assert.equal(r.blocs.length, 2);
  assert.ok(r.blocs[0].ferme && r.blocs[0].corps.includes('Le sens.'));
  assert.equal(r.blocs[1].type, 'COMMENTAIRE'); assert.ok(!r.blocs[1].ferme);
  assert.equal(lireReponse('Rien de tout ça.').blocs.length, 0);
  assert.equal(lireArticle('TITRE : T\nTEXTE :\n<p>x</p>').html, '<p>x</p>');
  assert.equal(lireArticle('pas de titre').titre, '');
});

test('arabe : normalisation, lignes citées, vérification contre le Coran entier', () => {
  assert.equal(normaliserArabe('ٱلْحَمْدُ لِلَّهِ'), normaliserArabe('الحمد لله'));
  assert.equal(normaliserArabe('أَنَا إِلَٰهٌ'), normaliserArabe('انا اله'));
  const v = verset(1, 2); // الحمد لله رب العالمين
  assert.deepEqual(lignesCitees(`Le verset :\n${v}\npuis du français avec عبد`), [v]);
  assert.deepEqual(lignesCitees('عبد رحم قول'), [], 'moins de 4 mots : pas une citation');
  assert.ok(dansLeCoran(v, index));
  assert.ok(dansLeCoran(`${verset(1, 2)} ${verset(1, 3)}`, index), 'plusieurs versets de suite');
  assert.ok(dansLeCoran(v.split(' ').slice(0, 3).join(' '), index), 'une partie du verset');
  assert.ok(!dansLeCoran(falsifie(v), index), 'des mots changés');
  assert.ok(!dansLeCoran('', index));
});

const bloc = (type, cle, corps, plus = {}) => ({ type, cle, corps, ferme: true, ...plus });

test('contrôle : un bloc correct passe, un verset copié des données aussi', () => {
  assert.deepEqual(controler(bloc('LEXIQUE', 'عبد', `Le sens.\nAppuis : 1.5\n${verset(1, 5)}\nLu : 5 sur 5.\nStatut : à valider.`), ctx), []);
  assert.deepEqual(controler(bloc('VERSET', '2.178', 'La lecture du verset 2.178 en français.'), ctx), []);
  assert.deepEqual(controler(bloc('VERSET', '2:178', 'ok'), ctx), []);
  assert.deepEqual(controler(bloc('COMMENTAIRE', '', 'Ton texte, 3.5 fois et 2.255.'), ctx), []);
});

test('contrôle : repère de fin, bloc vide, taille, racine et verset inconnus', () => {
  assert.match(controler(bloc('COMMENTAIRE', '', 'x', { ferme: false }), ctx)[0], /\[FIN\]/);
  assert.match(controler(bloc('COMMENTAIRE', '', ''), ctx).join(), /vide/);
  assert.match(controler(bloc('COMMENTAIRE', '', 'x'.repeat(LIMITE_BLOC + 1)), ctx).join(), /4.000 au plus/);
  assert.match(controler(bloc('LEXIQUE', '', 'x'), ctx).join(), /racine manque/);
  assert.match(controler(bloc('LEXIQUE', 'ضضضض', 'x'), ctx).join(), /pas une racine/);
  assert.deepEqual(controler(bloc('LEXIQUE', 'عَبَدَ'.replace(/[\u064B-\u065F]/g, ''), 'x'), ctx), []);
  assert.match(controler(bloc('VERSET', '', 'x'), ctx).join(), /référence du verset manque/);
  assert.match(controler(bloc('VERSET', '2.999', 'x'), ctx).join(), /n’existe pas/);
  assert.match(controler(bloc('VERSET', '115.1', 'x'), ctx).join(), /n’existe pas/);
});

test('contrôle : référence citée qui n\'existe pas, et arabe qui n\'est pas du Coran, bloquent', () => {
  assert.match(controler(bloc('COMMENTAIRE', '', 'Voir 2.999 pour la suite.'), ctx).join(), /2:999|2\.999/);
  assert.deepEqual(controler(bloc('COMMENTAIRE', '', 'Une page 200.5 et un score 3.14 %'), ctx), [], 'des nombres ordinaires ne sont pas des références');
  const faux = falsifie(verset(1, 2));
  const e = controler(bloc('COMMENTAIRE', '', `Le verset :\n${faux}\nvoilà.`), ctx);
  assert.equal(e.length, 1); assert.match(e[0], /aucun verset/);
});

test('contrôle d\'un article : titre, texte, arabe dans le HTML', () => {
  const ok = { type: 'ARTICLE', cle: '', ferme: true, corps: 'x', titre: 'Titre', html: `<p>Voir</p><p>${verset(1, 2)}</p>` };
  assert.deepEqual(controler(ok, ctx), []);
  assert.match(controler({ ...ok, titre: '', html: '' }, ctx).join(), /TITRE/);
  assert.match(controler({ ...ok, html: '' }, ctx).join(), /texte de l’article|vide/);
  assert.equal(controler({ ...ok, html: `<p>${falsifie(verset(1, 2))}</p>` }, ctx).length, 1);
});

test('clés, texte simple, mention « D\'après l\'article »', () => {
  assert.equal(cleRacine(' عَبَدَ '), 'عبد'); assert.equal(cleVerset('2.178'), '2:178'); assert.equal(cleVerset('2:178'), '2:178');
  assert.equal(texteSimple('a\r\n\n\n\nb \n'), 'a\n\nb');
  assert.equal(avecMention('<p>x</p>', { titre: 'Un <b>titre</b>', auteurNom: 'Amha' }), '<p><em>D’après l’article « Un &lt;b&gt;titre&lt;/b&gt; » de Amha.</em></p><p>x</p>');
  assert.equal(avecMention('<p>x</p>', null), '<p>x</p>');
});

test('écran du retour : champs nommés, ampoule, aucune boîte du navigateur, aucune publication automatique', () => {
  const src = readFileSync(new URL('../src/js/retour-ia.js', import.meta.url), 'utf8');
  assert.ok(!/\b(alert|confirm|prompt)\s*\(/.test(src.replace(/\/\/.*$/gm, '')));
  assert.match(src, /name="retour-texte"/); assert.match(src, /ampouleTitre/); assert.match(src, /Réessayer/); assert.match(src, /data-fermer>Annuler/);
  assert.ok(!/publierCommentaire|publierInterpretation|envoyer\(/.test(src.replace(/\/\/.*$/gm, '')), 'jamais de publication sans la page du membre');
  assert.equal((src.match(/btn principal/g) || []).length, 3, 'un bouton principal par fenêtre seulement (remplacer, créer un brouillon, éprouver sur tous)');
  const page = readFileSync(new URL('../src/js/atelier.js', import.meta.url), 'utf8');
  assert.match(page, /retourHtml\(etat\)/); assert.match(page, /brancherRetour\(contenu, etat\)/);
});
