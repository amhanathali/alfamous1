// Sens d'écriture des champs : calculé d'après la première lettre (jamais dir="auto", qui déplaçait le curseur réel au début sur iPhone),
// à un seul endroit (clavier.js, equiperClavier) pour tous les champs, recherche principale comprise.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sensDuTexte } from '../src/js/arabe.js';

test('sensDuTexte : rtl si la première lettre est arabe, sinon ltr', () => {
  assert.equal(sensDuTexte('33.2'), 'ltr'); assert.equal(sensDuTexte('جرم'), 'rtl'); assert.equal(sensDuTexte('r:جرم'), 'ltr'); assert.equal(sensDuTexte(''), 'ltr');
  assert.equal(sensDuTexte(undefined), 'ltr'); assert.equal(sensDuTexte('11.89 جرم'), 'rtl', 'les chiffres ne décident pas : la première lettre, oui');
  assert.equal(sensDuTexte('?جرم'), 'rtl'); assert.equal(sensDuTexte('sabr'), 'ltr');
});

test('equiperClavier ne pose plus dir="auto" sur les champs ; recalcul à la frappe sans déplacer le curseur ; curseur à la fin au premier focus', () => {
  const c = readFileSync(new URL('../src/js/clavier.js', import.meta.url), 'utf8');
  const equiper = c.slice(c.indexOf('export function equiperClavier'), c.indexOf('const bouton = document.createElement', c.indexOf('export function equiperClavier')));
  assert.match(equiper, /sensDuChamp\(champ\)/); assert.ok(!/setAttribute\('dir', 'auto'\)/.test(equiper), 'plus de dir="auto" posé en bloc');
  const f = c.slice(c.indexOf('function sensDuChamp'), c.indexOf('// Pose l\'icône'));
  assert.match(f, /addEventListener\('input', majSens\)/); assert.match(f, /setSelectionRange\(\.\.\.sel\)/, 'le curseur est remis en place si le sens change');
  assert.match(f, /addEventListener\('focus'/); assert.match(f, /setSelectionRange\(n, n\)/); assert.match(f, /selectionStart !== champ\.selectionEnd/, 'une sélection n\'est jamais écrasée'); assert.match(f, /defineProperty\(champ, 'value'/, 'une valeur posée par la page recalcule aussi le sens');
  assert.match(f, /getAttribute\('dir'\) !== 'auto'/, 'un sens fixé par la page est respecté');
});
