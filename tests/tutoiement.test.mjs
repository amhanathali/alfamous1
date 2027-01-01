// Lot E (1er janv. 2027) : l'application tutoie, et une même chose porte un seul nom.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const dossier = new URL('../src/js/', import.meta.url);
const fichiers = readdirSync(dossier).filter((f) => f.endsWith('.js'));
const code = (f) => readFileSync(new URL(f, dossier), 'utf8').split('\n')
  .filter((l) => !l.trim().startsWith('//')).map((l) => l.replace(/\s\/\/\s.*$/, ''));

// Seules exceptions : un verset traduit, la devise de l'accueil (à trancher par l'auteur), des listes de mots et la banque des sons.
const EXCEPTIONS = [/Souvenez-vous de Moi/, /votre Seigneur annonça/, /Libérez le texte/, /'nous', 'vous'/, /\|nous\|vous\|/, /vos par sur qui/, /\bvos votre vous\b/, /avez ont été/, /vou\/ou\/vous/];

test('aucun texte de l’application ne vouvoie', () => {
  const trouves = [];
  for (const f of fichiers) {
    for (const [i, l] of code(f).entries()) {
      if (/\b(vous|votre|vos)\b/i.test(l) && !EXCEPTIONS.some((e) => e.test(l))) trouves.push(`${f}:${i + 1}: ${l.trim().slice(0, 100)}`);
    }
  }
  assert.deepEqual(trouves, []);
});

test('un seul nom par chose', () => {
  const tout = fichiers.map((f) => code(f).join('\n')).join('\n');
  for (const ancien of [/>Dossier pour IA</, /Dossier pour ton IA/, /Préparer le dossier dans/, /Interpréter avec une IA</, />Sans projet</, /Travailler sans projet/, /Coller de Claude[<»]/, /fils du forum/]) {
    assert.doesNotMatch(tout, ancien, String(ancien));
  }
});
