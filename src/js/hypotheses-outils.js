// Hypothèses partagées entre membres (Atelier : croiser les mots, lot G, 25 déc. 2026) : fonctions pures, tests/hypotheses.test.mjs.
// Une hypothèse = la marque d'un membre sur une PAIRE de racines (proche, opposé, à voir) ; la paire n'a pas de sens.
import { clePaire, marqueValide, resumerAvis, phraseAvis } from './croiser-outils.js';

// Paire rangée dans l'ordre que les règles Firestore exigent (a < b), et identifiant du document.
export const paireTriee = (a, b) => clePaire(a, b).split('|');
export const idHypothese = (uid, a, b) => `${uid}_${paireTriee(a, b).join('_')}`;
export const racineValide = (r) => typeof r === 'string' && r.length > 0 && r.length <= 30 && !/[/\s|]/.test(r);

// Document à écrire (le serveur met les dates).
export function documentHypothese({ uid, nom, a, b, marque }) {
  if (!marqueValide(marque)) throw new Error('Marque inconnue.');
  if (!racineValide(a) || !racineValide(b) || a === b) throw new Error('Racines invalides.');
  return { uid, auteurNom: nom, racines: paireTriee(a, b), marque };
}

// docs : documents lus (id, uid, auteurNom, racines, marque, creeLe/modifieLe en date ou Timestamp).
const enDate = (t) => (t?.toDate ? t.toDate() : t instanceof Date ? t : t ? new Date(t) : new Date(0));
// Pour la paire (a, b) : ma marque, et le résumé des autres (la marque d'un autre membre n'est jamais prise à ma place).
export function avisDeLaPaire(docs, a, b, monUid) {
  const cle = clePaire(a, b);
  const lesiens = (docs || []).filter((d) => d.racines?.length === 2 && clePaire(d.racines[0], d.racines[1]) === cle);
  const moi = lesiens.find((d) => d.uid === monUid) || null;
  const autres = lesiens.filter((d) => d.uid !== monUid).map((d) => ({ nom: d.auteurNom, marque: d.marque, date: enDate(d.modifieLe || d.creeLe) }));
  const resume = resumerAvis(autres);
  return { moi: moi ? moi.marque : '', autres: resume, phrase: moi ? '' : phraseAvis(resume), reprise: resume && !moi ? resume.dernier.marque : '' };
}

// Pour le dépôt de l'IA : la marque du membre seulement, jamais les noms ni les marques des autres.
export const marquesPourDepot = (marquesMembre) => Object.fromEntries(Object.entries(marquesMembre || {}).filter(([, v]) => marqueValide(v)));
