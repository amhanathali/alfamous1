// Brouillon gardé sur l'appareil (20 déc. 2026) : ce qu'on écrit dans un champ de commentaire, de réponse ou de
// témoignage n'est pas perdu si l'on quitte la page par erreur. Rien n'est envoyé nulle part ; gardé 7 jours.
// Fonctions pures (le stockage est passé en paramètre) : testées par tests/brouillon-local.test.mjs.
export const GARDE_MS = 7 * 24 * 3600 * 1000;
export const PREFIXE = 'alfamousBrouillon:';
export const TAILLE_MAX = 20000; // caractères gardés par brouillon

// Page sans ses paramètres + champ (data-aide, sinon name). Une même page peut porter plusieurs champs.
export function cleBrouillon(hash, champ) {
  const page = String(hash || '').split('?')[0] || '#/';
  return `${PREFIXE}${page}|${champ}`;
}

export function ecrireBrouillon(stockage, cle, texte, maintenant = Date.now()) {
  try {
    if (!String(texte).trim()) stockage.removeItem(cle);
    else stockage.setItem(cle, JSON.stringify({ t: String(texte).slice(0, TAILLE_MAX), le: maintenant }));
  } catch { /* stockage plein ou absent : le brouillon est un confort */ }
}

// { texte, le } ou null (absent, illisible ou de plus de 7 jours : alors effacé).
export function lireBrouillon(stockage, cle, maintenant = Date.now()) {
  try {
    const brut = stockage.getItem(cle);
    if (!brut) return null;
    const d = JSON.parse(brut);
    if (typeof d?.t !== 'string' || !d.t.trim() || !Number.isFinite(d.le) || maintenant - d.le > GARDE_MS) { stockage.removeItem(cle); return null; }
    return { texte: d.t, le: d.le };
  } catch { return null; }
}

export function effacerBrouillon(stockage, cle) {
  try { stockage.removeItem(cle); } catch { /* rien à effacer */ }
}

// Efface les brouillons de plus de 7 jours (au démarrage).
export function purgerBrouillons(stockage, maintenant = Date.now()) {
  try {
    const cles = [];
    for (let i = 0; i < stockage.length; i++) { const c = stockage.key(i); if (c?.startsWith(PREFIXE)) cles.push(c); }
    cles.forEach((c) => lireBrouillon(stockage, c, maintenant));
  } catch { /* sans stockage */ }
}

// « il y a 12 min », « il y a 3 h », « il y a 2 jours ».
export function ageBrouillon(le, maintenant = Date.now()) {
  const min = Math.max(0, Math.round((maintenant - le) / 60000));
  if (min < 1) return 'à l\'instant';
  if (min < 60) return `il y a ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `il y a ${h} h`;
  const j = Math.round(h / 24);
  return `il y a ${j} jour${j > 1 ? 's' : ''}`;
}
