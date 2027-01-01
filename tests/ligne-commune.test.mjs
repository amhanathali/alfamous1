// La ligne commune des listes (lot 4 « vues ») : toute ligne d'article, de discussion, de lexique ou de projet la porte.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const lire = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');
const js = readdirSync(new URL('../src/js/', import.meta.url)).filter((f) => f.endsWith('.js'));

test('chaque ligne de liste porte la classe « ligne » et un titre « ligne-titre »', () => {
  let n = 0;
  for (const f of js) {
    for (const [l] of lire(`js/${f}`).matchAll(/<(a|li) class="(?:art|fil|lex|atp)-ligne\b[\s\S]*?<\/\1>/g)) {
      n += 1;
      assert.match(l, /^<\w+ class="\w+-ligne ligne\b/, `${f} : ${l.slice(0, 60)}`);
      assert.match(l, /ligne-titre/, `${f} : titre de ${l.slice(0, 60)}`);
    }
  }
  assert.ok(n >= 12, `${n} lignes vues`);
});

test('un seul style : ligne.css est chargé, app.css ne redit ni marge ni tailles', () => {
  assert.match(lire('index.html'), /css\/ligne\.css/);
  const app = lire('css/app.css');
  for (const sel of ['.art-ligne', '.fil-ligne', '.lex-ligne', '.atp-ligne']) {
    const regle = app.match(new RegExp(`^\\${sel} \\{([^}]*)\\}`, 'm'))?.[1] || '';
    assert.ok(regle, sel);
    assert.doesNotMatch(regle, /padding|border|font-size|color/, sel);
  }
});
