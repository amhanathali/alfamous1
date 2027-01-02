// Liste sous le champ de recherche principal : fonctions pures (testées par npm test, tests/suggestions-outils.test.mjs).
// Trois groupes : recherches récentes (3 au plus pendant la frappe d'un terme), clés du lexique, racines du Coran.
// La saisie est cherchée n'importe où dans la clé (celles qui commencent par elle d'abord), sans accents ni voyelles.
// Après une espace ou un « + », la liste porte sur le dernier terme ; une clé pouvant contenir des espaces, on essaie
// d'abord tout ce qui suit le dernier « + », puis des fins de plus en plus courtes (28 déc. 2026).
// Toucher une ligne remplit le champ (jamais de recherche lancée) : la ligne remplace le terme commencé, ou s'ajoute à la fin.
import { suggestionsCles, normaliserCle } from './lexique-outils.js';
import { analyserRequete, estRacineTapee } from './recherche.js';
import { analyserCroisee } from './recherche-croisee-outils.js';
import { plier } from './surligner.js';
import { formesNom } from './themes-noms.js';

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

// Une référence (verset, série, sourate, page) se croise avec les mots et les racines (lot 2 bis, 28 déc. 2026) : après elle, la liste
// propose tout, comme après un mot. Seul le préfixe r: ou m: qui changerait le type d'une recherche est écarté (voir secombine).
const REFS = new Set(['versets', 'serie', 'sourate', 'page']);

// Clés du lexique, racines du Coran qui n'y figurent pas, puis noms de thèmes et de grands thèmes de la carte, pour la saisie au
// curseur : { debut, fin, cles, racines, themes, grands } ou null. Les mêmes groupes après un verset qu'après un mot.
export function suggererCles(cles, saisie, curseur = String(saisie ?? '').length, { racines = [], themes = [], grands = [],
  maxLexique = MAX_LEXIQUE, maxRacines = MAX_RACINES } = {}) {
  const s = String(saisie ?? '');
  const entrees = cles.map((cle) => ({ cle }));
  const connues = new Set(cles.map(normaliserCle));
  const autres = racines.filter((r) => !connues.has(normaliserCle(r))).map((cle) => ({ cle }));
  const trouver = (liste, t, max) => suggestionsCles(liste, t.texte, { max, plier }).map((e) => e.cle);
  // Un nom de thème se cherche avec et sans son arabe (« Hud et Ad ») ; la liste rend le nom entier, une seule fois.
  const trouverNoms = (noms, t, max) => {
    const entier = new Map(noms.flatMap((n) => formesNom(n).map((f) => [f, n])));
    return [...new Set(trouver([...entier.keys()].map((cle) => ({ cle })), t, max * 2).map((f) => entier.get(f)))].slice(0, max);
  };
  for (const t of termesEnCours(s, curseur)) {
    const r = { cles: trouver(entrees, t, maxLexique), racines: trouver(autres, t, maxRacines), themes: trouverNoms(themes, t, maxRacines), grands: trouverNoms(grands, t, maxRacines) };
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
// Le type d'une saisie : celui de son reste quand elle croise des références avec des mots (« 36 r:جرم » : des racines).
const typeDe = (texte, racinesConnues) => type((analyserCroisee(texte, racinesConnues)?.analyse || analyserRequete(texte, racinesConnues)).type);
export function secombine(recente, obtenue, racinesConnues = null) {
  const t = analyserRequete(recente, racinesConnues);
  // Une référence se croise avec tout ; des mots ou des racines sans préfixe s'ajoutent toujours.
  if (REFS.has(t.type) || (!PREFIXE.test(recente) && ['mots', 'racines', 'mixte'].includes(t.type))) return true;
  const o = typeDe(obtenue, racinesConnues);
  if (o !== 'mixte') return type(t.type) === o;
  // Saisie mixte : le préfixe de la récente est ôté et chaque terme rejugé ; il doit garder sa nature.
  if (t.type === 'racines') return t.termes.every((x) => estRacineTapee(x, racinesConnues));
  return t.type === 'mots'; // un « m: » garde son terme comme mot, où qu'il soit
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
      if (reste && !secombine(q, valeur, racinesConnues)) continue;
      if (dejaEcrite(s, valeur, q, t)) continue; // « سلم » ne propose pas « سلم » : on aurait « سلم سلم »
      lignes.push({ q, debut, fin });
    }
    if (lignes.length) return lignes.slice(0, t ? max : maxTout);
  }
  return [];
}

// ---------- Pas deux fois le même terme (29 déc. 2026) : suggestions et collage, champ principal et champ de la carte ----------
// Un terme : un mot, une référence (« 2.87 » = « 2:87 » ; « 36 » ≠ « 36.1 » ; « p 50 ») ou une clé de plusieurs mots connue (composes).
// La comparaison ignore les voyelles, jamais une lettre : deux racines différentes (hamza, point sous la lettre, ʿ) restent différentes.
const VOYELLES_AR = /[\u0640\u064B-\u0652\u0656-\u065F\u0670\u06D6-\u06ED]/g;
const PREFIXE_TERME = /^(r|racines?|m|mots?):/i;
const PONCTUATION = /^[«»"“”(),;:.!?؟،؛]+|[«»"“”(),;:.!?؟،؛]+$/g;

function cleMot(mot) {
  const prefixe = PREFIXE_TERME.exec(mot)?.[1][0].toLowerCase() || '';
  const nu = mot.replace(PREFIXE_TERME, '').replace(PONCTUATION, '');
  const ref = /^(\d{1,3})[:.,](\d{1,3})(?:\s*-\s*(\d{1,3}))?$/.exec(nu);
  if (ref) return { prefixe, cle: `v ${+ref[1]}:${+ref[2]}${ref[3] && +ref[3] !== +ref[2] ? `-${+ref[3]}` : ''}` };
  const page = /^p(?:age)?\s*(\d{1,3})$/i.exec(nu);
  if (page) return { prefixe, cle: `p ${+page[1]}` };
  const cle = /[\u0600-\u06FF]/.test(nu)
    ? nu.normalize('NFC').replace(VOYELLES_AR, '').replace(/ٱ/g, 'ا')
    : nu.toLowerCase().normalize('NFD').replace(/[\u0300-\u0302\u0304\u0308]/g, '').normalize('NFC');
  return { prefixe, cle };
}

// Les termes du texte, avec leur place : [{ debut, fin, cle, prefixe }].
export function termes(texte, composes = []) {
  const s = String(texte ?? '');
  const mots = [...s.matchAll(/[^\s+]+/g)].map((m) => ({ debut: m.index, fin: m.index + m[0].length, m: m[0] }));
  const connus = new Set(composes.map((k) => String(k).split(/[\s+]+/).filter(Boolean)).filter((l) => l.length > 1).map((l) => l.map((x) => cleMot(x).cle).join(' ')));
  const sortie = [];
  for (let i = 0; i < mots.length;) {
    let j = i + 1;
    for (let k = mots.length; k > i + 1; k--) if (connus.has(mots.slice(i, k).map((x) => cleMot(x.m).cle).join(' '))) { j = k; break; }
    const compose = j > i + 1;
    // « p 50 » et « 2.1 - 5 » sont un seul terme.
    if (!compose && /^p(?:age)?$/i.test(mots[i].m) && /^\d{1,3}$/.test(mots[j]?.m || '')) j++;
    while (!compose && j < mots.length && /\d/.test(mots[i].m) && (mots[j].m.startsWith('-') || mots[j - 1].m.endsWith('-'))) j++;
    const bloc = mots.slice(i, j);
    const x = compose ? { prefixe: cleMot(bloc[0].m).prefixe, cle: bloc.map((y) => cleMot(y.m).cle).join(' ') } : cleMot(bloc.map((y) => y.m).join(' ').replace(/\s*-\s*/g, '-'));
    sortie.push({ debut: bloc[0].debut, fin: bloc.at(-1).fin, ...x });
    i = j;
  }
  return sortie;
}

// Retire de « ajout » les termes déjà dans « deja » ou déjà vus plus tôt dans l'ajout : { texte, retires: [termes tels qu'écrits] }.
// Un terme préfixé (« r:سلم ») n'est un doublon que si ce préfixe est déjà là : sinon l'ôter changerait le genre de la recherche.
export function sansDoublons(ajout, deja, composes = []) {
  const vus = new Set(); const prefixes = new Set();
  for (const t of termes(deja, composes)) { vus.add(t.cle); prefixes.add(t.prefixe); }
  const tous = termes(ajout, composes); const gardes = []; const retires = [];
  tous.forEach((t, i) => {
    if (t.cle && vus.has(t.cle) && (!t.prefixe || prefixes.has(t.prefixe))) { retires.push(ajout.slice(t.debut, t.fin)); return; }
    vus.add(t.cle); prefixes.add(t.prefixe); gardes.push(i);
  });
  if (!retires.length) return { texte: ajout, retires };
  const corps = gardes.map((i, n) => (n ? ajout.slice(tous[i - 1].fin, tous[i].debut) : '') + ajout.slice(tous[i].debut, tous[i].fin)).join('');
  return { texte: corps ? ajout.slice(0, tous[0].debut) + corps + ajout.slice(tous.at(-1).fin) : '', retires: [...new Set(retires)] };
}

// Une ligne de la liste ajoutée au champ, sans doublon : { valeur, curseur, retires }. recente : la ligne a plusieurs termes, seuls les
// absents sont ajoutés ; sinon elle est un seul terme. tout : « mots qui se suivent » coché, le Coran répète des mots : on ne retire rien.
export function ajouterTexte(saisie, debut, fin, texte, { recente = false, composes = [], tout = false } = {}) {
  const s = String(saisie ?? '');
  const enPlace = debut != null && fin != null;
  const reste = enPlace ? `${s.slice(0, debut)} ${s.slice(fin)}` : s;
  // Champ vide : une recherche récente revient telle qu'elle a été lancée.
  const r = tout || !reste.trim() ? { texte, retires: [] } : sansDoublons(texte, reste, recente ? composes : [...composes, texte]);
  if (!r.retires.length) return { ...insererTexte(s, debut, fin, texte), retires: [] };
  if (r.texte.trim()) return { ...insererTexte(s, debut, fin, r.texte.trim()), retires: r.retires };
  if (!enPlace) return { valeur: s, curseur: s.length, retires: r.retires };
  // Tout est déjà là : le terme commencé est ôté, le reste est gardé.
  const apres = s.slice(fin).replace(/^[\s+]+/, '');
  let avant = s.slice(0, debut);
  if (!apres) avant = avant.replace(/(^|[\s+])(?:r|racines?|m|mots?):$/i, '$1');
  avant = avant.replace(/[\s+]+$/, '');
  const colle = /(?:^|[\s+])(?:r|racines?|m|mots?):$/i.test(avant);
  return { valeur: [avant, apres].filter(Boolean).join(colle ? '' : ' '), curseur: avant.length, retires: r.retires };
}

export const messageDejaLa = (retires) => (retires.length > 1 ? `${retires.map((t) => `« ${t} »`).join(', ')} sont déjà dans le champ.` : `« ${retires[0]} » est déjà dans le champ.`);
