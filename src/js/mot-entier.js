// Comparaison d'un mot arabe tapé avec un mot du texte (1er janv. 2027) : fonctions pures.
// Sans « mots entiers » (partieDeMot) : le terme est une partie du mot ; les alif, wāw et yā' que le terme ne porte pas
// sont retirés du mot avant la comparaison ; les consonnes comptent toujours.
// Avec « mots entiers » (memeMot) : toutes les lettres comptent ; les voyelles tapées comptent
// (sauf le soukoun final) ; و et ف sont acceptés devant le mot, jamais quand la lettre est du mot lui-même (racine).
// Dans les deux modes : une lettre tapée sans voyelle accepte n'importe quelle voyelle, et la shadda double la lettre
// qui la porte (قَلَّ = قلل), sauf là où la lettre se tape une seule fois (seTapeUneFois).
// L'orthographe coranique reste trouvée : les lettres écrites en petit (alif suscrit, petits waw, yeh, noun, hamza) et les
// lettres muettes (rond U+06DF) sont facultatives ; « وٰ » et « ىٰ » se lisent aussi « ا » (الصلاة).

const PETITES = { '\u0670': 'ا', '\u06E5': 'و', '\u06E6': 'ي', '\u06E7': 'ي', '\u06E8': 'ن', '\u0654': 'ء' };
const LETTRES = { 'ٱ': 'ا', 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ة': 'ت', 'ى': 'ي', 'ی': 'ي', 'ؤ': 'و', 'ئ': 'ي', 'ک': 'ك' };
const VOYELLE = /[\u064B-\u0652]/;
const SHADDA = '\u0651';
const SOUKOUN = '\u0652';
const HAMZAS = new Set(['ء', 'أ', 'إ', 'ئ', 'ؤ']);

// Dans le texte, la lettre à shadda ne se tape qu'une fois : en tête du mot (liaison avec le mot précédent) ; après le
// lām écrit de l'article (lettre solaire : ٱلنَّاسِ, لِلنَّاسِ) ; après un lām quand c'en est un autre (لِلَّهِ) ; dans la
// famille de الذي et التي, écrite avec un seul lām (ٱلَّ, sauf « nuit » : ٱلَّيْلِ se tape avec deux lām).
function seTapeUneFois(u, i) {
  if (!i) return true;
  const avant = u[i - 1];
  if (avant.l === 'ل' && (!avant.v.size || u[i].l === 'ل')) return true;
  return avant.brut === 'ٱ' && u[i].l === 'ل' && u[i + 1]?.l !== 'ي';
}

// Le mot en unités { l : lettre ramenée à sa forme de base, brut, v : voyelles, petit : facultative, chedda, double }.
// Une lettre à shadda donne deux unités, la première (double) sans voyelle. Dans une saisie, c'est toujours le cas : la
// première est alors ignorée face à une lettre du texte qui ne se tape qu'une fois (redoublementEnTrop).
export function unites(mot, { saisie = false } = {}) {
  const u = [];
  for (const c of String(mot || '').normalize('NFC').replace(/[ﻵ-ﻼ]/g, 'لا')) {
    if (PETITES[c]) u.push({ l: PETITES[c], brut: c, v: new Set(), petit: true });
    else if (c !== 'ـ' && /[ء-يٱکی]/.test(c)) u.push({ l: LETTRES[c] || c, brut: c, v: new Set(), petit: false });
    else if (u.length && VOYELLE.test(c)) u[u.length - 1].v.add(c);
    else if (u.length && c === '\u06DF') u[u.length - 1].petit = true;
  }
  const doubles = [];
  u.forEach((x, i) => {
    x.chedda = x.v.delete(SHADDA);
    if (x.chedda && (saisie || !seTapeUneFois(u, i))) doubles.push(i);
  });
  for (const i of doubles.reverse()) u.splice(i, 0, { ...u[i], v: new Set(), double: true });
  return u;
}

const redoublementEnTrop = (t, w) => t.double && w.chedda && !w.double && t.l === w.l;

const voyellesPortees = (t, w) => [...t.v].every((x) => w.v.has(x));

// Le terme (unités) couvre-t-il exactement le mot à partir de l'unité j ?
function couvre(terme, mot, i, j, memo = new Map()) {
  const cle = i * 1000 + j;
  if (memo.has(cle)) return memo.get(cle);
  const t = terme[i]; const w = mot[j]; const suite = mot[j + 1];
  let ok = false;
  if (!t && !w) ok = true;
  else {
    if (w && w.petit && couvre(terme, mot, i, j + 1, memo)) ok = true; // lettre facultative du mot non tapée
    if (!ok && t && t.petit && couvre(terme, mot, i + 1, j, memo)) ok = true; // de même dans une saisie copiée du texte
    if (!ok && t && w && redoublementEnTrop(t, w)) ok = couvre(terme, mot, i + 1, j, memo);
    if (!ok && t && w) {
      const hamza = w.brut === '\u0654' && HAMZAS.has(t.brut);
      if ((t.l === w.l || hamza) && voyellesPortees(t, w)) ok = couvre(terme, mot, i + 1, j + 1, memo);
      // « وٰ » et « ىٰ » se lisent « ا » quand le و ou le ى n'a pas de voyelle ; « آ » s'écrit aussi « ءَا ».
      if (!ok && t.l === 'ا' && (w.l === 'و' || w.l === 'ي') && !w.v.size && suite?.brut === '\u0670') ok = couvre(terme, mot, i + 1, j + 2, memo);
      if (!ok && t.brut === 'آ' && w.l === 'ء' && suite?.l === 'ا') ok = couvre(terme, mot, i + 1, j + 2, memo);
    }
  }
  memo.set(cle, ok);
  return ok;
}

// Impératifs dont la racine commence par و et qui l'ont perdu : le « وَ » qui reste est bien « et ».
const ET_IMPERATIFS = new Set(['وَقِنَا', 'وَقِهِمْ', 'وَقِهِمُ', 'وَدَعْ', 'وَهَبْ', 'وَعِظْهُمْ', 'وَعِدْهُمْ', 'وَذَرْنِى', 'وَذَرِ', 'وَذَرُوا۟', 'وَزِنُوا۟', 'وَقِفُوهُمْ']
  .map((m) => m.normalize('NFC')));

// La première lettre du mot est-elle un « et » ou « alors » ajouté ? racine : celle du mot, si on la connaît.
export function prefixeDetachable(mot, racine = '', u = unites(mot)) {
  const [a, b] = u;
  if (!a || !b || (a.l !== 'و' && a.l !== 'ف')) return false;
  if (a.v.size && !a.v.has('\u064E')) return false; // « et », « alors » portent la fatha
  if (b.v.has(SOUKOUN) && b.l !== 'ل') return false;
  if (!racine || racine.normalize('NFC')[0] !== a.l) return true;
  const reste = u.slice(1);
  const simples = reste.filter((x) => !x.double);
  const lettres = simples.filter((x) => !x.petit).map((x) => x.l);
  if (a.l === 'ف') return lettres.includes('ف'); // le ف d'une racine ne tombe jamais
  if (ET_IMPERATIFS.has(String(mot).normalize('NFC'))) return true;
  const suivant = reste[0];
  if (suivant.brut === 'ٱ') return true;
  if (suivant.chedda || (suivant.v.has(SOUKOUN) && suivant.l !== 'ل')) return false;
  if (lettres.includes('و')) return /^[واميتنسكبل]/.test(lettres.join(''));
  const voyelle = suivant.v.has('\u064E') || suivant.v.has('\u064F');
  if (suivant.l === 'ل') return suivant.v.has(SOUKOUN) || (suivant.v.has('\u064E') && /^[يتن]/.test(simples[1]?.l || ''));
  return /[يتن]/.test(suivant.l) && voyelle;
}

// Le terme tapé est-il ce mot (avec ou sans « و » / « ف » devant) ?
export function memeMot(mot, terme, racine = '') {
  const t = unites(terme, { saisie: true });
  if (!t.length) return false;
  t[t.length - 1].v.delete(SOUKOUN);
  const u = unites(mot);
  if (couvre(t, u, 0, 0)) return true;
  return prefixeDetachable(mot, racine, u) && couvre(t, u, 0, 1);
}

// ---------- Sans « mots entiers » : le terme est une partie du mot ----------

const FAIBLES = new Set(['ا', 'و', 'ي']);

// terme (chaîne) → ce qu'il faut pour le comparer : ses unités et ses lettres ; null s'il n'a aucune lettre.
export function preparerPartie(terme) {
  const t = unites(terme, { saisie: true });
  if (!t.length) return null;
  t[t.length - 1].v.delete(SOUKOUN);
  return { t, length: t.length, lettres: new Set(t.map((x) => x.l)) };
}

// Le terme préparé est-il une partie du mot (unités) ?
export function partieDeMot(mot, { t: terme, lettres }) {
  const w = mot.filter((x) => x.petit || !FAIBLES.has(x.l) || lettres.has(x.l));
  const suit = (i, j) => {
    const t = terme[i];
    if (!t) return true;
    if (t.petit && suit(i + 1, j)) return true;
    const x = w[j]; const suite = w[j + 1];
    if (!x) return false;
    if (x.petit && suit(i, j + 1)) return true;
    if (redoublementEnTrop(t, x) && suit(i + 1, j)) return true;
    if (!voyellesPortees(t, x)) return false;
    if ((t.l === x.l || (x.brut === '\u0654' && HAMZAS.has(t.brut))) && suit(i + 1, j + 1)) return true;
    if (t.l === 'ا' && (x.l === 'و' || x.l === 'ي') && !x.v.size && suite?.brut === '\u0670' && suit(i + 1, j + 2)) return true;
    return t.brut === 'آ' && x.l === 'ء' && suite?.l === 'ا' && suit(i + 1, j + 2);
  };
  return w.some((_, j) => suit(0, j));
}

