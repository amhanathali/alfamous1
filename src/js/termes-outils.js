// Commandes du menu des termes (selection-voix.js) : fonction pure, testée.
import { analyserTerme, SYLLABE_MAX } from './banque-voix-outils.js';
import { latinVersArabe } from './translitteration.js';

// Recherche en arabe d'un terme latin : sans ses voyelles (les brèves ne s'écrivent pas en arabe ; la recherche ignore
// ا و ي non tapés) : « kitab » → كتب, qui trouve كِتَاب.
export const versArabeRecherche = (texte) => latinVersArabe(String(texte).replace(/[aeiouyàâäéèêëîïôöùûü]/giu, ''));

// Sélection la plus longue qui ouvre le menu des termes (demande de l'auteur, 6 déc. 2026).
export const SELECTION_MAX = 500;

// Expression tronquée pour un libellé : 12 caractères, puis « … ».
const court = (t, n = 12) => { const c = [...String(t)]; return c.length > n ? `${c.slice(0, n).join('')}…` : String(t); };

// texte : la sélection ; ref : « s:v:i » quand la sélection est un mot d'un verset ; racine : la racine du mot, si connue
// (sinon « Racine », complétée par le menu dès qu'elle est lue). Renvoie [{ act, libelle }].
// Ordre (16 déc. 2026) : Copier (le plus utilisé), loupe + expression, loupe + racine, Écouter, Fiche de le mot ;
// viennent ensuite, quand ils s'appliquent, En arabe, Fiche du son et Enregistrer (membres).
// Fonction pure (testée) : ce que le menu propose.
export function commandesTerme(texte, { ref = null, membre = false, racine = null } = {}) {
  const a = analyserTerme(texte);
  if (!a.nature) return [];
  // Long passage (6 déc. 2026) : jusqu'à SELECTION_MAX caractères, le menu reste avec Copier, Rechercher et Écouter
  // (l'enregistrement est limité à SYLLABE_MAX ; fiches, racine et son visent un terme court) ; au-delà, pas de menu.
  const long = [...a.terme].length;
  if (long > SELECTION_MAX) return [];
  const copier = { act: 'copier', libelle: 'Copier', icone: 'copier' };
  if (long > SYLLABE_MAX) return [copier, { act: 'chercher', libelle: `🔍 ${court(texte)}` }, { act: 'ecouter', libelle: '🔊 Écouter' }];
  const arabe = a.langue === 'ar';
  const c = [copier];
  if (a.nature !== 'syllabe' || !arabe) c.push({ act: 'chercher', libelle: `🔍 ${court(texte)}` });
  if (ref) c.push({ act: 'racine', libelle: `🔍 ${racine || 'Racine'}` });
  c.push({ act: 'ecouter', libelle: '🔊 Écouter' });
  if (ref) c.push({ act: 'fiche', libelle: `📄 Fiche de ${court(texte)}` });
  if (!arabe && a.langue !== 'kab') c.push({ act: 'chercher-ar', libelle: `🔍 En arabe : ${versArabeRecherche(a.terme)}` });
  if (a.nature === 'syllabe' && arabe && a.son) c.push({ act: 'son', libelle: '🎵 Fiche du son' });
  if (membre) c.push({ act: 'enregistrer', libelle: '🎙 Enregistrer' });
  return c;
}

