// Aide, Méthode de Tafsir (Je veux…, FAQ) et carte du menu (src/js/aide-textes.js, 11 déc. 2026). npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rubriquesAide, methodeHtml, carteMenuHtml, liensCarte, CARTE_MENU, JE_VEUX, FAQ } from '../src/js/aide-textes.js';
import { FAMILLES } from '../src/js/services.js';

const sansBalises = (h) => h.replace(/<[^>]+>/g, ' ');

test('Aide : une rubrique par entrée du menu, dans l\'ordre du menu', () => {
  const r = rubriquesAide();
  assert.deepEqual(r.map((x) => x.id), ['recherche', 'tafsir', 'biblio', 'aide', 'moi', 'outils']);
  assert.deepEqual(r.find((x) => x.id === 'tafsir').sous.map(([t]) => t), ['Lexique', 'Versets', 'Méthode']);
  assert.deepEqual(r.find((x) => x.id === 'moi').sous.map(([t]) => t).slice(0, 2), ['Mes données', 'Mon compte']);
  assert.deepEqual(r.find((x) => x.id === 'biblio').sous.map(([t]) => t).slice(0, 4), ['Mes Notes', 'Coller et joindre', 'Contexte et Dossier pour IA', 'Témoignages']);
  assert.deepEqual(r.find((x) => x.id === 'aide').sous.map(([t]) => t), ['À propos', 'Aide', 'Discussions', 'Contact']);
  assert.ok(r.every((x) => x.sous.length && x.sous.every(([t, h]) => t && h.length > 40)));
});

test('Aide et Méthode : tutoiement, jamais « vous »', () => {
  const textes = [...rubriquesAide().flatMap((x) => x.sous.map(([, h]) => h)), methodeHtml()].map(sansBalises).join('\n');
  const vous = textes.match(/.{0,30}\b(vous|votre|vos)\b.{0,30}/gi);
  assert.equal(vous, null, vous?.join(' | '));
});

test('Dossier pour IA : plus de « Dossier pour Claude »', () => {
  const tout = rubriquesAide().flatMap((x) => x.sous.map(([, h]) => h)).join('') + methodeHtml();
  assert.ok(!/Dossier pour Claude/.test(tout));
  assert.ok(/Dossier pour IA/.test(tout) && /Claude, GPT, Gemini, etc\./.test(tout));
});

test('Méthode : six étapes, Je veux…, FAQ repliable', () => {
  const h = methodeHtml();
  assert.equal((h.match(/<li><b>/g) || []).length, 6);
  assert.equal((h.match(/<tr><td>/g) || []).length, JE_VEUX.length);
  assert.equal((h.match(/<details class="faq">/g) || []).length, FAQ.length);
  assert.ok(!/\[[^\]]*Claude Code[^\]]*\]/.test(h), 'plus de crochets « à confirmer par Claude Code »');
});

test('Carte du menu : les familles et services de services.js, liens internes', () => {
  assert.deepEqual(CARTE_MENU.map((n) => n.nom), Object.values(FAMILLES));
  const liens = liensCarte();
  assert.ok(liens.every((l) => l.startsWith('#/')), liens.join(' '));
  for (const l of ['#/aide/faq', '#/tafsir/donnees', '#/voix', '#/contact', '#/membres', '#/notifications']) assert.ok(liens.includes(l), l);
  const h = carteMenuHtml();
  assert.equal((h.match(/<a /g) || []).length, liens.length);
});
