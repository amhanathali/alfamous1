// Atelier d'interprétation, lot D : « Croiser les mots » d'un VERSET (fiche Tafsir, #/tafsir/68:35). Calculs purs, testés sans navigateur.
// On choisit quelques mots décisifs du verset ; les versets où deux d'entre eux se croisent sont gardés (un mot rare apporte tous les
// siens). Le verset étudié reste TOUJOURS dans le résultat, en tête ; les deux versets avant et après (même sourate) sont joints au dépôt,
// marqués « contexte » et jamais comptés.
import { croiserMots, versetsAutour, motsSignificatifs, versetsDe, SEUIL_RARE } from './croiser-outils.js';

export const VOISINS_VERSET = 2; // contexte : deux avant, deux après (décision de la maquette, 25 déc. 2026)
export const MOTS_CONSEILLES = 3; // plus de trois mots décisifs : le dépôt grossit vite
export const PROXIMITE = 2; // consignes 5.5 : deux racines qui ne se rencontrent que dans le verset étudié, mais se suivent à deux versets au plus ailleurs
export const MAX_ENDROITS = 8; // plafond des endroits joints (les plus proches d'abord)
export const VOISINS_EMPLOI_UNIQUE = 4; // contexte élargi quand un mot décisif n'est que dans un verset (au lieu de VOISINS_VERSET)
export const TRES_FREQUENT = 300; // un mot dans plus de 300 versets rapproche peu (essai réel : جعل, 311 versets)

// Ce que la session garde pour un verset : les mots décisifs cochés, « mot rare : tous ses versets », et si les résultats sont ouverts.
export function normaliserEtatVerset(brut, motsDuVerset = null) {
  const b = brut && typeof brut === 'object' ? brut : {};
  const permis = motsDuVerset ? new Set(motsDuVerset) : null;
  const mots = [...new Set(Array.isArray(b.mots) ? b.mots.filter((m) => typeof m === 'string' && m && (!permis || permis.has(m))) : [])].slice(0, 12);
  return { mots, rareTous: b.rareTous !== false, resultats: !!b.resultats, passage: b.passage === true };
}

// Mots décisifs possibles : les mots significatifs du verset, les plus rares d'abord (ce sont eux qui distinguent).
export function motsDecisifs(idx, ref) {
  return motsSignificatifs(idx, ref).map((m) => ({ ...m, rare: m.total <= SEUIL_RARE })).sort((a, b) => a.total - b.total || a.racine.localeCompare(b.racine));
}

// Endroits où deux racines d'une paire unique se suivent à PROXIMITE versets au plus, dans une même sourate : [{ mots:[a, b], refs:[« 6:123 », … »], libelle:'6.123-125', ecart }].
// Le verset étudié n'est jamais dans un endroit (ses voisins sont déjà le contexte). Les plus proches d'abord, puis l'ordre du Coran ; MAX_ENDROITS au plus.
export function endroitsProches(idx, ref, paires) {
  const sortie = [];
  for (const p of paires.filter((x) => x.autres === 0)) {
    for (const i of versetsDe(idx, p.a)) for (const j of versetsDe(idx, p.b)) {
      const e = Math.abs(i - j);
      if (e < 1 || e > PROXIMITE || idx.liste[i].s !== idx.liste[j].s) continue;
      const de = Math.min(i, j); const a = Math.max(i, j);
      const refs = []; for (let k = de; k <= a; k++) refs.push(idx.liste[k].ref);
      if (refs.includes(ref)) continue;
      if (sortie.some((x) => x.refs[0] === refs[0] && x.refs.length === refs.length && x.mots[0] === p.a && x.mots[1] === p.b)) continue;
      sortie.push({ mots: [p.a, p.b], refs, libelle: `${idx.liste[de].s}.${idx.liste[de].v}-${idx.liste[a].v}`, ecart: e, pos: de });
    }
  }
  // Un endroit contenu dans un plus large (6.124-125 dans 6.123-125) n'est gardé qu'une fois : le plus large.
  for (let i = sortie.length - 1; i >= 0; i--) if (sortie.some((y, k) => k !== i && y.refs.length > sortie[i].refs.length && sortie[i].refs.every((r) => y.refs.includes(r)))) sortie.splice(i, 1);
  sortie.sort((x, y) => x.ecart - y.ecart || x.pos - y.pos);
  return { endroits: sortie.slice(0, MAX_ENDROITS).sort((x, y) => x.pos - y.pos), total: sortie.length };
}

// { paires, versets:[{ref, ar, etude, via[]}], rares, contexte:[{ref, ar}], nbCroises, avecEtude, voisins, uniques, endroits, endroitsTotal, proches:[{ref, ar}] }
// uniques : mots décisifs présents dans un seul verset (« emploi unique ») ; le contexte passe alors à VOISINS_EMPLOI_UNIQUE de chaque côté.
// proches : les versets des endroits, hors versets croisés et hors contexte ; non comptés parmi les emplois.
// versets : le verset étudié en tête (étude: true), puis les versets croisés dans l'ordre du Coran.
// passage : les refs du passage du verset (carte des thèmes), ou null = les versets d'avant et d'après. Un tableau, même vide, remplace ces voisins.
export function croiserVerset(idx, ref, mots, { rareTous = true, passage = null } = {}) {
  const i = idx.pos.get(ref); if (i === undefined) return { paires: [], versets: [], rares: [], contexte: [], nbCroises: 0 };
  const base = croiserMots(idx, mots, { rareTous });
  const via = (r) => { const racines = new Set(idx.liste[idx.pos.get(r)].racines); return mots.filter((m) => racines.has(m)); };
  const croises = base.versets.filter((x) => x.ref !== ref).map((x) => ({ ref: x.ref, ar: x.ar, etude: false, via: via(x.ref) }));
  const versets = [{ ref, ar: idx.liste[i].ar, etude: true, via: via(ref) }, ...croises];
  const dedans = new Set(versets.map((x) => x.ref));
  const uniques = mots.filter((m) => versetsDe(idx, m).length === 1);
  const voisins = uniques.length ? VOISINS_EMPLOI_UNIQUE : VOISINS_VERSET;
  const contextePassage = Array.isArray(passage);
  const contexte = contextePassage ? passage.filter((r) => r !== ref && !dedans.has(r) && idx.pos.has(r)).map((r) => ({ ref: r, ar: idx.liste[idx.pos.get(r)].ar }))
    : versetsAutour(idx, ref, voisins).filter((x) => !x.centre && !dedans.has(x.ref)).map((x) => ({ ref: x.ref, ar: x.ar }));
  // « autres » : les versets qui réunissent la paire, sans compter le verset étudié (qui réunit toujours ses propres mots).
  const paires = base.paires.map((p) => ({ ...p, autres: Math.max(0, p.n - ((via(ref).includes(p.a) && via(ref).includes(p.b)) ? 1 : 0)) }));
  const { endroits, total: endroitsTotal } = endroitsProches(idx, ref, paires);
  const connus = new Set([...dedans, ...contexte.map((x) => x.ref)]);
  const proches = [...new Set(endroits.flatMap((e) => e.refs))].filter((r) => !connus.has(r)).map((r) => ({ ref: r, ar: idx.liste[idx.pos.get(r)].ar }));
  return { paires, versets, rares: base.rares, contexte, contextePassage, nbCroises: croises.length, voisins, uniques, endroits, endroitsTotal, proches };
}

// « سلم + جرم : seulement le verset étudié (aucun autre verset ne les réunit) » ou « سلم + جعل : 7 autres versets ».
export const phrasePaire = (p) => `${p.a} + ${p.b} : ${p.autres === 0 ? 'seulement le verset étudié (aucun autre verset ne les réunit)' : `${p.autres} autre${p.autres > 1 ? 's' : ''} verset${p.autres > 1 ? 's' : ''}`}`;

// Peut-on croiser ? Deux mots au moins, ou un mot rare dont tous les versets sont pris.
export const peutCroiser = (c, mots) => mots.length >= 2 || c.rares.length > 0;

// Même mot dans combien de versets du Coran (affiché à côté de chaque mot).
export const totalMot = (idx, racine) => versetsDe(idx, racine).length;
