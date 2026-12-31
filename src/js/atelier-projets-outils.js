// Page « Mes projets » (31 déc. 2026) : calculs purs de la liste et des deux sous-onglets. Testé par tests/atelier-projets.test.mjs.
import { TYPES_OFFERTS, LIBELLES_TYPE, typeDe } from './projets-types.js';
import { filtrerProjets } from './barre-projet-outils.js';

export const VUES = [['projets', 'Mes projets', '#/atelier?projets'], ['interpreter', 'Interpréter', '#/atelier']];
// « #/atelier?projets » ouvre la liste ; tout le reste (seul, ?projet=, ?article=) ouvre « Interpréter ».
export const vueDeLAdresse = (hash) => {
  const p = new URLSearchParams(String(hash || '').split('?')[1] || '');
  return p.has('projets') && !p.get('projet') && !p.get('article') ? 'projets' : 'interpreter';
};

// Les puces « Tous 7 », « Mot 2 »… : tous les types, même à zéro.
export function filtresParType(liste, connues = null) {
  const n = {}; for (const x of liste) { const t = typeDe(x.projet, connues); n[t] = (n[t] || 0) + 1; }
  return [['tous', 'Tous', liste.length], ...TYPES_OFFERTS.map((t) => [t, LIBELLES_TYPE[t], n[t] || 0])];
}
export const projetsVus = (liste, type, recherche, connues = null) => filtrerProjets(type === 'tous' ? liste : liste.filter((x) => typeDe(x.projet, connues) === type), recherche);

// Toucher le titre : Mot et Verset s'interprètent tout de suite ; les autres types ouvrent leur page.
export const adressePage = (id) => `#/projet/${id}`;
export const adresseTitre = (id, type) => (type === 'mot' || type === 'verset' ? `#/atelier?projet=${encodeURIComponent(id)}` : adressePage(id));

// ---------- « Interpréter » : Racine, Mot, Verset, Un texte ----------
export const GENRES = [['racine', 'Racine'], ['mot', 'Mot'], ['verset', 'Verset'], ['texte', 'Un texte']];
export const CHAMPS_COURTS = { racine: ['La racine', 'sans voyelles : سلم'], mot: ['Le mot ou l’expression', 'en arabe : يعبدون'], verset: ['Le verset', 'sourate.verset : 68.35'] };
export const genreValide = (g) => GENRES.some(([k]) => k === g);

// Chaque puce garde sa propre saisie et sa propre source : changer de puce n'efface jamais rien.
export function changerGenre(etat, genre, sourceVide) {
  if (!genreValide(genre) || genre === etat.genre) return false;
  etat.garde[etat.genre] = { texte: etat.texte, source: etat.source };
  const g = etat.garde[genre];
  etat.genre = genre; etat.texte = g?.texte || ''; etat.source = g?.source || sourceVide();
  return true;
}

// Le genre d'un projet repris, pour la puce allumée.
export const genreDeProjet = (type, depot, racine) => (type === 'verset' || depot?.verset ? 'verset' : type === 'mot' ? 'mot' : depot?.racine || racine ? 'racine' : 'texte');
