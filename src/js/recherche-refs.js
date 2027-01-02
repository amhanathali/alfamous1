// Atelier d'interprétation : de la saisie d'une recherche (celle du champ principal, gardée dans l'historique) aux versets qu'elle donne,
// sans ouvrir la page des résultats. Sert à créer un projet depuis l'Atelier (projets-fenetres.js). Les règles de la recherche sont celles
// du champ principal (recherche.js) : mêmes versets que la page des résultats, dans le Coran (pas dans les interprétations).
import * as D from './donnees.js';
import { analyserRequete, chercherMots, chercherLatin, chercherRacines, chercherMixte } from './recherche.js';
import { lireSerie, resoudreSerie } from './references.js';
import { analyserCroisee } from './recherche-croisee-outils.js';
import { resoudreCroisee, versetsPermis } from './recherche-croisee.js';
import { genreDeRequete, titreDeRequete, empreinteDeRequete, questionDeDepart } from './projets-depart-outils.js';

const lirePref = (cle) => { try { return localStorage.getItem(cle) === '1'; } catch { return false; } };
const memoire = new Map(); // « requête|options » -> résultat (la fenêtre rouvre vite)
let connues = null;
export async function racinesConnues() { return connues || (connues = new Set(Object.keys(await D.racines()))); }
// Les racines, sans attente (null tant qu'elles ne sont pas lues) : pour les calculs synchrones des listes.
export const racinesDejaLues = () => connues;

// Les versets d'une page du Coran (Warsh) : [{ s, v }].
export async function versetsDePage(p) {
  const concernees = (await D.sourates()).filter((x) => x.pageDebut <= p && x.pageFin >= p).map((x) => x.n);
  const textes = await Promise.all(concernees.map(D.texte));
  return textes.flatMap((t) => t.versets.filter((x) => x.page === p).map((x) => ({ s: t.sourate, v: x.v })));
}

// Les versets que permettent des références : { refs: Set('s:v'), libelle } ou { erreur } (recherche-croisee.js).
export async function versetsDesReferences(references) { return versetsPermis(references, await D.sourates(), versetsDePage); }

// Rend { q, genre, titre, refs ('s:v'), recherche, origine, empreinte, question } ou { erreur }.
// « 36 جرم » : les références sont croisées avec le reste (lot 2 bis) ; sans référence ou sans reste, rien ne change.
export async function resoudreRequete(q, options = {}) {
  const motEntier = options.motEntier ?? lirePref('motEntier');
  const c = analyserCroisee(q, await racinesConnues(), { motsSeulement: motEntier });
  if (!c) return resoudreSimple(q, options);
  return resoudreCroisee(c, q, options, { simple: resoudreSimple, references: versetsDesReferences, racines: await racinesConnues() });
}
async function resoudreSimple(q, options = {}) {
  const motEntier = options.motEntier ?? lirePref('motEntier'); const contigus = options.contigus ?? lirePref('contigus');
  const cle = `${q}|${motEntier}|${contigus}`;
  if (memoire.has(cle)) return memoire.get(cle);
  const R = await racinesConnues();
  const analyse = analyserRequete(q, R, { motsSeulement: motEntier });
  let items = [];
  if (analyse.type === 'versets' || analyse.type === 'serie' || analyse.type === 'sourate') {
    const sourates = await D.sourates();
    if (analyse.type === 'serie') items = resoudreSerie(lireSerie(q) || [], sourates).versets;
    else {
      const info = sourates.find((x) => x.n === analyse.sourate);
      const de = analyse.type === 'sourate' ? 1 : analyse.de; const a = Math.min(analyse.type === 'sourate' ? Infinity : analyse.a, info?.versets || 0);
      for (let v = de; info && v <= a; v++) items.push({ s: info.n, v });
    }
  } else if (analyse.type === 'racines') {
    const inconnues = analyse.termes.filter((r) => !R.has(r.normalize('NFC').replace(/[\u064B-\u065F\u0670\u0640]/g, '')));
    if (inconnues.length) return fin(cle, { erreur: `${inconnues.join(', ')} : racine inconnue.` });
    items = chercherRacines(await D.toutLeTexte(), analyse.termes.map((t) => t.normalize('NFC').replace(/[\u064B-\u065F\u0670\u0640]/g, '')), { contigus });
  } else if (analyse.type === 'mixte') {    items = chercherMixte(await D.toutLeTexte(), analyse.termes, analyse.parRacine, { contigus });  } else if (analyse.type === 'mots') {
    const texte = await D.toutLeTexte();
    items = analyse.langue === 'ar' ? chercherMots(texte, analyse.termes, 'ar', { motEntier, contigus }) : chercherLatin(texte, analyse.termes, { motEntier, contigus });
  } else {
    return fin(cle, { erreur: analyse.type === 'page' ? 'Une page entière ne peut pas servir de départ : cherche un verset, une sourate, une racine ou un mot.' : 'Je ne comprends pas cette recherche.' });
  }
  if (!items.length) return fin(cle, { erreur: 'Aucun verset ne correspond à cette recherche.' });
  const titre = titreDeRequete(q, R);
  return fin(cle, {
    q, genre: genreDeRequete(q, R).genre, titre, refs: items.map((x) => `${x.s}:${x.v}`),
    recherche: { type: 'texte', q: q.slice(0, 200), titre: titre.slice(0, 200) },
    origine: `#/q/${encodeURIComponent(q)}`.slice(0, 120), // la même clé que la page des résultats (selection.js : origineCourante)
    empreinte: empreinteDeRequete(q, R), question: questionDeDepart(q, R),
  });
}
const fin = (cle, r) => { memoire.set(cle, r); return r; };
