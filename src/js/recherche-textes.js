// Recherche en trois positions (lot J, étape 2, décision 1 du 14 déc. 2026) : 📖 Le Coran / 💬 Interprétations /
// 🌍 Traductions. On cherche dans un seul endroit à la fois. Ce module cherche dans des textes rangés par verset :
// les interprétations des membres, ou les traductions choisies (3 au plus). Fonctions pures : tests/recherche-textes.test.mjs.
import { correspondre } from './recherche.js';
import { calculerAwy, normaliserArabe, normaliserLatin, estArabe } from './arabe.js';

export const MODES = {
  coran: { ico: '📖', nom: 'Le Coran' },
  interpretations: { ico: '💬', nom: 'Interprétations' },
  traductions: { ico: '🌍', nom: 'Traductions' },
};
export const modeValide = (m) => (MODES[m] ? m : 'coran');

// Ordre du texte : sourate, puis verset.
const ordre = (a, b) => a.s - b.s || a.v - b.v;

// textes : Map « s:v » → [{ id, texte }] ; termes : mots cherchés (arabe ou latin, pas mélangés).
// Résultat : [{ s, v, trouves: [{ id, positions }] }] dans l'ordre du texte ; positions = rangs des mots surlignés.
export function chercherDansTextes(textes, termesBruts, { motEntier = false, contigus = false } = {}) {
  const arabe = estArabe(termesBruts.join(' '));
  const awy = arabe ? calculerAwy(termesBruts.join(' ')) : null;
  const normaliser = arabe ? (w) => normaliserArabe(w, awy) : normaliserLatin;
  const termes = termesBruts.map(normaliser).filter(Boolean);
  if (!termes.length || !textes) return [];
  const egal = motEntier ? (w, t) => w === t : (w, t) => w.includes(t);
  const resultats = [];
  for (const [cle, liste] of textes) {
    const [s, v] = cle.split(':').map(Number);
    if (!s || !v) continue;
    const trouves = [];
    for (const x of liste || []) {
      if (!x?.texte) continue;
      const positions = correspondre(String(x.texte).split(/\s+/).map(normaliser), termes, egal, { contigus });
      if (positions) trouves.push({ id: x.id, positions });
    }
    if (trouves.length) resultats.push({ s, v, trouves });
  }
  return resultats.sort(ordre);
}

// Traductions choisies → Map « s:v » → [{ id, texte }] (une entrée par traduction qui a ce verset).
export function reunirTraductions(cartes) {
  const r = new Map();
  for (const { id, carte } of cartes) {
    for (const [cle, texte] of carte || []) {
      if (!texte) continue;
      if (!r.has(cle)) r.set(cle, []);
      r.get(cle).push({ id, texte });
    }
  }
  return r;
}

// Ordre des interprétations d'un verset (décision 4) : la mienne d'abord si j'en ai une, puis de la plus récente à la
// plus ancienne ; personne n'est mis en avant. Masquées exclues (la section complète les montre aux modérateurs).
const quand = (c) => {
  const t = c.modifieLe ?? c.creeLe;
  return typeof t === 'number' ? t : t?.toMillis?.() ?? (t?.seconds != null ? t.seconds * 1000 : 0);
};
export function ordonnerInterpretations(liste, uid = null) {
  return (liste || []).filter((c) => !c.masque && c.texte)
    .sort((a, b) => (b.auteurUid === uid) - (a.auteurUid === uid) || quand(b) - quand(a));
}
