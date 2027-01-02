// Page « Consignes » : les boutons « pour mon IA » hors Atelier prennent leur texte dans la collection « consignes ».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONSIGNES_IA } from '../scripts/lib/consignes-depart-ia.mjs';
import { CONSIGNES_DEPART } from '../scripts/lib/consignes-depart.mjs';
import { CONSIGNES_V59 } from '../scripts/lib/consignes-depart-v59.mjs';
import { CONSIGNES_IA_V1 } from '../scripts/lib/consignes-depart-ia-v1.mjs';
import { planifier } from '../scripts/lib/consignes-miseajour.mjs';
import { composerDossier, parEndroit, endroitsLus, partie, PARTIES_COMMUNES } from '../src/js/consignes-ia-outils.js';
import { classer, LIMITE_CONSIGNE } from '../src/js/consignes-outils.js';
import { promptIa } from '../src/js/biblio-outils.js';

const lire = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const t = (id) => CONSIGNES_IA.find((c) => c.id === id).texte;
const toutes = [...CONSIGNES_DEPART, ...CONSIGNES_IA];

test('« Compléter avec une IA » : le texte d\'avant, à la langue près', () => {
  for (const { args, sortie } of JSON.parse(lire('./fixtures/prompt-biblio-avant.json'))) assert.equal(promptIa(args[0], args[1], args[2], toutes), sortie.replace('Rédige en français :', 'Rédige dans ma langue (à défaut, le français) :'));
});

const commune = CONSIGNES_DEPART.find((c) => c.id === 'commune').texte;
const regleOr = `Règle d'or : ${partie(commune, 'LA RÈGLE D\'OR')}`;
const partagees = [...partie(commune, 'VERSETS CITÉS').split('\n'), ...partie(commune, 'LANGUE').split('\n')];

test('note, article, chapitre : règles et demande, chaque règle une seule fois', () => {
  const note = composerDossier(toutes, { endroit: 'note', coran: true });
  assert.deepEqual(note.regles, [regleOr, ...t('ecrits-coran').split('\n'), ...partagees, ...t('ecrits-communes').split('\n')]);
  assert.equal(note.demande, t('note-demande'));
  const art = composerDossier(toutes, { endroit: 'article', famille: 'critiques' });
  assert.deepEqual(art.regles, [t('article-critiques'), ...partagees, ...t('ecrits-communes').split('\n'), t('article-blog')]);
  const livre = composerDossier(toutes, { endroit: 'livre', remarques: true });
  assert.deepEqual(livre.regles, [t('livre-voix'), ...t('livre-forme').split('\n'), ...partagees, ...t('ecrits-communes').split('\n')]);
  assert.equal(livre.demande, `${t('livre-demande')} ${t('livre-demande-reponse')} ${t('livre-demande-remarques')}\n${t('livre-demande-claude')}`);
  const oeuvre = composerDossier(toutes, { endroit: 'livre', coran: true, oeuvre: { auteur: 'Ana', edition: 'éd. 1900' } });
  assert.match(oeuvre.regles[2], /^Ce chapitre est un texte de Ana \(éd\. 1900\), à rendre/);
  for (const motif of [/Règle d'or/, /de mémoire :/, /la voix/i, /faits, les déductions/, /arabe seul sur sa ligne/]) assert.equal(oeuvre.regles.filter((l) => motif.test(l)).length, 1, String(motif));
  assert.ok(oeuvre.demande.startsWith(`${t('livre-demande-oeuvre')} ${t('livre-demande-reponse')}\n`));
});

test('consigne absente : erreur, jamais un texte préparé sans elle ; retirée : omise ; ajoutée : à son endroit', () => {
  assert.throws(() => composerDossier(toutes.filter((c) => c.id !== 'ecrits-communes'), { endroit: 'note' }), /pas installée/);
  assert.throws(() => promptIa('https://x.test', '', {}, []), /pas installée/);
  const retiree = toutes.map((c) => (c.id === 'article-blog' ? { ...c, actif: false } : c));
  assert.ok(!composerDossier(retiree, { endroit: 'article' }).regles.includes(t('article-blog')));
  const plus = [...toutes, { id: 'neuve', genre: 'texte', endroit: 'note', ordre: 1, titre: 'N', texte: '- Une règle de plus.' }];
  assert.ok(composerDossier(plus, { endroit: 'note' }).regles.includes('Une règle de plus.'));
  assert.ok(!composerDossier(plus, { endroit: 'article' }).regles.includes('Une règle de plus.'));
});

test('les nouvelles consignes n\'apparaissent pas dans l\'Atelier ; chacune respecte les règles Firestore', () => {
  assert.deepEqual(classer(toutes.map((c) => ({ ...c }))), classer(CONSIGNES_DEPART.map((c) => ({ ...c }))));
  for (const c of CONSIGNES_IA) {
    assert.match(c.id, /^[a-z0-9_-]{1,40}$/);
    assert.ok(c.titre.length <= 120 && c.description.length <= 300 && c.texte.length >= 1 && c.texte.length <= LIMITE_CONSIGNE, c.id);
    assert.ok(!CONSIGNES_DEPART.some((d) => d.id === c.id), c.id);
  }
});

test('rangées par endroit ; une note lit aussi les règles partagées', () => {
  assert.deepEqual(parEndroit(toutes).map(([k]) => k), ['atelier', 'ecrits', 'note', 'article', 'livre', 'biblio']);
  assert.deepEqual(endroitsLus('note'), ['ecrits', 'note']);
  assert.deepEqual(endroitsLus('biblio'), ['biblio']);
});

test('plus aucun texte de consigne dans le code des boutons, plus de notes « Skill_ » ; « Lire les consignes » partout', () => {
  for (const f of ['articles-contexte.js', 'biblio-outils.js', 'biblio.js', 'notes.js', 'consignes.js']) assert.doesNotMatch(lire(`../src/js/${f}`), /Skill_|Règle d'or : le sens d'un mot|Relis le brouillon|Tu m’aides/, f);
  for (const f of ['articles-contexte.js', 'biblio.js', 'consignes.js']) assert.match(lire(`../src/js/${f}`), /Lire les consignes/, f);
});

test('harmonisation : références 2:3, la langue du membre, une seule règle d\'or, titres repris présents', () => {
  for (const c of [...CONSIGNES_DEPART, ...CONSIGNES_IA]) {
    assert.doesNotMatch(c.texte, /(?<![\d.])\d{1,3}\.\d{1,3}(?![\d.])|\(s\.v\)/, c.id);
    assert.doesNotMatch(c.texte, /verset en français|Français simple/, c.id);
  }
  for (const c of CONSIGNES_IA) assert.doesNotMatch(c.texte, /Règle d'or/, c.id);
  for (const titre of PARTIES_COMMUNES) assert.ok(partie(commune, titre));
  assert.throws(() => partie(commune, 'AUTRE'), /manque/);
});

test('installation : une consigne non modifiée passe au nouveau texte, une consigne modifiée reste', () => {
  for (const [avant, apres] of [[CONSIGNES_V59, CONSIGNES_DEPART], [CONSIGNES_IA_V1, CONSIGNES_IA]]) {
    for (const c of apres) {
      const a = avant.find((x) => x.id === c.id);
      const precedents = [{ texte: a.texte, versionMax: 1 }];
      assert.equal(planifier({ existante: { texte: a.texte, version: 1 }, precedents, nouveau: c.texte }).action, a.texte === c.texte ? 'a-jour' : 'mettre', c.id);
      if (a.texte !== c.texte) assert.equal(planifier({ existante: { texte: `${a.texte} à la main`, version: 2 }, precedents, nouveau: c.texte }).action, 'garder', c.id);
    }
  }
});
