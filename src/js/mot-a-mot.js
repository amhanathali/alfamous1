// Aide mot à mot de la page d'un verset (lot J, étape 2 ; correction C1 et réponse 2 de l'auteur, 14 déc. 2026).
// Libellé (demande de l'auteur, 21 déc. 2026) : « Interprétation mot à mot », suivi pour les membres de la source de la
// voix (Quran Foundation) ; l'auteur du mot à mot, Amghar Azemni, est nommé dans l'ampoule.
// 16 déc. 2026 : section pliable (fermée par défaut) ; chaque mot occupe sa propre ligne. Les gloses viennent des données du
// dépôt (donnees/mots : [translittération, racine, mot arabe, glose]) ; rien n'est inventé : un verset sans mot à mot
// complet n'en montre pas. Chaque mot se touche : sa fiche (racine, amis, statistiques ; app.js, ouvrirFiche).
import { echapper } from './commentaires-format.js';
import { ampouleTitre } from './aides-outils.js';
import { boutonMot, barreMots } from './mots-audio.js';
import { MOTS_AUDIO_ACTIF } from './mots-audio-outils.js';

export const LIBELLE_MOT_A_MOT = 'Interprétation mot à mot';
export const AIDE_MOT_A_MOT = '<p><b>Interprétation établie par Amghar Azemni</b>, et non une traduction : une première lecture pour travailler, pas le sens du verset.</p><p>Elle vient des données d\'Alfamous (<code>donnees/mots</code>).</p><p>Voix des mots, pour les membres : <a href="https://quran.foundation/">Quran Foundation</a>.</p><p>Touche un mot : sa racine, ses amis, ses statistiques.</p>';

// mots : [[tr, racine, ar, glose], …] ; nbMots : nombre de mots du texte arabe (le mot à mot doit les couvrir tous).
export function motAMotHtml(s, v, mots, nbMots) {
  if (!Array.isArray(mots) || !mots.length || mots.length !== nbMots) return '';
  return `<details class="sec sec-mam" data-sec="mam"><summary class="sec-titre mam-titre">🛠️ <b>${LIBELLE_MOT_A_MOT}</b>${MOTS_AUDIO_ACTIF ? '<span class="mam-source">· voix : Quran Foundation</span>' : ''}${ampouleTitre(LIBELLE_MOT_A_MOT, AIDE_MOT_A_MOT)}</summary>
    ${barreMots()}
    <div class="mam-mots" dir="rtl">${mots.map(([tr, racine, ar, glose], i) => `<div class="mam-ligne"><button type="button" class="mam-mot mot" data-ref="${s}:${v}:${i}" title="Fiche du mot">
      <span class="ar" lang="ar">${echapper(ar)}</span><i dir="ltr">${echapper(tr)}</i><small dir="auto">${echapper(glose || '—')}</small><span class="mam-racine ar" lang="ar">${echapper(racine || '')}</span></button>${boutonMot(i)}</div>`).join('')}</div></details>`;
}
