// Arabe mêlé à du français ou à des chiffres (27 déc. 2026) : « Racine جرم · 65 versets » se lisait « Racine 65 · جرم versets ».
// Chaque suite de mots arabes est isolée, pour que son sens de lecture ne déborde pas sur ce qui l'entoure.
//   bdiArabe(html)     : pour un texte HTML déjà échappé : chaque suite arabe devient <bdi class="police-ar">…</bdi>.
//   isolerArabe(texte) : pour un texte sans balise (avis, title, textContent) : la suite arabe est entourée de FSI … PDI (U+2068 … U+2069).
// Fonctions pures : tests/arabe-isole.test.mjs.
const LETTRE = '\\u0600-\\u06FF\\u0750-\\u077F\\u08A0-\\u08FF\\uFB50-\\uFDFF\\uFE70-\\uFEFF';
const SUITE = new RegExp(`[${LETTRE}]+(?:[ \\u00A0][${LETTRE}]+)*`, 'g');
export const bdiArabe = (html) => String(html ?? '').replace(SUITE, (m) => `<bdi class="police-ar">${m}</bdi>`);
export const isolerArabe = (texte) => String(texte ?? '').replace(SUITE, (m) => `\u2068${m}\u2069`);
