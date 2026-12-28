// Recherche croisée (lot 2 bis) : de la saisie « références + mots ou racines » aux versets communs, pour l'Atelier et la carte.
// Les dépendances (lecture des données) sont passées en paramètre : le calcul se teste sans navigateur.
import { libelleReferences } from './recherche-croisee-outils.js';
import { analyserRequete } from './recherche.js';
import { genreDeRequete, titreDeRequete, empreinteDeRequete, questionDeDepart } from './projets-depart-outils.js';

// Les versets que permettent des références (verset, plage, sourate, page) : { refs: Set('s:v'), libelle } ou { erreur }.
// Une référence impossible (sourate 300, verset 2.999) est dite, jamais ignorée en silence.
// sourates : [{ n, versets }] ; versetsDePage(p) : [{ s, v }].
export async function versetsPermis(references, sourates, versetsDePage) {
  const refs = new Set();
  for (const ref of references) {
    const a = analyserRequete(ref);
    if (a.type === 'page') {
      if (a.page < 1 || a.page > 604) return { erreur: `La page ${a.page} n'existe pas (les pages vont de 1 à 604).` };
      (await versetsDePage(a.page)).forEach((x) => refs.add(`${x.s}:${x.v}`));
    } else if (a.type === 'sourate' || a.type === 'versets') {
      const info = sourates.find((x) => x.n === a.sourate);
      if (!info) return { erreur: `La sourate ${a.sourate} n'existe pas (de 1 à 114).` };
      const de = a.type === 'sourate' ? 1 : a.de; const fin = a.type === 'sourate' ? info.versets : a.a;
      if (de < 1 || fin < de || fin > info.versets) return { erreur: `${ref} : la sourate ${a.sourate} compte ${info.versets} versets.` };
      for (let v = de; v <= fin; v++) refs.add(`${a.sourate}:${v}`);
    } else return { erreur: `Je ne comprends pas la référence ${ref}.` };
  }
  return { refs, libelle: libelleReferences(references) };
}

// c : résultat d'analyserCroisee. deps : { simple(reste, options), references(refs) → { refs:Set, libelle } | { erreur }, racines }.
export async function resoudreCroisee(c, q, options, { simple, references, racines }) {
  const d = await references(c.references);
  if (d.erreur) return { erreur: d.erreur };
  const r = await simple(c.reste, options);
  if (r.erreur) return r;
  const refs = r.refs.filter((x) => d.refs.has(x));
  if (!refs.length) return { erreur: `Aucun verset ne contient ${c.reste} dans ${libelleReferences(c.references)}.` };
  const titre = titreDeRequete(q, racines);
  return {
    q, genre: genreDeRequete(q, racines).genre, titre, refs,
    recherche: { type: 'texte', q: q.slice(0, 200), titre: titre.slice(0, 200) },
    origine: `#/q/${encodeURIComponent(q)}`.slice(0, 120),
    empreinte: empreinteDeRequete(q, racines), question: questionDeDepart(q, racines),
  };
}
