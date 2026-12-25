// Calcul pur (testé) de scripts/remplir-racines-articles.mjs : quel article reçoit quelles racines.
// Un titre se compare sans casse, sans accents, sans emojis ni ponctuation (lettres et chiffres seulement).
export const cleTitre = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f\u064B-\u065F\u0670\u0640]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

const egales = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

// liste : [{titre, racines}] ; articles : [{id, titre, statut, racines}] ; racinesDuCoran : Set.
// Rend { lignes, aEcrire:[{id, racines}], total, trouves, dejaAJour, remplaces, introuvables, ambigus, inconnues }.
export function planRacines(liste, articles, racinesDuCoran) {
  const parCle = new Map();
  for (const a of articles) { const k = cleTitre(a.titre); parCle.set(k, [...(parCle.get(k) || []), a]); }
  const lignes = []; const aEcrire = []; const introuvables = []; const ambigus = []; const inconnues = [];
  let dejaAJour = 0; let remplaces = 0; let trouves = 0; const vus = new Set();
  for (const x of liste) {
    const racines = [...new Set(x.racines)];
    const problemes = [];
    const inc = racines.filter((r) => !racinesDuCoran.has(r));
    if (inc.length) { problemes.push(`racine inconnue du Coran : ${inc.join(' ')}`); inconnues.push({ titre: x.titre, racines: inc }); }
    const cand = parCle.get(cleTitre(x.titre)) || [];
    // Plusieurs articles de même titre : on garde le seul publié, s'il est seul.
    const pub = cand.filter((a) => a.statut === 'publie');
    const choix = cand.length === 1 ? cand[0] : pub.length === 1 ? pub[0] : null;
    if (!cand.length) { introuvables.push(x.titre); lignes.push({ etat: 'INTROUVABLE', titre: x.titre, racines, avant: [], problemes }); continue; }
    if (!choix || vus.has(choix.id)) { ambigus.push(x.titre); lignes.push({ etat: 'AMBIGU', titre: x.titre, racines, avant: [], problemes: [...problemes, `${cand.length} articles de ce titre : ${cand.map((a) => `${a.id} (${a.statut})`).join(', ')}`] }); continue; }
    vus.add(choix.id); trouves++;
    const identique = egales(choix.racines, racines);
    if (identique) dejaAJour++;
    else { aEcrire.push({ id: choix.id, racines }); if (choix.racines.length) remplaces++; }
    lignes.push({ etat: identique ? 'à jour' : choix.racines.length ? 'REMPLACE' : 'à écrire', id: choix.id, statut: choix.statut, titre: choix.titre, racines, avant: choix.racines, problemes });
  }
  return { lignes, aEcrire, total: liste.length, trouves, dejaAJour, remplaces, introuvables, ambigus, inconnues };
}
