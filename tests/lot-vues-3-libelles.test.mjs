// Lot 3 des vues (1er janv. 2027) : une même chose s'écrit pareil partout. Le dossier pour l'IA garde « 2.152 ».
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { refEcran } from '../src/js/references.js';
import { analyserRequete } from '../src/js/recherche.js';
import { titreAffiche } from '../src/js/projets-titres.js';
import { titreRecherche } from '../src/js/projets-outils.js';
import { lireCible } from '../src/js/projets-outils.js';

const dossier = new URL('../src/js/', import.meta.url);
const sources = readdirSync(dossier).filter((f) => f.endsWith('.js')).map((f) => [f, readFileSync(new URL(f, dossier), 'utf8')]);
const lire = (f) => sources.find(([n]) => n === f)[1];

test('références à l’écran en « 2:152 » ; « 68.35 » et « 68:35 » sont tous deux acceptés', () => {
  assert.equal(refEcran('Je ne trouve pas 2.999 ni 11.84-95'), 'Je ne trouve pas 2:999 ni 11:84-95');
  assert.deepEqual(lireCible('verset', '68.35'), lireCible('verset', '68:35'));
  const r = { type: 'verset', ref: '2:152', etat: { mots: [] } };
  assert.equal(titreAffiche(r), 'Verset 2:152');
  assert.equal(titreRecherche(r), 'Verset 2.152', 'le titre enregistré ne change pas');
  assert.equal(analyserRequete('2:152').type, 'versets');
});

test('un seul libellé : « Afficher la suite », « Filtrer … », « Ouvrir les n versets dans la recherche »', () => {
  for (const [f, brut] of sources) {
    const s = brut.replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/\s.*$/gm, '');
    assert.doesNotMatch(s, />Afficher plus<|de plus \(|plus anciens<\/button>|>Voir les suivants<|Tout envoyer à la recherche/, f);
    assert.doesNotMatch(s, /affichés \/ [^`<']*au total/, f);
    for (const m of s.matchAll(/<input[^>]*type="search"[^>]*placeholder="([^"$]*)"/g)) assert.match(m[1], /^(Filtrer|ex\.)/, `${f} : ${m[1]}`);
  }
  assert.match(lire('themes-table.js'), /\$\{O\.libelleEnvoi\(e\.n\)\}<\/a>/);
});

test('envoi à la recherche : le singulier pour un seul verset', async () => {
  const { libelleEnvoi } = await import('../src/js/themes-table-outils.js');
  assert.equal(libelleEnvoi(1), 'Ouvrir le verset dans la recherche');
  assert.equal(libelleEnvoi(2), 'Ouvrir les 2 versets dans la recherche');
  for (const f of ['themes-table.js', 'themes-resultat.js']) assert.match(lire(f), /libelleEnvoi\(e\.n\)/, f);
});
