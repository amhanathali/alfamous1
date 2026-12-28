// Suggestions de clés du lexique sous le champ de recherche : fonctions pures (testées par npm test, tests/suggestions-outils.test.mjs).
// La saisie est cherchée n'importe où dans la clé (les clés qui commencent par elle d'abord), sans accents ni voyelles.
// Après une espace ou un « + », la suggestion porte sur le dernier terme ; une clé pouvant contenir des espaces,
// on essaie d'abord tout ce qui suit le dernier « + », puis des fins de plus en plus courtes (28 déc. 2026).
import { suggestionsCles } from './lexique-outils.js';
import { plier } from './surligner.js';

export const MAX_SUGGESTIONS = 40;

// Termes candidats avant le curseur : du plus long (tout ce qui suit le dernier « + ») au plus court (le dernier mot).
// Chacun : { debut, fin, texte }. Rien juste après une espace ou un « + », ni pour un préfixe r: / m: seul.
export function termesEnCours(saisie, curseur = String(saisie ?? '').length) {
  const s = String(saisie ?? '');
  const avant = s.slice(0, Math.max(0, Math.min(curseur, s.length)));
  if (!avant || /[\s+]$/.test(avant)) return [];
  let debut = avant.lastIndexOf('+') + 1;
  while (debut < avant.length && /\s/.test(avant[debut])) debut++;
  const termes = [];
  for (let i = debut; i < avant.length; i++) {
    if (i !== debut && !/\s/.test(avant[i - 1])) continue;
    if (/\s/.test(avant[i])) continue;
    let d = i;
    const prefixe = /^[rm]:/i.exec(avant.slice(i));
    if (prefixe) d += prefixe[0].length;
    const texte = avant.slice(d);
    if (!texte || !/\p{L}/u.test(texte)) continue; // séries de versets (2.87 5.46) : aucune suggestion du lexique
    termes.push({ debut: d, fin: avant.length, texte });
  }
  return termes;
}

// Suggestions pour la saisie au curseur : { debut, fin, cles, seul } ou null.
// seul = le terme est toute la saisie : toucher une suggestion ouvre l'entrée du lexique (sinon elle remplace le terme).
export function suggererCles(cles, saisie, curseur = String(saisie ?? '').length, { max = MAX_SUGGESTIONS } = {}) {
  const s = String(saisie ?? '');
  const entrees = cles.map((cle) => ({ cle }));
  for (const t of termesEnCours(s, curseur)) {
    const trouvees = suggestionsCles(entrees, t.texte, { max, plier }).map((e) => e.cle);
    if (!trouvees.length) continue;
    const seul = !s.slice(0, t.debut).replace(/^\s*[rm]:/i, '').trim() && !s.slice(t.fin).trim();
    return { debut: t.debut, fin: t.fin, cles: trouvees, seul };
  }
  return null;
}

// La clé choisie remplace le terme en cours ; le reste de la saisie est gardé, le curseur se place après la clé.
export function insererCle(saisie, debut, fin, cle) {
  const s = String(saisie ?? '');
  return { valeur: s.slice(0, debut) + cle + s.slice(fin), curseur: debut + cle.length };
}

// Même comparaison que les clés : sans accents ni voyelles, casse ignorée (recherches récentes).
export const plierTexte = (t) => [...String(t ?? '')].map(plier).join('');
export const contientPlie = (texte, saisie) => plierTexte(texte).includes(plierTexte(saisie));
