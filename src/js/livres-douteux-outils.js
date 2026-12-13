// Mots douteux d'un livre (maquette docs/maquettes/livres-pdf-suite.html, vue 2 ; validée « oui à tout » le 12 déc. 2026).
// Fonctions pures (testées dans tests/livres-douteux.test.mjs) ; interface : livres-douteux.js.
// Un mot est douteux s'il n'est ni dans le dictionnaire français (Grammalecte / Dicollecte, MPL 2.0, vendor/dico-fr/mots.txt),
// ni dans le vocabulaire du livre lui-même (mot présent 3 fois ou plus), ni gardé par l'auteur. Trois causes :
//   - coupe   : mot coupé en fin de ligne resté en deux morceaux (« voya ger ») : les deux ensemble font un mot connu ;
//   - colle   : mots collés (« delesavoir ») que l'on sait recouper en mots du dictionnaire ;
//   - suspect : lettres que l'OCR confond (ii, rn/m, l/t, chiffres dans un mot…) : une confusion donne un mot connu ;
//   - hors    : hors dictionnaire (proposition à une lettre près, s'il y en a une).
// Rien n'est jamais corrigé sans un clic de l'auteur ; les marques ne sont jamais écrites dans le texte ni exportées.

export const SEUIL_LEXIQUE = 3;     // un mot présent 3 fois dans le livre est un mot du livre (noms, termes propres)
export const LONGUEUR_COLLE = 20;   // au-delà : mot collé
export const CAUSES = { coupe: 'mot coupé', colle: 'mots collés', suspect: 'lettres suspectes', hors: 'hors dictionnaire' };

// Mot : lettres (avec accents), chiffres mêlés, apostrophes et traits d'union intérieurs.
const LETTRE = 'A-Za-zÀ-ÖØ-öø-ÿŒœ';
const RE_MOT = new RegExp(`[${LETTRE}0-9]+(?:['’\\-][${LETTRE}0-9]+)*`, 'g');
const ELISIONS = /^(?:l|d|j|m|t|s|n|c|qu|jusqu|lorsqu|puisqu|quoiqu|presqu|quelqu)'/;
const ROMAIN = /^[IVXLCDM]+$/;

export const minuscule = (m) => String(m).replace(/’/g, '\'').toLowerCase();

// Mots d'un texte, avec leur place : [{ mot, debut, fin }].
export function motsDe(texte) {
  const r = []; let m;
  RE_MOT.lastIndex = 0;
  while ((m = RE_MOT.exec(texte))) r.push({ mot: m[0], debut: m.index, fin: m.index + m[0].length });
  return r;
}

// Vocabulaire du livre : nombre d'occurrences de chaque mot (minuscules), tous chapitres confondus.
export function lexiqueDuLivre(textes) {
  const n = new Map();
  for (const t of textes) for (const { mot } of motsDe(t)) { const k = minuscule(mot); n.set(k, (n.get(k) || 0) + 1); }
  return n;
}

// Le mot est-il connu ? Dictionnaire, élision retirée (l'âme → âme), composé à trait d'union (chacune des parties).
export function connu(mot, dico, lexique = null, gardes = null) {
  const k = minuscule(mot);
  const ok = (x) => !x || dico.has(x) || (lexique && (lexique.get(x) || 0) >= SEUIL_LEXIQUE) || (gardes && gardes.has(x));
  if (ok(k) || (k.includes('oe') && ok(k.replace(/oe/g, 'œ')))) return true;
  const s = k.replace(ELISIONS, '');
  if (s !== k && ok(s)) return true;
  if (s.includes('-')) return s.split('-').every((p) => ok(p) || /^(t|là|ci|ce|je|tu|il|elle|on|nous|vous|ils|elles|le|la|les|moi|toi|lui|leur|y|en)$/.test(p));
  return false;
}

// Confusions fréquentes de l'OCR (lettres lues pour d'autres), dans les deux sens quand il le faut.
const CONFUSIONS = [
  ['ii', 'u'], ['ii', 'n'], ['ii', 'ti'], ['ii', 'il'], ['rn', 'm'], ['m', 'rn'], ['l', 't'], ['t', 'l'], ['i', 'l'], ['l', 'i'],
  ['c', 'e'], ['e', 'c'], ['1', 'l'], ['1', 'i'], ['0', 'o'], ['5', 's'], ['cl', 'd'], ['vv', 'w'], ['u', 'n'], ['n', 'u'],
  ['h', 'b'], ['b', 'h'], ['f', 's'], ['é', 'e'], ['e', 'é'], ['è', 'e'], ['ê', 'e'], ['e', 'è'], ['e', 'ê'], ['ë', 'e'],
  ['a', 'â'], ['a', 'à'], ['à', 'a'], ['u', 'ù'], ['u', 'û'], ['i', 'î'], ['o', 'ô'], ['c', 'ç'], ['ç', 'c'],
];
const ALPHABET = 'abcdefghijklmnopqrstuvwxyzàâäçéèêëîïôöùûüœ';

// Remet la casse du mot d'origine (Mot → Mot, MOT → MOT).
export function casse(modele, x) {
  if (modele.includes('’')) x = x.replace(/'/g, '’'); // apostrophe du texte gardée
  if (modele.length > 1 && modele === modele.toUpperCase() && modele !== modele.toLowerCase()) return x.toUpperCase();
  if (modele[0] && modele[0] !== modele[0].toLowerCase()) return x[0].toUpperCase() + x.slice(1);
  return x;
}

// Propositions pour un mot inconnu : { proposition, suspect } (suspect : trouvée par une confusion de l'OCR).
export function proposer(mot, dico) {
  const k = minuscule(mot);
  const elision = (k.match(ELISIONS) || [''])[0];
  const corps = k.slice(elision.length);
  const essai = (x) => dico.has(x);
  // 1. Confusions de l'OCR (une, puis deux).
  const parConfusion = (s) => {
    const r = [];
    for (const [a, b] of CONFUSIONS) for (let i = s.indexOf(a); i >= 0; i = s.indexOf(a, i + 1)) r.push(s.slice(0, i) + b + s.slice(i + a.length));
    return r;
  };
  if (corps.length < 2) return { proposition: '', suspect: false };
  const un = parConfusion(corps);
  let trouve = un.find(essai);
  if (!trouve && corps.length <= 15) for (const x of un) { trouve = parConfusion(x).find(essai); if (trouve) break; }
  if (trouve) return { proposition: casse(mot, elision + trouve), suspect: true };
  // 2. Une lettre près : remplacée, retirée, ajoutée, deux lettres voisines inversées.
  if (corps.length >= 5 && !/\d/.test(corps)) {
    const cand = [];
    for (let i = 0; i < corps.length; i++) for (const l of ALPHABET) if (l !== corps[i]) cand.push(corps.slice(0, i) + l + corps.slice(i + 1));
    for (let i = 0; i < corps.length; i++) cand.push(corps.slice(0, i) + corps.slice(i + 1));
    for (let i = 0; i < corps.length - 1; i++) cand.push(corps.slice(0, i) + corps[i + 1] + corps[i] + corps.slice(i + 2));
    for (let i = 0; i <= corps.length; i++) for (const l of ALPHABET) cand.push(corps.slice(0, i) + l + corps.slice(i));
    trouve = cand.find(essai);
    if (trouve) return { proposition: casse(mot, elision + trouve), suspect: false };
  }
  return { proposition: '', suspect: /\d/.test(corps) || /ii|rn/.test(corps) };
}

// Petits mots admis comme morceau d'un mot collé (sinon : 4 lettres au moins), pour éviter « ra iso ti ».
const PETITS = new Set(('a à y ô au aux de du des le la les un une en et ou où ne se ce il ils je me te tu on ma ta sa mon ton son '
  + 'mes tes ses ces nos vos par sur qui que quoi ni si pas est sont été lui eux nous vous dont car mais très bien plus peu tout '
  + 'fut sans sous vers été ont ai as eu dit fait').split(' '));
// Mot collé : découpage en mots du dictionnaire, le moins de mots possible.
// Les élisions collées (« lesprit ») ne sont pas recousues : seule une apostrophe présente est gardée.
export function segmenter(mot, dico) {
  const k = minuscule(mot);
  const n = k.length;
  const meilleur = new Array(n + 1).fill(null); meilleur[0] = [];

  for (let i = 0; i < n; i++) {
    if (!meilleur[i]) continue;
    for (let j = i + 1; j <= Math.min(n, i + 25); j++) {
      const p = k.slice(i, j);
      if (p.length <= 3 ? !PETITS.has(p.replace(ELISIONS, '')) && !PETITS.has(p) : !dico.has(p.replace(ELISIONS, '')) && !dico.has(p)) continue;
      const c = [...meilleur[i], p];
      if (!meilleur[j] || c.length < meilleur[j].length) meilleur[j] = c;
    }
  }
  const m = meilleur[n];
  if (!m || m.length < 2) return '';
  // Deux morceaux que le dictionnaire connaît avec un trait d'union : peut-être, quelques-unes.
  if (m.length === 2 && dico.has(`${m[0]}-${m[1]}`)) return casse(mot, `${m[0]}-${m[1]}`);
  return casse(mot, m.join(' '));
}

// Mots douteux de textes (un texte par bloc du chapitre) : liste triée par première apparition, un élément par mot :
// { mot, cle, cause, proposition, places: [{ bloc, debut, fin }] }.
export function motsDouteux(textes, dico, { lexique = null, gardes = null } = {}) {
  const parCle = new Map();
  const ignorer = (mot) => mot.length < 2 || /^\d+$/.test(mot) || ROMAIN.test(mot) || /[^\x00-ɏ’'\-ŒœÀ-ÿ]/.test(mot);
  const estConnu = (mot) => connu(mot, dico, lexique, gardes);
  textes.forEach((t, bloc) => {
    const mots = motsDe(t);
    for (let i = 0; i < mots.length; i++) {
      const { mot, debut, fin } = mots[i];
      if (ignorer(mot)) continue;
      // Mot coupé resté en deux (« voya ger ») : l'un des deux est inconnu, les deux ensemble font un mot.
      const suiv = mots[i + 1];
      if (suiv && /^\s+$/.test(t.slice(fin, suiv.debut)) && !/\d/.test(mot + suiv.mot) && (!estConnu(mot) || !estConnu(suiv.mot))) {
        const ensemble = mot + suiv.mot;
        if (!ignorer(ensemble) && dico.has(minuscule(ensemble).replace(ELISIONS, ''))) {
          const cle = `${minuscule(mot)} ${minuscule(suiv.mot)}`;
          const place = { bloc, debut, fin: suiv.fin };
          const deja = parCle.get(cle);
          if (deja) deja.places.push(place);
          else if (!gardes?.has(cle)) parCle.set(cle, { mot: t.slice(debut, suiv.fin), cle, cause: 'coupe', proposition: ensemble, places: [place] });
          i++;
          continue;
        }
      }
      const cle = minuscule(mot);
      const deja = parCle.get(cle);
      if (deja) { if (deja.cause) deja.places.push({ bloc, debut, fin }); continue; }
      const e = { mot, cle, cause: null, proposition: '', places: [{ bloc, debut, fin }] };
      parCle.set(cle, e);
      if (estConnu(mot)) continue;
      // Mot à majuscule (nom propre ?) : signalé seulement si l'OCR l'a visiblement abîmé.
      const majuscule = mot[0] !== mot[0].toLowerCase();
      const p = proposer(mot, dico);
      // Nom propre (majuscule) : découpé seulement s'il est vraiment trop long (« Mersenne » ≠ « Mers en ne »).
      if (!p.suspect && (!p.proposition || mot.length > LONGUEUR_COLLE) && mot.replace(/['’-]/g, '').length >= 7 && (!majuscule || mot.length > LONGUEUR_COLLE)) {
        const s = segmenter(mot, dico);
        if (s && (mot.length > LONGUEUR_COLLE || s.split(' ').length <= 3)) { Object.assign(e, { cause: 'colle', proposition: s }); continue; }
      }
      if (majuscule && !p.proposition) continue;
      Object.assign(e, { cause: p.suspect ? 'suspect' : 'hors', proposition: p.proposition });
    }
  });
  return [...parCle.values()].filter((e) => e.cause);
}

// Explication courte d'un mot douteux (liste « À vérifier »).
export function explication(e) {
  if (e.cause === 'coupe') return 'mot coupé en fin de ligne, resté en deux morceaux';
  if (e.cause === 'colle') return `mots collés (${e.mot.length} lettres)`;
  if (e.cause === 'suspect') return `lettres suspectes${e.proposition ? ` ; proche de « ${e.proposition} »` : ''}`;
  return `hors dictionnaire${e.proposition ? ` ; proche de « ${e.proposition} » (1 lettre)` : ''}`;
}
