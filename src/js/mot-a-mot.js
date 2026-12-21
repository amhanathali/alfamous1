// Aide mot à mot de la page d'un verset (lot J, étape 2 ; correction C1 et réponse 2 de l'auteur, 14 déc. 2026).
// Libellé (attribution corrigée par l'auteur le 15 déc. 2026) : « Aide mot à mot — établie par Amghar Azemni » ; le reste dans l'ampoule.
// 16 déc. 2026 : section pliable (fermée par défaut) ; chaque mot occupe sa propre ligne. Les gloses viennent des données du
// dépôt (donnees/mots : [translittération, racine, mot arabe, glose]) ; rien n'est inventé : un verset sans mot à mot
// complet n'en montre pas. Chaque mot se touche : sa fiche (racine, amis, statistiques ; app.js, ouvrirFiche).
import { echapper } from './commentaires-format.js';
import { ampouleTitre } from './aides-outils.js';
import { boutonMot, barreMots, mentionMots } from './mots-audio.js';

export const LIBELLE_MOT_A_MOT = 'Aide mot à mot — établie par Amghar Azemni';
export const AIDE_MOT_A_MOT = '<p>Ce mot à mot vient des données d\'Alfamous (<code>donnees/mots</code>), établi par Amghar Azemni.</p><p>C\'est déjà une interprétation : une première lecture pour travailler, pas le sens du verset.</p><p>Touche un mot : sa racine, ses amis, ses statistiques.</p>';

// mots : [[tr, racine, ar, glose], …] ; nbMots : nombre de mots du texte arabe (le mot à mot doit les couvrir tous).
export function motAMotHtml(s, v, mots, nbMots) {
  if (!Array.isArray(mots) || !mots.length || mots.length !== nbMots) return '';
  return `<details class="sec sec-mam" data-sec="mam"><summary class="sec-titre mam-titre">🛠️ <b>${LIBELLE_MOT_A_MOT}</b>${ampouleTitre('Aide mot à mot', AIDE_MOT_A_MOT)}</summary>
    ${barreMots(s, v)}
    <div class="mam-mots" dir="rtl">${mots.map(([tr, racine, ar, glose], i) => `<div class="mam-ligne"><button type="button" class="mam-mot mot" data-ref="${s}:${v}:${i}" title="Fiche du mot">
      <span class="ar" lang="ar">${echapper(ar)}</span><i dir="ltr">${echapper(tr)}</i><small dir="auto">${echapper(glose || '—')}</small><span class="mam-racine ar" lang="ar">${echapper(racine || '')}</span></button>${boutonMot(s, v, i)}</div>`).join('')}</div>${mentionMots(s, v)}</details>`;
}
