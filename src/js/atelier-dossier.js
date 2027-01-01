// Atelier d'interprétation, lot 2 : repérer ce que contient le texte, puis rassembler le dossier (sans IA, gratuit).
// L'assemblage du texte est dans atelier-dossier-outils.js (pur, testé) ; les lectures Firestore dans dossier-briques.js.
// Ici : l'écran (pastilles, format, cases, résultat) et la lecture des données de l'application.
import { ampouleTitre } from './aides-outils.js';
import { TEXTE_CHOISIR_TACHE, commentairesDuProjet, versetsGardesTries } from './projets-outils.js';
import { echapper, messageErreur } from './commentaires-format.js';
import * as D from './donnees.js';
import { reperer } from './references.js';
import { titreDuTexte } from './atelier-outils.js';
import { indexerFormes, enrichirReperes } from './mots-racines.js';
import { amisRacine, declinaisons } from './recherche.js';
import { lexiqueDe, interpretationsDe, articlesLies, commentairesDe } from './dossier-briques.js';
import { blocDuProjet } from './projets-elements.js';
import { elementsDuDossier, insererBloc, blocContenu } from './projets-elements-outils.js';
import { assemblerAllege, LIMITES_DOSSIER, MAX_VERSETS_DOSSIER, OBJECTIF_TAILLE, NE_JAMAIS_RETIRER, tailleDossier, phraseTaille, elementsActifs, signatureDossier, limiteDossier, assembler, VERSETS_AVEC_LEXIQUE } from './atelier-dossier-outils.js';
import { croisementManquant } from './atelier-croisement-outils.js';
import { noterCommentaires, projetCourant, avantChangerProjet } from './projets.js';
import { avis } from './avis.js';
import { consignesHtml, texteConsignes, attendreConsignes, tacheEffective, rafraichirConsignes, majTaille } from './consignes.js';
import { joindre } from './consignes-outils.js';
import { lireDepotCroise } from './depot-croise.js';
import { avertirSansCroisement, avertirVersion, lexiquesDesVersets } from './atelier-croisement.js';
import { themesDuDossier } from './themes-lecture.js';
import { preparerEpreuve } from './epreuve.js';
import { fenetreSensPropre } from './epreuve-propre.js';
import { nouvelleVersionAttend } from './version-attente.js';
import { ouvrirFenetre, fermerFenetre, session } from './compte.js';
import { genererCode, garderDepot } from './depot-croise-outils.js';

// « Mes commentaires » hors projet : gardés sur l'appareil. Dans un projet : gardés avec lui (projets.js), sur tous les appareils.
// Le champ suit TOUJOURS le projet en cours (28 déc. 2026) ; sans projet, il reprend celui de l'appareil, propre à chaque compte.
const uidCourant = () => session.utilisateur?.uid || '';
const cleCommentaires = () => `atelier:mes-commentaires:${uidCourant()}`;
const lireCommentairesLocaux = () => { try { return localStorage.getItem(cleCommentaires()) || ''; } catch { return ''; } };
export const dossierInitial = () => ({ reperes: null, options: { lexique: true, articles: true, commentaires: true, themes: false, textesArticles: false }, mesCommentaires: '', projetId: null, projetUid: null, texte: '', etat: 'repos', erreur: '', allege: [], modifie: false });
// Synchronise le champ avec le projet en cours (ou l'appareil) ; rend true si le texte a changé. Appelé à chaque dessin et à chaque changement de projet.
export function suivreProjet(etat) {
  const d = etat.dossier; const c = projetCourant(); const id = c?.id || ''; const uid = uidCourant();
  d.joints = elementsDuDossier(c?.projet).map((x) => `${x.g}:${x.r}`).join('|') + blocContenu(c?.projet); // un élément coché, le format ou le script changé : le dossier est périmé
  if (d.projetId === id && d.projetUid === uid) return false;
  d.projetId = id; d.projetUid = uid; clearTimeout(minuterieC); minuterieC = null; // ce qui restait à garder l'a été avant le changement (avantChangerProjet)
  d.mesCommentaires = c ? commentairesDuProjet(c.projet) : lireCommentairesLocaux();
  if (c && !c.projet.commentairesT && d.mesCommentaires) noterCommentaires(id, d.mesCommentaires); // la phrase d'un ancien projet : reprise une seule fois
  return true;
}
// Changer de source remet la tâche proposée (un choix fait à la main reste tant que la source ne change pas) et vide le repérage de l'ancien texte.
export function reinitialiserChoix(contenu, etat) {
  const c = etat.consignes; c.choisi = false; c.tache = ''; etat.epreuve = null; etat.dossier.reperes = null;
  const z = contenu.querySelector('[data-zone-reperes]'); if (z) z.innerHTML = reperesHtml(etat.dossier);
  rafraichirConsignes(contenu, etat);
}
let minuterieC = null; // commentaires tapés, pas encore gardés
export function garderCommentaires(etat) {
  clearTimeout(minuterieC); minuterieC = null;
  const d = etat.dossier;
  if (d.projetId) noterCommentaires(d.projetId, d.mesCommentaires); // jamais dans un autre projet que celui que le champ montre
  else { try { localStorage.setItem(cleCommentaires(), d.mesCommentaires); } catch { /* stockage plein ou absent */ } }
}

const AIDE_REPERAGE = `<p>Alfamous lit ton texte et repère ce qu'il peut rassembler : des <b>versets</b> (<code>2.255</code>, <code>3:2-5</code>), des <b>racines</b> écrites en arabe sans voyelles, des <b>mots-clés</b> avec #.</p>
  <p><b>À quoi ça sert :</b> chaque mot arabe de ton texte est ramené à sa <b>racine</b> (يَعْبُدُونَ → عبد), car c'est la racine qui permet de rassembler ses occurrences, ses amis et son lexique. Seules les racines significatives sont retenues : un mot dont la racine n'a que 1 ou 2 lettres (« qui », « dans »…) est un mot de liaison, il est ignoré.</p>
  <p>Clique une pastille pour la retirer du dossier (re-clique pour la remettre). Une référence qui n'existe pas, ou un mot que le Coran ne contient pas, est marqué et n'est pas utilisé.</p>`;
const AIDE_DOSSIER = `<p>Le dossier est un texte que tu copies dans ton IA. Alfamous le construit sans IA, avec ce que l'application sait déjà : versets, occurrences, amis des racines, lexique, interprétations, articles liés.</p>
  <p>Il est toujours complet : tous tes versets gardés y sont. S'il dépasse 40 000 caractères, Alfamous retire seul, dans cet ordre, le bloc « Thèmes des passages » (si tu l'as coché), les résumés des articles, leurs commentaires, les amis les plus faibles puis les interprétations les plus anciennes, et le dit dans la page et dans le dossier. Jamais retirés : les consignes, tes commentaires et tes versets.</p>
  <p><b>Mes commentaires</b> : ta propre note pour ton IA (ce que tu cherches, ce que tu as déjà compris, une consigne). Elle est tout en haut du dossier, telle que tu l'écris, sans jamais être coupée. Dans un projet, elle est gardée avec lui, sur tous tes appareils. Les traductions de Tanzil ne sont jamais incluses.</p>
  <p><b>Copier pour mon IA</b> prépare le dossier avec l'état du moment (source, tâche, commentaires, cases) puis le copie, en un seul geste. « Voir le dossier » te laisse le relire et le corriger avant de le coller.</p>`;

const LIMITE_COMMENTAIRES = 5000;
const CASES = [['lexique', 'Le lexique et les interprétations'], ['articles', 'Les articles liés'], ['commentaires', 'Les commentaires visibles'], ['themes', 'Les thèmes des passages']];
const CASE_TEXTES = ['textesArticles', 'Joindre le texte des articles']; // décochée au départ : le texte est long, les adresses suffisent
// Ce que la case ajoute, dit dès qu'un dossier a été rassemblé (avant, les articles ne sont pas encore lus).
const tailleDesTextes = (d) => (d.tailleArticles ? ` (ajoute ${nombreFr(d.tailleArticles)} caractères)` : '');
let indexFormes = null; // formes du Coran → racines, construit une fois (114 fichiers déjà en mémoire pour les amis)
const NOM_TYPE = { verset: 'Verset', racine: 'Racine', mot: 'Mot', 'mot-cle': 'Mot-clé' };

export function dossierHtml(etat) {
  suivreProjet(etat);
  const d = etat.dossier;
  return `<div class="carte atelier-dossier">
    <h2>2. Préparer pour mon IA</h2>
    <h3 class="atelier-sous-titre">Ce que ton texte contient${ampouleTitre('Repérage du texte', AIDE_REPERAGE)}</h3>
    <p><button type="button" class="btn" data-reperer>Repérer</button></p>
    <div data-zone-reperes>${reperesHtml(d)}</div>
    ${consignesHtml(etat)}
    <h3 class="atelier-sous-titre">Le dossier à copier${ampouleTitre('Le dossier', AIDE_DOSSIER)}</h3>
    <label>Mes commentaires <small>(ta note pour ton IA : en tête du dossier, jamais coupée)</small><textarea name="dossier-mes-commentaires" data-aide="atelier-commentaires" data-mes-commentaires rows="3" maxlength="${LIMITE_COMMENTAIRES}">${echapper(d.mesCommentaires)}</textarea></label>
    <div class="atelier-cases">${[...CASES, CASE_TEXTES].map(([k, n]) => `<label class="case-ligne"><input type="checkbox" name="dossier-${k}" data-aide="non" data-option="${k}"${d.options[k] ? ' checked' : ''}> <span>${n}${k === 'textesArticles' ? `<small data-taille-articles>${tailleDesTextes(d)}</small>` : ''}</span></label>`).join('')}</div>
    <p><button type="button" class="btn principal" data-rassembler>Copier pour mon IA</button></p>
    <div data-zone-dossier>${resultatHtml(etat)}</div>
  </div>`;
}

// Projet Contenu sans verset gardé : ne rien trouver est normal.
const contenuSansVersetGarde = (d) => { const c = projetCourant(); return !!c && c.id === d.projetId && c.projet.type === 'contenu' && !versetsGardesTries(c.projet).length; };

function reperesHtml(d) {
  if (!d.reperes) return '<p class="aide">Clique « Repérer » pour voir ce qu\'Alfamous trouve dans ton texte.</p>';
  if (!d.reperes.length && contenuSansVersetGarde(d)) return '<p class="aide">Aucun verset : le dossier porte le format, le script et les éléments cochés.</p>';
  if (!d.reperes.length) return '<p class="aide">Rien de repéré : écris un verset (<code>2.255</code>), une racine en arabe (<code>عبد</code>) ou un #mot-clé, puis repère à nouveau.</p>';
  const sens = (x) => (!x.ok ? 'introuvable' : x.type === 'mot' ? (x.inconnu ? 'racine introuvable' : x.liaison ? `mot de liaison (${x.racine})` : `→ racine ${x.racine}`) : x.liaison ? 'mot de liaison' : '');
  const titre = (x) => (!x.ok ? 'Introuvable dans le Coran' : x.liaison ? 'Mot de liaison, mis de côté : clique pour l’ajouter quand même' : x.inconnu ? 'Ce mot n’est pas dans le Coran : sa racine est inconnue' : x.retire ? 'Retiré du dossier : clique pour le remettre' : 'Dans le dossier : clique pour le retirer');
  return `<div class="atelier-reperes">${d.reperes.map((x) => `<button type="button" class="atelier-repere${x.retire ? ' retire' : ''}${x.ok && !x.inconnu ? '' : ' refuse'}" data-repere="${echapper(x.cle)}" aria-pressed="${!x.retire && x.ok}"${x.ok && !x.inconnu ? '' : ' disabled'} title="${echapper(titre(x))}"><small>${NOM_TYPE[x.type]}</small> <span dir="auto">${echapper(x.cle)}</span> <small>${echapper(sens(x))}</small></button>`).join('')}</div>${compteReperes(d.reperes)}`;
}

// « N repérés, dont M dans le dossier » : la liste défile dans son cadre quand elle est longue.
function compteReperes(l) {
  const dedans = l.filter((x) => x.ok && !x.inconnu && !x.retire).length;
  return `<p class="aide" role="status">${l.length} repéré${l.length > 1 ? 's' : ''}, dont ${dedans} dans le dossier.</p>`;
}

// Après « Copier » ou « Télécharger » : la suite, sans nommer d'abonnement obligatoire.
function etMaintenantHtml(etat) {
  let dernier = 'Reviens dans Alfamous et colle ici toute sa réponse, fiche comprise : Alfamous la compare au dossier avant que tu publies.';
  if (tacheEffective(etat) === 'contenu') { // le script va dans le projet : la réponse ne se colle pas ici
    const c = projetCourant();
    dernier = c && c.projet.type === 'contenu' ? `Copie le script et colle-le dans le champ Script de ton projet. <a href="#/projet/${echapper(c.id)}">Ouvrir la page du projet</a>`
      : 'Copie le script et colle-le dans le champ Script d’un projet Contenu.';
  }
  return `<div class="atelier-suite" data-et-maintenant role="region" aria-label="Et maintenant ?">
    <h3>Et maintenant ?</h3>
    <ol>
      <li>Ouvre l’IA de ton choix (Claude, ChatGPT, Gemini ou une autre).</li>
      <li>Colle le texte dans une nouvelle conversation et envoie-le. Ton IA peut transformer un long collage en fichier joint : c’est normal, envoie-le.</li>
      <li>Elle répond d’abord par une fiche de contrôle. Lis-la, puis laisse-la continuer ; discute avec elle et écris « rédige » quand tu es prêt.</li>
      <li>Si ton IA dit qu’elle ne peut pas ouvrir une page, colle-lui le texte de cette page.</li>
      <li>${dernier}</li>
    </ol>
    <button type="button" class="lien-bouton" data-masquer-suite>Masquer</button>
  </div>`;
}

const nombreFr = (n) => Number(n).toLocaleString('fr-CA');
const marquer = (etat) => { etat.dossier.signature = signatureDossier(etat, tacheEffective(etat)); };

function resultatHtml(etat) {
  const d = etat.dossier;
  if (d.etat === 'charge') return '<p class="aide" role="status">Rassemblement du dossier…</p>';
  if (d.etat === 'erreur') return `<p class="message erreur" role="alert">${echapper(d.erreur)} <button type="button" class="lien-bouton" data-rassembler>Réessayer</button></p>`;
  if (d.etat !== 'pret') return '<p class="aide">Touche « Copier pour mon IA » : le dossier est préparé avec l’état du moment, puis copié. Tu pourras ensuite le relire sous « Voir le dossier ».</p>';
  const allege = d.allege?.length ? `<p class="aide" data-allege role="status">Dossier allégé pour tenir en ${nombreFr(OBJECTIF_TAILLE)} caractères : j’ai retiré ${d.allege.map(echapper).join(' ; ')}. Jamais retirés : ${NE_JAMAIS_RETIRER}.</p>` : '';
  const refus = d.refuse ? '<p class="message erreur" role="alert" data-copie-refusee>Ton navigateur a refusé la copie automatique. Le dossier est prêt ci-dessous : touche « Copier » pour le mettre dans ton presse-papiers. <button type="button" class="btn principal" data-copier-pret>Copier</button></p>' : '';
  return `<p class="croiser-alerte" data-dossier-ancien role="status" hidden>Dossier d’avant : tu as changé la source, la tâche, tes commentaires ou une case depuis. Touche « Copier pour mon IA » : il sera refait.</p>
    ${refus}${allege}
    <details class="atelier-voir"${d.refuse || d.ouvert ? ' open' : ''}><summary>Voir le dossier</summary>
      <label>Texte à copier-coller dans ton IA<textarea name="dossier" data-aide="non" class="dossier" rows="14" spellcheck="false">${echapper(d.texte)}</textarea></label>
      <p class="aide">Les consignes sont en haut, avant la ligne <code>=== DOSSIER ===</code>. Tu peux corriger le texte : « Copier pour mon IA » te demandera avant de le refaire.</p>
    </details>
    <p class="aide" data-taille-dossier aria-live="polite">${echapper(phraseTaille(tailleDossier(d.texte, limiteDossier(d))))}</p>
    <p><button type="button" class="btn" data-telecharger-dossier>Télécharger (.md)</button></p>
    ${d.copie ? etMaintenantHtml(etat) : ''}`;
}

// ---------- Lecture ----------
async function repererTexte(etat) {
  const [sourates, R] = await Promise.all([D.sourates(), D.racines()]);
  const liste = reperer(etat.texte, { sourates, racines: new Set(Object.keys(R)) });
  if (!indexFormes) indexFormes = indexerFormes(await D.toutLeTexte());
  const reperes = enrichirReperes(liste, indexFormes);
  const avant = new Map((etat.dossier.reperes || []).map((x) => [x.cle, x.retire]));
  etat.dossier.reperes = reperes.map((x) => ({ ...x, retire: avant.has(x.cle) ? avant.get(x.cle) : !!x.retireParDefaut }));
}

async function lireVersets(refs, textesDe) {
  const sortie = [];
  for (const ref of refs) {
    const [s, v] = ref.split(':').map(Number);
    const x = (await textesDe(s)).versets.find((e) => e.v === v);
    sortie.push(x ? { ref, ar: x.ar, tr: x.tr } : { ref, introuvable: true });
  }
  return sortie;
}

// Chaque lecture qui échoue est signalée en tête du dossier et ne bloque pas le reste.
async function essayer(incomplets, quoi, f, defaut = null) {
  try { return await f(); } catch (e) { incomplets.push(`${quoi} : ${messageErreur(e)}`); return defaut; }
}

// Les éléments joints au projet et cochés (lot C) : leur place est réservée, puis le bloc est posé avant la fin du dossier.
async function lire(etat) {
  const manques = [];
  const bloc = etat.dossier.projetId ? await blocDuProjet(manques, { contenu: tacheEffective(etat) === 'contenu' }) : '';
  etat.placeJointe = bloc.length;
  const texte = await lireDonnees(etat);
  return insererBloc(manques.length ? `Dossier incomplet : ${manques.join(' ; ')}.\n${texte}` : texte, bloc);
}
async function lireDonnees(etat) {
  const d = etat.dossier; const lim = LIMITES_DOSSIER; const incomplets = [];
  d.allege = []; d.refuse = false; d.tailleArticles = 0;
  etat.cibleDossier = Math.max(5000, OBJECTIF_TAILLE - (texteConsignes(etat) || '').length - 250 - (etat.placeJointe || 0)); // les consignes et la fin du dossier comptent dans les 40 000
  if (etat.source?.erreur) incomplets.push(`La source choisie n'a pas pu être lue (${etat.source.erreur}) : seul le texte présent est utilisé.`);
  if (etat.epreuve && tacheEffective(etat) === 'eprouver') { const r = await preparerEpreuve(etat, etat.epreuve); if (!r.vide) { d.depot = r.depot; return r.texte; } }
  if (etat.source?.depot) { d.depot = null; return lireDepotCroise(etat, incomplets); } // dépôt version 4 d'un croisement
  await repererTexte(etat); // le texte a pu changer depuis le dernier repérage ; les pastilles retirées le restent
  const el = elementsActifs(d.reperes);
  const refs = el.versets;
  const maxVersets = MAX_VERSETS_DOSSIER; // filet de sécurité : aucune sourate ne le dépasse
  if (refs.length > maxVersets) incomplets.push(`Trop de versets (${refs.length}) : les ${maxVersets} premiers seulement.`);
  const gardes = refs.slice(0, maxVersets);
  // Racines du dossier : celles écrites telles quelles et celles trouvées derrière les mots (une seule fois chacune).
  const racines = el.racines;
  const rep = { mots: el.mots, motsCles: el.motsCles };

  const textes = racines.length ? await D.toutLeTexte() : null; // 114 fichiers, gardés en mémoire
  const R = racines.length ? await D.racines() : {};
  const versets = await lireVersets(gardes, D.texte);
  if (d.options.lexique) {
    await Promise.all(versets.filter((v) => !v.introuvable).slice(0, lim.versetsInterprets).map(async (v) => {
      v.interpretations = await interpretationsDe(v.ref).then((defs) => ({ defs }), (e) => ({ defs: [], erreur: messageErreur(e) }));
    }));
  }
  const blocs = [];
  for (const r of racines) {
    const occ = R[r] || [];
    const rs = [...new Set(occ.map((z) => z.split(':').slice(0, 2).join(':')))];
    const dec = occ.length ? declinaisons(textes, r) : { formes: [] };
    const exemples = await lireVersets(rs.slice(0, lim.exemples), D.texte);
    blocs.push({
      racine: r, total: occ.length, nbVersets: rs.length, refs: rs, formes: dec.formes, exemples,
      amis: occ.length ? amisRacine(textes, r) : { liste: [] }, contigus: occ.length ? amisRacine(textes, r, { distanceMax: 1 }) : { liste: [] },
      lexique: d.options.lexique ? await lexiqueDe(r).then((defs) => ({ defs }), (e) => ({ defs: [], erreur: messageErreur(e) })) : null,
    });
  }
  // Les versets du dossier apportent le lexique de leurs racines (celles écrites sont déjà dans « blocs »).
  let lexiquesVersets = [];
  const lus = versets.filter((v) => !v.introuvable);
  if (d.options.lexique && lus.length && lus.length <= VERSETS_AVEC_LEXIQUE) {
    lexiquesVersets = await essayer(incomplets, 'Lexique des racines des versets indisponible', () => lexiquesDesVersets(lus.map((v) => v.ref), racines), []);
  }
  let articles = null; let commentaires = null;
  if (d.options.articles || d.options.commentaires) {
    const liste = await essayer(incomplets, 'Articles liés indisponibles', () => articlesLies({ racines, refs: gardes }), []);
    if (d.options.articles) articles = liste;
    if (d.options.commentaires) commentaires = await essayer(incomplets, 'Commentaires indisponibles', () => commentairesDe(liste, 5), []);
  }
  // Bloc facultatif de la carte des thèmes (décoché au départ) : les thèmes des versets du dossier, puis ceux de chaque racine.
  const themes = await themesDuDossier(d.options, [...(gardes.length ? [{ titre: 'Les versets du dossier', refs: gardes }] : []), ...blocs.map((b) => ({ titre: `Racine ${b.racine}`, refs: b.refs }))], incomplets);
  const donnees = { texteEntier: tacheEffective(etat) === 'reviser', titre: titreDuTexte(etat.texte), texte: etat.texte, date: new Date().toLocaleString('fr-CA'), reperes: rep, versets, racines: blocs, lexiquesVersets, articles, textesArticles: d.options.textesArticles, commentaires, themes, mesCommentaires: d.mesCommentaires, incomplets };
  d.tailleArticles = articles?.length ? assembler({ ...donnees, textesArticles: true }).length - assembler({ ...donnees, textesArticles: false }).length : 0;
  const al = assemblerAllege(donnees, etat.cibleDossier);
  const texte = al.texte; d.allege = al.retires;
  // Fin du dossier : le code que l'IA doit recopier (consignes version 4). Ce dossier ne numérote pas ses versets : pas de preuve.
  const code = genererCode();
  d.depot = { genre: 'classique', code, preuves: [], nbVersets: versets.length, refs: [], racine: '', communs: {}, le: Date.now() };
  garderDepot(localStorage, d.depot);
  return `${texte}\n\nPREUVES DEMANDÉES : aucune (ce dossier ne numérote pas ses versets).\nFIN DU DOSSIER. Code : ${code}`;
}

// Lot F : met dans le texte à copier le dépôt de l'épreuve (consignes « Éprouver un sens » + versets restants).
// Rend le résultat de preparerEpreuve ({ vide } quand rien ne reste : l'appelant propose alors tous les versets).
export async function lancerEpreuve(contenu, etat, ep) {
  const c = etat.consignes; const d = etat.dossier;
  const r = await preparerEpreuve(etat, ep);
  if (r.vide) return r;
  await attendreConsignes(etat);
  etat.epreuve = ep; c.tache = 'eprouver'; c.choisi = true;
  d.haut = texteConsignes(etat); d.texte = joindre(d.haut, r.texte); d.depot = r.depot; d.etat = 'pret'; d.copie = false; d.allege = []; d.refuse = false; d.modifie = false; marquer(etat);
  const z = contenu.querySelector('[data-zone-dossier]'); if (z) z.innerHTML = resultatHtml(etat);
  await rafraichirConsignes(contenu, etat);
  z?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return r;
}

// ---------- Écran ----------
let lie = null;
export function brancherDossier(contenu, etat) {
  if (lie === contenu) return;
  lie = contenu;
  const dans = (e) => e.target.closest?.('.atelier-dossier');
  const zoneR = () => contenu.querySelector('[data-zone-reperes]');
  const zoneD = () => contenu.querySelector('[data-zone-dossier]');
  const dessinerR = () => { const z = zoneR(); if (z) z.innerHTML = reperesHtml(etat.dossier); };
  const dessinerD = () => { const z = zoneD(); if (z) z.innerHTML = resultatHtml(etat); const t = contenu.querySelector('[data-taille-articles]'); if (t) t.textContent = tailleDesTextes(etat.dossier); };
  const dessinerSuite = () => { const z = zoneD(); if (z && !z.querySelector('[data-et-maintenant]')) z.insertAdjacentHTML('beforeend', etMaintenantHtml(etat)); };
  const msg = (t) => { const m = contenu.querySelector('[data-msg]'); if (m) m.textContent = t; };
  // Dossier d'avant (26 déc. 2026) : le champ garde l'ancien dossier quand on change de source ou de tâche ; on le dit au-dessus.
  const veiller = setInterval(() => {
    if (!contenu.isConnected) { clearInterval(veiller); return; }
    const a = contenu.querySelector('[data-dossier-ancien]'); const d = etat.dossier;
    if (a && d.etat === 'pret' && d.signature) a.hidden = d.signature === signatureDossier(etat, tacheEffective(etat));
  }, 400);

  // Commentaires : gardés avec le projet en cours (envoi différé), ou sur l'appareil hors projet. Gardés avant tout changement de projet.
  if (!globalThis.__dossierProjet) {
    globalThis.__dossierProjet = true;
    avantChangerProjet(() => { if (minuterieC) garderCommentaires(etat); });
    document.addEventListener('projet-change', () => { if (suivreProjet(etat)) { const champ = document.querySelector('[data-mes-commentaires]'); if (champ) champ.value = etat.dossier.mesCommentaires; } });
  }

  // Prépare le dossier avec l'état du moment : rend true s'il est prêt, false si un contrôle s'est arrêté (le message le dit).
  async function preparer(b) {
    const d = etat.dossier;
    if (!etat.texte.trim() && !(etat.consignes.tache === 'eprouver' && !etat.epreuve)) { msg('Écris ou choisis d’abord un texte à étudier.'); return false; }
    msg('');
    if (nouvelleVersionAttend() && !etat.versionIgnoree) { avertirVersion(etat, b); return false; }
    if (etat.consignes.tache === 'eprouver' && !etat.epreuve) { sensPropre(contenu, etat, msg, dessinerD); return false; }
    if (etat.consignes.etat === 'charge') { msg('Je lis encore les consignes…'); b.disabled = true; await attendreConsignes(etat); b.disabled = false; msg(''); }
    if (etat.consignes.etat === 'erreur') { msg('Les consignes n’ont pas pu être lues : clique « Réessayer », ou « Continuer sans consigne » pour que le dossier parte seul.'); contenu.querySelector('[data-consignes]')?.scrollIntoView({ block: 'nearest' }); return false; }
    if (etat.consignes.etat === 'pret' && !etat.consignes.choisi) {
      try { await repererTexte(etat); } catch { /* le dossier le redira */ }
      dessinerR(); await rafraichirConsignes(contenu, etat);
      if (!tacheEffective(etat) || etat.source?.tacheProjet === 'choisir') { msg(etat.source?.tacheProjet === 'choisir' ? `${etat.source.phraseTache || TEXTE_CHOISIR_TACHE} Sans choix, le dossier partirait sans consigne : choisis une tâche, ou « Aucune consigne ».` : 'Choisis d’abord ce que doit faire ton IA (ou « Aucune consigne »), dans « Que doit faire ton IA ? ».'); contenu.querySelector('[data-consigne-tache]')?.focus(); return false; }
    }
    try { await repererTexte(etat); dessinerR(); } catch { /* le dossier le redira */ } // « Croiser les mots » a besoin du verset, même sans avoir touché « Repérer »
    const manque = croisementManquant(etat, tacheEffective(etat));
    if (manque) { avertirSansCroisement(etat, manque, b); return false; }
    d.copie = false; d.etat = 'charge'; dessinerD();
    const bouton = contenu.querySelector('button.principal[data-rassembler]'); if (bouton) bouton.disabled = true;
    try { const seul = await lire(etat); d.haut = texteConsignes(etat); d.texte = joindre(d.haut, seul); d.etat = 'pret'; d.modifie = false; marquer(etat); } catch (err) { d.etat = 'erreur'; d.erreur = `Le dossier n’a pas pu être rassemblé : ${messageErreur(err)}`; }
    if (bouton) bouton.disabled = false;
    dessinerR(); dessinerD(); await rafraichirConsignes(contenu, etat);
    return d.etat === 'pret';
  }

  // Un seul geste : préparer puis copier. La copie part dans le geste du membre (Safari iPhone l'exige) : le presse-papiers reçoit
  // une promesse, résolue quand le dossier est prêt. Refusée : le dossier est montré, avec un bouton « Copier ».
  async function copierPourIA(b) {
    const d = etat.dossier;
    garderCommentaires(etat);
    if (d.etat === 'pret' && d.modifie) { // le membre a corrigé le dossier à la main : on demande avant de le refaire
      ouvrirFenetre(`<h2>Tu as corrigé le dossier</h2>
        <p>Le refaire effacerait tes corrections. Veux-tu copier ton dossier corrigé tel quel, ou le refaire avec l’état d’aujourd’hui (source, tâche, commentaires, cases) ?</p>
        <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn" data-refaire-dossier>Refaire le dossier</button><button type="button" class="btn principal" data-copier-corrige>Copier mon dossier corrigé</button></div>`);
      return;
    }
    let arret = false;
    const pret = preparer(b);
    const texte = pret.then((ok) => { if (!ok) { arret = true; throw new Error('arret'); } return etat.dossier.texte; });
    const blob = texte.then((t) => new Blob([t], { type: 'text/plain' }));
    texte.catch(() => {}); blob.catch(() => {}); // un contrôle qui arrête la copie n'est pas une erreur : rien dans la console
    try {
      if (navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })]);
      else await navigator.clipboard.writeText(await texte);
    } catch (err) {
      await pret.catch(() => false);
      if (arret || etat.dossier.etat !== 'pret') return; // un contrôle s'est arrêté, ou le dossier a échoué : le message est déjà dit
      d.refuse = true; d.copie = false; dessinerD(); return;
    }
    d.refuse = false; d.copie = true; dessinerD();
    avis(`Dossier copié (${nombreFr(d.texte.length)} caractères) : colle-le dans ton IA.`, { duree: 4000 });
  }

  contenu.addEventListener('click', async (e) => {
    if (!dans(e)) return;
    const b = e.target.closest('button'); if (!b) return;
    const d = etat.dossier;
    // « Copier » est l'outil commun sous le champ (champs.js) : on y ajoute « Et maintenant ? ».
    if (b.dataset.outil === 'copier' && b.closest('.outils-champ')?.previousElementSibling?.matches?.('textarea.dossier')) { d.copie = true; dessinerSuite(); return; }
    if ('masquerSuite' in b.dataset) { d.copie = false; zoneD()?.querySelector('[data-et-maintenant]')?.remove(); return; }
    if ('reperer' in b.dataset) {
      b.disabled = true;
      try { await repererTexte(etat); } catch (err) { msg(messageErreur(err)); } finally { b.disabled = false; }
      dessinerR();
    } else if (b.dataset.repere !== undefined) {
      const x = d.reperes?.find((y) => y.cle === b.dataset.repere); if (x) { x.retire = !x.retire; dessinerR(); }
    } else if ('rassembler' in b.dataset) {
      await copierPourIA(b);
    } else if ('copierPret' in b.dataset) {
      try { await navigator.clipboard.writeText(contenu.querySelector('textarea.dossier')?.value ?? d.texte); d.refuse = false; d.copie = true; dessinerD(); avis('Dossier copié : colle-le dans ton IA.', { duree: 4000 }); }
      catch { msg('La copie a encore été refusée : ouvre « Voir le dossier », sélectionne tout le texte et copie-le à la main, ou télécharge le fichier (.md).'); }
    } else if ('telechargerDossier' in b.dataset) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([contenu.querySelector('textarea.dossier').value], { type: 'text/markdown;charset=utf-8' }));
      a.download = 'dossier-atelier.md'; a.click(); d.copie = true; dessinerSuite(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
  });
  // Les boutons de la fenêtre « Tu as corrigé le dossier » sont hors de la page : écoute au niveau du document, une seule fois.
  if (!globalThis.__dossierFenetre) {
    globalThis.__dossierFenetre = true;
    document.addEventListener('click', (e) => {
      const b = e.target.closest?.('#fenetre [data-refaire-dossier], #fenetre [data-copier-corrige]'); if (!b) return;
      const d = etat.dossier;
      if ('refaireDossier' in b.dataset) { fermerFenetre(); d.modifie = false; document.querySelector('.atelier-dossier button.principal[data-rassembler]')?.click(); }
      else { fermerFenetre(); navigator.clipboard.writeText(d.texte).then(() => { d.copie = true; avis('Ton dossier corrigé est copié : colle-le dans ton IA.', { duree: 4000 }); const z = document.querySelector('[data-zone-dossier]'); if (z && !z.querySelector('[data-et-maintenant]')) z.insertAdjacentHTML('beforeend', etMaintenantHtml(etat)); }, () => avis('La copie a été refusée : ouvre « Voir le dossier » et copie le texte à la main.')); }
    });
  }
  contenu.addEventListener('change', (e) => {
    if (dans(e) && e.target.dataset.option) etat.dossier.options[e.target.dataset.option] = e.target.checked;
  });
  contenu.addEventListener('input', (e) => {
    if (dans(e) && 'mesCommentaires' in e.target.dataset) { etat.dossier.mesCommentaires = e.target.value; clearTimeout(minuterieC); minuterieC = setTimeout(() => garderCommentaires(etat), 600); return; }
    if (!dans(e) || e.target.name !== 'dossier') return;
    etat.dossier.texte = e.target.value; etat.dossier.modifie = true;
    majTaille(contenu, etat);
  });
}

// Correction 4 : éprouver son propre sens, sans étude. La racine proposée vient du texte repéré.
function sensPropre(contenu, etat, msg, dessinerD) {
  const racine = (etat.dossier.reperes || []).find((x) => x.type === 'racine' && !x.retire)?.cle || '';
  fenetreSensPropre({ racine: String(racine).replace(/^r:/, '') }, async (ep) => {
    const d = etat.dossier; d.etat = 'charge'; d.copie = false; dessinerD();
    try { await lancerEpreuve(contenu, etat, { racine: ep.racine, sens: ep.sens, tous: true }); }
    catch (err) { d.etat = 'erreur'; d.erreur = `L’épreuve n’a pas pu être préparée : ${messageErreur(err)}`; msg(d.erreur); }
  });
}
