// Atelier d'interprétation, lot D : « Croiser les mots » d'un VERSET (fiche Tafsir, #/tafsir/68:35). Calculs purs, testés sans navigateur.
// On choisit quelques mots décisifs du verset ; les versets où deux d'entre eux se croisent sont gardés (un mot rare apporte tous les
// siens). Le verset étudié reste TOUJOURS dans le résultat, en tête ; les deux versets avant et après (même sourate) sont joints au dépôt,
// marqués « contexte » et jamais comptés.
import { croiserMots, versetsAutour, motsSignificatifs, versetsDe, SEUIL_RARE } from './croiser-outils.js';

export const VOISINS_VERSET = 2; // contexte : deux avant, deux après (décision de la maquette, 25 déc. 2026)
export const MOTS_CONSEILLES = 3; // plus de trois mots décisifs : le dépôt grossit vite
export const TRES_FREQUENT = 300; // un mot dans plus de 300 versets rapproche peu (essai réel : جعل, 311 versets)

// Ce que la session garde pour un verset : les mots décisifs cochés, « mot rare : tous ses versets », et si les résultats sont ouverts.
export function normaliserEtatVerset(brut, motsDuVerset = null) {
  const b = brut && typeof brut === 'object' ? brut : {};
  const permis = motsDuVerset ? new Set(motsDuVerset) : null;
  const mots = [...new Set(Array.isArray(b.mots) ? b.mots.filter((m) => typeof m === 'string' && m && (!permis || permis.has(m))) : [])].slice(0, 12);
  return { mots, rareTous: b.rareTous !== false, resultats: !!b.resultats };
}

// Mots décisifs possibles : les mots significatifs du verset, les plus rares d'abord (ce sont eux qui distinguent).
export function motsDecisifs(idx, ref) {
  return motsSignificatifs(idx, ref).map((m) => ({ ...m, rare: m.total <= SEUIL_RARE })).sort((a, b) => a.total - b.total || a.racine.localeCompare(b.racine));
}

// { paires, versets:[{ref, ar, etude, via[]}], rares, contexte:[{ref, ar}], nbCroises, avecEtude }
// versets : le verset étudié en tête (étude: true), puis les versets croisés dans l'ordre du Coran.
export function croiserVerset(idx, ref, mots, { rareTous = true } = {}) {
  const i = idx.pos.get(ref); if (i === undefined) return { paires: [], versets: [], rares: [], contexte: [], nbCroises: 0 };
  const base = croiserMots(idx, mots, { rareTous });
  const via = (r) => { const racines = new Set(idx.liste[idx.pos.get(r)].racines); return mots.filter((m) => racines.has(m)); };
  const croises = base.versets.filter((x) => x.ref !== ref).map((x) => ({ ref: x.ref, ar: x.ar, etude: false, via: via(x.ref) }));
  const versets = [{ ref, ar: idx.liste[i].ar, etude: true, via: via(ref) }, ...croises];
  const dedans = new Set(versets.map((x) => x.ref));
  const contexte = versetsAutour(idx, ref, VOISINS_VERSET).filter((x) => !x.centre && !dedans.has(x.ref)).map((x) => ({ ref: x.ref, ar: x.ar }));
  // « autres » : les versets qui réunissent la paire, sans compter le verset étudié (qui réunit toujours ses propres mots).
  const paires = base.paires.map((p) => ({ ...p, autres: Math.max(0, p.n - ((via(ref).includes(p.a) && via(ref).includes(p.b)) ? 1 : 0)) }));
  return { paires, versets, rares: base.rares, contexte, nbCroises: croises.length };
}

// « سلم + جرم : seulement le verset étudié (aucun autre verset ne les réunit) » ou « سلم + جعل : 7 autres versets ».
export const phrasePaire = (p) => `${p.a} + ${p.b} : ${p.autres === 0 ? 'seulement le verset étudié (aucun autre verset ne les réunit)' : `${p.autres} autre${p.autres > 1 ? 's' : ''} verset${p.autres > 1 ? 's' : ''}`}`;

// Peut-on croiser ? Deux mots au moins, ou un mot rare dont tous les versets sont pris.
export const peutCroiser = (c, mots) => mots.length >= 2 || c.rares.length > 0;

// Même mot dans combien de versets du Coran (affiché à côté de chaque mot).
export const totalMot = (idx, racine) => versetsDe(idx, racine).length;
