// Atelier d'interprétation, lot E : la source « Mes projets » et le dépôt version 4 d'une racine croisée.
// Lecture seulement : les calculs sont dans croiser-outils.js et depot-croise-outils.js (purs, testés). Ici : ce que garde la
// session (croisements, sélection), la liste « Mes projets » (50 au plus) et l'assemblage du dépôt avec ce qu'on lit dans Firestore.
import { titreEcran } from './references.js';
import * as D from './donnees.js';
import { messageErreur } from './commentaires-format.js';
import { indexerTexte, versetsDe, chiffresMot, croiserRacine, normaliserEtat } from './croiser-outils.js';
import { classerArticlesProjet, demandeArticlesProjet, dossierRacineProjet, dossierVersetProjet, assemblerCroise, assemblerVerset, allegerDepot, genererCode, choisirPreuves, depotPourControle, garderDepot } from './depot-croise-outils.js';
import { croiserVerset, normaliserEtatVerset, totalMot, motsDecisifs } from './croiser-verset-outils.js';
import { lexiqueDe, articlesLies, interpretationsDe } from './dossier-briques.js';
import { versetsChoisis } from './selection.js';
import { OBJECTIF_TAILLE } from './atelier-dossier-outils.js';
import { themesDuDossier, refsDuPassage } from './themes-lecture.js';
import { recherchesRecentes, libelleRecherche } from './historique.js';
import { recherchePrincipale, versetsGardesTries } from './projets-outils.js';

export const MAX_RECHERCHES = 50;
let idx = null;
export const indexDuTexte = async () => (idx ??= indexerTexte(await D.toutLeTexte()));
const index = indexDuTexte;

// Croisements gardés dans la session par le panneau « Croiser les mots » : [{ racine, etat }], seulement ceux qui ont des mots.
export function croisementsEnSession() {
  const sortie = [];
  try {
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i);
      if (!k?.startsWith('croiser:')) continue;
      const racine = k.slice('croiser:'.length);
      const etat = normaliserEtat(JSON.parse(sessionStorage.getItem(k) || 'null'), racine);
      if (etat.mots.length) sortie.push({ racine, etat });
    }
  } catch { /* navigation privée : rien à reprendre */ }
  return sortie;
}

// Lot D : les versets croisés de la session (clé « croiserV:68:35 »), seulement ceux qui ont des mots décisifs.
export function croisementsVersetEnSession() {
  const sortie = [];
  try {
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i);
      if (!k?.startsWith('croiserV:')) continue;
      const ref = k.slice('croiserV:'.length);
      const etat = normaliserEtatVerset(JSON.parse(sessionStorage.getItem(k) || 'null'));
      if (etat.mots.length) sortie.push({ ref, etat });
    }
  } catch { /* navigation privée : rien à reprendre */ }
  return sortie;
}
export const titreVerset = ({ ref, etat }) => `Verset ${ref.replace(':', '.')}${etat.mots.length ? ` croisé avec ${etat.mots.join(', ')}` : ''}`;
export const texteVerset = (c) => `${titreEcran(titreVerset(c))}.\nInterpréter le verset ${c.ref}.`;
// Le verset croisé d'aujourd'hui et ce que le membre en a choisi : { calcul, liste, choisis, hors }.
export async function versetEtChoix(c, gardes = null) {
  const I = await index();
  const passage = c.etat.passage ? await refsDuPassage(c.ref) : null; // « Le passage du verset » : null (carte illisible) = les versets d'avant et d'après
  const r = croiserVerset(I, c.ref, c.etat.mots, { rareTous: c.etat.rareTous, passage });
  const choisis = new Set(gardes ?? versetsChoisis());
  const refs = new Set(r.versets.map((x) => x.ref));
  return { calcul: r, liste: r.versets, choisis: r.versets.filter((x) => choisis.has(x.ref)), hors: [...choisis].filter((x) => !refs.has(x)).length };
}

export const titreCroisement = ({ racine, etat }) => `Racine ${racine}${etat.mots.length ? ` croisée avec ${etat.mots.join(', ')}` : ''}`;
export const texteCroisement = (c) => `${titreCroisement(c)}${c.etat.voisins ? ` (versets voisins : ${c.etat.voisins})` : ''}.\nÉtudier la racine ${c.racine}.`;

// Le croisement d'aujourd'hui et ce que le membre en a choisi : { liste (croisés), choisis (dans cette liste), hors (choisis ailleurs) }.
export async function croisementEtChoix(c, gardes = null) {
  const I = await index();
  const r = croiserRacine(I, c.racine, c.etat.mots, { voisins: c.etat.voisins });
  const choisis = new Set(gardes ?? versetsChoisis());
  const dedans = r.versets.filter((x) => choisis.has(x.ref));
  const refs = new Set(r.versets.map((x) => x.ref));
  return { calcul: r, liste: r.versets, choisis: dedans, hors: [...choisis].filter((x) => !refs.has(x)).length };
}

// Liste « Mes projets » : les croisements de la session, puis les recherches récentes (50 au plus en tout).
export async function entreesRecherches() {
  const sortie = [];
  for (const c of croisementsEnSession()) {
    const { liste, choisis } = await croisementEtChoix(c);
    sortie.push({ id: `croiser:${c.racine}`, titre: titreCroisement(c), info: `${liste.length} versets au croisement · ${choisis.length} choisis`, texte: texteCroisement(c), croise: c, total: liste.length, choisisN: choisis.length });
  }
  for (const c of croisementsVersetEnSession()) {
    if (sortie.length >= MAX_RECHERCHES) break;
    const { liste, choisis } = await versetEtChoix(c);
    sortie.push({ id: `croiserV:${c.ref}`, titre: titreVerset(c), info: `${liste.length} versets au croisement · ${choisis.length} choisis`, texte: texteVerset(c), croiseV: c, total: liste.length, choisisN: choisis.length });
  }
  const vus = new Set();
  for (const q of recherchesRecentes(MAX_RECHERCHES)) {
    if (sortie.length >= MAX_RECHERCHES) break;
    if (vus.has(q)) continue; vus.add(q);
    sortie.push({ id: `q:${q}`, titre: libelleRecherche(q), info: 'recherche récente', texte: q.replace(/^r:/, '') });
  }
  return sortie;
}

const sansEcartes = (articles, ecartes) => (articles && ecartes?.length ? articles.filter((a) => !ecartes.includes(a.id)) : articles);

// Un dépôt de projet : gardé aussi dans le projet (il sert à contrôler la réponse depuis un autre appareil). Sans effet hors projet.
async function memoriserDansProjet(projet, depot) {
  if (!projet) return;
  try { (await import('./projets.js')).memoriserDepot(projet, depot); } catch { /* le contrôle local reste */ }
}

// Le dépôt version 4 : texte à coller après les consignes. Garde dans etat.dossier.depot ce qu'il faut pour contrôler la réponse.
export async function lireDepotCroise(etat, incomplets) {
  if (etat.source.depot.verset) return lireDepotVerset(etat, incomplets);
  const { racine, etat: ce, gardes, articlesEcartes: ecartes, ecartes: versetsEcartes = [] } = etat.source.depot;
  const d = etat.dossier; const I = await index();
  const choix = await croisementEtChoix({ racine, etat: ce }, gardes);
  const { calcul } = choix;
  const pr = gardes ? dossierRacineProjet(I, calcul, gardes, versetsEcartes, ce.mots.filter((m) => m !== racine)) : null;
  const choisis = pr ? pr.versets : choix.choisis;
  const hors = gardes ? 0 : choix.hors;
  const mots = ce.mots.filter((m) => m !== racine).map((m) => ({ mot: m, marque: ce.marques[m] || '', ...(chiffresMot(I, racine, m) || { communs: 0, total: 0 }) }));
  const essayer = async (quoi, f, defaut) => { try { return await f(); } catch (e) { incomplets.push(`${quoi} : ${messageErreur(e)}`); return defaut; } };
  const lexiques = d.options.lexique
    ? await Promise.all([racine, ...mots.map((m) => m.mot)].map((r) => lexiqueDe(r).then((defs) => ({ racine: r, defs }), (e) => ({ racine: r, defs: [], erreur: messageErreur(e) }))))
    : [];
  const articles = d.options.articles ? sansEcartes(await essayer('Articles liés indisponibles', () => articlesLies({ racines: [racine, ...mots.map((m) => m.mot)], refs: choisis.map((x) => x.ref) }), []), ecartes) : null;
  const themes = await themesDuDossier(d.options, [{ titre: `Les versets choisis (racine ${racine})`, refs: choisis.map((x) => x.ref) }], incomplets);
  const allege = !d.options.textesArticles; // dossier allégé : titre et adresse des articles, sans leur texte
  const code = genererCode(); const preuves = choisirPreuves(choisis.length);
  if (!choisis.length) incomplets.push('Aucun verset du croisement n\'est choisi : le dépôt n\'en contient aucun. Reviens au croisement et « Tout choisir ».');
  const donnees = {
    date: new Date().toLocaleString('fr-CA'), racine, totalRacine: versetsDe(I, racine).length, mots, voisins: ce.voisins,
    allege, versets: choisis, nbCroisement: calcul.versets.length, nbAutres: pr?.nbAutres || 0, horsListe: hors, lexiques, articles, themes, mesCommentaires: d.mesCommentaires, code, preuves, incomplets,
  };
  d.tailleArticles = articles?.length ? assemblerCroise({ ...donnees, allege: false }).length - assemblerCroise({ ...donnees, allege: true }).length : 0;
  const al = allegerDepot(assemblerCroise, donnees, etat.cibleDossier ?? OBJECTIF_TAILLE);
  const texte = al.texte; d.allege = al.retires; d.long = al.long;
  // Le contrôle du retour : gardé dans le stockage local avec le dossier (il survit au rechargement). Sans fonction : « contient la racine » se recalcule.
  d.depot = depotPourControle('croisement', { code, preuves, versets: choisis, racine, mots });
  garderDepot(localStorage, d.depot);
  await memoriserDansProjet(etat.source.depot.projet, d.depot);
  return texte;
}

// Lot D : le dépôt d'un verset croisé. Le verset étudié est TOUJOURS joint, en tête, même si le membre l'a décoché ; le contexte (deux avant,
// deux après) est joint et marqué ; les interprétations du verset et le lexique des mots décisifs sont des avis signés.
export async function lireDepotVerset(etat, incomplets) {
  const { verset: ref, etat: ce, gardes, articlesEcartes: ecartes, ecartes: versetsEcartes = [] } = etat.source.depot;
  const d = etat.dossier; const I = await index();
  const choix = await versetEtChoix({ ref, etat: ce }, gardes);
  const { calcul } = choix;
  const hors = gardes ? 0 : choix.hors;
  const pr = gardes ? dossierVersetProjet(I, calcul, gardes, versetsEcartes, ce.mots) : null; // projet : tous les versets, une fois chacun, sans écarté
  const choisis = choix.choisis;
  const versets = pr ? pr.versets : [calcul.versets[0], ...choisis.filter((x) => !x.etude)];
  const contexte = pr ? pr.contexte : calcul.contexte; const proches = pr ? pr.proches : calcul.proches;
  const mots = ce.mots.map((m) => ({ mot: m, total: totalMot(I, m), rare: !!motsDecisifs(I, ref).find((x) => x.racine === m)?.rare }));
  const essayer = async (quoi, f, defaut) => { try { return await f(); } catch (e) { incomplets.push(`${quoi} : ${messageErreur(e)}`); return defaut; } };
  // Le lexique de toutes les racines du verset (les mots décisifs d'abord) : une racine sans entrée est dite « aucune entrée ».
  const racinesVerset = [...new Set([...ce.mots, ...motsDecisifs(I, ref).map((m) => m.racine)])];
  const lexiques = d.options.lexique
    ? await Promise.all(racinesVerset.map((r) => lexiqueDe(r).then((defs) => ({ racine: r, defs }), (e) => ({ racine: r, defs: [], erreur: messageErreur(e) }))))
    : [];
  const articles = d.options.articles ? sansEcartes(await essayer('Articles liés indisponibles', () => articlesLies({ racines: ce.mots, refs: [ref] }), []), ecartes) : null;
  const allege = !d.options.textesArticles;
  const themes = await themesDuDossier(d.options, [{ titre: 'Les versets du dossier', refs: versets.map((x) => x.ref) }], incomplets);
  const interpretations = d.options.commentaires ? await essayer('Interprétations du verset indisponibles', () => interpretationsDe(ref), []) : null;
  const code = genererCode(); const preuves = choisirPreuves(versets.length);
  if (versets.length < 2 && !calcul.rares.length) incomplets.push('Aucun verset croisé n\'est choisi : seul le verset étudié est joint. Reviens au verset et « Tout choisir ».');
  const donnees = {
    date: new Date().toLocaleString('fr-CA'), allege, ref, mots, versets, nbAutres: pr?.nbAutres || 0, contexte, proches, endroits: pr ? pr.endroits : calcul.endroits, endroitsTotal: pr ? pr.endroitsTotal : calcul.endroitsTotal, uniques: calcul.uniques, voisins: calcul.voisins, lexiques, interpretations, articles, themes, contextePassage: calcul.contextePassage, paires: calcul.paires, mesCommentaires: d.mesCommentaires, code, preuves, incomplets, nbCroises: calcul.nbCroises, horsListe: hors,
  };
  d.tailleArticles = articles?.length ? assemblerVerset({ ...donnees, allege: false }).length - assemblerVerset({ ...donnees, allege: true }).length : 0;
  const al = allegerDepot(assemblerVerset, donnees, etat.cibleDossier ?? OBJECTIF_TAILLE);
  const texte = al.texte; d.allege = al.retires; d.long = al.long;
  d.depot = depotPourControle('verset', { code, preuves, versets, racine: ref, mots: [], contexte: [...contexte, ...proches] });
  garderDepot(localStorage, d.depot);
  await memoriserDansProjet(etat.source.depot.projet, d.depot);
  return texte;
}

// Projet (points 7 et 8) : les articles que le dossier joindra, calculés comme lui (mêmes racines, mêmes versets, même tri) : { liste, autres },
// ou null si le projet n'a ni racine ni verset croisé (le dossier part alors du texte). La page du projet montre cette liste.
export async function articlesDuDossier(projet) {
  const p = recherchePrincipale(projet); if (!p) return null;
  return classerArticlesProjet(p, await articlesLies(demandeArticlesProjet(p, versetsGardesTries(projet))));
}
// Projet (point 7) : les versets qu'une recherche redonne aujourd'hui (racine ou verset croisé), pour savoir ce que les autres apportent encore.
// null pour une recherche de texte ou une liste : elle ne se recalcule pas.
export async function versetsDeLaRecherche(r) {
  if (r.type === 'racine') return (await croisementEtChoix({ racine: r.racine, etat: normaliserEtat(r.etat, r.racine) })).liste.map((x) => x.ref);
  if (r.type === 'verset') return (await versetEtChoix({ ref: r.ref, etat: normaliserEtatVerset(r.etat) })).liste.map((x) => x.ref);
  return null;
}
