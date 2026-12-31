// Échelle typographique (30 déc. 2026) : les feuilles de style n'écrivent aucune taille en dur.
// Toute taille vient des variables de src/css/echelle.css ; un nouvel écran qui l'oublie fait échouer ce test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const dossier = new URL('../src/css/', import.meta.url);
const lire = (f) => readFileSync(new URL(f, dossier), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const echelle = lire('echelle.css');
const feuilles = readdirSync(dossier).filter((f) => f.endsWith('.css') && f !== 'echelle.css');

const JETON = '(?:t1|t2|t3|x1|x2|x3|champ|ar|mot|ar-phrase|ico|ico-2|ico-3|lettre|lettre-2)';
// Admis : une variable de l'échelle, « inherit », 0 (texte masqué) et la règle de base des champs.
const TAILLE = new RegExp(`^(var\\(--${JETON}\\)|inherit|0|max\\(var\\(--champ\\), 1em\\)|min\\(var\\(--x2\\), 1em\\))( !important)?$`);
const RACCOURCI = new RegExp(`^(inherit|(\\d{3} )?var\\(--${JETON}\\)(/(1|var\\(--[\\w-]+\\)))? .+|\\d{3}? ?(14|16)px/1\\.5 ui-monospace.*)$`);

test('aucune taille de police en dur dans les feuilles de style', () => {
  const fautifs = [];
  for (const f of feuilles) {
    for (const [, prop, valeur] of lire(f).matchAll(/(?<![\w-])(font-size|font)\s*:\s*([^;{}]+)/g)) {
      const v = valeur.trim().replace(/ !important$/, '');
      if (!(prop === 'font' ? RACCOURCI : TAILLE).test(v)) fautifs.push(`${f} : ${prop}: ${v}`);
    }
  }
  assert.deepEqual(fautifs, []);
});

test('les valeurs de l’échelle sont celles décidées, et rien ne descend sous 13 px', () => {
  const [telephone, ordinateur] = echelle.split('@media');
  const valeurs = (t) => Object.fromEntries([...t.matchAll(/--([\w-]+)\s*:\s*([\d.]+)(px)?\s*;/g)].map((m) => [m[1], +m[2]]));
  const tel = valeurs(telephone);
  const attendu = { t1: 27, t2: 23, t3: 19, x1: 17, x2: 15, x3: 13, champ: 16, ar: 22, mot: 32, 'il-ar': 1.85, il: 1.5 };
  for (const [nom, v] of Object.entries(attendu)) assert.equal(tel[nom], v, nom);
  assert.deepEqual(valeurs(ordinateur), { t1: 32, t2: 25, t3: 21, ar: 28 });
});

test('les titres sont en Amiri 700 et les pages publiques chargent l’échelle', () => {
  assert.match(echelle, /--titre: 'Amiri'/);
  assert.match(echelle, /h1, h2, h3 \{ font-family: var\(--titre\); font-weight: 700; \}/);
  for (const f of ['../../src/index.html', '../../scripts/lib/pages-articles.mjs']) {
    const t = readFileSync(new URL(f, dossier), 'utf8');
    assert.ok(t.indexOf('css/echelle.css') > 0 && t.indexOf('css/echelle.css') < t.indexOf('css/app.css'), f);
  }
});
