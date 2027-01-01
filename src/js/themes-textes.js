// Carte des thèmes : textes et petites phrases de la page (purs, testés par tests/themes-page.test.mjs).
import { ETATS_RELU } from './themes-corriger-outils.js';
import { echapper } from './commentaires-format.js';
import { pucesEnLigne } from './themes-puces.js';

export const MENTION = 'Découpage proposé, à corriger. Un thème range les versets ; il ne prouve pas le sens d’un mot.';

export const AIDE_PAGE = `<p><b>${MENTION}</b></p>
  <p>Par exemple, écris dans le champ : <code>11:89</code>, <code>36</code>, <code lang="ar">جرم</code> ou <code lang="ar">سلم</code>.</p>
  <p>La carte range les 6 236 versets en passages, et chaque passage en un à trois thèmes. C’est un <b>avis signé</b>, proposé puis corrigé par l’auteur : il aide à retrouver des versets voisins, jamais à prouver le sens d’un mot (le sens se déduit des emplois du mot dans le Coran).</p>
  <p>La flèche du champ lance la recherche : un thème ou un grand thème, seul ou croisé avec un verset, une sourate, une racine ou un mot, donne la liste simple des passages qui conviennent, dans l’ordre du Coran. Une partie de nom (« jour ») montre au-dessus les thèmes qui la contiennent. Sous le champ, <b>Rechercher par thèmes</b> ouvre la liste de tous les thèmes, rangés sous leur grand thème (dans l’ordre de la table, puis par ordre alphabétique) : écris dans son filtre pour la réduire (un nom de grand thème montre tout son groupe), touche un thème pour l’ajouter comme étiquette au champ et lancer la recherche (les étiquettes se cumulent : deux thèmes donnent les passages où ils se rencontrent), × ou Échap la ferment ; puis deux boutons : <b>la carte</b> (la table des matières à déplier : grand thème, thème, passages, versets) et <b>la balance</b> (comparer deux racines ou deux mots écrits dans le champ). La carte est ouverte à tous ; seul l’auteur la corrige.</p>
  <p>Les thèmes s’affichent en puces : contour pour un thème, pleine et en gras pour un grand thème, contour épais pour le thème principal d’un passage. Toucher une puce ouvre ce thème.</p>
  <p>Les versets trouvés se choisissent, se copient et se gardent dans un projet, comme partout dans Alfamous.</p>`;
export const AIDE_RECHERCHE = '<p>Écris un verset (<code>11:89</code>), une sourate (<code>36</code>), une racine ou un mot en arabe, ou choisis un thème dans la liste : il devient une étiquette que tu retires d’un toucher (sur un thème d’un seul mot, toucher l’étiquette le change en mot, et inversement). Un verset, une sourate, une racine ou un mot : tu vois ses thèmes. Un thème (ou un grand thème), seul ou avec d’autres critères : la liste simple de ses passages, avec seulement les versets qui conviennent ; un résultat vide est normal, enlève un critère. Toucher une ligne de la liste remplit le champ sans rien lancer. La loupe <b>…</b> mène à la recherche principale, qui ne connaît pas les thèmes.</p>';
export const AIDE_FOIS = '<p>« Plus souvent qu’au hasard » compare : si les versets de ta recherche étaient tirés au hasard dans le Coran, combien en tomberait-il dans ce thème ? Un thème très présent partout (comme « Le jour, le rassemblement ») apparaît beaucoup sans rien dire de particulier ; c’est l’écart avec le hasard qui compte.</p>';
export const AIDE_CROISER = '<p>Choisis deux critères au moins : deux thèmes, ou un thème et une racine (ou un mot). Tu obtiens les versets où ils se rencontrent. Un résultat vide est normal : essaie d’enlever un critère.</p>';
export const AIDE_RESULTAT = '<p>Les passages du thème, dans l’ordre du Coran, sous leur sourate. Chaque ligne donne la référence du passage et son nombre de versets, puis ses <b>autres thèmes</b> en puces (jamais celui que tu cherches). Une puce à contour est un thème, une puce pleine et en gras est un grand thème, un contour épais marque le thème principal du passage ; toucher une puce ouvre ce thème. Touche la ligne : ses versets s’ouvrent en arabe ; touche la référence d’un verset : la recherche principale s’ouvre sur lui. Avec un croisement, seuls les versets qui conviennent sont comptés et montrés. « Ouvrir les versets dans la recherche » les envoie tous d’un coup ; la barre du dessus les choisit, les copie et les garde dans un projet.</p>';
export const AIDE_COMPARER = '<p>Les deux racines ou les deux mots écrits dans le champ : les thèmes qu’ils ont en commun, puis ceux qui sont propres à chacun. Les nombres sont des versets.</p>';
export const AIDE_VUES = '<p><b>La carte</b> montre tous les thèmes sous forme de table des matières, toute repliée ; ce que tu as écrit dans le champ reste là. <b>La balance</b> compare les deux racines ou les deux mots écrits dans le champ (par exemple <code>سلم صلاة</code>) : les thèmes qu’ils ont en commun, puis ceux qui sont propres à chacun. La flèche du champ lance la recherche.</p>';
export const MESSAGE_COMPARER = 'Pour comparer, écris deux racines ou deux mots dans le champ.';
export const RENVOI_BOUTONS = 'Touche la carte pour parcourir les thèmes, ou la balance pour comparer deux mots.';
export const AIDE_ADMIN = '<p>Réservé aux admins. Chaque correction demande une raison courte, montre l’avant et l’après, puis s’écrit avec sa ligne du journal. « Annuler » remet la carte comme elle était, tant que rien d’autre n’a touché ces passages.</p>';

// Un thème par rapport au hasard : 1 = ni plus ni moins que dans tout le Coran.
export function phraseFois(fois) {
  const x = fois.toLocaleString('fr-CA', { maximumFractionDigits: 1 });
  if (fois >= 1.5) return `plus souvent qu’au hasard (×${x})`;
  if (fois <= 0.67) return `moins souvent qu’au hasard (×${x})`;
  return 'à peu près autant qu’au hasard';
}
export const texteRelu = (etat) => ETATS_RELU[etat] || 'état de lecture inconnu';
export const pluriel = (n, un, plusieurs = `${un}s`) => `${n.toLocaleString('fr-CA')} ${n > 1 ? plusieurs : un}`;
// Sous l'aperçu d'un import : sourates validées ignorées, et cadre à cocher pour celles que l'import remplacerait (absent s'il n'y en a aucune).
export const htmlPlusImport = (nbIgnorees, aValider, acceptees) => (nbIgnorees ? `<p class="discret">${pluriel(nbIgnorees, 'sourate validée', 'sourates validées')} : état de lecture inchangé.</p>` : '')
  + (aValider.length ? `<fieldset><legend>Sourates validées par l’auteur</legend>${aValider.map((s) => `<label class="themes-choix"><input type="checkbox" data-th-ok="${s}"${acceptees.has(s) ? ' checked' : ''}> Remplacer la sourate ${s}</label>`).join('')}</fieldset>` : '');
// H : la ligne « Thème : … » sous un verset (thème principal, autres thèmes du passage, thèmes propres) ; '' si le verset n'a pas de passage.
export function ligneThemeVerset(c, ref) {
  const [s, v] = String(ref).split(':').map(Number);
  const codes = c.themesDe(s, v) || [];
  if (!codes.length) return '';
  // Chaque thème est une puce-lien (la première, le principal du passage, à contour épais), puis un lien vers le verset dans la carte.
  return `<span class="discret">${codes.length > 1 ? 'Thèmes' : 'Thème'} :</span> ${pucesEnLigne(c, codes, { principal: codes[0] })} <a class="verset-theme-carte" href="${adresseVerset(s, v)}" title="Ouvrir la carte des thèmes à ce verset">Voir dans la carte</a>`;
}
export const nomPassage = (p) => `${p.s}:${p.de}${p.a > p.de ? `-${p.a}` : ''}`;
export const adresseVerset = (s, v) => `#/themes?q=${s}:${v}`;
