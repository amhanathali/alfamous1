// Atelier d'interprétation, dépôt version 4 pour une racine croisée (croiser les mots, lot E). Fonctions pures, sans réseau :
// tests/depot-croise.test.mjs. Le texte est construit par Alfamous ; l'IA ne compte rien (règle des consignes version 4).
//   - un INVENTAIRE compté par l'application, en tête ;
//   - des versets numérotés « #### [12/48] 2.208 », l'arabe seul (jamais la translittération : le texte reste court) ;
//   - « PREUVES DEMANDÉES » : trois numéros tirés au hasard (début, milieu, fin) ;
//   - une dernière ligne « FIN DU DOSSIER. Code : XXX-0000 », code tiré au hasard à chaque dossier : l'IA le recopie, et un
//     texte coupé au collage se voit tout de suite.
import { normaliserEtat } from './croiser-outils.js';
import { refEcran } from './references.js';
import { normaliserEtatVerset, phrasePaire, TRES_FREQUENT } from './croiser-verset-outils.js';
import { blocAllege, blocCommentaires } from './atelier-dossier-outils.js';

const nombre = (n) => Number(n).toLocaleString('fr-CA');
const mot = (n, s, p = `${s}s`) => `${nombre(n)} ${n > 1 ? p : s}`;
const une = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();
const LETTRES = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sans I ni O : jamais confondus avec 1 et 0

// Code de fin : trois lettres, un tiret, quatre chiffres. `alea` : () => nombre dans [0, 1[ (remplaçable par les tests).
export function genererCode(alea = Math.random) {
  const l = () => LETTRES[Math.floor(alea() * LETTRES.length)];
  const c = () => Math.floor(alea() * 10);
  return `${l()}${l()}${l()}-${c()}${c()}${c()}${c()}`;
}

// Numéros de preuve : un dans chaque tiers de la liste (début, milieu, fin) ; moins de trois versets : tous.
export function choisirPreuves(n, alea = Math.random) {
  if (n <= 0) return [];
  if (n <= 3) return Array.from({ length: n }, (_, i) => i + 1);
  const t = n / 3;
  return [0, 1, 2].map((i) => Math.floor(i * t) + 1 + Math.floor(alea() * (Math.floor((i + 1) * t) - Math.floor(i * t))));
}
// « versets n° 9, n° 25 et n° 45 » : un numéro seul pourrait se lire comme une référence (17/48 → 17.48 est un vrai verset).
export const phrasePreuves = (nums) => {
  const nos = nums.map((n) => `n° ${n}`);
  return nums.length ? `versets ${nos.length > 1 ? `${nos.slice(0, -1).join(', ')} et ${nos[nos.length - 1]}` : nos[0]}` : 'aucune (dépôt sans verset)';
};

// Dernier mot arabe d'un verset (sans voyelles) : ce que l'IA doit donner en preuve.
export const dernierMot = (ar) => String(ar ?? '').trim().split(/\s+/).filter(Boolean).pop() || '';

// État d'un lexique pour l'inventaire : « 2 sens publiés », « vide », « non lu ».
const etatLexique = (l) => (!l ? 'non demandé' : l.erreur ? `non lu (${une(l.erreur)})` : l.defs.length ? mot(l.defs.length, 'sens publié') : 'aucune entrée');

const ligneDef = (z) => `- ${z.auteurNom}, ${z.date} : ${une(z.texte)}`;

// d : { titre, date, racine, totalRacine, mots:[{mot, marque, communs, total}], voisins, versets:[{ref, ar, via[], voisins[{ref, ar, mot}]}],
//   nbCroisement (taille de la liste croisée), horsListe (choisis qui ne sont pas dans cette liste : non joints),
//   lexiques:[{racine, defs, erreur}], articles:[{titre, resume, adresse}] | null, mesCommentaires, code, preuves[] }
// Articles du dossier : ceux dont une des racines est la racine étudiée (texte entier, tant que ce texte tient dans LIMITE_ARTICLES
// caractères en tout, du plus récent au plus ancien) ; les autres (ils citent seulement un verset) ne sont que comptés.
export const LIMITE_ARTICLES = 40000;
export function repartirArticles(articles, racine, limite = LIMITE_ARTICLES) { // racine : une racine, ou la liste des mots décisifs
  const liste = Array.isArray(articles) ? articles : [];
  const etudient = []; let autres = 0; let total = 0; let coupes = 0;
  const norm = (r) => String(r).replace(/[\u064B-\u065F\u0670\u0640\s]/g, '');
  const cherchees = (Array.isArray(racine) ? racine : [racine]).map(norm);
  for (const a of liste) {
    if (!(a.racines || []).some((r) => cherchees.includes(norm(r)))) { autres++; continue; }
    const n = (a.texte || '').length;
    if (a.texte && total + n > limite) { etudient.push({ ...a, texte: '' }); coupes++; continue; }
    total += n; etudient.push(a);
  }
  return { etudient, autres, coupes, caracteres: total };
}

// Dépôt d'un VERSET (correction du 26 déc. 2026) : la limite porte sur le dossier entier, pas sur les articles seuls.
// Priorité : les articles qui citent le verset étudié, puis ceux qui étudient un des mots décisifs ; trois textes entiers au plus
// et dans le budget restant (limite − le reste du dossier) ; les autres : titre et adresse, « non exigés ».
export const MAX_ARTICLES_VERSET = 3;
export const RESERVE_CONSIGNES = 13000; // consignes ajoutées en haut du champ (règles communes + consigne du verset, 5.8), comptées dans les 40 000
export function repartirArticlesVerset(articles, mots, ref, budget, max = MAX_ARTICLES_VERSET) {
  const liste = Array.isArray(articles) ? articles : [];
  const norm = (r) => String(r).replace(/[\u064B-\u065F\u0670\u0640\s]/g, '');
  const cherchees = mots.map(norm);
  const cite = (a) => (a.versets || []).includes(ref);
  const etudie = (a) => (a.racines || []).some((r) => cherchees.includes(norm(r)));
  const concernes = liste.filter((a) => cite(a) || etudie(a));
  const ordre = [...concernes.filter(cite), ...concernes.filter((a) => !cite(a))]; // à égalité : du plus récent au plus ancien (ordre reçu)
  let total = 0; let joints = 0; let coupes = 0;
  const etudient = ordre.map((a) => {
    const n = (a.texte || '').length;
    if (!a.texte) return a;
    if (joints >= max || total + n > Math.max(0, budget)) { coupes++; return { ...a, texte: '' }; }
    total += n; joints++; return a;
  });
  return { etudient, autres: liste.length - concernes.length, coupes, caracteres: total, cites: concernes.filter(cite).length, max };
}
const sansTexte = (articles, allege) => (allege && Array.isArray(articles) ? articles.map((a) => ({ ...a, texte: '' })) : articles);
function phraseArticlesVerset(articles, art, allege = false) {
  if (!articles) return 'non demandés';
  if (!art.etudient.length && !art.autres) return 'aucun article relié à ces mots, et aucun ne cite ce verset';
  if (!art.etudient.length) return `aucun article ne cite ce verset ni n'étudie ses mots (${mot(art.autres, 'autre')} en lien lointain, non joint${art.autres > 1 ? 's' : ''}, non exigé${art.autres > 1 ? 's' : ''})`;
  const n = art.etudient.length; const joints = n - art.coupes;
  if (allege) return `${mot(n, 'article')} ${n > 1 ? 'se rapportent' : 'se rapporte'} à ce verset ou à ses mots décisifs (${art.cites} le ${art.cites > 1 ? 'citent' : 'cite'}, les autres étudient un mot) : tous avec titre et adresse seulement, non exigés${art.autres ? `, et ${mot(art.autres, 'article')} sans lien avec le verset ni ses mots (non joint${art.autres > 1 ? 's' : ''}, non exigé${art.autres > 1 ? 's' : ''})` : ''}`;
  return `${mot(n, 'article')} ${n > 1 ? 'se rapportent' : 'se rapporte'} à ce verset ou à ses mots décisifs (${art.cites} le ${art.cites > 1 ? 'citent' : 'cite'}, les autres étudient un mot) ; texte entier joint pour ${mot(joints, 'article')} (${art.max} au plus, dans la limite de taille), ${art.coupes ? `${mot(art.coupes, 'autre')} avec titre et adresse seulement, non exigé${art.coupes > 1 ? 's' : ''}` : 'aucun autre'}${art.autres ? `, et ${mot(art.autres, 'article')} sans lien avec le verset ni ses mots (non joint${art.autres > 1 ? 's' : ''}, non exigé${art.autres > 1 ? 's' : ''})` : ''}`;
}

// Phrase d'inventaire et section des articles (racine croisée comme verset croisé). qui : « la racine سلم » ou « un des mots décisifs ».
function phraseArticles(articles, art, qui, citent, vide, allege = false) {
  if (!articles) return 'non demandés';
  if (!art.etudient.length && !art.autres) return vide;
  const e = art.etudient.length ? `${mot(art.etudient.length, 'article')} qui étudie${art.etudient.length > 1 ? 'nt' : ''} ${qui}, ${allege ? 'tous avec titre et adresse seulement, non exigés' : 'texte entier joint'}${allege ? '' : art.coupes ? ` (${mot(art.coupes, 'article')} sans texte joint : dossier trop long, adresse seulement)` : ''}` : `aucun article n'étudie ${qui}`;
  return `${e}${art.autres ? `, et ${mot(art.autres, 'autre')} cite${art.autres > 1 ? 'nt' : ''} seulement ${citent} (non joint${art.autres > 1 ? 's' : ''}, non exigé${art.autres > 1 ? 's' : ''})` : ''}`;
}
function sectionArticles(L, art, qui, allege = false) {
  if (!art.etudient.length) return;
  L.push('', `## Articles qui étudient ${qui} (déjà publiés, ${allege ? 'titre et adresse' : 'texte entier'} ; ce sont des avis signés, pas des preuves)`);
  for (const a of art.etudient) L.push('', `### ${a.titre}${a.adresse ? ` — ${a.adresse}` : ''}`, a.texte ? a.texte : `(texte non joint, non exigé : ${allege || !a.resume ? 'ouvre l\'adresse si tu as accès au web ; sinon, continue sans' : une(a.resume)})`);
}

// Allègement d'un dépôt de projet (27 déc. 2026), dans l'ordre : les textes des articles, puis les interprétations et le lexique les plus anciens.
// Jamais : les consignes, « Mes commentaires », les versets gardés. assemble : assemblerCroise ou assemblerVerset ; cible : taille voulue sans les consignes.
const ETAPES_DEPOT = [
  { quoi: 'le bloc « Thèmes des passages » (facultatif)', va: (d) => !!d.themes, f: (d) => ({ ...d, themes: null }) },
  { quoi: 'les textes des articles (le titre et l\'adresse restent)', va: (d) => !d.allege && Array.isArray(d.articles) && d.articles.some((a) => a.texte), f: (d) => ({ ...d, allege: true }) },
  ...[10, 4, 2, 1].map((n) => ({ quoi: 'les interprétations les plus anciennes (les plus récentes restent)', va: () => true, f: (d) => ({ ...d, lexiques: (d.lexiques || []).map((x) => ({ ...x, defs: (x.defs || []).slice(0, n) })), interpretations: d.interpretations ? d.interpretations.slice(0, n) : d.interpretations }) })),
];
export function allegerDepot(assemble, d, cible) {
  let cur = d; const retires = [];
  let texte = assemble(cur);
  for (const e of ETAPES_DEPOT) {
    if (texte.length <= cible) break;
    if (!e.va(cur)) continue;
    cur = e.f(cur); if (!retires.includes(e.quoi)) retires.push(e.quoi);
    texte = assemble({ ...cur, retires });
  }
  return { texte, retires, long: texte.length > cible };
}

export function assemblerCroise(d) {
  const V = d.versets || []; const nb = V.length;
  const voisins = new Map(); V.forEach((v) => (v.voisins || []).forEach((x) => voisins.set(x.ref, x)));
  const mots = d.mots || [];
  const L = [`# Dépôt — racine ${d.racine}${mots.length ? ` croisée avec ${mots.map((m) => m.mot).join(', ')}` : ''}`,
    `Rassemblé le ${d.date} par l'Atelier d'interprétation d'Alfamous, sans IA : versets et chiffres copiés des données de l'application, jamais tapés de mémoire.`];

  if (d.incomplets?.length) L.push('', '## ⚠ Dépôt incomplet', ...d.incomplets.map((x) => `- ${x}`));
  L.push(...blocAllege(d.retires), ...blocCommentaires(d.mesCommentaires, 'du membre')); // « Mes commentaires » : tout en haut, avant les données

  L.push('', '## INVENTAIRE (compté par Alfamous, pas par toi)');
  L.push(`- Racine ${d.racine} : ${mot(d.totalRacine, 'verset')} dans le Coran ; ${mot(nb, 'verset')} annoncé${nb > 1 ? 's' : ''}, dont le texte arabe est joint ci-dessous ; ${nombre(Math.max(0, d.totalRacine - nb))} non joints.`);
  if (d.nbAutres) L.push(`- Versets joints : ${mot(nb, 'verset')}, dont ${nombre(nb - d.nbAutres)} du croisement et ${nombre(d.nbAutres)} venus des recherches du projet.`);
  else if (d.nbCroisement !== undefined && d.nbCroisement !== nb) L.push(`- Le croisement donne ${mot(d.nbCroisement, 'verset')} ; le membre en a choisi ${nombre(nb)}.`);
  L.push(`- Versets voisins joints pour le contexte : ${nombre(voisins.size)} (marqués « voisin », jamais comptés parmi les emplois de la racine).`);
  L.push(`- Mots croisés : ${mots.length ? mots.map((m) => `${m.mot} (${m.communs} en commun)`).join(', ') : 'aucun'}.`);
  for (const x of d.lexiques || []) L.push(`- Lexique ${x.racine} : ${etatLexique(x)}.`);
  const articlesDossier = sansTexte(d.articles, d.allege);
  const art = repartirArticles(articlesDossier, d.racine);
  L.push(`- Articles : ${phraseArticles(articlesDossier, art, `la racine ${d.racine}`, 'un ou des versets choisis', 'aucun article relié à ces racines, et aucun ne cite ces versets', d.allege)}.`);
  L.push(`- Commentaires du membre : ${(d.mesCommentaires || '').trim() ? 'oui, section « Mes commentaires »' : 'aucun'}.`);
  L.push('', `PREUVES DEMANDÉES : ${phrasePreuves(d.preuves || [])}.`);

  if (mots.length) {
    L.push('', '## Mots croisés et hypothèses du membre',
      'Chaque mot porte une marque : proche, opposé ou à voir. C\'est une hypothèse de départ du membre, jamais un fait : ton travail est de la tester, pas de la confirmer.');
    for (const m of mots) L.push(`- ${m.mot} : ${m.marque || 'sans hypothèse'} (${nombre(m.communs)} versets en commun avec ${d.racine} sur ${nombre(m.total)} au total)`);
    if (d.voisins) L.push(`Versets voisins : jusqu'à ${d.voisins} avant et après, dans la même sourate.`);
  }
  L.push('', `## Versets choisis (${nombre(nb)}), numérotés de n° 1 à n° ${nombre(nb)} dans l'ordre du Coran. Cite toujours la référence (5.111), jamais le numéro.`);
  V.forEach((v, i) => {
    L.push('', `#### n° ${i + 1} — ${refEcran(v.ref)}${(v.via || []).length ? ` (via ${v.via.join(', ')})` : ''}`, v.ar);
    for (const x of v.voisins || []) L.push(`Voisin, pour le contexte, non compté : ${refEcran(x.ref)} (contient ${x.mot})`, x.ar);
  });

  if ((d.lexiques || []).some((x) => x.defs?.length)) {
    L.push('', '## Lexique (interprétations publiées, avis signés et non des preuves)');
    for (const x of d.lexiques.filter((y) => y.defs?.length)) L.push('', `### ${x.racine}`, ...x.defs.map(ligneDef));
  }
  sectionArticles(L, art, `la racine ${d.racine}`, d.allege);
  if (d.themes) L.push('', d.themes); // bloc facultatif de la carte des thèmes (le premier retiré par l'allègement)
  L.push('', `FIN DU DOSSIER. Code : ${d.code}`);
  return L.join('\n');
}

// Lot D : le dépôt d'un VERSET croisé. d : { date, ref, mots:[{mot, total, rare}], versets:[{ref, ar, etude, via[]}] (le verset étudié en tête),
//   contexte:[{ref, ar}] (deux avant, deux après : non comptés), lexiques:[{racine, defs, erreur}], interpretations:[{auteurNom, date, texte}] | null,
//   mesCommentaires, code, preuves[], incomplets[], nbCroises, horsListe }
export function assemblerVerset(d) {
  // Première passe sans article : sa taille dit ce qui reste de la limite pour les textes d'articles (dossier entier, consignes comprises).
  const sans = construireVerset(d, { etudient: [], autres: 0, coupes: 0, caracteres: 0, cites: 0, max: MAX_ARTICLES_VERSET }, true).length;
  const art = repartirArticlesVerset(sansTexte(d.articles, d.allege), (d.mots || []).map((m) => m.mot), d.ref, LIMITE_ARTICLES - RESERVE_CONSIGNES - sans - 600);
  return construireVerset(d, art, false);
}
function construireVerset(d, art, passeSeche) {
  const V = d.versets || []; const nb = V.length; const C = d.contexte || []; const mots = d.mots || [];
  const L = [`# Dépôt — verset ${refEcran(d.ref)}${mots.length ? ` croisé avec ${mots.map((m) => m.mot).join(', ')}` : ''}`,
    `Rassemblé le ${d.date} par l'Atelier d'interprétation d'Alfamous, sans IA : versets et chiffres copiés des données de l'application, jamais tapés de mémoire.`];
  if (d.incomplets?.length) L.push('', '## ⚠ Dépôt incomplet', ...d.incomplets.map((x) => `- ${x}`));
  L.push(...blocAllege(d.retires), ...blocCommentaires(d.mesCommentaires, 'du membre')); // « Mes commentaires » : tout en haut, avant les données
  L.push('', '## INVENTAIRE (compté par Alfamous, pas par toi)');
  L.push(`- Verset étudié : ${refEcran(d.ref)}, toujours joint, en tête (n° 1).`);
  const autres = d.nbAutres || 0; const croises = Math.max(0, nb - 1 - autres);
  L.push(`- Versets joints : ${mot(nb, 'verset')}, dont le verset étudié ; ${mot(croises, 'verset')} croisé${croises > 1 ? 's' : ''} par les mots décisifs${autres ? `, et ${mot(autres, 'verset')} venu${autres > 1 ? 's' : ''} des recherches du projet` : ''}.`);
  L.push(`- Contexte : ${mot(C.length, 'verset')} ${d.contextePassage ? 'du passage du verset étudié (carte des thèmes d\'Alfamous, un découpage proposé et non une preuve), dans la même sourate' : `d'avant et d'après, dans la même sourate (jusqu'à ${d.voisins || VOISINS_CONTEXTE} de chaque côté)`}, marqué${C.length > 1 ? 's' : ''} « contexte » et jamais compté${C.length > 1 ? 's' : ''} parmi les emplois.`);
  L.push(`- Mots décisifs choisis par le membre : ${mots.length ? mots.map((m) => `${m.mot} : dans ${V.filter((v) => (v.via || []).includes(m.mot)).length} des ${nb} versets joints (${nombre(m.total)} dans le Coran${m.rare ? ', mot rare : tous ses versets sont pris' : ''})`).join(' ; ') : 'aucun'}.`);
  if ((d.paires || []).length) L.push(`- Versets qui réunissent chaque paire de mots, en plus du verset étudié : ${d.paires.map(phrasePaire).join(' ; ')}.`);
  for (const x of d.uniques || []) L.push(`- Emploi unique : ${x} n'est que dans un verset, le verset étudié : aucune comparaison avec d'autres emplois n'est possible. Le contexte joint est élargi (jusqu'à ${d.voisins || VOISINS_CONTEXTE} versets de chaque côté) ; déduis le sens du verset lui-même.`);
  if ((d.endroits || []).length) L.push(`- Paire unique, endroits où les deux mots se suivent à deux versets au plus : ${d.endroits.map((e) => `${e.libelle} (${e.mots.join(' et ')})`).join(' ; ')}${d.endroitsTotal > d.endroits.length ? ` ; ${d.endroitsTotal - d.endroits.length} autre(s) non joint(s)` : ''}. Leurs versets sont joints en plus, marqués « à proximité » (${mot((d.proches || []).length, 'verset')} qui ne sont ni joints plus haut ni du contexte ; un verset déjà joint n'est pas répété), et jamais comptés parmi les emplois.`);
  for (const m of mots.filter((x) => x.total > TRES_FREQUENT)) L.push(`- Mot très fréquent : ${m.mot} (${nombre(m.total)} versets) rapproche peu : les versets rapprochés seulement par ce mot ne prouvent presque rien.`);
  L.push(`- Articles : ${passeSeche ? '' : phraseArticlesVerset(d.articles, art, d.allege)}.`);
  L.push(`- Mot à mot signé et interprétations : ${d.interpretations ? (d.interpretations.length ? `${mot(d.interpretations.length, 'interprétation')} jointe${d.interpretations.length > 1 ? 's' : ''}, avis signés : le mot à mot qu'elles contiennent n'est pas une donnée établie` : 'aucune interprétation') : 'non demandées'}.`);
  for (const x of d.lexiques || []) L.push(`- Lexique ${x.racine} : ${etatLexique(x)}.`);
  L.push(`- Commentaires du membre : ${(d.mesCommentaires || '').trim() ? 'oui, section « Mes commentaires »' : 'aucun'}.`);
  L.push('', `PREUVES DEMANDÉES : ${phrasePreuves(d.preuves || [])}.`);
  L.push('', `## Versets joints (${nombre(nb)}), ${nb > 1 ? `numérotés de n° 1 à n° ${nombre(nb)}. Le verset étudié est le n° 1.` : 'Le seul verset joint est le verset étudié, n° 1.'} Cite toujours la référence (${refEcran(d.ref)}), jamais le numéro.`);
  V.forEach((v, i) => {
    L.push('', `#### n° ${i + 1} — ${refEcran(v.ref)}${v.etude ? ' (verset étudié)' : ''}${(v.via || []).length ? ` (via ${v.via.join(', ')})` : ''}`, v.ar);
    if (i === 0) for (const x of C) L.push(`Contexte, non compté : ${refEcran(x.ref)}`, x.ar);
  });
  if ((d.proches || []).length) { L.push('', '## Versets à proximité (non comptés : ils montrent deux mots de la paire qui se suivent, ils ne sont pas des emplois croisés)'); for (const x of d.proches) L.push(`À proximité, non compté : ${refEcran(x.ref)}`, x.ar); }
  if (d.interpretations?.length) L.push('', '## Interprétations du verset (avis signés, pas des preuves)', ...d.interpretations.map(ligneDef));
  sectionArticles(L, art, 'un des mots décisifs', d.allege);
  if ((d.lexiques || []).some((x) => x.defs?.length)) {
    L.push('', '## Lexique (interprétations publiées, avis signés et non des preuves)');
    for (const x of d.lexiques.filter((y) => y.defs?.length)) L.push('', `### ${x.racine}`, ...x.defs.map(ligneDef));
  }
  if (d.themes) L.push('', d.themes); // bloc facultatif de la carte des thèmes (le premier retiré par l'allègement)
  L.push('', `FIN DU DOSSIER. Code : ${d.code}`);
  return L.join('\n');
}
const VOISINS_CONTEXTE = 2;

// Ce que le contrôle garde du dépôt (sans fonction : il tient dans le stockage local, et il survit au rechargement) :
// genre 'croisement' ou 'epreuve', code, preuves attendues, références jointes, racine, et pour chaque mot croisé les versets joints qui le contiennent.
export function depotPourControle(genre, { code, preuves, versets, racine, mots = [], etudies = 0, contexte = [] }) {
  const refs = versets.map((v) => v.ref);
  const communs = {}; for (const m of mots) communs[m.mot] = versets.filter((v) => (v.via || []).includes(m.mot)).map((v) => v.ref);
  return { genre, code, preuves: preuvesAttendues(versets, preuves), nbVersets: refs.length, refs, racine, communs, etudies, ...(contexte.length ? { contexte: contexte.map((x) => x.ref) } : {}), le: Date.now() };
}
export const CLE_DEPOTS = 'atelier:depots';
export function lireDepots(stock) { try { const l = JSON.parse(stock.getItem(CLE_DEPOTS) || '[]'); return Array.isArray(l) ? l.filter((d) => d && typeof d.code === 'string') : []; } catch { return []; } }
export function garderDepot(stock, depot, max = 10) {
  try { stock.setItem(CLE_DEPOTS, JSON.stringify([depot, ...lireDepots(stock).filter((d) => d.code !== depot.code)].slice(0, max))); } catch { /* stockage plein ou absent : le contrôle se fera sans */ }
}
// Le dépôt qui correspond à une réponse : par le code de la fiche ; sinon le plus récent des genres demandés (tous si `genres` est vide).
// Un code faux ne trouve rien par son code : la comparaison se fait alors avec le dépôt le plus récent, et l'écart se voit.
export function trouverDepot(depots, genres = [], code = '') {
  return depots.find((d) => code && d.code === code) || depots.find((d) => !genres.length || genres.includes(d.genre)) || null;
}

// Ce que le membre doit vérifier au retour : numéros → { n, ref, dernierMot } (la fiche [CONTRÔLE] est comparée à cela).
export const preuvesAttendues = (versets, nums) => nums.map((n) => ({ n, ref: refEcran(versets[n - 1].ref), dernierMot: dernierMot(versets[n - 1].ar) }));

// Dépôt de l'épreuve (lot F) : le sens à éprouver et les versets de la racine qui n'ont pas servi à le trouver. Même forme que le
// dépôt d'un croisement : inventaire, versets numérotés, preuves, code de fin.
// d : { date, racine, sens, totalRacine, versets:[{ref, ar}], etudies (versets déjà étudiés, non joints), tous (épreuve sur tous), code, preuves, incomplets }
// Épreuve par blocs : au-delà de 40 versets, la liste est coupée en blocs de 32 au plus (essai réel : 127 d'un coup, l'IA invente puis s'arrête).
export const TAILLE_BLOC = 32; export const SEUIL_BLOCS = 40;
export function decouperBlocs(n) {
  if (n <= SEUIL_BLOCS) return [[0, n]];
  const k = Math.ceil(n / TAILLE_BLOC); const taille = Math.ceil(n / k); // blocs égaux : 127 → 4 blocs de 32, 32, 32, 31
  return Array.from({ length: k }, (_, i) => [i * taille, Math.min(n, (i + 1) * taille)]);
}
export function assemblerEpreuve(d) {
  const V = d.versets || []; const nb = V.length;
  const L = [`# Dépôt — épreuve d'un sens, racine ${d.racine}`, `Rassemblé le ${d.date} par l'Atelier d'interprétation d'Alfamous, sans IA : versets copiés des données de l'application, jamais tapés de mémoire.`];
  if (d.incomplets?.length) L.push('', '## ⚠ Dépôt incomplet', ...d.incomplets.map((x) => `- ${x}`));
  L.push('', '## SENS À ÉPROUVER', une(d.sens) || '(aucun sens donné)', '', '## INVENTAIRE (compté par Alfamous, pas par toi)');
  L.push(`- Racine ${d.racine} : ${mot(d.totalRacine, 'verset')} dans le Coran ; ${mot(nb, 'verset')} annoncé${nb > 1 ? 's' : ''}, dont le texte arabe est joint ci-dessous.`);
  if (nb > SEUIL_BLOCS) L.push(`- Les versets sont rangés en ${decouperBlocs(nb).length} blocs de ${TAILLE_BLOC} au plus : traite un seul bloc par message, dans l'ordre.`);
  L.push(d.tous ? '- Épreuve sur tous les versets de la racine, y compris ceux qui ont servi à trouver le sens : conversation neuve, aucune étude d\'avant.' : `- ${mot(d.etudies, 'verset')} ont déjà servi à trouver ce sens : ils ne sont pas joints.`);
  L.push('', `PREUVES DEMANDÉES : ${phrasePreuves(d.preuves || [])}.`);
  L.push('', `## Versets à éprouver (${nombre(nb)}), numérotés de n° 1 à n° ${nombre(nb)} dans l'ordre du Coran. Cite toujours la référence (5.111), jamais le numéro.`);
  const blocs = decouperBlocs(nb);
  blocs.forEach(([a, b], k) => {
    if (blocs.length > 1) L.push('', `### Bloc ${k + 1} sur ${blocs.length} (n° ${a + 1} à ${b})`);
    for (let i = a; i < b; i++) L.push('', `#### n° ${i + 1} — ${refEcran(V[i].ref)}`, V[i].ar);
  });
  if (d.themes) L.push('', d.themes); // bloc facultatif de la carte des thèmes (le premier retiré par l'allègement)
  L.push('', `FIN DU DOSSIER. Code : ${d.code}`);
  return L.join('\n');
}

// Projet : les versets gardés qui ne sont pas dans le croisement principal (venus des autres recherches) sont joints une seule fois,
// dans l'ordre du Coran ; les articles que le membre a écartés du projet ne sont pas joints.
export function versetsDuProjet(I, dedans, gardes, listeRefs) {
  const deja = new Set(dedans.map((x) => x.ref)); const dans = new Set(listeRefs);
  const extra = gardes.filter((r) => !dans.has(r) && !deja.has(r) && I.pos.has(r)).map((r) => ({ ref: r, ar: I.liste[I.pos.get(r)].ar, via: [] }));
  return [...dedans, ...extra].sort((a, b) => I.pos.get(a.ref) - I.pos.get(b.ref));
}

// ---------- Projet : les versets de toutes les recherches, une seule fois (essai du 26 déc., points 4 à 6) ----------
// via : les mots décisifs que le verset contient VRAIMENT (d'après ses racines), pas seulement ceux par lesquels le croisement l'a trouvé :
// un verset venu d'une autre recherche garde ainsi ses mots, et les chiffres de l'inventaire sont comptés sur tous les versets joints.
const racinesDe = (I, ref) => I.liste[I.pos.get(ref)]?.racines || [];
export const avecVia = (I, v, mots) => ({ ...v, via: [...new Set([...(v.via || []), ...mots.filter((m) => racinesDe(I, v.ref).includes(m))])] });

// Dépôt d'une racine : { versets (avec via, voisins sans écarté ni verset déjà joint), nbAutres (venus des autres recherches) }.
export function dossierRacineProjet(I, calcul, gardes, ecartes, mots) {
  const ec = new Set(ecartes); const garde = new Set(gardes);
  const liste = calcul.versets.map((x) => x.ref);
  const dedans = calcul.versets.filter((x) => garde.has(x.ref));
  const tous = versetsDuProjet(I, dedans, gardes, liste);
  const joints = new Set(tous.map((x) => x.ref));
  const versets = tous.map((v) => ({ ...avecVia(I, v, mots), voisins: (v.voisins || []).filter((n) => !ec.has(n.ref) && !joints.has(n.ref)) }));
  return { versets, nbAutres: tous.length - dedans.length };
}

// Dépôt d'un verset : le verset étudié en tête (jamais écarté du dossier) ; ni écarté, ni doublon nulle part ailleurs ; un endroit qui perd un
// de ses versets n'est plus annoncé. Rend { versets, contexte, proches, endroits, endroitsTotal, nbAutres }.
export function dossierVersetProjet(I, calcul, gardes, ecartes, mots) {
  const etude = calcul.versets[0]; const ec = new Set(ecartes.filter((r) => r !== etude.ref)); const garde = new Set(gardes);
  const liste = calcul.versets.map((x) => x.ref);
  const dedans = calcul.versets.filter((x) => x.ref === etude.ref || garde.has(x.ref));
  const tous = versetsDuProjet(I, dedans, gardes.filter((r) => !ec.has(r)), liste);
  const versets = [etude, ...tous.filter((x) => x.ref !== etude.ref)].map((v) => avecVia(I, v, mots));
  const joints = new Set(versets.map((x) => x.ref));
  const contexte = (calcul.contexte || []).filter((x) => !ec.has(x.ref) && !joints.has(x.ref));
  const dansContexte = new Set(contexte.map((x) => x.ref));
  const endroits = (calcul.endroits || []).filter((e) => !e.refs.some((r) => ec.has(r)));
  const proches = [...new Set(endroits.flatMap((e) => e.refs))].filter((r) => !joints.has(r) && !dansContexte.has(r) && !ec.has(r) && I.pos.has(r)).map((r) => ({ ref: r, ar: I.liste[I.pos.get(r)].ar }));
  const retires = (calcul.endroits || []).length - endroits.length;
  return { versets, contexte, proches, endroits, endroitsTotal: Math.max(endroits.length, (calcul.endroitsTotal || 0) - retires), nbAutres: versets.length - dedans.length };
}

// Point 8 : les articles du dossier d'un projet, classés comme le dossier le fait (même tri, mêmes mots) : { racines, refs } à demander à
// articlesLies, puis { liste, autres } : liste = ceux que le dossier cite (titre et adresse), autres = ceux qui citent seulement un verset.
export function demandeArticlesProjet(p, gardes) {
  if (p.type === 'verset') { const e = normaliserEtatVerset(p.etat); return { racines: e.mots, refs: [p.ref] }; }
  const e = normaliserEtat(p.etat, p.racine);
  return { racines: [p.racine, ...e.mots.filter((m) => m !== p.racine)], refs: gardes };
}
export function classerArticlesProjet(p, tous) {
  if (p.type === 'verset') {
    const e = normaliserEtatVerset(p.etat);
    const art = repartirArticlesVerset(tous, e.mots, p.ref, 0);
    return { liste: art.etudient, autres: art.autres };
  }
  const art = repartirArticles(tous, p.racine);
  return { liste: art.etudient, autres: art.autres };
}
