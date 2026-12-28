// Carte des thèmes : les versets d'un texte écrit dans le champ. Les références (verset, plage, sourate) sont séparées du reste
// (mots, racines) ; chaque partie est résolue à part, plusieurs références s'additionnent, puis on garde les versets communs avec le
// reste : « 36 جرم » donne les versets de la sourate 36 qui contiennent جرم (28 déc. 2026). analyserRequete ne change pas.
import { resoudreRequete as resoudreLue } from './recherche-refs.js';
import { separerReferences } from './themes-index.js';
import { trierReferences } from './selection-outils.js';

export async function resoudreTexte(q, resoudreRequete = resoudreLue) {
  const { references, reste } = separerReferences(q);
  if (!references.length || (references.length === 1 && !reste)) return resoudreRequete(q); // une seule partie : comme avant
  const parts = await Promise.all(references.map((r) => resoudreRequete(r)));
  const faute = parts.find((p) => p.erreur);
  if (faute) return { erreur: faute.erreur };
  const dans = new Set(parts.flatMap((p) => p.refs));
  if (!reste) return { q, genre: 'serie', titre: q, refs: trierReferences([...dans]), recherche: null, origine: `themes:references:${q}`.slice(0, 120) };
  const r = await resoudreRequete(reste);
  if (r.erreur) return r;
  const refs = r.refs.filter((x) => dans.has(x));
  if (!refs.length) return { erreur: `Aucun verset de ${references.join(' + ')} ne contient ${reste}.` };
  return { q, genre: 'croisement', titre: `${reste} dans ${references.join(' + ')}`, refs, recherche: null, origine: `themes:croisement:${q}`.slice(0, 120) };
}
