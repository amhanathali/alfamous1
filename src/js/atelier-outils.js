// Atelier d'interprétation : fonctions pures (testées par npm test, tests/atelier.test.mjs).
// Le repérage des versets et des racines est dans un module à part (lot 1) ; la collecte et le prompt viennent ensuite.

export const LIMITES_ATELIER = { source: 60000, titre: 200 };

// Texte d'un article du site (HTML) → texte simple, un paragraphe par bloc, séparés par une ligne vide.
export function htmlEnTexte(html) {
  const t = String(html ?? '')
    .replace(/<(style|script|template)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(p|div|h[1-6]|li|blockquote|tr|section)>|<br\s*\/?>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&laquo;/g, '«').replace(/&raquo;/g, '»').replace(/&rsquo;/g, '’').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#0?39;/g, '\'').replace(/&amp;/g, '&');
  return t.replace(/[ \t\u00a0]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, LIMITES_ATELIER.source);
}

// Le titre d'un document ouvre son texte (il n'y a plus de champ « Titre » : il est dans le texte). Pas de doublon si le
// texte commence déjà par ce titre.
export function avecTitre(texte, titre) {
  const t = String(texte ?? '').trim(); const ti = String(titre ?? '').trim();
  if (!ti || t.toLowerCase().startsWith(ti.toLowerCase())) return t;
  return `${ti}\n\n${t}`;
}

// Ajouter un document à la suite du texte déjà écrit : une ligne vide entre les deux, le titre du document ouvrant son texte.
// Rend { texte } ou { trop: true } si le total dépasse la limite (rien n'est coupé en silence).
export function ajouterAuTexte(actuel, texte, titre, max = LIMITES_ATELIER.source) {
  const bloc = avecTitre(texte, titre);
  const total = String(actuel).trim() ? `${String(actuel).trim()}\n\n${bloc}` : bloc;
  return total.length > max ? { trop: true } : { texte: total };
}

// Titre du dossier : la première ligne du texte (sans # ni puces), 80 caractères au plus.
export function titreDuTexte(texte, max = 80) {
  const l = String(texte ?? '').split('\n').map((x) => x.replace(/^[\s#>*•-]+/, '').trim()).find(Boolean) || '';
  return l.length > max ? `${l.slice(0, max - 1).trimEnd()}…` : l;
}
