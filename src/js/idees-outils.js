// Page « Idées de projets » : calculs purs (tests/idees.test.mjs). Fiche : { intro, chapeau, ouverture, comment, rubriques, idees },
// idees : { id: { r, o, titre, question, refs: ['2.16', '92.1-2'], racines?, texte?, note?, douteux? } }.
// Les références s'écrivent sourate.verset ; le gras d'un texte s'écrit **ainsi** ; l'arabe des versets n'est jamais enregistré.

export const QUESTION_MAX = 300;
export const TITRE_MAX = 200;
export const ID_IDEE = /^[A-Z]\d{1,14}(-\d{1,4})?$/;

const REF_SEULE = /^(\d{1,3})\.(\d{1,3})(?:-(\d{1,3}))?$/;
export const REF_DANS_TEXTE = /(?<![\d.])\d{1,3}\.\d{1,3}(?:-\d{1,3})?(?!\d|\.\d)/g;

// longueurs : { sourate: nombre de versets }. Rend les versets « s:v » d'une référence, ou [] si elle n'existe pas.
export function versetsDe(ref, longueurs) {
  const m = REF_SEULE.exec(String(ref).trim());
  if (!m) return [];
  const s = Number(m[1]); const a = Number(m[2]); const b = Number(m[3] || m[2]); const n = longueurs[s];
  if (!n || a < 1 || b < a || b > n) return [];
  return Array.from({ length: b - a + 1 }, (_, i) => `${s}:${a + i}`);
}

export const lireRefs = (saisie) => String(saisie || '').replace(/(\d):(?=\d)/g, '$1.').split(/[,;]\s*|\s+/).map((x) => x.trim()).filter(Boolean);
export const lireRacines = (saisie) => String(saisie || '').normalize('NFC').replace(/[ً-ٰٟ]/g, '').split(/[\s+,،]+/).filter(Boolean);

// Ce qui est cité dans un texte et qui existe.
export const refsDuTexte = (t, longueurs) => [...new Set(String(t || '').match(REF_DANS_TEXTE) || [])].filter((r) => versetsDe(r, longueurs).length);

// Versets cités dans la question et absents de la liste de l'idée (la liste, elle, ne change pas).
export function citesAussi(idee, longueurs) {
  const deja = new Set((idee.refs || []).flatMap((r) => versetsDe(r, longueurs)));
  return refsDuTexte(idee.question, longueurs).filter((r) => versetsDe(r, longueurs).some((v) => !deja.has(v)));
}

// La recherche d'un projet : les racines (tous leurs versets communs), sinon les versets de l'idée, sinon ceux de la question.
// La racine نور contient aussi nār : une idée qui la porte part de sa liste de versets.
export function requeteDe(idee, longueurs) {
  const refs = idee.refs?.length ? idee.refs : refsDuTexte(idee.question, longueurs);
  if (idee.racines?.length && !(idee.racines.includes('نور') && refs.length)) return idee.racines.map((r) => `r:${r}`).join(' ');
  return refs.join(', ');
}

// '' si l'idée peut être enregistrée, sinon ce qu'il faut corriger.
export function validerIdee(idee, { longueurs, racines, rubriques }) {
  if (!String(idee.titre || '').trim()) return 'Écris le titre de l’idée.';
  if (idee.titre.length > TITRE_MAX) return `Le titre dépasse ${TITRE_MAX} caractères.`;
  if (!rubriques.some((r) => r.n === idee.r)) return 'Choisis une rubrique.';
  if (String(idee.question || '').length > QUESTION_MAX) return `La question dépasse ${QUESTION_MAX} caractères.`;
  if (!String(idee.question || '').trim()) return 'Écris la question de l’idée.';
  const faux = (idee.refs || []).filter((r) => !versetsDe(r, longueurs).length);
  if (faux.length) return `Ce verset n’existe pas : ${faux.join(', ')}. Corrige-le.`;
  const inconnues = (idee.racines || []).filter((r) => !racines.has(r));
  if (inconnues.length) return `Cette racine n’existe pas : ${inconnues.join(', ')}. Corrige-la.`;
  if (!requeteDe(idee, longueurs)) return 'Ajoute au moins un verset ou une racine.';
  return '';
}

// Contrôle d'un fichier d'idées avant de l'installer : la fiche nette, ou la liste des erreurs (10 au plus).
export function lireFiche(brut, ctx) {
  const b = brut && typeof brut === 'object' ? brut : {};
  const erreurs = [];
  for (const c of ['intro', 'chapeau']) if (typeof b[c] !== 'string') erreurs.push(`Texte manquant : ${c}.`);
  for (const c of ['ouverture', 'comment', 'rubriques']) if (!Array.isArray(b[c])) erreurs.push(`Liste manquante : ${c}.`);
  if (!b.idees || typeof b.idees !== 'object') erreurs.push('Aucune idée dans ce fichier.');
  if (erreurs.length) return { erreurs };
  for (const [id, i] of Object.entries(b.idees)) {
    const m = !ID_IDEE.test(id) ? 'identifiant refusé' : validerIdee(i, { ...ctx, rubriques: b.rubriques });
    if (m) erreurs.push(`${id} : ${m}`);
    if (erreurs.length >= 10) break;
  }
  for (const o of b.ouverture) if (o.ref && !versetsDe(o.ref, ctx.longueurs).length) erreurs.push(`Verset d’ouverture inconnu : ${o.ref}.`);
  if (erreurs.length) return { erreurs };
  const { intro, chapeau, ouverture, comment, rubriques, idees } = b;
  return { erreurs: [], fiche: { intro, chapeau, ouverture, comment, rubriques, idees } };
}

// Les idées d'une rubrique, dans l'ordre.
export const ideesDe = (fiche, n) => Object.entries(fiche.idees).filter(([, i]) => i.r === n).map(([id, i]) => ({ id, ...i })).sort((a, b) => a.o - b.o);

// Recherche dans les idées : sans voyelles ni accents, « 2:61 » comme « 2.61 ».
export const aplatir = (s) => String(s ?? '').replace(/\*\*/g, '').normalize('NFD').replace(/[̀-ًͯ-ٰٟۖ-ۭʾʿ]/g, '').replace(/ٱ/g, 'ا').toLowerCase();
// « 2.60-62 » → { s: 2, a: 60, b: 62 } ; null si ce n'est pas une référence.
const plage = (r) => { const m = REF_SEULE.exec(r); return m && { s: Number(m[1]), a: Number(m[2]), b: Number(m[3] || m[2]) }; };
// Une référence saisie se compare entière (« 2.61 » ne trouve ni 22.61 ni 2.610) et trouve les plages qui la contiennent.
export function correspond(idee, terme) {
  if (!terme) return true;
  const saisi = terme.trim().replace(/(\d):(?=\d)/g, '$1.');
  const texte = [idee.titre, idee.texte, idee.question, idee.note, (idee.racines || []).join(' '), (idee.refs || []).join(' ')].join(' ');
  const v = plage(saisi);
  if (!v) return aplatir(texte).includes(aplatir(saisi));
  return (texte.match(REF_DANS_TEXTE) || []).some((r) => { const x = plage(r); return x && x.s === v.s && x.a <= v.b && v.a <= x.b; });
}

// Les deux indications de projet en cours (aucun nom de membre).
export const indications = (mienne, n) => [mienne ? 'Ton projet est en cours' : '', n > 0 ? `En cours chez ${n} membre${n > 1 ? 's' : ''}` : ''].filter(Boolean);
