// Langue d'un texte court (mot, expression, passage) pour choisir la voix de l'appareil (16 déc. 2026).
// Arabe : caractères arabes en majorité. Latin : accents et mots courants du français ou de l'anglais ; à défaut,
// le français (langue de l'application). Fonction pure, testée (tests/langue-texte.test.mjs).
const ARABE = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/u;
const LETTRE = /\p{L}/u;
const MOTS_FR = /\b(le|la|les|de|des|du|et|est|un|une|que|qui|dans|pour|sur|avec|ce|cette|il|elle|ne|pas)\b/giu;
const MOTS_EN = /\b(the|and|of|is|to|in|that|it|for|with|this|are|be|was|you|i|not)\b/giu;
const ACCENTS_FR = /[àâçéèêëîïôùûüÿœæ]/giu;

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
