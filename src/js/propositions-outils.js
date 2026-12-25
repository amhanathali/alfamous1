// Propositions de modification d'un article (lot 5b de l'Atelier d'interprétation ; maquette
// docs/maquettes/proposer-modification.html). Fonctions pures, testées sans navigateur (tests/propositions.test.mjs).
// Un membre propose un nouveau titre et un nouveau texte pour l'article d'un autre ; l'auteur compare et décide.
// Modèle : docs/MODELE-DONNEES.md (collection propositions, sous-collection articles/{id}/credits).
import { echapper } from './commentaires-format.js';

export const LIMITE_POURQUOI = 500;
export const LIMITE_TITRE = 200;
export const LIMITE_CORPS = 300000;
export const CREDITS_AFFICHES = 5;
export const LIGNES_MAX_DIFF = 1500; // au-delà, la comparaison ligne à ligne devient trop lourde : tout est montré changé

export const LIBELLES_STATUT = { attente: 'en attente', acceptee: 'acceptée', refusee: 'refusée' };

// Identifiant fixe : une seule proposition par membre et par article (la nouvelle remplace une décision ancienne).
export const idProposition = (articleId, uid) => `${articleId}_${uid}`;

// Peut-on proposer une modification de cet article ? Membre vérifié, article publié, pas le sien.
export function peutProposer(article, session) {
  return !!article && article.statut === 'publie' && (session?.niveau ?? 0) >= 1
    && !!session?.utilisateur?.uid && article.auteurUid !== session.utilisateur.uid;
}

// L'auteur (ou l'admin en rattrapage, jamais les modérateurs) décide.
export function peutDecider(article, session) {
  const uid = session?.utilisateur?.uid;
  return !!article && !!uid && (session.niveau ?? 0) >= 1 && (article.auteurUid === uid || session.niveau >= 3);
}

// Texte d'un HTML en lignes : un paragraphe, un titre, un item de liste = une ligne (pour comparer).
export function lignesDuHtml(html) {
  const s = String(html ?? '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<img\b[^>]*>/gi, '\n[image]\n')
    .replace(/<\/?(p|div|h[1-6]|li|ul|ol|blockquote|tr|table|figure|br|hr|pre)\b[^>]*>/gi, '\n')
    .replace(/<\/(td|th)>/gi, ' | ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  return s.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

// Comparaison ligne à ligne (plus longue sous-suite commune) : [{ t: '=' | '-' | '+', s }].
export function diffLignes(avant, apres) {
  const a = Array.isArray(avant) ? avant : lignesDuHtml(avant);
  const b = Array.isArray(apres) ? apres : lignesDuHtml(apres);
  if (a.length > LIGNES_MAX_DIFF || b.length > LIGNES_MAX_DIFF) {
    return [...a.map((s) => ({ t: '-', s })), ...b.map((s) => ({ t: '+', s }))];
  }
  const n = a.length; const m = b.length;
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const sortie = [];
  let i = 0; let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { sortie.push({ t: '=', s: a[i] }); i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) sortie.push({ t: '-', s: a[i++] });
    else sortie.push({ t: '+', s: b[j++] });
  }
  while (i < n) sortie.push({ t: '-', s: a[i++] });
  while (j < m) sortie.push({ t: '+', s: b[j++] });
  return sortie;
}

export const lignesChangees = (diff) => diff.filter((x) => x.t !== '=').length;

// Comparaison affichée : lignes inchangées en gris, retirées barrées, ajoutées en couleur (classes de app.css : prop-diff).
export function diffHtml(diff) {
  if (!diff.length) return '<p class="aide">Aucun texte.</p>';
  return `<div class="prop-diff" role="group" aria-label="Comparaison du texte">${diff.map((x) => {
    const marque = x.t === '+' ? 'ajoutée' : x.t === '-' ? 'retirée' : 'inchangée';
    const signe = x.t === '+' ? '+' : x.t === '-' ? '−' : '';
    return `<div class="prop-ligne prop-${x.t === '+' ? 'plus' : x.t === '-' ? 'moins' : 'egal'}"><span class="prop-signe" aria-label="${marque}">${signe}</span><span>${echapper(x.s)}</span></div>`;
  }).join('')}</div>`;
}

// Contrôle avant l'envoi : message à dire à la personne, ou '' si tout va bien.
export function verifierProposition({ article, titre, corps, pourquoi, existante = null }) {
  const t = String(titre ?? '').trim();
  const c = String(corps ?? '');
  const p = String(pourquoi ?? '').trim();
  if (!t) return 'Le titre ne peut pas être vide.';
  if (t.length > LIMITE_TITRE) return `Le titre est trop long (${LIMITE_TITRE} caractères au plus).`;
  if (!lignesDuHtml(c).length) return 'Le texte ne peut pas être vide.';
  if (c.length > LIMITE_CORPS) return 'Le texte est trop long.';
  if (existante?.statut === 'attente') return 'Tu as déjà une proposition en attente sur cet article : retire-la d’abord, ou attends la décision.';
  const pareil = t === String(article?.titre ?? '').trim()
    && lignesChangees(diffLignes(article?.corps ?? '', c)) === 0;
  if (pareil) return 'Tu n’as rien changé au texte ni au titre.';
  if (!p) return 'Explique en une phrase pourquoi tu proposes ce changement.';
  if (p.length > LIMITE_POURQUOI) return `Ton explication est trop longue (${LIMITE_POURQUOI} caractères au plus).`;
  return '';
}

// Document à écrire (règles : propositions/{id}).
export function documentProposition({ article, titre, corps, pourquoi, uid, nom }, horodatage) {
  return {
    article: article.id, articleTitre: String(article.titre ?? '').slice(0, LIMITE_TITRE), articleSlug: article.slug ?? null,
    articleAuteurUid: article.auteurUid, parUid: uid, parNom: nom,
    titre: String(titre).trim(), corps, pourquoi: String(pourquoi).trim(),
    baseVersions: article.nbVersions ?? 0, statut: 'attente', motif: null,
    creeLe: horodatage, decideLe: null, decidePar: null, decideParNom: null,
  };
}
export const CHAMPS_PROPOSITION = ['article', 'articleTitre', 'articleSlug', 'articleAuteurUid', 'parUid', 'parNom', 'titre',
  'corps', 'pourquoi', 'baseVersions', 'statut', 'motif', 'creeLe', 'decideLe', 'decidePar', 'decideParNom'];

// L'article a-t-il changé depuis que la proposition a été écrite ?
export const articleChange = (proposition, article) => (article?.nbVersions ?? 0) > (proposition?.baseVersions ?? 0);

// Ligne de crédit sous l'article : « Amélioré avec la proposition de X » ; plusieurs : les plus récents d'abord (5 au plus).
export function creditTexte(credits) {
  const vus = new Set();
  const noms = [...(credits || [])].sort((x, y) => (y.leMs || 0) - (x.leMs || 0))
    .map((c) => c.parNom).filter((n) => n && !vus.has(n) && vus.add(n));
  if (!noms.length) return '';
  const montres = noms.slice(0, CREDITS_AFFICHES);
  const reste = noms.length - montres.length;
  const liste = montres.length > 1 ? `${montres.slice(0, -1).join(', ')} et ${montres[montres.length - 1]}` : montres[0];
  return `Amélioré avec ${noms.length > 1 ? 'les propositions de' : 'la proposition de'} ${liste}${reste ? ` (+ ${reste})` : ''}`;
}

// Phrases des notifications (serveur : functions/notifs.js les reprend à l'identique).
export const phraseArrivee = (titre) => `propose une modification de votre article « ${titre} »`;
export const phraseDecision = (accepte, titre, motif) => (accepte
  ? `a accepté votre proposition pour l’article « ${titre} »`
  : `a refusé votre proposition pour l’article « ${titre} »${motif ? ` : ${motif}` : ''}`);
