// Atelier d'interprétation, dépôt version 4 pour une racine croisée (croiser les mots, lot E). Fonctions pures, sans réseau :
// tests/depot-croise.test.mjs. Le texte est construit par Alfamous ; l'IA ne compte rien (règle des consignes version 4).
//   - un INVENTAIRE compté par l'application, en tête ;
//   - des versets numérotés « #### [12/48] 2.208 », l'arabe seul (jamais la translittération : le texte reste court) ;
//   - « PREUVES DEMANDÉES » : trois numéros tirés au hasard (début, milieu, fin) ;
//   - une dernière ligne « FIN DU DOSSIER. Code : XXX-0000 », code tiré au hasard à chaque dossier : l'IA le recopie, et un
//     texte coupé au collage se voit tout de suite.
import { refPoint } from './croiser-outils.js';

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
export const phrasePreuves = (nums) => (nums.length ? `versets numérotés ${nums.length > 1 ? `${nums.slice(0, -1).join(', ')} et ${nums[nums.length - 1]}` : nums[0]}` : 'aucune (dépôt sans verset)');

// Dernier mot arabe d'un verset (sans voyelles) : ce que l'IA doit donner en preuve.
export const dernierMot = (ar) => String(ar ?? '').trim().split(/\s+/).filter(Boolean).pop() || '';

// État d'un lexique pour l'inventaire : « 2 sens publiés », « vide », « non lu ».
const etatLexique = (l) => (!l ? 'non demandé' : l.erreur ? `non lu (${une(l.erreur)})` : l.defs.length ? mot(l.defs.length, 'sens publié') : 'vide : aucun sens publié');

const ligneDef = (z) => `- ${z.auteurNom}, ${z.date} : ${une(z.texte)}`;

// d : { titre, date, racine, totalRacine, mots:[{mot, marque, communs, total}], voisins, versets:[{ref, ar, via[], voisins[{ref, ar, mot}]}],
//   nbCroisement (taille de la liste croisée), horsListe (choisis qui ne sont pas dans cette liste : non joints),
//   lexiques:[{racine, defs, erreur}], articles:[{titre, resume, adresse}] | null, mesCommentaires, code, preuves[] }
export function assemblerCroise(d) {
  const V = d.versets || []; const nb = V.length;
  const voisins = new Map(); V.forEach((v) => (v.voisins || []).forEach((x) => voisins.set(x.ref, x)));
  const mots = d.mots || [];
  const L = [`# Dépôt — racine ${d.racine}${mots.length ? ` croisée avec ${mots.map((m) => m.mot).join(', ')}` : ''}`,
    `Rassemblé le ${d.date} par l'Atelier d'interprétation d'Alfamous, sans IA : versets et chiffres copiés des données de l'application, jamais tapés de mémoire.`];

  if (d.incomplets?.length) L.push('', '## ⚠ Dépôt incomplet', ...d.incomplets.map((x) => `- ${x}`));

  L.push('', '## INVENTAIRE (compté par Alfamous, pas par toi)');
  L.push(`- Racine ${d.racine} : ${mot(d.totalRacine, 'verset')} dans le Coran ; ${mot(nb, 'verset')} annoncé${nb > 1 ? 's' : ''}, dont le texte arabe est joint ci-dessous ; ${nombre(Math.max(0, d.totalRacine - nb))} non joints.`);
  if (d.nbCroisement !== undefined && d.nbCroisement !== nb) L.push(`- Le croisement donne ${mot(d.nbCroisement, 'verset')} ; le membre en a choisi ${nombre(nb)}.`);
  if (d.horsListe) L.push(`- ${mot(d.horsListe, 'verset')} choisi${d.horsListe > 1 ? 's' : ''} par ailleurs (autre recherche) ne ${d.horsListe > 1 ? 'sont' : 'est'} pas joint${d.horsListe > 1 ? 's' : ''}.`);
  L.push(`- Versets voisins joints pour le contexte : ${nombre(voisins.size)} (marqués « voisin », jamais comptés parmi les emplois de la racine).`);
  L.push(`- Mots croisés : ${mots.length ? mots.map((m) => `${m.mot} (${m.communs} en commun)`).join(', ') : 'aucun'}.`);
  for (const x of d.lexiques || []) L.push(`- Lexique ${x.racine} : ${etatLexique(x)}.`);
  L.push(`- Articles : ${d.articles ? (d.articles.length ? `${mot(d.articles.length, 'article')} lié${d.articles.length > 1 ? 's' : ''} ; titre, résumé et adresse seulement (le texte entier n'est pas joint : ouvre l'adresse ou demande-le)` : 'aucun article publié ne les étudie') : 'non demandés'}.`);
  L.push(`- Commentaires du membre : ${(d.mesCommentaires || '').trim() ? 'oui, section « Mes commentaires »' : 'aucun'}.`);
  L.push('', `PREUVES DEMANDÉES : ${phrasePreuves(d.preuves || [])}.`);

  if (mots.length) {
    L.push('', '## Mots croisés et hypothèses du membre',
      'Chaque mot porte une marque : proche, opposé ou à voir. C\'est une hypothèse de départ du membre, jamais un fait : ton travail est de la tester, pas de la confirmer.');
    for (const m of mots) L.push(`- ${m.mot} : ${m.marque || 'sans hypothèse'} (${nombre(m.communs)} versets en commun avec ${d.racine} sur ${nombre(m.total)} au total)`);
    if (d.voisins) L.push(`Versets voisins : jusqu'à ${d.voisins} avant et après, dans la même sourate.`);
  }
  if ((d.mesCommentaires || '').trim()) L.push('', '## Mes commentaires (note du membre pour toi)', d.mesCommentaires.trim());

  L.push('', `## Versets choisis (${nombre(nb)}), numérotés dans l'ordre du Coran`);
  V.forEach((v, i) => {
    L.push('', `#### [${i + 1}/${nb}] ${refPoint(v.ref)}${(v.via || []).length ? ` (via ${v.via.join(', ')})` : ''}`, v.ar);
    for (const x of v.voisins || []) L.push(`Voisin, pour le contexte, non compté : ${refPoint(x.ref)} (contient ${x.mot})`, x.ar);
  });

  if ((d.lexiques || []).some((x) => x.defs?.length)) {
    L.push('', '## Lexique (interprétations publiées, avis signés et non des preuves)');
    for (const x of d.lexiques.filter((y) => y.defs?.length)) L.push('', `### ${x.racine}`, ...x.defs.map(ligneDef));
  }
  if (d.articles?.length) {
    L.push('', '## Articles liés (déjà publiés)', ...d.articles.map((a) => `- ${a.titre}${a.resume ? ` — ${une(a.resume)}` : ''}${a.adresse ? ` — ${a.adresse}` : ' (pas de page publique)'}`));
  }
  L.push('', `FIN DU DOSSIER. Code : ${d.code}`);
  return L.join('\n');
}

// Ce que le membre doit vérifier au retour : numéros → { n, ref, dernierMot } (la fiche [CONTRÔLE] est comparée à cela).
export const preuvesAttendues = (versets, nums) => nums.map((n) => ({ n, ref: refPoint(versets[n - 1].ref), dernierMot: dernierMot(versets[n - 1].ar) }));
