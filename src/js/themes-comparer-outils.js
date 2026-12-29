// Carte des thèmes : les termes à comparer (29 déc. 2026), purs, testés par tests/themes-comparer.test.mjs.
// La comparaison prend les deux mots ou racines écrits dans le champ (« سلم صلاة »), séparés par une espace ou « + ».
import { MESSAGE_COMPARER } from './themes-textes.js';

// recherche : { codes, grands, texte } (themes-index.js, effectifs). Rend { termes: [a, b] } ou { message }.
export function termesAComparer(recherche) {
  const termes = String(recherche?.texte || '').split(/[\s+]+/).filter(Boolean);
  if (recherche?.codes?.length || recherche?.grands?.length || termes.length !== 2) return { message: MESSAGE_COMPARER };
  return { termes };
}
