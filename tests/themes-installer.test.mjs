import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { planInstaller, relusDeDepart } from '../scripts/lib/carte-themes-plan.mjs';
import { lireFichierCarte } from '../src/js/themes-outils.js';
const depart = readFileSync(new URL('../scripts/lib/carte-themes-v1.txt', import.meta.url), 'utf8');
const nb = Object.fromEntries(JSON.parse(readFileSync(new URL('../donnees/sourates.json', import.meta.url))).map((x) => [String(x.n), x.versets]));

test('première installation : tout est créé, sourates 2, 11 et 36 lues en entier, les autres au début des versets', () => {
  const p = planInstaller(depart, null, nb);
  assert.equal(p.action, 'creer'); assert.deepEqual(p.ajouts, { grands: 6, themes: 59, sourates: 114 });
  assert.deepEqual(['2', '11', '36', '1', '114'].map((s) => p.carte.relu[s]), ['lu', 'lu', 'lu', 'debut', 'debut']);
  assert.equal(Object.keys(relusDeDepart()).length, 114);
});
test('relance : rien à faire quand tout y est ; une sourate corrigée est montrée, jamais écrasée ; ce qui manque est ajouté', () => {
  const lu = lireFichierCarte(depart); const p0 = planInstaller(depart, null, nb).carte;
  assert.equal(planInstaller(depart, { ...p0, version: 1 }, nb).action, 'a-jour');
  const corrigee = { ...p0, sourates: { ...p0.sourates, 11: '1-123 kit' }, version: 2 };
  const p = planInstaller(depart, corrigee, nb); assert.equal(p.action, 'a-jour'); assert.deepEqual(p.gardees, ['11']);
  const { 36: _, ...sans36 } = p0.sourates; const { 36: __, ...relu36 } = p0.relu; const manque = planInstaller(depart, { ...p0, sourates: sans36, relu: relu36 }, nb);
  assert.equal(manque.action, 'completer'); assert.deepEqual(Object.keys(manque.ajouts.sourates), ['36']); assert.equal(manque.ajouts.relu['36'], 'lu');
  assert.ok(lu.sourates[11]);
});
test('un fichier de départ fautif n\'est jamais installé', () => {
  const p = planInstaller(depart.replace('S|1|1-4 lou jou;5-7 dua', 'S|1|1-4 lou jou;6-7 dua'), null, nb);
  assert.ok(p.erreurs.length); assert.equal(p.action, undefined);
});
