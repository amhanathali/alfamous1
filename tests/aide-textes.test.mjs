// Aide, Méthode de Tafsir (Je veux…, FAQ) et carte du menu (src/js/aide-textes.js, 11 déc. 2026). npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rubriquesAide, detailsAide, methodeHtml, carteMenuHtml, liensCarte, CARTE_MENU, JE_VEUX, FAQ } from '../src/js/aide-textes.js';
import { RUBRIQUES, SERVICES } from '../src/js/services.js';

const sansBalises = (h) => h.replace(/<[^>]+>/g, ' ');

const htmlAide = () => rubriquesAide().flatMap((r) => r.commandes.flatMap((c) => [c.desc, ...c.details.map(([, h]) => h)]));

test('Aide : les rubriques du menu, mêmes noms et même ordre', () => {
  const r = rubriquesAide();
  assert.deepEqual(r.map((x) => x.titre), RUBRIQUES.map((x) => x.nom));
  r.forEach((x, i) => assert.deepEqual([...x.commandes, ...x.renvois].map((c) => c.adr).sort(), [...RUBRIQUES[i].cmds].sort(), x.titre));
});

test('Aide : chaque commande expliquée une seule fois, les rubriques suivantes y renvoient', () => {
  const r = rubriquesAide();
  const expliquees = r.flatMap((x) => x.commandes.map((c) => c.adr));
  assert.equal(new Set(expliquees).size, expliquees.length);
  assert.deepEqual([...expliquees].sort(), SERVICES.map((s) => s.adr).sort());
  assert.ok(r.flatMap((x) => x.commandes).every((c) => c.desc.length > 3));
  const ancres = new Set(r.flatMap((x) => x.commandes.map((c) => c.ancre)));
  assert.equal(ancres.size, expliquees.length);
  assert.ok(r.flatMap((x) => x.renvois).every((c) => ancres.has(c.ancre)));
});

test('Aide : aucun texte perdu, chacun rattaché à une commande qui existe', () => {
  const textes = detailsAide();
  assert.ok(Object.keys(textes).every((adr) => SERVICES.some((s) => s.adr === adr)));
  const titres = Object.values(textes).flat().map(([t]) => t);
  assert.equal(titres.length, 35);
  for (const t of ['Éditeur', 'Clavier arabe', 'Ampoules et filtres', 'Hors connexion', 'Installer l\'application']) assert.ok(titres.includes(t), t);
  assert.ok(Object.values(textes).flat().every(([t, h]) => t && h.length > 40));
});

test('Aide et Méthode : tutoiement, jamais « vous »', () => {
  const textes = [...htmlAide(), methodeHtml()].map(sansBalises).join('\n');
  const vous = textes.match(/.{0,30}\b(vous|votre|vos)\b.{0,30}/gi);
  assert.equal(vous, null, vous?.join(' | '));
});

test('Dossier pour IA : plus de « Dossier pour Claude »', () => {
  const tout = htmlAide().join('') + methodeHtml();
  assert.ok(!/Dossier pour Claude/.test(tout));
  assert.ok(/Préparer pour mon IA/.test(tout) && /Claude, GPT, Gemini, etc\./.test(tout));
});

test('Méthode : six étapes, Je veux…, FAQ repliable', () => {
  const h = methodeHtml();
  assert.equal((h.match(/<li><b>/g) || []).length, 6);
  assert.equal((h.match(/<details class="faq je-veux">/g) || []).length, JE_VEUX.length);
  assert.equal((h.match(/<details class="faq"( id="aide-pourquoi")?>/g) || []).length, FAQ.length);
  assert.equal((h.match(/<details class="aide-rubrique" id="aide-(methode|jeveux|faq)">/g) || []).length, 3);
  assert.ok(!/<details[^>]*\sopen/.test(h), 'tout est replié à l\'ouverture');
  assert.ok(!/\[[^\]]*Claude Code[^\]]*\]/.test(h), 'plus de crochets « à confirmer par Claude Code »');
});

test('Carte du menu : les rubriques et services de services.js, liens internes', () => {
  assert.deepEqual(CARTE_MENU.map((n) => n.nom), RUBRIQUES.map((r) => r.nom));
  const liens = liensCarte();
  assert.ok(liens.every((l) => l.startsWith('#/')), liens.join(' '));
  for (const l of ['#/aide/faq', '#/tafsir/donnees', '#/voix', '#/contact', '#/membres', '#/notifications']) assert.ok(liens.includes(l), l);
  const h = carteMenuHtml();
  assert.equal((h.match(/<a /g) || []).length, liens.length);
});

test('FAQ : les versets cités sont copiés de donnees/texte, caractère par caractère', () => {
  const blocs = [...methodeHtml().matchAll(/<div class="verset-bloc"><p class="ar" dir="rtl" lang="ar">([^<]+)<\/p>/g)].map((m) => m[1]);
  const verset = (s, v) => JSON.parse(readFileSync(new URL(`../donnees/texte/${String(s).padStart(3, '0')}.json`, import.meta.url), 'utf8')).versets[v - 1].ar;
  assert.equal(blocs.length, 6);
  // « Pourquoi tout le monde peut-il interpréter ? » : quatre versets entiers.
  assert.deepEqual(blocs.slice(0, 4), [verset(39, 28), verset(11, 1), verset(41, 3), verset(54, 17)]);
  assert.ok(verset(12, 100).includes(blocs[4]) && blocs[4].split(' ').length > 5);
  assert.ok(verset(3, 7).includes(blocs[5]) && blocs[5].split(' ').length > 10);
  assert.match(methodeHtml(), /<details class="faq" id="aide-pourquoi"><summary>Pourquoi tout le monde peut-il interpréter\s\?/);
});

test('FAQ : plus de sommaire en tête, un volet par niveau, « ? » jamais seul ; l\'Aide de même', () => {
  const h = methodeHtml();
  assert.doesNotMatch(h, /methode-sommaire|data-aide-vers="(methode|jeveux|faq)"/);
  assert.ok(h.startsWith('<div class="page-volets">'));
  assert.doesNotMatch(h, / [?!](<|\s)/);
  const v = readFileSync(new URL('../src/js/volets.js', import.meta.url), 'utf8');
  assert.match(v, /parent\(v\) === parent\(volet\)/); assert.match(v, /scrollBy/);
  const app = readFileSync(new URL('../src/js/app.js', import.meta.url), 'utf8');
  assert.equal(app.split("lierVolets(contenu.querySelector('.page-volets'))").length - 1, 2, 'FAQ et Aide');
  assert.doesNotMatch(app, /Sommaire de l'aide/);
  const css = readFileSync(new URL('../src/css/volets.css', import.meta.url), 'utf8');
  for (const ligne of css.split('\n').filter((l) => l.includes('{'))) assert.ok(ligne.startsWith('.page-volets'), ligne);
});
