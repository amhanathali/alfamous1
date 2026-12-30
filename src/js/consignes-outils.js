// Atelier d'interprétation, lot 3 : les consignes données à l'IA, collées en tête du dossier.
// Les consignes viennent de la collection Firestore « consignes » (docs/MODELE-DONNEES.md) : la lecture est dans consignes.js ;
// ici, des fonctions pures (tests/consignes.test.mjs) : tâche conseillée, emplacements, assemblage, taille.
//
// Trois genres : « commune » (règles toujours ajoutées), « tache » (une seule à la fois : deux tâches donneraient des ordres
// contraires à l'IA), « ajout » (case facultative, décochée au départ).
import { titreDuTexte } from './atelier-outils.js';
import { ADRESSE_TEMOIN } from './temoin-outils.js';

import { elementsActifs } from './atelier-dossier-outils.js';
export const AUCUNE = 'aucune'; // « aucune consigne » : le dossier part seul
export const EMPLACEMENTS = ['choix', 'titre', 'pages', 'temoin'];
export const LIMITE_CONSIGNE = 10000; // firestore.rules, consigneValide
export const SEPARATEUR_DOSSIER = '=== DOSSIER ===';

// Consignes à montrer : actives, dans l'ordre. { communes, taches, ajouts }.
export function classer(liste) {
  const actives = (liste || []).filter((c) => c && c.actif !== false && typeof c.texte === 'string').sort((a, b) => (a.ordre ?? 0) - (b.ordre ?? 0));
  return { communes: actives.filter((c) => c.genre === 'commune'), taches: actives.filter((c) => c.genre === 'tache'), ajouts: actives.filter((c) => c.genre === 'ajout') };
}

// Tâche choisie d'avance : texte venu d'un article → réviser ; au moins une racine → étudier ; seulement des versets →
// interpréter ; rien de repéré → '' (le membre choisit). Rend l'identifiant, s'il existe parmi les tâches proposées.
export function tacheConseillee({ sourceArticle = false, racines = 0, versets = 0, croisement = false }, taches = []) {
  // Un croisement de mots : « Étudier par croisement ». Des racines écrites ou collées : « Étudier un mot ou une racine » (dossier complet).
  const racine = croisement ? 'etudier' : taches.some((t) => t.id === 'etudier-mot') ? 'etudier-mot' : 'etudier';
  const id = sourceArticle ? 'reviser' : racines > 0 ? racine : versets > 0 ? 'verset' : '';
  return taches.some((t) => t.id === id) ? id : '';
}

// Emplacements {choix} {titre} {pages} d'un texte, et ce qui reste d'accolades après remplissage.
export const emplacementsDe = (texte) => [...String(texte).matchAll(/\{([^{}]*)\}/g)].map((m) => m[1]);
export function remplir(texte, valeurs = {}) {
  return String(texte).replace(/\{(choix|titre|pages|temoin)\}/g, (_, k) => (valeurs[k] && String(valeurs[k]).trim()) || '(non précisé)');
}

// Pages exactes où publier, avec l'adresse du site en cours (essai ou production). Les exemples prennent la première
// racine et le premier verset du dossier ; à défaut, un modèle à compléter.
export function pagesPublication(origine, { verset = '', racine = '' } = {}) {
  const o = String(origine || '').replace(/\/$/, '');
  const v = String(verset || '').replace('.', ':') || '<sourate:verset>';
  return [`- Au lexique : ${o}/#/lexique/${racine || '<racine en arabe>'} (la fiche du mot)`, `- Interprétation d'un verset : ${o}/#/tafsir/${v} (la page du verset)`,
    `- En commentaire : la page de l'article concerné, ${o}/#/articles`, `- Nouvel article : ${o}/#/articles/nouveau`, `- Discussion : ${o}/#/discussions`].join('\n');
}

// Ce que remplissent {choix}, {titre}, {pages} et {temoin} (l'adresse de la page témoin du site en cours).
export function valeursConsignes({ tache, texte, racines = [], versets = [], origine = '' }) {
  const choix = ['etudier', 'etudier-mot', 'eprouver'].includes(tache) ? racines.join(' ') : tache === 'verset' ? versets.map((r) => r.replace(':', '.')).join(' ') : titreDuTexte(texte);
  return { choix, titre: titreDuTexte(texte), temoin: `${String(origine || '').replace(/\/$/, '')}${ADRESSE_TEMOIN}`, pages: pagesPublication(origine, { verset: versets[0], racine: racines[0] }) };
}

// Texte des consignes : règles communes, puis la tâche, puis les ajouts cochés. '' si « aucune consigne » ou rien de choisi.
export function assemblerConsignes({ liste, tache, ajouts = [], valeurs = {} }) {
  if (!tache || tache === AUCUNE) return '';
  const { communes, taches, ajouts: possibles } = classer(liste);
  const t = taches.find((x) => x.id === tache);
  if (!t) return '';
  const morceaux = [...communes, t, ...possibles.filter((a) => ajouts.includes(a.id))].map((c) => remplir(c.texte, valeurs).trim());
  return morceaux.join('\n\n');
}

// Ce que reçoit l'IA : les consignes d'abord, le dossier ensuite.
export const LIGNE_DOSSIER = `\n\n${SEPARATEUR_DOSSIER}\n\n`;
export const joindre = (consignes, dossier) => (consignes ? `${consignes}${LIGNE_DOSSIER}${dossier}` : dossier);
// Le champ unique « Texte à copier » : ce qui est au-dessus de la ligne de séparation, et le dossier en dessous.
export function decouper(texte) {
  const t = String(texte ?? ''); const i = t.indexOf(LIGNE_DOSSIER);
  return i < 0 ? { haut: '', dossier: t, separe: false } : { haut: t.slice(0, i), dossier: t.slice(i + LIGNE_DOSSIER.length), separe: true };
}
// Change seulement la partie au-dessus de la ligne. `ancien` : les consignes telles qu'Alfamous les avait posées ;
// conflit = le membre les a modifiées (ou a retiré la ligne) : il faut lui demander avant de les remplacer.
export function remplacerConsignes(champ, ancien, nouveau) {
  const { haut, dossier, separe } = decouper(champ);
  const intact = separe ? haut === ancien : !ancien;
  const texte = joindre(nouveau, dossier);
  return { texte, change: texte !== champ, conflit: !intact && texte !== champ };
}

// La tâche proposée (« conseillée ») pour la source d'aujourd'hui : une seule fonction, pour la liste de l'écran ET pour la consigne envoyée
// (28 déc. 2026 : la liste disait « Choisis… » pendant que la consigne partait en « étudier une racine »). '' : rien n'est proposé.
export function tacheProposee(etat, taches) {
  const ok = (t) => (taches.some((x) => x.id === t) ? t : '');
  if (etat.source?.depot) return ok(etat.source.depot.verset ? 'verset' : 'etudier'); // dépôt d'un croisement (racine ou verset)
  if (etat.source?.tacheProjet) return etat.source.tacheProjet === 'choisir' ? '' : ok(etat.source.tacheProjet); // projet sans croisement : une racine -> étudier un mot ; sinon le membre choisit
  const el = elementsActifs(etat.dossier.reperes || []);
  return tacheConseillee({ sourceArticle: etat.source?.type === 'article' && !!etat.source.ref, racines: el.racines.length, versets: el.versets.length, croisement: false }, taches);
}
export function tacheEffective(etat) {
  const c = etat.consignes;
  if (c.etat !== 'pret') return AUCUNE;
  if (c.choisi) return c.tache;
  const t = tacheProposee(etat, classer(c.liste).taches);
  return t || (etat.source?.depot || etat.source?.tacheProjet ? AUCUNE : t);
}
