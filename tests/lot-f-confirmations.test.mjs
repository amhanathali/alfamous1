// Lot F (1er janv. 2027) : les confirmations sont celles de l'application, et le menu dit ce qui demande un compte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { menuHtml } from '../src/js/services.js';

const dossier = new URL('../src/js/', import.meta.url);

test('aucune boîte du navigateur : ni alert, ni confirm, ni prompt', () => {
  const trouves = [];
  for (const f of readdirSync(dossier).filter((x) => x.endsWith('.js'))) {
    const s = readFileSync(new URL(f, dossier), 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/\s.*$/gm, '');
    for (const m of s.matchAll(/(?:\bwindow\.|(?<![.\w]))(alert|confirm|prompt)\s*\(/g)) trouves.push(`${f} : ${m[1]}`);
  }
  assert.deepEqual(trouves, []);
});

test('menu : l’Atelier porte un cadenas sans compte, et s’ouvre pour un membre', () => {
  assert.match(menuHtml({ niveau: 0, connecte: false }), /data-verrou="#\/atelier"/);
  const membre = menuHtml({ niveau: 1, connecte: true });
  assert.doesNotMatch(membre, /data-verrou="#\/atelier"/); assert.match(membre, /href="#\/atelier"/);
});

test('sans compte, « Mes projets » parle des projets', () => {
  assert.match(readFileSync(new URL('atelier.js', dossier), 'utf8'), /Connecte-toi pour retrouver tes projets/);
});
