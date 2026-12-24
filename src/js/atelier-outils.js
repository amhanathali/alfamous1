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
