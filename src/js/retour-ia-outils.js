// Atelier d'interprétation, lot 5a : la réponse de l'IA revient dans Alfamous. Fonctions pures (tests/retour-ia.test.mjs) :
// lecture des blocs [LEXIQUE racine] [VERSET 2.178] [COMMENTAIRE] [ARTICLE] … [FIN], contrôle des versets et de l'arabe
// contre les données du Coran, assainissement du texte simple, mention « D'après l'article ». Rien n'est publié ici.
import { reperer } from './references.js';
import { LIMITES } from './articles-outils.js';

export const TYPES = ['LEXIQUE', 'VERSET', 'COMMENTAIRE', 'ARTICLE', 'ÉPREUVE', 'CONTRÔLE'];
// ÉPREUVE (éprouver un sens) et CONTRÔLE (fiche de lecture du dépôt) ne se publient pas : Alfamous les lit et les compare au dépôt.
const TYPE_LU = { EPREUVE: 'ÉPREUVE', CONTROLE: 'CONTRÔLE' };
export const LIMITE_BLOC = 4000; // caractères : la limite des consignes pour un bloc de texte simple
export const LIMITE_EPREUVE = 12000; // l'épreuve n'est pas publiée : un bloc complet sur 127 versets fait ~7 600 caractères (essai réel, 25 déc. 2026)
const OUVERTURE = /^\s*\[\s*(LEXIQUE|VERSET|COMMENTAIRE|ARTICLE|[ÉE]PREUVE|CONTR[ÔO]LE)(?:[\s:]+([^\]]*?))?\s*\]\s*$/i;
const FERMETURE = /^\s*\[\s*FIN\s*\]\s*$/i;

// Les IA mettent parfois les repères en gras, en citation ou dans un bloc de code : on le tolère.
const nettoyerLigne = (l) => l.replace(/^[\s>]*/, '').replace(/^[*_`]+|[*_`]+$/g, '').trim();

// Blocs de la réponse : { type, cle, corps, ferme, ligne }, plus le nombre de lignes hors des repères.
export function lireReponse(texte) {
  const lignes = String(texte ?? '').replace(/\r\n?/g, '\n').split('\n');
  const blocs = []; let courant = null; let hors = 0;
  lignes.forEach((brute, i) => {
    if (/^\s*`{3}/.test(brute)) return; // clôtures de code ```txt
    const l = nettoyerLigne(brute);
    const o = OUVERTURE.exec(l);
    if (o) { if (courant) blocs.push(courant); courant = { type: ((x) => TYPE_LU[x] || x)(o[1].toUpperCase()), cle: (o[2] || '').trim(), lignes: [], ferme: false, ligne: i + 1 }; return; }
    if (FERMETURE.test(l)) { if (courant) { courant.ferme = true; blocs.push(courant); courant = null; } return; }
    if (courant) courant.lignes.push(brute.replace(/\s+$/, '')); else if (brute.trim()) hors++;
  });
  if (courant) blocs.push(courant);
  return {
    hors,
    blocs: blocs.map(({ lignes: ls, ...b }, n) => {
      const corps = ls.join('\n').replace(/^\n+|\n+$/g, '');
      const r = { ...b, id: `b${n + 1}`, corps };
      if (b.type === 'ARTICLE') Object.assign(r, lireArticle(corps));
      return r;
    }),
  };
}

// [ARTICLE] : « TITRE : … » puis « TEXTE : … » (le HTML peut commencer sur la même ligne ou sur la suivante).
export function lireArticle(corps) {
  const m = /^\s*TITRE\s*:\s*(.*?)\s*\n\s*TEXTE\s*:\s*([\s\S]*)$/i.exec(String(corps ?? ''));
  return m ? { titre: m[1].trim(), html: m[2].trim() } : { titre: '', html: '' };
}

// ---------- Arabe ----------
// Même écriture des deux côtés : sans voyelles ni signes, alef et hamza ramenés à l'alef nu, ى → ي, espaces uniques.
export function normaliserArabe(t) {
  return String(t ?? '')
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200C\u200D\u200F\u200E]/g, '')
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627').replace(/\u0649/g, '\u064A').replace(/\u06CC/g, '\u064A')
    .replace(/[^\u0621-\u064A\u066E-\u06D3\s]/g, ' ').replace(/\s+/g, ' ').trim();
}
const ARABE = /[\u0600-\u06FF]/;
// Lignes entièrement en arabe, d'au moins 4 mots : ce sont des versets cités (les mots isolés dans une phrase ne comptent pas).
export function lignesCitees(texte) {
  return String(texte ?? '').split('\n').map((l) => l.trim()).filter((l) => {
    if (!ARABE.test(l)) return false;
    const reste = l.replace(/[\u0600-\u06FF\s\d()[\]«»﴾﴿۞۝.,;:؛،؟!\-–—"'*]/g, '');
    return !reste && normaliserArabe(l).split(' ').filter(Boolean).length >= 4;
  });
}
// Un texte par sourate, en arabe normalisé : toutes les sourates [{ versets: [{ ar }] }] → [chaînes].
export const indexerArabe = (sourates) => sourates.map((s) => s.versets.map((v) => normaliserArabe(v.ar)).join(' '));
export const dansLeCoran = (ligne, index) => { const n = normaliserArabe(ligne); return !!n && index.some((s) => s.includes(n)); };

// ---------- Contrôle d'un bloc ----------
const sansBalises = (html) => String(html ?? '').replace(/<(style|script)[^>]*>[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>|<\/(p|div|li|h[1-6]|blockquote|tr)>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');

// ctx : { racines: Set, sourates: [{n, versets}], index: indexerArabe(...) }. Rend les erreurs (liste de phrases) ; vide = publiable.
export function controler(bloc, ctx) {
  const e = [];
  const texte = bloc.type === 'ARTICLE' ? sansBalises(bloc.html) : bloc.corps;
  if (!bloc.ferme) e.push('Le repère [FIN] manque : demande à ton IA de refaire la réponse, ou ajoute-le toi-même.');
  if (!texte.trim()) e.push('Ce bloc est vide.');
  if (bloc.type === 'ARTICLE') {
    if (!bloc.titre) e.push('Il manque la ligne « TITRE : … » puis « TEXTE : … ».');
    else if (bloc.titre.length > LIMITES.titre) e.push(`Le titre dépasse ${LIMITES.titre} caractères.`);
    if (bloc.titre && !bloc.html) e.push('Il manque le texte de l’article.');
    if (bloc.html.length > LIMITES.corps) e.push('L’article est trop long.');
  } else if (bloc.corps.length > (bloc.type === 'ÉPREUVE' ? LIMITE_EPREUVE : LIMITE_BLOC)) e.push(`Ce bloc fait ${bloc.corps.length.toLocaleString('fr-CA')} caractères : ${(bloc.type === 'ÉPREUVE' ? LIMITE_EPREUVE : LIMITE_BLOC).toLocaleString('fr-CA')} au plus.`);
  if (bloc.type === 'LEXIQUE' || bloc.type === 'ÉPREUVE') {
    if (!cleRacine(bloc.cle)) e.push(`La racine manque : « [${bloc.type} عبد] ».`);
    else if (ctx.racines && !ctx.racines.has(cleRacine(bloc.cle))) e.push(`« ${bloc.cle} » n’est pas une racine du Coran dans les données d’Alfamous.`);
  }
  if (bloc.type === 'VERSET') {
    const r = /^(\d{1,3})\s*[.:]\s*(\d{1,3})$/.exec(bloc.cle);
    const max = r && ctx.sourates?.find((s) => s.n === Number(r[1]))?.versets;
    if (!r) e.push('La référence du verset manque : « [VERSET 2.178] ».');
    else if (!max || Number(r[2]) < 1 || Number(r[2]) > max) e.push(`Le verset ${bloc.cle} n’existe pas.`);
  }
  // Références citées dans le texte : une sourate ou un verset qui n'existe pas bloque.
  for (const x of reperer(texte, { sourates: ctx.sourates || [] })) {
    if (x.type === 'verset' && !x.ok && Number(x.cle.split(/[.:]/)[0]) <= 114) e.push(`La référence ${x.cle} n’existe pas dans le Coran.`);
  }
  if (ctx.index) for (const l of lignesCitees(texte)) if (!dansLeCoran(l, ctx.index)) e.push(`Cet arabe ne correspond à aucun verset : « ${l.length > 60 ? `${l.slice(0, 60)}…` : l} ». Recopie-le du dossier, ou ajoute un mot en français sur la ligne si ce n’est pas un verset.`);
  return [...new Set(e)];
}

// Ce que le contrôle a réellement vérifié dans un bloc : références de versets qui existent, versets cités en entier trouvés dans le Coran.
// Un mot arabe isolé, ou une ligne de moins de quatre mots, n'est pas vérifié : le dire évite de laisser croire à un contrôle total.
export function contenuVerifie(bloc, ctx) {
  const texte = bloc.type === 'ARTICLE' ? sansBalises(bloc.html) : bloc.corps;
  const refs = new Set(reperer(texte, { sourates: ctx.sourates || [] }).filter((x) => x.type === 'verset' && x.ok).map((x) => x.cle)).size;
  return { refs, lignes: lignesCitees(texte).length };
}

// Racine d'une clé de bloc : sans voyelles ni espaces (عَبَدَ → عبد).
export const cleRacine = (c) => String(c ?? '').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u0640]/g, '').replace(/\s+/g, '');
// Référence d'un bloc VERSET au format des données : « 2.178 » → « 2:178 ».
export const cleVerset = (c) => String(c ?? '').replace(/\s+/g, '').replace('.', ':');

// Texte simple → texte de commentaire : retours de ligne gardés, rien d'autre (le champ est du texte, jamais du HTML).
export const texteSimple = (t) => String(t ?? '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

// Article : la mention du texte dont il découle, en tête (champ « derivDe » évité : pas de nouveau champ ni de nouvelle règle).
const echapper = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function avecMention(html, source) {
  if (!source?.titre) return html;
  return `<p><em>D’après l’article « ${echapper(source.titre)} »${source.auteurNom ? ` de ${echapper(source.auteurNom)}` : ''}.</em></p>${html}`;
}
