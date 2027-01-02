// Atelier d'interprétation : un projet part d'une recherche (27 déc. 2026). Calculs purs, testés sans navigateur :
// tests/projets-depart.test.mjs. Ce module comprend une recherche (celle du champ principal ou d'une page de résultats) :
// son genre (un verset, des versets, une sourate, une racine, des racines, un mot, une expression), son titre lisible,
// son empreinte (deux écritures de la même recherche ont la même : « 68.35 » = « 68:35 », voyelles ignorées),
// la question et la tâche de l'IA qu'on en tire, et les projets qui la contiennent.
import { analyserRequete } from './recherche.js';
import { analyserCroisee, libelleReferences, empreinteReferences } from './recherche-croisee-outils.js';
import { LIMITES, TEXTE_CHOISIR_TACHE, versetsMax, racinesDuProjet } from './projets-outils.js';

// La shadda (U+0651) et la hamza suscrite (U+0654) restent : « إن » et « إنّ » sont deux recherches différentes.
const sansVoyelles = (s) => String(s ?? '').normalize('NFC').replace(/[\u064B-\u0650\u0652\u0653\u0655-\u065F\u0670\u0640]/g, '');
const pt = (ref) => String(ref).replace(':', '.');
const unique = (l) => [...new Set(l)];

// ---------- Le genre d'une recherche ----------
// racinesConnues : l'ensemble des racines du Coran (sans lui, un mot arabe sans « r: » est lu comme un mot).
// Rend { genre, ... } : verset (ref), versets (refs), sourate (sourate), page (page), racine (racine), racines (termes),
// mot (termes), expression (termes), vide.
export function genreDeRequete(q, racinesConnues = null) {
  const c = analyserCroisee(q, racinesConnues); // « 36 جرم » : le reste dans des références (lot 2 bis)
  if (c) return { genre: 'croisement', references: c.references, reste: c.reste };
  const r = analyserRequete(q, racinesConnues);
  if (r.type === 'versets') return r.de === r.a ? { genre: 'verset', ref: `${r.sourate}:${r.de}` } : { genre: 'versets', refs: [`${r.sourate}:${r.de}-${r.a}`] };
  if (r.type === 'serie') {
    const refs = r.refs.map((x) => (x.de === x.a ? `${x.s}:${x.de}` : `${x.s}:${x.de}-${x.a}`));
    return refs.length === 1 && !refs[0].includes('-') ? { genre: 'verset', ref: refs[0] } : { genre: 'versets', refs };
  }
  if (r.type === 'sourate') return { genre: 'sourate', sourate: r.sourate };
  if (r.type === 'page') return { genre: 'page', page: r.page };
  if (r.type === 'racines') { const termes = r.termes.map(sansVoyelles); return termes.length === 1 ? { genre: 'racine', racine: termes[0], termes } : { genre: 'racines', termes }; }
  if (r.type === 'mots' || r.type === 'mixte') return r.termes.length === 1 ? { genre: 'mot', termes: r.termes } : { genre: 'expression', termes: r.termes };
  return { genre: 'vide' };
}

// ---------- Le titre lisible ----------
const liste = (l) => (l.length <= 1 ? l.join('') : `${l.slice(0, -1).join(', ')} et ${l[l.length - 1]}`);
export function titreDeRequete(q, racinesConnues = null) {
  const g = genreDeRequete(q, racinesConnues);
  let t;
  if (g.genre === 'verset') t = `Verset ${pt(g.ref)}`;
  else if (g.genre === 'versets') t = `Versets ${g.refs.slice(0, 2).map(pt).join(', ')}${g.refs.length > 2 ? '…' : ''}`;
  else if (g.genre === 'sourate') t = `Sourate ${g.sourate}`;
  else if (g.genre === 'page') t = `Page ${g.page}`;
  else if (g.genre === 'racine') t = `Racine ${g.racine}`;
  else if (g.genre === 'racines') t = `Racines ${liste(g.termes)}`;
  else if (g.genre === 'mot') t = `Mot « ${g.termes[0]} »`;
  else if (g.genre === 'expression') t = `Expression « ${g.termes.join(' ')} »`;
  else if (g.genre === 'croisement') t = `${titreDeRequete(g.reste, racinesConnues)} dans ${libelleReferences(g.references)}`;
  else t = String(q || '').trim() || 'Nouveau projet';
  return t.slice(0, LIMITES.titre);
}

// ---------- L'empreinte : la même recherche, écrite autrement ----------
export function empreinteDeRequete(q, racinesConnues = null) {
  const g = genreDeRequete(q, racinesConnues);
  if (g.genre === 'verset') return `v:${g.ref}`;
  if (g.genre === 'versets') return `v:${unique(g.refs).sort().join('+')}`;
  if (g.genre === 'sourate') return `s:${g.sourate}`;
  if (g.genre === 'page') return `p:${g.page}`;
  if (g.genre === 'racine' || g.genre === 'racines') return `r:${unique(g.termes).sort().join('+')}`;
  if (g.genre === 'mot' || g.genre === 'expression') return `m:${g.termes.map(sansVoyelles).sort().join('+')}`;
  if (g.genre === 'croisement') return `c:${empreinteDeRequete(g.reste, racinesConnues)}|${empreinteReferences(g.references)}`;
  return `q:${String(q || '').trim().toLowerCase()}`;
}
// Une recherche gardée dans un projet : texte -> comme sa saisie ; croisement -> son verset ou sa racine, avec ses mots ; liste -> son titre.
export function empreinteDeRecherche(r, racinesConnues = null) {
  if (!r) return '';
  if (r.type === 'texte') return empreinteDeRequete(r.q, racinesConnues);
  if (r.type === 'verset') return `x:v:${r.ref}:${(r.etat?.mots || []).map(sansVoyelles).sort().join('+')}`;
  if (r.type === 'racine') return `x:r:${sansVoyelles(r.racine)}:${(r.etat?.mots || []).map(sansVoyelles).sort().join('+')}`;
  return `l:${r.cle || r.titre || ''}`;
}

// ---------- Ce qu'on en tire : la question et la tâche de l'IA ----------
// Un verset -> l'interpréter ; une racine -> l'étudier (par croisement) ; un mot ou une expression -> étudier un mot ou une racine ;
// plusieurs versets, plusieurs racines, une sourate, une page -> rien n'est deviné, le membre choisit dans l'Atelier.
export function questionDeDepart(q, racinesConnues = null) {
  const g = genreDeRequete(q, racinesConnues);
  if (g.genre === 'verset') return { type: 'verset', texte: '', ref: g.ref };
  if (g.genre === 'racine') return { type: 'racine', texte: '', racine: g.racine };
  return { type: 'libre', texte: '' };
}
export const tacheDeGenre = (genre) => (genre === 'verset' ? 'verset' : genre === 'racine' ? 'etudier' : genre === 'mot' || genre === 'expression' ? 'etudier-mot' : 'choisir');
// Le genre de la recherche d'un projet (la première, dite « de départ »).
export function genreDeRecherche(r, racinesConnues = null) {
  if (!r) return { genre: 'vide' };
  if (r.type === 'texte') return genreDeRequete(r.q, racinesConnues);
  if (r.type === 'verset') return { genre: 'verset', ref: r.ref };
  if (r.type === 'racine') return { genre: 'racine', racine: r.racine };
  return { genre: 'liste' };
}
// La recherche de départ : la première du projet. En ajouter d'autres ne la change pas ; si on la retire, la suivante prend sa place.
export const rechercheDeDepart = (projet) => projet?.recherches?.[0] || null;

export const ETIQUETTES_TACHE = { verset: 'Interpréter un verset', etudier: 'Étudier une racine', 'etudier-mot': 'Étudier un mot ou une racine', ecrire: 'Écrire un article', contenu: 'Préparer un contenu' };
// Phrase de l'Atelier quand la tâche n'est pas devinée, adaptée au cas.
// « plusieurs racines » (TEXTE_CHOISIR_TACHE) ne se dit que s'il y en a vraiment plusieurs (nbRacines) ; un projet sans recherche (« + Nouveau projet ») a sa phrase.
export const PHRASE_PROJET_VIDE = 'Ce projet n’a pas encore de recherche : ajoutes-en une, ou choisis ce que ton IA doit faire.';
export function phraseChoisir(genre, nbRacines = null, nbRecherches = null) {
  if (genre === 'vide') return PHRASE_PROJET_VIDE;
  const cas = { versets: 'plusieurs versets', racines: 'plusieurs racines', sourate: 'une sourate', page: 'une page' }[genre];
  if (cas) return `Ce projet ${genre === 'sourate' || genre === 'page' ? 'part d\'' : 'réunit '}${cas} : choisis ce que ton IA doit faire.`;
  if (nbRacines > 1) return TEXTE_CHOISIR_TACHE;
  return nbRecherches !== null && nbRecherches < 2 ? 'Choisis ce que ton IA doit faire pour ce projet.' : 'Ce projet réunit plusieurs recherches : choisis ce que ton IA doit faire.';
}
// Ce que l'IA fera pour ce projet, dit au membre : « Ton IA fera : … ».
export function tacheAffichee(projet, racinesConnues = null) {
  if (projet.type === 'article') return { id: 'ecrire', libelle: ETIQUETTES_TACHE.ecrire };
  if (projet.type === 'contenu') return { id: 'contenu', libelle: ETIQUETTES_TACHE.contenu };
  // Un type Mot ou Verset choisi propose sa tâche (lot A) ; une racine visée reste « étudier une racine ».
  if (projet.type === 'verset') return { id: 'verset', libelle: ETIQUETTES_TACHE.verset };
  if (projet.type === 'mot' && !(projet.question?.type === 'racine' && projet.question.racine)) return { id: 'etudier-mot', libelle: ETIQUETTES_TACHE['etudier-mot'] };
  const q = projet.question;
  if (q?.type === 'verset' && q.ref) return { id: 'verset', libelle: ETIQUETTES_TACHE.verset };
  if (q?.type === 'racine' && q.racine) return { id: 'etudier', libelle: ETIQUETTES_TACHE.etudier };
  const g = genreDeRecherche(rechercheDeDepart(projet), racinesConnues);
  const id = g.genre === 'racine' ? 'etudier-mot' : tacheDeGenre(g.genre);
  return id === 'choisir' ? { id, libelle: 'à choisir dans l\'Atelier', genre: g.genre, nbRacines: racinesDuProjet(projet).length } : { id, libelle: ETIQUETTES_TACHE[id] };
}

// Sourate trop longue pour un seul dossier (environ 144 versets) : on prévient avant de créer le projet.
export const sourateTropLongue = (nbVersets) => nbVersets > versetsMax();

// Quand on retire la recherche de départ : la question suit la suivante, sauf si le membre l'avait choisie à la main
// (ancien projet : type, cible ou phrase qui ne viennent pas de la recherche).
export function questionApresRetrait(projet, retiree, suivante, racinesConnues = null) {
  const proposee = (r) => (r?.type === 'texte' ? questionDeDepart(r.q, racinesConnues) : r?.type === 'verset' ? { type: 'verset', texte: '', ref: r.ref } : r?.type === 'racine' ? { type: 'racine', texte: '', racine: r.racine } : { type: 'libre', texte: '' });
  const avant = proposee(retiree); const q = projet.question || {};
  const automatique = !q.texte && q.type === avant.type && (q.ref || '') === (avant.ref || '') && (q.racine || '') === (avant.racine || '');
  return automatique ? proposee(suivante) : projet.question;
}

// Le titre suit la recherche de départ tant qu'il est automatique (le même que celui de l'ancienne recherche de départ) ; un titre choisi par le membre reste.
export function titreApresRetrait(projet, retiree, suivante, racinesConnues = null) {
  if (!suivante || !retiree) return projet.titre;
  const automatique = projet.titre === titreDeDepart(retiree, racinesConnues, '');
  return automatique ? titreDeDepart(suivante, racinesConnues, projet.titre) : projet.titre;
}

// Un ancien projet jamais renommé porte « Recherche « <q> » » (titre d'avant le 27 déc. 2026) : rend le titre lisible, ou '' s'il n'y a rien à changer.
export function titreMigre(projet, racinesConnues = null) {
  const d = rechercheDeDepart(projet);
  if (!d || d.type !== 'texte' || projet.titre !== `Recherche « ${d.q} »`) return '';
  const t = titreDeDepart(d, racinesConnues, '');
  return t && t !== projet.titre ? t : '';
}

// ---------- Les projets qui contiennent une recherche ----------
// projets : [{ id, projet }]. Rend ceux dont une recherche a la même empreinte (la recherche de départ d'abord).
export function projetsContenant(projets, empreinte, racinesConnues = null) {
  return projets.filter(({ projet }) => projet.recherches.some((r) => empreinteDeRecherche(r, racinesConnues) === empreinte));
}
export const projetsDeDepart = (projets, empreinte, racinesConnues = null) => projets.filter(({ projet }) => empreinteDeRecherche(rechercheDeDepart(projet), racinesConnues) === empreinte);
export const motProjets = (n) => `Dans ${n} projet${n > 1 ? 's' : ''}`;

// La tâche d'un projet sans croisement choisi à la main : la recherche de départ décide.
//   une racine ou un mot -> « étudier un mot ou une racine » ; le reste (plusieurs versets, plusieurs racines, une sourate, une page) -> le membre choisit.
// Un ancien projet dont la première recherche est une simple liste garde la règle d'avant : une seule racine parmi ses recherches -> étudier.
export function tacheDeProjet(projet, racinesConnues = null) {
  const g = genreDeRecherche(rechercheDeDepart(projet), racinesConnues);
  if (projet.type === 'article') return { tache: 'ecrire', racine: '' };
  if (projet.type === 'contenu') return { tache: 'contenu', racine: '' };
  if (projet.type === 'verset') return { tache: 'verset', racine: '' };
  if (projet.type === 'mot') return { tache: 'etudier-mot', racine: g.genre === 'racine' ? g.racine : racinesDuProjet(projet).length === 1 ? racinesDuProjet(projet)[0] : '' };
  if (g.genre === 'racine') return { tache: 'etudier-mot', racine: g.racine };
  if (g.genre === 'mot' || g.genre === 'expression') return { tache: 'etudier-mot', racine: '' };
  if (g.genre === 'liste' || g.genre === 'vide') {
    const racines = racinesDuProjet(projet);
    if (racines.length === 1) return { tache: 'etudier-mot', racine: racines[0] };
  }
  return { tache: 'choisir', racine: '', genre: g.genre, nbRacines: racinesDuProjet(projet).length };
}

// La question d'un nouveau projet, d'après sa recherche de départ (jamais de phrase : elle n'existe plus à la création).
// refUnique : une liste de versets (page) qui n'en donne qu'un seul -> l'interpréter.
export function questionDeRecherche(r, racinesConnues = null, refUnique = '') {
  if (r?.type === 'texte') return questionDeDepart(r.q, racinesConnues);
  if (r?.type === 'verset') return { type: 'verset', texte: '', ref: r.ref };
  if (r?.type === 'racine') return { type: 'racine', texte: '', racine: r.racine };
  if (/^\d{1,3}:\d{1,3}$/.test(refUnique)) return { type: 'verset', texte: '', ref: refUnique };
  return { type: 'libre', texte: '' };
}
// Le titre d'un nouveau projet : une recherche de texte a un titre lisible ; un croisement garde le sien.
export const titreDeDepart = (r, racinesConnues = null, secours = 'Nouveau projet') => (r?.type === 'texte' ? titreDeRequete(r.q, racinesConnues) : (r?.titre || secours)).slice(0, LIMITES.titre);
