// Liste sous le champ de recherche principal : fonctions pures (testées par npm test, tests/suggestions-outils.test.mjs).
// Trois groupes : recherches récentes (3 au plus pendant la frappe d'un terme), clés du lexique, racines du Coran.
// La saisie est cherchée n'importe où dans la clé (celles qui commencent par elle d'abord), sans accents ni voyelles.
// Après une espace ou un « + », la liste porte sur le dernier terme ; une clé pouvant contenir des espaces, on essaie
// d'abord tout ce qui suit le dernier « + », puis des fins de plus en plus courtes (28 déc. 2026).
// Toucher une ligne remplit le champ (jamais de recherche lancée) : la ligne remplace le terme commencé, ou s'ajoute à la fin.
import { suggestionsCles, normaliserCle } from './lexique-outils.js';
import { analyserRequete } from './recherche.js';
import { plier } from './surligner.js';

export const MAX_LEXIQUE = 30;
export const MAX_RACINES = 30;
export const MAX_RECENTES_TERME = 3; // pendant la frappe d'un terme
export const MAX_RECENTES = 12; // champ rempli, ou saisie finie par une espace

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
    if (!texte || !/\p{L}/u.test(texte)) continue; // séries de versets (2.87 5.46) : aucune suggestion
    termes.push({ debut: d, fin: avant.length, texte });
  }
  return termes;
}

// Ce qui précède le terme est-il un verset, une série, une sourate ou une page ? Alors ni mot, ni racine, ni clé ne s'y combinent.
const REFS = new Set(['versets', 'serie', 'sourate', 'page']);
const precedeUneReference = (s, debut, racinesConnues = null) => {
  const avant = s.slice(0, debut).replace(/(?:^|[\s+])[rm]:$/i, '').replace(/[\s+]+$/, '');
  return !!avant && REFS.has(analyserRequete(avant, racinesConnues).type);
};

// Clés du lexique, racines du Coran qui n'y figurent pas, puis noms de thèmes et de grands thèmes de la carte, pour la saisie au
// curseur : { debut, fin, cles, racines, themes, grands } ou null. Après un verset (ou une série, une sourate, une page) : rien,
// sauf les groupes de `apresReference` (le champ de la carte garde ses thèmes : un thème se croise avec un verset).
export function suggererCles(cles, saisie, curseur = String(saisie ?? '').length, { racines = [], themes = [], grands = [], apresReference = [],
  racinesConnues = null, maxLexique = MAX_LEXIQUE, maxRacines = MAX_RACINES } = {}) {
  const s = String(saisie ?? '');
  const entrees = cles.map((cle) => ({ cle }));
  const connues = new Set(cles.map(normaliserCle));
  const autres = racines.filter((r) => !connues.has(normaliserCle(r))).map((cle) => ({ cle }));
  const th = themes.map((cle) => ({ cle }));
  const gr = grands.map((cle) => ({ cle }));
  const trouver = (liste, t, max) => suggestionsCles(liste, t.texte, { max, plier }).map((e) => e.cle);
  for (const t of termesEnCours(s, curseur)) {
    const ref = precedeUneReference(s, t.debut, racinesConnues);
    const garde = (nom) => !ref || apresReference.includes(nom);
    const r = {
      cles: garde('cles') ? trouver(entrees, t, maxLexique) : [], racines: garde('racines') ? trouver(autres, t, maxRacines) : [],
      themes: garde('themes') ? trouver(th, t, maxRacines) : [], grands: garde('grands') ? trouver(gr, t, maxRacines) : [],
    };
    if (r.cles.length || r.racines.length || r.themes.length || r.grands.length) return { debut: t.debut, fin: t.fin, ...r };
  }
  return null;
}

// Ce que devient la saisie quand le texte est ajouté : { valeur, curseur }.
// Terme commencé (debut, fin) : le texte prend sa place, le reste est gardé. Sinon (ajout) : à la fin, avec une espace si nécessaire.
export function insererTexte(saisie, debut, fin, texte) {
  const s = String(saisie ?? '');
  if (debut == null || fin == null) {
    const v = s && !/\s$/.test(s) ? `${s} ${texte}` : s + texte;
    return { valeur: v, curseur: v.length };
  }
  return { valeur: s.slice(0, debut) + texte + s.slice(fin), curseur: debut + texte.length };
}
export const insererCle = insererTexte;

// Même comparaison que les clés : sans accents ni voyelles, casse ignorée.
export const plierTexte = (t) => [...String(t ?? '')].map(plier).join('');
export const contientPlie = (texte, saisie) => plierTexte(texte).includes(plierTexte(saisie));

// Une recherche ajoutée à d'autres termes garde-t-elle son type ? « r:شكر » après « Ibrahim » deviendrait une recherche de mots.
// Les récentes sans préfixe, en mots ou en racines, s'ajoutent toujours. « versets » et « serie » comptent pour le même type.
const PREFIXE = /^\s*(?:r|racines?|m|mots?)\s*:/i;
const type = (t) => (t === 'serie' ? 'versets' : t);
export function secombine(recente, obtenue, racinesConnues = null, reste = '') {
  const t = analyserRequete(recente, racinesConnues);
  // Après un verset, une série, une sourate ou une page : seule une autre série de versets se combine (jamais un mot ni une racine).
  if (reste && REFS.has(analyserRequete(reste, racinesConnues).type)) return type(t.type) === 'versets' && type(analyserRequete(obtenue, racinesConnues).type) === 'versets';
  if (!PREFIXE.test(recente) && (t.type === 'mots' || t.type === 'racines')) return true;
  return type(t.type) === type(analyserRequete(obtenue, racinesConnues).type);
}

// La récente est déjà ce qu'on lit dans le champ (en entier, ou à la fin) : l'ajouter la doublerait.
function dejaEcrite(saisie, valeur, q, terme) {
  const egal = (a, b) => plierTexte(a).trim() === plierTexte(b).trim();
  if (egal(valeur, saisie)) return true; // le terme commencé est déjà cette récente
  if (terme) return false;
  const fin = saisie.trim();
  return egal(fin, q) || [' ', '+ '].some((sep) => plierTexte(fin).endsWith(sep + plierTexte(q).trim()));
}

// Recherches récentes proposées : [{ q, debut, fin }] (debut et fin nuls : ajout à la fin).
// curseur = null : champ rempli sans rien taper, la liste s'ajoute à la fin. Sinon elle est filtrée par le terme en cours.
// Les récentes qui ne se combinent pas avec le reste de la saisie n'apparaissent pas ; la limite vient après ce tri.
export function recentesPour(recentes, saisie, curseur, { racinesConnues = null, max = MAX_RECENTES_TERME, maxTout = MAX_RECENTES } = {}) {
  const s = String(saisie ?? '');
  const termes = curseur == null ? [] : termesEnCours(s, curseur);
  for (const t of termes.length ? termes : [null]) {
    const lignes = [];
    for (const q of recentes) {
      if (t && !contientPlie(q, t.texte)) continue;
      let debut = t ? t.debut : null;
      const fin = t ? t.fin : null;
      // Le préfixe tapé (« r: ») est gardé, sauf si la récente a le sien.
      if (t && PREFIXE.test(q) && /(?:^|[\s+])[rm]:$/i.test(s.slice(0, debut))) debut -= 2;
      const { valeur } = insererTexte(s, debut, fin, q);
      const reste = (t ? s.slice(0, debut) + s.slice(fin) : s).trim();
      if (reste && !secombine(q, valeur, racinesConnues, reste)) continue;
      if (dejaEcrite(s, valeur, q, t)) continue; // « سلم » ne propose pas « سلم » : on aurait « سلم سلم »
      lignes.push({ q, debut, fin });
    }
    if (lignes.length) return lignes.slice(0, t ? max : maxTout);
  }
  return [];
}
