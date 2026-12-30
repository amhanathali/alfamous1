// Carte des thèmes : le texte des ampoules (purs, testés par tests/themes-table.test.mjs). Une seule ampoule par ligne, rien d'affiché
// si la description manque. La mise en garde sur le découpage n'est pas répétée ici : elle est dans l'ampoule du titre de la page (AIDE_PAGE).
import { ampouleTitre } from './aides-outils.js';
import { echapper } from './commentaires-format.js';
import { htmlNom, texteNom } from './themes-noms.js';
import { nomGrand, descGrand, descTheme, themesDeSourate } from './themes-outils.js';
import { NOMS_SOURATES } from './sourates.js';
import { ETATS_RELU } from './themes-corriger-outils.js';

const nbr = (n, un, pl = `${un}s`) => `${n.toLocaleString('fr-CA')} ${n > 1 ? pl : un}`;
const ampoule = (titre, html) => ampouleTitre(texteNom(echapper(titre)), html); // le titre va dans des attributs : jamais de balise

// Les nombres vont ici et non sur la ligne (interface allégée, 29 déc. 2026) : thèmes d'un grand thème ; passages et versets d'un thème.
const nbThemes = (c, g) => Object.values(c.themes || {}).filter((t) => t.grand === g).length;
// Passages qui contiennent au moins un verset du thème, comme le résultat : les thèmes posés verset par verset comptent aussi.
export const nbPassages = (c, code) => new Set([...(c.refsTheme?.get(code) || [])].map((ref) => c.passageDe(...ref.split(':').map(Number)))).size;
const nbVersetsTheme = (c, code) => c.refsTheme?.get(code)?.size || 0;
export const ampouleGrand = (c, g) => (descGrand(c, g) ? ampoule(nomGrand(c, g), `<p>${echapper(descGrand(c, g))}</p><p>${nbr(nbThemes(c, g), 'thème')}.</p>`) : '');
export const ampouleTheme = (c, code) => (descTheme(c, code) ? ampoule(c.themes[code]?.nom || code, `<p>${echapper(descTheme(c, code))}</p><p>${nbr(nbPassages(c, code), 'passage')} · ${nbr(nbVersetsTheme(c, code), 'verset')}.</p>`) : '');
// Plusieurs thèmes sur une seule ligne (passage, ligne sous un verset) : chacun avec sa description ; '' si aucun n'en a.
export function ampouleThemes(c, codes, titre = 'Les thèmes') {
  if (!codes.some((k) => descTheme(c, k))) return '';
  return ampoule(titre, codes.map((k, i) => `<p><b>${htmlNom(c.themes[k]?.nom || k)}</b>${i === 0 && codes.length > 1 ? ' <span class="discret">(thème principal)</span>' : ''}${descTheme(c, k) ? ` : ${echapper(descTheme(c, k))}` : ''}</p>`).join(''));
}
export const ampoulePassage = (c, p) => ampouleThemes(c, p.themes, `Passage ${p.s}.${p.de}${p.a > p.de ? `-${p.a}` : ''}`);
// Une sourate : nombre de versets et de passages, trois thèmes dominants, état de lecture (tout est calculé).
export function ampouleSourate(c, s) {
  const liste = c.parSourate.get(Number(s)); if (!liste) return '';
  const total = liste[liste.length - 1].a; const dom = themesDeSourate(c, s).slice(0, 3);
  return ampoule(`Sourate ${s}`, `<p>${nbr(total, 'verset')} en ${nbr(liste.length, 'passage')}.</p>${dom.length ? `<p>Thèmes dominants : ${dom.map((x) => htmlNom(c.themes[x.code]?.nom || x.code)).join(' · ')}.</p>` : ''}<p>Lecture du découpage : ${echapper(ETATS_RELU[c.relu?.[s]] || 'état inconnu')}.</p>`);
}
export const nomSourate = (s) => NOMS_SOURATES[s - 1]?.[1] || '';
