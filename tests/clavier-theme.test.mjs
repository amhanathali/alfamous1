// Le clavier arabe suit le thème inverse des popups (22 déc. 2026) : il figure dans les trois règles de variables.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/css/app.css', 'utf8').replace(/\r\n/g, '\n');

test('.clavier-ar : couleurs de popup (page claire, page sombre, préférence du système)', () => {
  assert.match(css, /\.modes-menu, \.clavier-ar, \.volet-inverse \{\n\s+--fond: #15171a;/);
  assert.match(css, /:root\[data-theme='sombre'\] :is\([^)]*\.clavier-ar, \.volet-inverse\) \{\n\s+--fond: #f7f4ee;/);
  assert.match(css, /:root:not\(\[data-theme='clair'\]\) :is\([^)]*\.clavier-ar, \.volet-inverse\) \{\n\s+--fond: #f7f4ee;/);
});
