// Trouver la racine d'un mot arabe écrit par la personne (يَعْبُدُونَ → عبد), pour l'Atelier d'interprétation.
// Méthode : l'index des formes du Coran (chaque mot de donnees/texte/NNN.json, avec la racine qui lui est associée) ; un mot
// n'est reconnu que s'il existe tel quel (ou presque) dans le Coran. Rien n'est deviné : sinon, « racine introuvable ».
// Seules les racines significatives sont retenues (mots-liaison.js : au moins 3 lettres, hors courte liste de mots de liaison).
// Fonctions pures : tests/mots-racines.test.mjs.
import { estLiaison } from './mots-liaison.js';

// Sans voyelles ni signes coraniques ; alef et alef maqṣūra ramenés à une forme ; l'alef madda (آ) est écrit « hamza + alef »,
// comme le fait le Coran (ءَامَنُوا).
export const normaliserMot = (m) => String(m ?? '')
  .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
  .replace(/\u0622/g, '\u0621\u0627')
  .replace(/[\u0623\u0625\u0671]/g, '\u0627')
  .replace(/\u0649/g, '\u064A');
// Seconde clé, plus tolérante : ni alef ni hamza (le Coran écrit l'alef long par un petit alef, الصَّٰبِرِينَ ; on tape آمنوا,
// أمنوا ou امنوا pour ءَامَنُوا) ; le hamza sur waw ou sur ya est ramené à la lettre.
const squelette = (f) => f.replace(/[\u0621\u0627]/g, '').replace(/\u0624/g, '\u0648').replace(/\u0626/g, '\u064A');

// Préfixes collés au mot (et, alors, par, pour, comme, futur, article) : essayés du plus long au plus court.
const PREFIXES = ['وبال', 'فبال', 'ولل', 'وال', 'فال', 'بال', 'كال', 'لل', 'ال', 'و', 'ف', 'ب', 'ل', 'ك', 'س'];

// textes : Map sourate → { versets: [{ ar, racines }] }. Les mots et les racines d'un verset sont alignés un à un.
export function indexerFormes(textes) {
  const exact = new Map(); const sans = new Map();
  const noter = (carte, cle, racine) => {
    let m = carte.get(cle); if (!m) carte.set(cle, (m = new Map()));
    m.set(racine, (m.get(racine) || 0) + 1);
  };
  for (const [, { versets }] of textes) {
    for (const x of versets) {
      const mots = x.ar.split(/\s+/);
      if (mots.length !== x.racines.length) continue;
      mots.forEach((w, i) => { const f = normaliserMot(w); noter(exact, f, x.racines[i]); noter(sans, squelette(f), x.racines[i]); });
    }
  }
  return { exact, sans };
}

// Racines possibles d'un mot : [{ racine, n }] du plus fréquent au moins fréquent, [] si le mot est inconnu du Coran.
export function racinesDuMot(mot, index) {
  const f = normaliserMot(mot);
  if (!f) return [];
  const essais = [f, ...PREFIXES.filter((p) => f.startsWith(p) && f.length - p.length >= 2).map((p) => f.slice(p.length))];
  for (const e of essais) {
    const trouve = index.exact.get(e) || index.sans.get(squelette(e));
    if (trouve) return [...trouve].map(([racine, n]) => ({ racine, n })).sort((a, b) => b.n - a.n);
  }
  return [];
}

// Racine retenue pour un mot : la plus fréquente parmi les racines significatives ; sinon on dit pourquoi.
//  { racine }  |  { liaison: racine }  (le mot n'a que des racines de liaison)  |  { inconnu: true }
export function racineRetenue(mot, index) {
  const possibles = racinesDuMot(mot, index);
  if (!possibles.length) return { inconnu: true };
  const bonne = possibles.find((x) => !estLiaison(x.racine));
  return bonne ? { racine: bonne.racine, autres: possibles.filter((x) => x !== bonne).map((x) => x.racine) } : { liaison: possibles[0].racine };
}

// Complète les étiquettes de reperer() (references.js) : chaque mot arabe reçoit sa racine ; les racines et mots de liaison
// sont marqués (et retirés d'office du dossier : la personne peut les remettre). Aucun plafond : une racine significative
// trouvée n'est jamais mise de côté (sa taille dans le dossier est réglée par le format Court ou Complet).
export function enrichirReperes(reperes, index) {
  return reperes.map((x) => {
    if (x.type === 'racine') return estLiaison(x.cle) ? { ...x, liaison: true, retireParDefaut: true } : x;
    if (x.type !== 'mot') return x;
    const r = racineRetenue(x.cle, index);
    if (r.racine) return { ...x, racine: r.racine, autres: r.autres };
    if (r.liaison) return { ...x, racine: r.liaison, liaison: true, retireParDefaut: true };
    return { ...x, inconnu: true, retireParDefaut: true };
  });
}
