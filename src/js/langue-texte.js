// Langue d'un texte court (mot, expression, passage) pour choisir la voix de l'appareil (16 déc. 2026).
// Arabe : caractères arabes en majorité. Latin : accents et mots courants du français ou de l'anglais ; à défaut,
// le français (langue de l'application). Fonction pure, testée (tests/langue-texte.test.mjs).
const ARABE = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/u;
const LETTRE = /\p{L}/u;
const MOTS_FR = /\b(le|la|les|de|des|du|et|est|un|une|que|qui|dans|pour|sur|avec|ce|cette|il|elle|ne|pas)\b/giu;
const MOTS_EN = /\b(the|and|of|is|to|in|that|it|for|with|this|are|be|was|you|i|not)\b/giu;
const ACCENTS_FR = /[àâçéèêëîïôùûüÿœæ]/giu;

// Texte mêlé (phrase française avec une citation arabe, par exemple) : découpé en morceaux de même langue, dans l'ordre.
// Les signes de ponctuation et les espaces suivent le morceau en cours. Renvoie [{ texte, langue }].
export function segmentsLangue(texte) {
  const morceaux = [];
  for (const c of String(texte ?? '')) {
    const genre = ARABE.test(c) ? 'ar' : LETTRE.test(c) ? 'lat' : null;
    const dernier = morceaux[morceaux.length - 1];
    if (!genre) { if (dernier) dernier.texte += c; else morceaux.push({ texte: c, genre: null }); continue; }
    if (dernier && (dernier.genre === null || dernier.genre === genre)) { dernier.texte += c; dernier.genre = genre; }
    else morceaux.push({ texte: c, genre });
  }
  // Morceaux latins : langue reconnue sur le morceau ; même langue que le précédent → fusionnés.
  const sortie = [];
  for (const m of morceaux) {
    const langue = m.genre === 'ar' ? 'ar' : langueDuTexte(m.texte);
    const avant = sortie[sortie.length - 1];
    if (avant && avant.langue === langue) avant.texte += m.texte;
    else sortie.push({ texte: m.texte, langue });
  }
  return sortie.map((s) => ({ texte: s.texte.trim(), langue: s.langue })).filter((s) => s.texte);
}

export function langueDuTexte(texte) {
  const t = String(texte ?? '');
  const lettres = [...t].filter((c) => LETTRE.test(c));
  if (!lettres.length) return 'fr';
  const arabes = lettres.filter((c) => ARABE.test(c)).length;
  if (arabes / lettres.length > 0.5) return 'ar';
  const fr = (t.match(MOTS_FR) || []).length + (t.match(ACCENTS_FR) || []).length;
  const en = (t.match(MOTS_EN) || []).length;
  return en > fr ? 'en' : 'fr';
}
