// Carte des thèmes : le seul endroit où s'écrit un nom de thème ou de grand thème (noms doublés en arabe, 30 déc. 2026 :
// « Ṣalāt (صلاة) »). Calculs purs, testés par tests/themes-noms.test.mjs. Ce qui est enregistré ou relu par le code
// (Firestore, adresses, titre d'une recherche, export, dossier de l'Atelier) garde le nom brut.
//   htmlNom(nom)   : dans le HTML. Un SEUL <span> : .puce-theme et .btn sont en flex, un <bdi> posé dedans ferait une colonne à part.
//   htmlLibelle(t) : la même chose pour un libellé qui contient un nom (« Enlever « … » »), tout le texte dans le span.
//   texteNom(nom)  : attribut, <option>, ampouleTitre, aria-label : aucune balise.
//   sansArabe(nom) : pour la recherche, sans les parenthèses qui contiennent de l'arabe.
import { echapper } from './commentaires-format.js';
import { bdiArabe, isolerArabe } from './arabe-isole.js';

const ENTRE_PARENTHESES = /\s*\([^()]*[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF][^()]*\)/g;
export const sansArabe = (nom) => String(nom ?? '').replace(ENTRE_PARENTHESES, '').replace(/\s{2,}/g, ' ').trim();
// Les formes sous lesquelles un nom se cherche : entier, puis sans l'arabe (une seule s'il n'y en a pas).
export const formesNom = (nom) => [...new Set([String(nom ?? ''), sansArabe(nom)])].filter(Boolean);
export const htmlLibelle = (texte) => `<span class="nom-theme">${bdiArabe(echapper(texte))}</span>`;
export const htmlNom = htmlLibelle;
export const texteNom = (nom) => isolerArabe(nom);
