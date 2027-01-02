// Recherche en deux espaces (15 déc. 2026, après le lot J) : 📖 Le Coran / 💬 Les interprétations. « Les
// interprétations » réunit celles des membres d'Alfamous et les traductions Tanzil choisies (3 au plus). Ce module
// cherche dans des textes rangés par verset. Fonctions pures : tests/recherche-textes.test.mjs.
import { memeMot, unites } from './mot-entier.js';
import { correspondre } from './recherche.js';
import { calculerAwy, normaliserArabe, normaliserLatin, estArabe } from './arabe.js';

export const MODES = {
  coran: { ico: '📖', nom: 'Le Coran' },
  interpretations: { ico: '💬', nom: 'Les interprétations' },
  lexique: { ico: '🌳', nom: 'Le lexique' }, // même recherche que la page Lexique, tous les auteurs (lexique.js)
};
// Boutons des autres modes, quand rien ne se trouve dans le mode choisi (16 déc. 2026).
export const boutonsAutresModes = (actuel, sauf = []) => Object.entries(MODES).filter(([m]) => m !== actuel && !sauf.includes(m))
  .map(([m, x]) => `<button class="lien-bouton" data-mode-aller="${m}">${x.ico} ${x.nom}</button>`).join(' ou ');
// L'ancien espace « Traductions » (préférence gardée sur l'appareil) est fondu dans « Les interprétations ».
export const modeValide = (m) => (m === 'traductions' ? 'interpretations' : MODES[m] ? m : 'coran');

// Ordre du texte : sourate, puis verset.
const ordre = (a, b) => a.s - b.s || a.v - b.v;

// textes : Map « s:v » → [{ id, texte }] ; termes : mots cherchés (arabe ou latin, pas mélangés).
// Résultat : [{ s, v, trouves: [{ id, positions }] }] dans l'ordre du texte ; positions = rangs des mots surlignés.
export function chercherDansTextes(textes, termesBruts, { motEntier = false, contigus = false } = {}) {
  const arabe = estArabe(termesBruts.join(' '));
  const awy = arabe ? calculerAwy(termesBruts.join(' ')) : null;
  // Mots entiers en arabe : même comparaison que dans le Coran (ici sans racine pour juger un « و » de tête).
  const entier = arabe && motEntier;
  const normaliser = entier ? (w) => w : arabe ? (w) => normaliserArabe(w, awy) : normaliserLatin;
  const termes = entier ? termesBruts.filter((t) => unites(t).length) : termesBruts.map(normaliser).filter(Boolean);
  if (!termes.length || !textes) return [];
  const egal = entier ? (w, t) => memeMot(w, t) : motEntier ? (w, t) => w === t : (w, t) => w.includes(t);
  const resultats = [];
  for (const [cle, liste] of textes) {
    const [s, v] = cle.split(':').map(Number);
    if (!s || !v) continue;
    const trouves = [];
    for (const x of liste || []) {
      if (!x?.texte) continue;
      const positions = correspondre(String(x.texte).split(/\s+/).map(normaliser), termes, egal, { contigus });
      if (positions) trouves.push(x.source ? { id: x.id, source: x.source, positions } : { id: x.id, positions });
    }
    if (trouves.length) resultats.push({ s, v, trouves });
  }
  return resultats.sort(ordre);
}

// Traductions choisies → Map « s:v » → [{ id, texte, source? }] (une entrée par traduction qui a ce verset).
export function reunirTraductions(cartes, source = null) {
  const r = new Map();
  for (const { id, carte } of cartes) {
    for (const [cle, texte] of carte || []) {
      if (!texte) continue;
      if (!r.has(cle)) r.set(cle, []);
      r.get(cle).push(source ? { id, texte, source } : { id, texte });
    }
  }
  return r;
}

// Plusieurs Map « s:v » → [...] réunies en une seule (interprétations des membres + traductions choisies).
export function fusionnerTextes(...cartes) {
  const r = new Map();
  for (const c of cartes) for (const [cle, l] of c || []) r.set(cle, [...(r.get(cle) || []), ...(l || [])]);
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
