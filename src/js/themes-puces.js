// Carte des thèmes : la puce de thème, commune à tout l'écran (décision de l'auteur, 29 déc. 2026). Un thème = une puce à contour ;
// un grand thème = une puce pleine et en gras ; le thème principal d'un passage = contour épais (et « thème principal » pour les lecteurs
// d'écran). Chaque puce est un lien (44 px) vers son thème ou son grand thème : on la place TOUJOURS à côté d'un lien ou d'un bouton, jamais dedans.
// Calculs purs, testés par tests/themes-puces.test.mjs ; styles : css/puces-themes.css.
import { echapper } from './commentaires-format.js';
import { nomGrand } from './themes-outils.js';

export const adresseTheme = (code) => `#/themes?theme=${encodeURIComponent(code)}`;
export const adresseGrand = (g) => `#/themes?g=${encodeURIComponent(g)}`;
// Pour une ligne déjà cliquable (suggestion, étiquette du champ) : la même apparence sans second lien.
export const CLASSE_PUCE = { theme: 'puce-theme', grand: 'puce-theme puce-grand' };

export function puceTheme(c, code, { principal = false } = {}) {
  const nom = echapper(c.themes[code]?.nom || code);
  return `<a class="puce-theme${principal ? ' puce-principal' : ''}" href="${adresseTheme(code)}"${principal ? ' title="Thème principal du passage"' : ''}>${nom}${principal ? '<span class="sr-seul"> (thème principal)</span>' : ''}</a>`;
}
export const puceGrand = (c, g) => `<a class="puce-theme puce-grand" href="${adresseGrand(g)}">${echapper(nomGrand(c, g) || g)}</a>`;

// Les puces d'une suite de thèmes (puis de grands thèmes), sans balise de liste : pour une ligne de texte ou un paragraphe.
// principal : le code du thème principal du passage (contour épais) ; notes : { code: texte discret après la puce }.
export function pucesEnLigne(c, codes = [], { principal = null, grands = [], notes = {} } = {}) {
  const items = [...codes.map((k) => puceTheme(c, k, { principal: k === principal }) + (notes[k] ? ` <span class="discret">${notes[k]}</span>` : '')), ...grands.map((g) => puceGrand(c, g))];
  return items.length ? `<span class="puces-themes">${items.join(' ')}</span>` : '';
}
// La même suite en liste (une puce par ligne de liste) ; '' s'il n'y a rien.
export function puces(c, codes = [], options = {}) {
  const { principal = null, grands = [], notes = {} } = options;
  const items = [...codes.map((k) => puceTheme(c, k, { principal: k === principal }) + (notes[k] ? ` <span class="discret">${notes[k]}</span>` : '')), ...grands.map((g) => puceGrand(c, g))];
  return items.length ? `<ul class="puces-themes">${items.map((h) => `<li>${h}</li>`).join('')}</ul>` : '';
}
