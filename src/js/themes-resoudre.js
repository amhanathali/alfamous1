// Carte des thèmes : les versets d'un texte écrit dans le champ. Le croisement « références + mots ou racines » est celui de la
// recherche principale (resoudreRequete, lot 2 bis) : « 36 جرم » donne les versets de la sourate 36 qui contiennent جرم.
// Ici : seulement plusieurs références sans reste (« 2.87 5.46 », « p 50 p 51 »), que la carte réunit en une série.
import { resoudreRequete as resoudreLue, versetsDesReferences } from './recherche-refs.js';
import { separerReferences } from './recherche-croisee-outils.js';
import { trierReferences } from './selection-outils.js';

export async function resoudreTexte(q, resoudreRequete = resoudreLue, references = versetsDesReferences) {
  const { references: refs, reste } = separerReferences(q);
  if (refs.length < 2 || reste) return resoudreRequete(q);
  const d = await references(refs);
  if (d.erreur) return { erreur: d.erreur };
  return { q, genre: 'serie', titre: q, refs: trierReferences([...d.refs]), recherche: null, origine: `themes:references:${q}`.slice(0, 120) };
}
