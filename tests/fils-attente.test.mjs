// Fils du forum créés par les scripts et les scénarios : tout fil publié porte « attente » (audit, lot C, 14 déc. 2026).
// Sans ce champ, la règle de lecture (firestore.rules, notes) le cache aux visiteurs, et la liste du Forum aussi.
// Vérification sur le texte des fichiers : chaque objet littéral « publie: true » contient « attente ». npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const DOSSIERS = ['scripts', join('tests', 'e2e')];

test('chaque fil créé publié (publie: true) par un script ou un scénario porte attente', () => {
  const fautes = [];
  for (const dossier of DOSSIERS) {
    for (const f of readdirSync(dossier).filter((x) => x.endsWith('.mjs'))) {
      const s = readFileSync(join(dossier, f), 'utf8');
      for (const m of s.matchAll(/publie: true/g)) {
        // Objet qui contient l'occurrence : de l'accolade ouvrante précédente à la fermante suivante.
        const debut = s.lastIndexOf('{', m.index);
        const fin = s.indexOf('}', m.index);
        const objet = s.slice(debut, fin);
        // Seulement les documents de fil (champs propres aux notes) ; une requête ou une vérification n'en a pas.
        if (/activiteLe|nbReponses|publieLe/.test(objet) && !/attente/.test(objet)) fautes.push(`${dossier}/${f}`);
      }
    }
  }
  assert.deepEqual(fautes, []);
});

test('peupler-emulateurs : les fils d\'essai publiés sont acceptés', () => {
  assert.match(readFileSync(join('scripts', 'peupler-emulateurs.mjs'), 'utf8'), /\.\.\.\(publie \? \{ attente: false \} : \{\}\)/);
});
