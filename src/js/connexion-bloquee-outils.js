// Firestore bloqué (26 déc. 2026, étape 1 de la page Notion « Firestore bloqué : cause et solution proposée »).
// Calculs purs, sans navigateur : suivi des échecs de lecture, saisies à garder au rechargement. Testé par
// tests/connexion-bloquee.test.mjs. L'écran (fenêtre, bandeau) est dans connexion-bloquee.js.
export const SEUIL_ECHECS = 2; // lectures de suite sans réponse avant de parler
export const CLE_SAISIES = 'alfamous-saisies-rechargement'; // sessionStorage : saisies gardées d'un rechargement à l'autre
export const CLE_SANS_COPIE = 'alfamous-sans-copie-locale'; // localStorage : le réglage « aucune » vient du bouton de la fenêtre
export const GARDE_SAISIES_MS = 5 * 60 * 1000;
export const TAILLE_SAISIE_MAX = 20000;

// Suivi des lectures : echec() renvoie true une seule fois, quand le seuil est atteint ; succes() remet à zéro
// (et permet de reparler plus tard si cela se reproduit).
// echec(debut, maintenant) : une lecture lancée avant le dernier échec compté fait partie de la même « vague » (deux lectures
// lancées ensemble qui échouent ne font qu'un échec « de suite »). Sans les deux instants, chaque échec compte.
export function creerSuivi(seuil = SEUIL_ECHECS) {
  let n = 0; let dit = false; let dernier = -Infinity;
  return {
    echec(debut, maintenant) {
      if (Number.isFinite(debut) && Number.isFinite(maintenant)) { if (debut < dernier) return false; dernier = maintenant; }
      n += 1; if (n >= seuil && !dit) { dit = true; return true; } return false;
    },
    succes() { n = 0; dit = false; dernier = -Infinity; },
    get compte() { return n; },
  };
}

// Champs dont la saisie se garde : texte libre (zones et champs de texte), jamais un mot de passe, un fichier,
// une case, un champ caché ou un bouton.
const TYPES_EXCLUS = new Set(['password', 'file', 'hidden', 'checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'image']);
export const champGardable = (c) => !!c && (c.tag === 'textarea' || (c.tag === 'input' && !TYPES_EXCLUS.has(c.type || 'text')));

// Clé d'un champ dans la page : nom, sinon identifiant, sinon aide ; le rang départage deux champs de même nom.
export function clesChamps(champs) {
  const vus = new Map();
  return champs.map((c) => {
    const base = c.name || c.id || c.aide || c.tag;
    const rang = vus.get(base) || 0; vus.set(base, rang + 1);
    return `${base}#${rang}`;
  });
}

// Liste { k, v } des saisies non vides à garder.
export function saisiesAGarder(champs) {
  const cles = clesChamps(champs);
  return champs.map((c, i) => ({ k: cles[i], v: String(c.value ?? ''), ok: champGardable(c) }))
    .filter((x) => x.ok && x.v.trim()).map(({ k, v }) => ({ k, v: v.slice(0, TAILLE_SAISIE_MAX) }));
}

export function garderSaisies(stockage, hash, champs, maintenant = Date.now()) {
  try {
    const liste = saisiesAGarder(champs);
    if (!liste.length) { stockage.removeItem(CLE_SAISIES); return 0; }
    stockage.setItem(CLE_SAISIES, JSON.stringify({ hash, le: maintenant, champs: liste }));
    return liste.length;
  } catch { return 0; /* stockage plein ou absent : le rechargement se fait quand même */ }
}

// Saisies à remettre pour cette page, ou []. Page différente, trop ancien ou illisible : rien (et effacé).
export function saisiesARemettre(stockage, hash, maintenant = Date.now()) {
  try {
    const brut = stockage.getItem(CLE_SAISIES);
    if (!brut) return [];
    const d = JSON.parse(brut);
    if (d?.hash !== hash || !Number.isFinite(d.le) || maintenant - d.le > GARDE_SAISIES_MS || !Array.isArray(d.champs)) { stockage.removeItem(CLE_SAISIES); return []; }
    return d.champs.filter((x) => typeof x?.k === 'string' && typeof x?.v === 'string');
  } catch { return []; }
}
export function oublierSaisies(stockage) { try { stockage.removeItem(CLE_SAISIES); } catch { /* rien */ } }

// Réglage de connexion à écrire pour « sans copie locale » : tout le reste du réglage de l'appareil est gardé.
export const reglageSansCopie = (reglage) => ({ ...reglage, cache: 'aucune' });
// Réglage normal : la copie locale revient à sa valeur par défaut, les autres choix de l'appareil sont gardés.
// Renvoie null quand tout est par défaut (la clé est alors retirée).
export function reglageNormal(reglage, defaut) {
  const r = { ...reglage, cache: defaut.cache };
  return Object.keys(defaut).every((k) => r[k] === defaut[k]) ? null : r;
}

// Que faire d'une saisie gardée, quand son champ est de nouveau là ? (texte perdu, 26 déc. 2026)
//  - champ vide, ou déjà identique : on la remet ;
//  - champ rempli par un brouillon plus ancien et pas retouché depuis le rechargement : la saisie gardée est la plus
//    récente, elle l'emporte ; si les deux textes n'ont rien en commun (doute), l'ancien est gardé à part pour être proposé ;
//  - champ où la personne a déjà retapé quelque chose : on n'y touche pas, la saisie gardée est proposée (Copier).
export function planRemise(actuelle, saisie, aTape) {
  const a = String(actuelle ?? ''); const v = String(saisie ?? '');
  if (a === v) return { action: 'deja' };
  if (a === '') return { action: 'remettre', ecarte: null };
  if (aTape) return { action: 'proposer' };
  const lie = v.includes(a) || a.includes(v);
  return { action: 'remettre', ecarte: lie ? null : a };
}

export const TITRE_BLOQUE = 'Alfamous ne répond pas';
export const TEXTE_BLOQUE = `Un autre onglet Alfamous ouvert sur cet appareil le retient peut-être. Ferme les autres onglets Alfamous, puis touche « Réessayer ».`;
export const TEXTE_SANS_COPIE = `« Recharger sans copie locale » relance Alfamous sans la copie gardée sur cet appareil. Attention : tant que ce réglage reste, la lecture et l'écriture hors connexion sont coupées sur cet appareil (ce que tu écris sans réseau n'est plus mis en attente). Tu pourras remettre le réglage normal quand tu veux. Ce que tu es en train d'écrire est gardé et remis après le rechargement.`;
export const TITRE_NON_REMIS = 'Texte que je n’ai pas pu remettre';
export const TEXTE_NON_REMIS = 'Ce que tu écrivais n’a pas pu être remis dans son champ en entier. Le voici : copie-le, puis colle-le où il faut.';
export const TEXTE_BANDEAU = 'Copie locale coupée sur cet appareil : plus de lecture ni d’écriture hors connexion.';
