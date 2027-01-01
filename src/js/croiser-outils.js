// Croiser les mots avant de soumettre (Atelier d'interprétation, lot A) : calculs purs, sans navigateur.
// Un membre choisit quelques mots qui accompagnent une racine (ou les mots décisifs d'un verset) ; seuls les versets où
// ils se croisent partent dans le dépôt. Maquette : docs/maquettes/croiser-les-mots.html. Tests : tests/croiser.test.mjs.
// Décisions de l'auteur (25 déc. 2026) : mot rare = 50 versets au plus ; versets voisins dans la même sourate seulement ;
// noms propres gardés parmi les candidats ; « Hypothèse » partout, jamais « synonyme » ni « antonyme ».
import { separerLiaison, estLiaison } from './mots-liaison.js';
import { racinesDuMot } from './mots-racines.js';

export const SEUIL_RARE = 50; // un mot rare prend tous ses versets
export const VOISINS_MAX = 5; // versets voisins : 0 (le même verset) à 5 avant et après
export const MIN_COMMUNS_LIES = 4; // second tri : au moins 4 versets en commun avec la racine
export const MARQUES = ['proche', 'opposé', 'à voir']; // hypothèses d'un membre sur un mot croisé

// ---------- Références ----------
// Interne : « 2:178 ». Dossier et consignes : « 2.178 ». Les deux sont acceptés au retour de l'IA.
export const refVerset = (s, v) => `${s}:${v}`;
export const refPoint = (ref) => String(ref).replace(':', '.');
export function normaliserRef(texte) {
  const m = String(texte || '').trim().match(/^(\d{1,3})\s*[.:]\s*(\d{1,3})$/);
  return m ? `${Number(m[1])}:${Number(m[2])}` : null;
}

// ---------- Index du texte ----------
// texteParSourate : Map(sourate → { versets: [{ v, ar, racines[] }] }), comme pour recherche.js.
export function indexerTexte(texteParSourate) {
  const liste = []; const parRacine = new Map(); const pos = new Map();
  const sourates = [...texteParSourate.keys()].sort((a, b) => a - b);
  for (const s of sourates) {
    for (const x of texteParSourate.get(s).versets) {
      const i = liste.length; const ref = refVerset(s, x.v);
      liste.push({ ref, s, v: x.v, ar: x.ar || '', page: x.page, racines: x.racines || [] });
      pos.set(ref, i);
      for (const r of new Set(x.racines || [])) { if (!parRacine.has(r)) parRacine.set(r, []); parRacine.get(r).push(i); }
    }
  }
  return { liste, parRacine, pos, total: liste.length };
}
export const versetsDe = (idx, racine) => idx.parRacine.get(racine) || [];

// Mots significatifs distincts d'un verset (sans les mots de liaison), avec leur nombre de versets dans le Coran.
export function motsSignificatifs(idx, ref) {
  const i = idx.pos.get(ref); if (i === undefined) return [];
  return [...new Set(idx.liste[i].racines)].filter((r) => r && !estLiaison(r)).map((r) => ({ racine: r, total: versetsDe(idx, r).length }));
}

// Versets autour d'un verset, dans la même sourate seulement.
export function versetsAutour(idx, ref, n = 2) {
  const i = idx.pos.get(ref); if (i === undefined) return [];
  const s = idx.liste[i].s; const out = [];
  for (let j = i - n; j <= i + n; j++) if (idx.liste[j] && idx.liste[j].s === s) out.push({ ...idx.liste[j], centre: j === i });
  return out;
}

// ---------- Candidats : deux tris ----------
// 'frequents' : les mots les plus souvent dans les mêmes versets que la racine.
// 'lies' : les mots qui vont plus souvent avec elle que dans le reste du Coran (lift), au moins MIN_COMMUNS_LIES versets.
export function candidats(idx, racine, { tri = 'frequents', limite = 10, minCommuns = MIN_COMMUNS_LIES } = {}) {
  const A = versetsDe(idx, racine); const communs = new Map();
  for (const i of A) for (const r of new Set(idx.liste[i].racines)) if (r && r !== racine) communs.set(r, (communs.get(r) || 0) + 1);
  const amis = [...communs].map(([r, c]) => ({ racine: r, communs: c, total: versetsDe(idx, r).length }));
  const { significatifs, liaison } = separerLiaison(amis);
  const lift = (x) => (A.length ? (x.communs / A.length) / (x.total / idx.total) : 0);
  const liste = significatifs.map((x) => ({ ...x, lift: lift(x) }));
  const parRacine = (a, b) => (a.racine < b.racine ? -1 : a.racine > b.racine ? 1 : 0);
  const tries = tri === 'lies'
    ? liste.filter((x) => x.communs >= minCommuns).sort((a, b) => b.lift - a.lift || b.communs - a.communs || parRacine(a, b))
    : [...liste].sort((a, b) => b.communs - a.communs || b.lift - a.lift || parRacine(a, b));
  return { versets: A.length, nbAmis: amis.length, nbSignificatifs: significatifs.length, nbLiaison: liaison.length, liste: tries.slice(0, limite) };
}

// Chiffres d'un mot ajouté à la main (même forme qu'un candidat) ; null si la racine n'existe pas dans le Coran.
export function chiffresMot(idx, racine, mot) {
  const A = versetsDe(idx, racine); const B = new Set(versetsDe(idx, mot));
  if (!B.size) return null;
  const c = A.filter((i) => B.has(i)).length;
  return { racine: mot, communs: c, total: B.size, lift: A.length ? (c / A.length) / (B.size / idx.total) : 0 };
}

// ---------- Croiser une racine ----------
// Pour chaque mot croisé, les versets de la racine qui le contiennent dans le même verset (distance 0) ou, avec
// « versets voisins », dans un verset voisin de la même sourate (distance 1 à `voisins`). Le résultat est la réunion,
// sans doublon, dans l'ordre du Coran. Un verset qui n'a le mot que par un voisin reçoit ce voisin, joint au dépôt pour
// le contexte : le plus proche, avant d'abord. Le voisin ne compte pas parmi les emplois de la racine.
export function croiserRacine(idx, racine, motsDemandes, { voisins = 0 } = {}) {
  // La racine étudiée ne se croise pas avec elle-même : tous ses versets passeraient (127 pour سلم).
  const mots = [...new Set(motsDemandes)].filter((m) => m !== racine);
  const n = Math.max(0, Math.min(VOISINS_MAX, Math.floor(Number(voisins) || 0)));
  const A = versetsDe(idx, racine); const parVerset = new Map(); const parMot = {};
  for (const mot of mots) {
    const J = new Set(versetsDe(idx, mot)); let c = 0;
    for (const i of A) {
      let trouve = null;
      for (let d = 0; d <= n && !trouve; d++) {
        for (const j of d === 0 ? [i] : [i - d, i + d]) {
          if (idx.liste[j] && idx.liste[j].s === idx.liste[i].s && J.has(j)) { trouve = { d, j }; break; }
        }
      }
      if (!trouve) continue;
      c++;
      const e = parVerset.get(i) || { ref: idx.liste[i].ref, ar: idx.liste[i].ar, via: [], voisins: [] };
      e.via.push(mot);
      if (trouve.d > 0 && !e.voisins.some((v) => v.ref === idx.liste[trouve.j].ref)) e.voisins.push({ ref: idx.liste[trouve.j].ref, ar: idx.liste[trouve.j].ar, mot, distance: trouve.d });
      parVerset.set(i, e);
    }
    parMot[mot] = c;
  }
  const versets = [...parVerset.entries()].sort((a, b) => a[0] - b[0]).map(([, e]) => e);
  const refsVoisins = new Set(versets.flatMap((e) => e.voisins.map((v) => v.ref)));
  return { total: A.length, versets, parMot, nbVoisins: refsVoisins.size, ecartes: motsDemandes.filter((m) => m === racine) };
}

// ---------- Saisie d'un mot à la main ----------
// Enlève voyelles brèves, chedda, soukoun, tatweel et espaces : les clés de racines n'en portent pas.
export const nettoyerRacine = (texte) => String(texte || '').normalize('NFC').replace(/[\u064B-\u065F\u0670\u0640\s]/g, '');

// Vérifie un mot saisi pour être croisé avec `racine`. { ok, mot, raison, note }.
// raison : le message à montrer quand ok est faux (il dit quoi faire) ; note : remarque quand ok est vrai.
export function verifierAjout(idx, racine, saisie) {
  const mot = nettoyerRacine(saisie);
  if (!mot) return { ok: false, mot, raison: 'Écris une racine en arabe, par exemple جرم.' };
  if (mot === racine) return { ok: false, mot, raison: `C'est la racine que tu étudies : croisée avec elle-même, elle garderait ses ${versetsDe(idx, racine).length} versets, donc tout. Choisis un autre mot.` };
  const c = chiffresMot(idx, racine, mot);
  if (!c) return { ok: false, mot, raison: `« ${mot} » n'est pas une racine du Coran. Écris ses lettres de base, sans voyelles (par exemple جرم), ou choisis un mot dans la liste.` };
  if (estLiaison(mot)) return { ok: true, mot, chiffres: c, note: `« ${mot} » est très fréquent, il réduira peu la liste.` };
  if (!c.communs) return { ok: true, mot, chiffres: c, note: `« ${mot} » n'est dans aucun verset de ${racine} : le croisement sera vide (essaie les versets voisins).` };
  return { ok: true, mot, chiffres: c };
}

// Saisie libre : un ou plusieurs mots (séparés par des espaces ou des virgules). Pour chacun :
//   { type: 'racine', mot, note }       une racine du Coran : à ajouter ;
//   { type: 'mot', saisie, propositions }  un mot (مجرم, إسلام) : on propose ses racines (mots-racines.js), jamais la racine étudiée ;
//   { type: 'refus', saisie, raison }   rien à ajouter, avec ce qu'il faut faire.
// formes : indexerFormes(texte) de mots-racines.js.
export function lireSaisie(idx, formes, racine, saisie) {
  const morceaux = String(saisie || '').split(/[\s,،;]+/).filter(Boolean);
  if (!morceaux.length) return [{ type: 'refus', saisie: '', raison: verifierAjout(idx, racine, '').raison }];
  const vus = new Set(); const sortie = [];
  for (const m of morceaux) {
    const mot = nettoyerRacine(m);
    if (vus.has(mot)) continue; vus.add(mot);
    const v = verifierAjout(idx, racine, m);
    if (v.ok) { sortie.push({ type: 'racine', mot: v.mot, note: v.note || '' }); continue; }
    if (mot === racine) { sortie.push({ type: 'refus', saisie: m, raison: v.raison }); continue; }
    const possibles = (formes ? racinesDuMot(m, formes) : []).map((x) => x.racine);
    const utiles = [...new Set(possibles.filter((r) => r !== racine && !estLiaison(r) && versetsDe(idx, r).length))];
    if (utiles.length) { sortie.push({ type: 'mot', saisie: m, propositions: utiles.slice(0, 3) }); continue; }
    if (possibles.includes(racine)) { sortie.push({ type: 'refus', saisie: m, raison: `« ${m} » vient de la racine que tu étudies (${racine}) : elle garderait tous ses versets. Choisis un autre mot.` }); continue; }
    sortie.push({ type: 'refus', saisie: m, raison: `« ${m} » n'est ni une racine ni un mot reconnu du Coran. Écris ses lettres de base, sans voyelles (par exemple جرم), ou choisis un mot dans la liste.` });
  }
  return sortie;
}

// Racine courte : on peut prendre tous ses versets sans croiser (seuil des mots rares).
export const racineCourte = (idx, racine) => versetsDe(idx, racine).length <= SEUIL_RARE;

// ---------- Ce que le panneau garde en session ----------
// Reprise d'un état abîmé ou d'une version plus ancienne : toujours un état valide.
export function normaliserEtat(brut, racine) {
  const b = brut && typeof brut === 'object' ? brut : {};
  const textes = (l) => [...new Set(Array.isArray(l) ? l.filter((x) => typeof x === 'string' && x && x !== racine) : [])].slice(0, 40);
  const marques = {};
  if (b.marques && typeof b.marques === 'object') for (const [m, v] of Object.entries(b.marques)) if (m !== racine && marqueValide(v)) marques[m] = v;
  const n = Math.floor(Number(b.voisins));
  return {
    tri: b.tri === 'lies' ? 'lies' : 'frequents',
    voisins: Number.isFinite(n) ? Math.max(0, Math.min(VOISINS_MAX, n)) : 0,
    mots: textes(b.mots), extra: textes(b.extra), marques, resultats: b.resultats === true,
  };
}

// ---------- Croiser un verset ----------
// Mots décisifs d'un verset, croisés deux à deux : on garde les versets où deux des mots se trouvent ensemble.
// Un mot rare (SEUIL_RARE versets ou moins) apporte tous ses versets, sauf si `rareTous` est faux.
export function croiserMots(idx, mots, { rareTous = true, rareMax = SEUIL_RARE } = {}) {
  const ens = mots.map((r) => ({ racine: r, ids: versetsDe(idx, r) }));
  const paires = []; const union = new Set();
  for (let a = 0; a < ens.length; a++) for (let b = a + 1; b < ens.length; b++) {
    const B = new Set(ens[b].ids); const inter = ens[a].ids.filter((i) => B.has(i));
    paires.push({ a: ens[a].racine, b: ens[b].racine, n: inter.length }); inter.forEach((i) => union.add(i));
  }
  const rares = rareTous ? ens.filter((m) => m.ids.length > 0 && m.ids.length <= rareMax) : [];
  rares.forEach((m) => m.ids.forEach((i) => union.add(i)));
  const versets = [...union].sort((a, b) => a - b).map((i) => ({ ref: idx.liste[i].ref, ar: idx.liste[i].ar }));
  return { paires, versets, rares: rares.map((m) => m.racine) };
}

// ---------- Taille ----------
// Nombre de caractères d'un verset dans le dépôt : l'arabe, la référence et la mise en forme.
export const caracteresVerset = (x) => String(x.ar || '').length + String(x.ref || '').length + 3;
export const caracteresVersets = (liste) => liste.reduce((n, x) => n + caracteresVerset(x), 0);
export const AVERTISSEMENT_TAILLE = 40000; // consignes comprises (décision de l'auteur, 25 déc. 2026 ; à revoir après des essais réels)
export const tropLong = (caracteres) => caracteres >= AVERTISSEMENT_TAILLE;

// ---------- Hypothèses partagées ----------
// Une hypothèse par membre et par paire de racines ; la paire est la même dans les deux sens.
export const clePaire = (a, b) => [String(a), String(b)].sort().join('|');
export const marqueValide = (m) => MARQUES.includes(m);
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export function dateCourte(d) { const x = new Date(d); return Number.isNaN(x.getTime()) ? '' : `${x.getDate()} ${MOIS[x.getMonth()]}`; }

// avis : [{ nom, marque, date }] des AUTRES membres (la plus ancienne d'abord ou non : le tri se fait ici).
export function resumerAvis(avis) {
  const l = (avis || []).filter((x) => marqueValide(x.marque)).sort((a, b) => new Date(a.date) - new Date(b.date));
  if (!l.length) return null;
  const n = {}; l.forEach((x) => { n[x.marque] = (n[x.marque] || 0) + 1; });
  const marques = MARQUES.filter((m) => n[m]);
  return { total: l.length, n, unanime: marques.length === 1, dernier: l[l.length - 1], liste: l, texte: marques.map((m) => `${n[m]} ${m}`).join(', ') };
}
// Phrase affichée quand le lecteur n'a pas encore la sienne.
export function phraseAvis(resume) {
  if (!resume) return '';
  const d = resume.dernier; const sel = `${d.marque}, selon ${d.nom}, le ${dateCourte(d.date)}`;
  if (resume.unanime) return resume.total > 1 ? `${sel} (${resume.total} avis identiques)` : sel;
  return `${resume.texte} · dernier : ${d.marque}, ${d.nom}, le ${dateCourte(d.date)}`;
}
