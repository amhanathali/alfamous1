// Atelier d'interprétation : projets de recherche, lot 2. La page d'un projet (#/projet/<id>) : sa question, ses recherches,
// les versets gardés et écartés, les articles liés et la taille du dossier. Les calculs sont dans projets-outils.js ; l'état
// (copie locale, envoi à Firebase) est dans projets.js. Un projet est privé : seul son titulaire l'ouvre.
import { titreAffiche } from './projets-titres.js';
import { carteCompacte } from './carte-verset.js';
import { session, ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { bdiArabe } from './arabe-isole.js';
import { avis } from './avis.js';
import { ampouleTitre } from './aides-outils.js';
import * as D from './donnees.js';
import { indexerTexte, refPoint } from './croiser-outils.js';
import { articlesDuDossier, versetsDeLaRecherche } from './depot-croise.js';
import { LIMITES, versetsApportesSeuls, chiffres, vuePage, versetsGardesTries, versetsEcartes, articlesEcartes, etatTaille, versetsMax, TAILLE } from './projets-outils.js';
import { racinesDejaLues } from './recherche-refs.js';
import { rechercheDeDepart, tacheAffichee, phraseChoisir } from './projets-depart-outils.js';
import { entrerProjet, projetCourant, quitterProjet, retirerRechercheDuProjet, ecarterArticleDuProjet, decider, renommerProjet, reactiverProjet, supprimerArchive, projetArchive, projetActif, changerType } from './projets.js';
import { typeDe, LIBELLES_TYPE, RESULTATS_TYPE, TYPES_OFFERTS, AIDE_TYPES, choixTypeHtml } from './projets-types.js';
import { PHRASE_LIMITE } from './projets-archives.js';
import { ligneRecherche } from './projet-page-outils.js';
import { etapeProjet } from './projets-etape-outils.js';
import { mettreEnAvant, demanderArchive, demanderSuppression, fenetreRattacher } from './projets-etape.js';
import { articleDe, titreARenommer } from './projets-article-outils.js';
import { LIMITES as LIMITES_ARTICLE } from './articles-outils.js';
import { LIMITES_LIVRES as LIMITES_LIVRE } from './livres-outils.js';
import { carteResultat, boutonContenu, chargerResultat, clicResultat, saisieResultat, collageResultat, renommerLivre, titreDuLivre, resultatPerdu, garderScript, scriptTape } from './projets-resultat.js';
import { carteElements, clicElement, saisieElement } from './projets-elements.js';
import { elementsJoints, contenuSansVerset } from './projets-elements-outils.js';
import { carteArticle, verifierArticle, ecrireDepuisProjet, renommerArticle, titreDeLArticle } from './projets-article.js';
import { titreProjet } from './barre-projet-outils.js';

const AIDE = `<p>Un <b>projet</b> réunit tes recherches sur une même question. Il est gardé pour toi seul, sur tous tes appareils.</p>
  <p>Tu as 10 projets actifs au plus : « Archiver » range un projet sans rien perdre ; « Projets archivés », dans la barre du bas, les retrouve.</p>
  <p><b>Les versets</b> : ceux que tu gardes iront dans le dossier ; ceux que tu écartes y restent absents, même si une autre recherche les ramène. <b>Les articles</b> liés sont ceux qui parlent des racines ou des versets du projet : écarte ceux qui ne servent pas.</p>
  <p>« Préparer pour mon IA » ouvre l'Atelier avec ce projet : tu copies le dossier dans ton IA, puis tu colles sa réponse pour la faire contrôler.</p>`;
const AIDE_TAILLE = `<p>L'IA lit un dossier de 40 000 caractères au plus, consignes comprises (environ ${TAILLE.reserve.toLocaleString('fr-CA')} caractères). Chaque verset ajoute environ ${TAILLE.parVerset} caractères. Le chiffre ici est une estimation ; la vraie taille s'affiche dans l'Atelier.</p>
  <p>Trop long ? Écarte des versets, ou décoche « textes des articles » dans l'Atelier.</p>`;

let idx = null;
const index = async () => (idx ??= indexerTexte(await D.toutLeTexte()));
let filtre = { gardes: '', ecartes: '' };
const PAS_VERSETS = 10; // la page défile (aucun cadre) : dix versets, puis « Afficher la suite »
let montres = { gardes: PAS_VERSETS, ecartes: PAS_VERSETS };
let articles = { cle: '', liste: null, erreur: '', autres: 0 }; // articles liés : relus seulement si les racines ou les versets changent
let monte = null;

const nombre = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;
const lienRecherche = (r) => {
  if (r.cle?.startsWith('#/')) return r.cle;
  if (r.type === 'racine') return `#/q/${encodeURIComponent(`r:${r.racine}`)}`;
  if (r.type === 'verset') return `#/tafsir/${encodeURIComponent(r.ref)}`;
  if (r.type === 'texte') return `#/q/${encodeURIComponent(r.q)}`;
  return '';
};

// ---------- Les morceaux de la page ----------
const AIDE_DEPART = '<p>La première recherche du projet. Elle décide de ce que ton IA fera : interpréter un verset, étudier une racine, un mot ou une expression. Un projet Article propose d\'écrire un article ; l\'Atelier te laisse choisir autre chose.</p><p>Pour plusieurs versets, plusieurs racines ou une sourate, rien n\'est deviné : tu choisis dans l\'Atelier. Si tu retires cette recherche, la suivante prend sa place.</p>';
// Une ligne repliable de la fiche : fermée au départ, gardée ouverte quand la page se redessine.
const bloc = (cle, titre, corps, classe = '') => `<details class="carte proj-carte proj-bloc${classe}" data-proj-bloc="${cle}"><summary>${titre}</summary>${corps}</details>`;
const redacteur = () => session.niveau >= 1;

// L'étape suivante de ce projet : c'est son seul bouton principal (projets-etape-outils.js).
const etapeDe = (p, id) => etapeProjet({ type: typeDe(p, racinesDejaLues()), vide: !preparable(p, id), article: !!articleDe(p), resultat: !!p.resultat && !resultatPerdu(p) });
const ajouterRecherche = '<p><a class="btn" href="#/" data-etape-recherche>Ajouter une recherche</a></p>';

// Sous le titre : ce que le projet produit. Exploration : on le choisit ici ; les autres : le résultat attendu et son geste.
function produireHtml(p, id) {
  const type = typeDe(p, racinesDejaLues());
  if (type === 'exploration') {
    const choix = TYPES_OFFERTS.filter((t) => t !== 'exploration' && (redacteur() || t === 'mot' || t === 'verset'));
    return `<div class="carte proj-carte"><h2>Que veux-tu produire ? ${ampouleTitre('Types de projet', AIDE_TYPES)}</h2>
      <div class="filtres proj-produire">${choix.map((t) => `<button type="button" data-proj-produire="${t}">${LIBELLES_TYPE[t]}</button>`).join('')}</div>
      <p class="aide">Le projet prend ce type ; rien n'est perdu.</p></div>${preparable(p, id) ? '' : ajouterRecherche}`;
  }
  const fixe = p.resultat && !resultatPerdu(p);
  const agir = (type === 'mot' || type === 'verset') && !fixe;
  return `<p class="proj-attendu">Résultat attendu : ${echapper(RESULTATS_TYPE[type])}${fixe ? '' : ' <button type="button" class="lien-bouton" data-proj-type>Changer</button>'}</p>
    ${agir && preparable(p, id) ? `<p><a class="btn" data-proj-interpreter href="#/atelier?projet=${echapper(id)}">Interpréter</a></p>` : ''}
    ${etapeDe(p, id) === 'recherche' ? ajouterRecherche : ''}
    ${etapeDe(p, id) === 'dossier' ? `<p><a class="btn" data-proj-dossier href="#/atelier?projet=${echapper(id)}">Préparer pour mon IA</a></p>` : ''}
    ${agir ? '<p><button type="button" class="lien-bouton" data-proj-rattacher>Rattacher une interprétation déjà publiée</button></p>' : ''}`;
}

// La première recherche est celle de départ : elle décide de ce que l'IA fera.
const departHtml = (p) => {
  const depart = rechercheDeDepart(p);
  const ancienne = p.question.texte ? `<p class="proj-phrase">${echapper(p.question.texte)}</p>` : ''; // la phrase d'un ancien projet part encore dans le dossier
  return `<h3>Recherche de départ ${ampouleTitre('Recherche de départ', AIDE_DEPART)}</h3>
    <p>${depart ? `<b class="proj-cible">${bdiArabe(echapper(titreAffiche(depart, racinesDejaLues())))}</b>` : '<span class="discret">Aucune recherche pour l\'instant.</span>'}</p>${ancienne}`;
};
const recherchesHtml = (p) => bloc('recherches', `<h2>Recherches (${p.recherches.length}) ${ampouleTitre('Recherches du projet', '<p>Les recherches de ce projet. Quand tu en retires une, Alfamous te demande si tu retires aussi les versets qu\'elle seule a apportés.</p>')}</h2>`, `${departHtml(p)}
  ${p.recherches.length
    ? `<ul class="proj-recherches">${p.recherches.map((r) => ligneRecherche({ id: r.id, titre: titreAffiche(r, racinesDejaLues()), lien: lienRecherche(r), nb: r.nb })).join('')}</ul>`
    : '<p class="aide">Aucune recherche pour l\'instant. Fais une recherche (ou croise des mots), puis touche « Ajouter à un projet ».</p>'}
  <p><a class="btn" href="#/">+ Ajouter une recherche</a></p>`);

// La carte commune, sans « Choisir » : sur la page d'un projet, l'action est « Écarter » ou « Remettre ».
const carteDe = (r, textes) => { const [s, v] = r.split(':').map(Number); const x = textes.get(r); return carteCompacte(s, v, x && { v, ar: x.ar, page: x.page }, { choisir: false }); };
function listeVersets(refs, genre, textes) {
  const f = filtre[genre].trim().toLowerCase();
  const vus = refs.filter((r) => !f || refPoint(r).includes(f) || r.includes(f));
  const bouton = genre === 'gardes' ? 'Écarter' : 'Remettre';
  const montrer = vus.slice(0, montres[genre]);
  return `<label>Filtrer les versets<input type="search" data-proj-filtre="${genre}" data-aide="non" placeholder="ex. 68:35" value="${echapper(filtre[genre])}"></label>
    <p class="aide" role="status">${montrer.length} affichés / ${refs.length}</p>
    <div class="proj-versets proj-etales" data-proj-defile-genre="${genre}" role="region" aria-label="${genre === 'gardes' ? 'Versets gardés' : 'Versets écartés'}">${vus.length ? montrer.map((r) => `<div class="proj-verset">${carteDe(r, textes)}
      <div class="proj-verset-tete"><button type="button" class="lien-bouton" data-proj-${genre === 'gardes' ? 'ecarter' : 'garder'}="${r}" aria-label="${bouton} le verset ${r}">${bouton}</button></div></div>`).join('') : '<p class="aide">Rien ne correspond.</p>'}</div>${vus.length > montrer.length ? `<p><button type="button" class="btn" data-proj-suite="${genre}">Afficher la suite</button></p>` : ''}`;
}
const versetsHtml = (p, textes) => {
  const g = versetsGardesTries(p); const e = versetsEcartes(p);
  return `<details class="carte proj-carte proj-bloc" data-proj-bloc="versets"><summary><h2>Versets gardés (${g.length}) ${ampouleTitre('Versets du projet', '<p>Ces versets iront dans le dossier, une seule fois chacun, même si plusieurs recherches les donnent. « Écarter » le retire du dossier ; un verset écarté ne revient pas tout seul quand tu ajoutes une autre recherche.</p>')}</h2></summary>
    ${g.length ? listeVersets(g, 'gardes', textes) : '<p class="aide">Aucun verset gardé. Ajoute une recherche : ses versets sont choisis d\'un coup.</p>'}
    ${e.length ? `<h3>Versets écartés (${e.length})</h3>${listeVersets(e, 'ecartes', textes)}` : ''}</details>`;
};
const articlesHtml = (p) => {
  let corps;
  const ecartes = new Set(articlesEcartes(p));
  if (articles.erreur) corps = `<p class="message erreur" role="alert">${echapper(articles.erreur)} <button type="button" class="lien-bouton" data-proj-articles>Réessayer</button></p>`;
  else if (!articles.liste) corps = '<p class="aide" role="status">Recherche des articles liés…</p>';
  else if (articles.sansRecherche) corps = '<p class="aide">Ce projet n\'a pas de racine ni de verset croisé : les articles seront cherchés avec le dossier, dans l\'Atelier.</p>';
  else if (!articles.liste.length) corps = `<p class="aide">Aucun article publié n\'étudie les mots de ce projet ou ne cite son verset.${articles.autres ? ` ${articles.autres} article${articles.autres > 1 ? 's citent' : ' cite'} seulement un verset gardé : ${articles.autres > 1 ? 'ils ne sont' : 'il n\'est'} pas joint${articles.autres > 1 ? 's' : ''} au dossier.` : ''}</p>`;
  else corps = `<ul class="proj-articles">${articles.liste.map((a) => `<li class="${ecartes.has(a.id) ? 'proj-ecarte' : ''}"><a href="${echapper(a.adresse)}">${echapper(a.titre)}</a>
      ${ecartes.has(a.id) ? '<span class="discret">écarté</span>' : ''} <button type="button" class="lien-bouton" data-proj-article="${echapper(a.id)}" data-ecarte="${ecartes.has(a.id) ? '0' : '1'}">${ecartes.has(a.id) ? 'Remettre' : 'Écarter'}</button></li>`).join('')}</ul>`;
  const autres = articles.liste?.length && articles.autres ? `<p class="aide">${articles.autres} autre${articles.autres > 1 ? 's articles citent' : ' article cite'} seulement un verset gardé : ${articles.autres > 1 ? 'ils ne sont' : 'il n\'est'} pas joint${articles.autres > 1 ? 's' : ''} au dossier.</p>` : '';
  return `<details class="carte proj-carte proj-bloc" data-proj-bloc="articles"><summary><h2>Articles du dossier ${ampouleTitre('Articles du projet', '<p>La liste est celle du dossier : les articles qui étudient les mots de ta question ou qui citent ton verset. Un article écarté n\'est pas joint au dossier.</p>')}</h2></summary>${corps}${autres}</details>`;
};
const preparable = (p, id) => versetsGardesTries(p).length > 0 || contenuSansVerset(p, scriptTape(id) ?? p.contenu?.script);
function tailleHtml(p) {
  const n = versetsGardesTries(p).length; const t = etatTaille(n); const id = projetCourant()?.id || ''; const ok = preparable(p, id);
  const tache = tacheAffichee(p, racinesDejaLues()); const type = typeDe(p, racinesDejaLues());
  const phrase = !n && p.type === 'contenu' ? 'Aucun verset : le dossier porte le format, le script et les éléments cochés.' : t.etat === 'trop' ? `Trop long : ${n} versets dépassent la limite (environ ${versetsMax()} versets au plus). Écarte des versets avant de préparer le dossier.`
    : t.etat === 'proche' ? `Presque à la limite : ${n} versets, environ ${t.caracteres.toLocaleString('fr-CA')} caractères sur 40 000.`
    : `Tout entre largement : ${n} verset${n > 1 ? 's' : ''}, environ ${t.caracteres.toLocaleString('fr-CA')} caractères sur 40 000.`;
  return `<details class="carte proj-carte proj-bloc proj-taille proj-taille-${t.etat}" data-proj-bloc="dossier"${t.etat === 'trop' ? ' open' : ''}><summary><h2>Taille du dossier ${ampouleTitre('Taille du dossier', AIDE_TAILLE)}</h2></summary>
    <p>Ton IA fera : <span class="proj-type">${echapper(tache.libelle)}</span></p>${tache.id === 'choisir' ? `<p class="aide">${echapper(phraseChoisir(tache.genre, tache.nbRacines, p.recherches.length))}</p>` : ''}
    <p role="status">${phrase}</p>
    ${etapeDe(p, id) === 'dossier' || ((type === 'mot' || type === 'verset') && !(p.resultat && !resultatPerdu(p))) ? '' : `<p><a class="btn${ok ? '' : ' desactive'}" data-proj-dossier href="#/atelier?projet=${echapper(id)}"${ok ? '' : ' aria-disabled="true"'}>Préparer pour mon IA</a>
    <span class="aide" data-proj-dossier-aide${ok ? ' hidden' : ''}> ${p.type === 'contenu' ? 'Garde un verset, joins un élément coché ou écris un script.' : 'Garde d\'abord au moins un verset.'}</span></p>`}</details>`;
}

// Ce qui ne sert pas tous les jours ; l'action destructive à l'écart.
function plusHtml(p, articleVisible) {
  return bloc('plus', '<h2>Plus d’actions</h2>', `${!articleVisible && redacteur() ? '<p><button type="button" class="btn" data-proj-ecrire>Créer un article à partir de ce projet</button></p>' : ''}${boutonContenu(p)}
    <p><button type="button" class="btn" data-proj-quitter title="Garder le projet, mais ne plus y ajouter tes choix">Quitter le projet</button></p>
    ${p.resultat && !resultatPerdu(p) ? '' : '<p><button type="button" class="btn" data-proj-archiver>Archiver ce projet</button></p>'}
    <p class="proj-danger"><button type="button" class="btn" data-proj-supprimer>Supprimer ce projet</button></p>`);
}
// Ce que le membre a ouvert reste ouvert.
const blocsOuverts = (z) => [...z.querySelectorAll('details[data-proj-bloc][open]')].map((d) => d.dataset.projBloc);
const rouvrir = (z, cles) => cles.forEach((c) => z.querySelector(`details[data-proj-bloc="${c}"]`)?.setAttribute('open', ''));

// ---------- La page ----------
async function dessiner(contenu) {
  const id = idAdresse(); if (!id) return;
  const mon = ++jeton; const perime = () => mon !== jeton || idAdresse() !== id;
  const cour = projetCourant();
  let actif = null; let archive = null;
  if (cour?.id !== id) {
    actif = await projetActif(id); if (perime()) return;
    if (!actif) { archive = await projetArchive(id); if (perime()) return; }
  }
  const vue = vuePage({ id, courantId: cour?.id, actif: !!actif, archive: !!archive, avant: montre.id === id ? montre.vue : '' });
  if (vue === 'entrer') { montre = { id, vue: 'courant' }; await entrerProjet(id, { muet: true }); return; } // projet-change redessine
  if (montre.id === id && montre.vue === 'courant' && (vue === 'autre' || vue === 'archive')) remonter = true;
  montre = { id, vue };
  if (vue === 'autre' || vue === 'archive') return dessinerLecture(contenu, id, actif || archive, vue === 'archive', perime);
  if (vue === 'introuvable') {
    contenu.innerHTML = `<p class="message erreur" role="alert">Je ne retrouve pas ce projet sur cet appareil. Il est peut-être sur un autre compte, ou le réseau manque.
    <button type="button" class="btn" data-proj-recharger>Réessayer</button> <a class="lien-bouton" href="#/atelier">Aller à l'Atelier</a></p>`;
    return;
  }
  const p = cour.projet; const c = chiffres(p);
  let saisie = null;
  const ouverts = blocsOuverts(contenu);
  const textes = new Map();
  try { const I = await index(); for (const r of [...versetsGardesTries(p), ...versetsEcartes(p)]) { const i = I.pos.get(r); if (i !== undefined) textes.set(r, I.liste[i]); } } catch { /* le texte manque : la référence reste */ }
  if (perime() || projetCourant()?.id !== cour.id) return;
  // Le champ « Script » ou le format en cours de saisie garde le curseur malgré le nouveau dessin.
  const actif2 = document.activeElement;
  if (actif2 && contenu.contains(actif2) && ('projScript' in actif2.dataset || 'projFormat' in actif2.dataset)) saisie = 'projScript' in actif2.dataset ? { sel: '[data-proj-script]', de: actif2.selectionStart, a: actif2.selectionEnd, haut: actif2.scrollTop } : { sel: `[data-proj-format][value="${actif2.value}"]` };
  const type = typeDe(p, racinesDejaLues());
  const articleVisible = type === 'article' || !!articleDe(p) || !!p.origine;
  contenu.innerHTML = `<section class="proj-page">
    <div class="titre"><h1>${bdiArabe(echapper(titreProjet(p)))}</h1><button type="button" class="lien-bouton proj-crayon" data-proj-modifier aria-label="Renommer" title="Renommer">✎</button>${ampouleTitre('Projet de recherche', AIDE)}
      <span class="resume">${LIBELLES_TYPE[type]} · ${nombre(c.recherches, 'recherche', 'recherches')} · ${nombre(c.gardes, 'verset gardé', 'versets gardés')}${c.ecartes ? ` · ${nombre(c.ecartes, 'écarté', 'écartés')}` : ''}</span></div>
    ${produireHtml(p, cour.id)}${carteResultat(p, cour.id)}${articleVisible ? carteArticle(p) : ''}${p.resultat && !resultatPerdu(p) ? '<p><button type="button" class="btn" data-proj-archiver>Archiver ce projet</button></p>' : ''}
    ${recherchesHtml(p)}${versetsHtml(p, textes)}<div data-proj-zone-articles>${articlesHtml(p)}</div>${carteElements(p)}${tailleHtml(p)}${plusHtml(p, articleVisible)}
  </section>`;
  rouvrir(contenu, ouverts);
  document.dispatchEvent(new CustomEvent('ariane-titre', { detail: bdiArabe(echapper(titreProjet(p))) }));
  const champ = saisie && contenu.querySelector(saisie.sel);
  if (champ) { champ.focus({ preventScroll: true }); if (saisie.de !== undefined) { champ.setSelectionRange(saisie.de, saisie.a); champ.scrollTop = saisie.haut; } }
  chargerArticles(contenu, p);
  const etape = etapeDe(p, cour.id);
  mettreEnAvant(contenu, etape);
  verifierArticle(contenu, p);
  chargerResultat(contenu, p, cour.id).then(() => { if (!perime()) mettreEnAvant(contenu, etape); });
}

async function chargerArticles(contenu, p, force = false) {
  const cle = JSON.stringify([p.question, p.recherches.map((x) => [x.id, x.etat?.mots]), versetsGardesTries(p).length > 0]);
  const zone = () => contenu.querySelector('[data-proj-zone-articles]');
  const poser = (html) => { const z = zone(); if (!z) return; const o = blocsOuverts(z); z.innerHTML = html; rouvrir(z, o); };
  if (!force && articles.cle === cle && (articles.liste || articles.sansRecherche)) return;
  articles = { cle, liste: null, erreur: '', autres: 0 };
  poser(articlesHtml(p));
  try {
    const r = await articlesDuDossier(p);
    if (articles.cle === cle) articles = r ? { cle, liste: r.liste, autres: r.autres, erreur: '' } : { cle, liste: [], autres: 0, erreur: '', sansRecherche: true };
  } catch (e) { if (articles.cle === cle) articles = { cle, liste: null, autres: 0, erreur: `Je n'ai pas pu lire les articles liés : ${messageErreur(e)}` }; }
  const cour = projetCourant(); if (cour && articles.cle === cle) poser(articlesHtml(cour.projet));
}

function fenetreModifier() {
  const p = projetCourant()?.projet; if (!p) return;
  let article = articleDe(p); let depart = p.titre; // projet Article : on part du titre de l'article
  let livre = p.resultat?.genre === 'livre' ? p.resultat.id : ''; // projet Livre : de celui du livre
  ouvrirFenetre(`<h2>Renommer le projet</h2><form data-proj-edition class="proj-nouveau">
    <label>Titre<input name="titre" maxlength="${LIMITES.titre}" required value="${echapper(p.titre)}"></label>
    <p class="form-msg" role="status"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="submit" class="btn principal">Enregistrer</button></div></form>`);
  const f = document.getElementById('fenetre').querySelector('[data-proj-edition]');
  const envoyer = f.querySelector('[type=submit]');
  const lireTitre = async () => {
    const msg = f.querySelector('.form-msg'); f.titre.disabled = envoyer.disabled = true; msg.textContent = article ? 'Je lis le titre de l’article…' : 'Je lis le titre du livre…';
    try {
      const t = article ? await titreDeLArticle(article) : await titreDuLivre(projetCourant().id, livre); if (!f.isConnected) return;
      if (t === null) article = livre = ''; else { depart = t; f.titre.maxLength = article ? LIMITES_ARTICLE.titre : LIMITES_LIVRE.titre; f.titre.value = t; }
      msg.textContent = ''; f.titre.disabled = envoyer.disabled = false;
    } catch (err) {
      if (!f.isConnected) return;
      msg.innerHTML = `Je n’ai pas pu lire le titre ${article ? 'de l’article' : 'du livre'} : ${echapper(messageErreur(err))} <button type="button" class="lien-bouton" data-relire>Réessayer</button>`;
      msg.querySelector('[data-relire]').addEventListener('click', lireTitre);
    }
  };
  if (article || livre) lireTitre();
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const titre = f.titre.value.trim(); const msg = f.querySelector('.form-msg'); const envoi = f.querySelector('[type=submit]');
    if (!titre) { msg.textContent = 'Écris un titre.'; return; }
    if (!titreARenommer(titre, depart)) { fermerFenetre(); return; } // rien n'a changé : rien n'est écrit
    envoi.disabled = true; // un seul titre : celui de l'article change d'abord, sinon rien ne change
    const erreur = await renommerArticle(article, titre) || await renommerLivre(projetCourant().id, p, titre);
    if (erreur) { msg.textContent = erreur; envoi.disabled = false; return; }
    renommerProjet({ titre }); fermerFenetre();
  });
}

function fenetreType() {
  const p = projetCourant()?.projet; if (!p) return;
  ouvrirFenetre(`<h2>Type du projet ${ampouleTitre('Types de projet', AIDE_TYPES)}</h2><p class="aide">Tes recherches, versets, commentaires, script et éléments joints restent.</p>
    <form data-proj-type-form>${choixTypeHtml(typeDe(p, racinesDejaLues()), { sansLegende: true, article: session.niveau >= 1 })}
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="submit" class="btn principal">Enregistrer</button></div></form>`);
  const f = document.getElementById('fenetre').querySelector('[data-proj-type-form]');
  f.addEventListener('submit', (e) => { e.preventDefault(); const t = f.querySelector('[name=type]:checked')?.value; fermerFenetre(); if (t) changerType(t, { perdu: resultatPerdu(p) }); });
}

// Un projet archivé, ou qui n'est pas le projet en cours, se lit : rien ne s'y modifie tant qu'on n'y travaille pas.
async function dessinerLecture(contenu, id, p, archive, perime) {
  const c = chiffres(p); const gardes = versetsGardesTries(p); const ecartes = versetsEcartes(p); const textes = new Map();
  try { const I = await index(); for (const r of [...gardes, ...ecartes]) { const i = I.pos.get(r); if (i !== undefined) textes.set(r, I.liste[i]); } } catch { /* la référence reste */ }
  if (perime()) return;
  const aideTitre = archive ? ['Projet archivé', '<p>Ce projet est archivé : tu peux le lire. Remets-le en actif pour le modifier.</p>'] : ['Projet de recherche', AIDE];
  const versets = (refs) => `<div class="proj-versets proj-etales" role="region" aria-label="Versets">${refs.map((r, i) => `<div${i < PAS_VERSETS ? '' : ' hidden'} data-lect-verset>${carteDe(r, textes)}</div>`).join('')}</div>${refs.length > PAS_VERSETS ? '<p><button type="button" class="btn" data-lect-suite>Afficher la suite</button></p>' : ''}`;
  contenu.innerHTML = `<section class="proj-page proj-lecture">
    <div class="titre"><h1>${bdiArabe(echapper(titreProjet(p)))}</h1>${ampouleTitre(...aideTitre)}
      <span class="resume">${archive ? 'Archivé · ' : ''}${LIBELLES_TYPE[typeDe(p, racinesDejaLues())]} · ${nombre(c.recherches, 'recherche', 'recherches')} · ${nombre(c.gardes, 'verset gardé', 'versets gardés')}</span></div>
    <p>${archive ? '<button type="button" class="btn principal" data-arch-actif>Remettre en actif</button>' : '<button type="button" class="btn principal" data-lect-travailler>Travailler sur ce projet</button>'} <span class="form-msg" role="alert" data-arch-msg></span></p>
    ${archive ? '' : '<p class="aide">Tu lis ce projet. Rien n’y est ajouté.</p>'}
    ${p.recherches.length ? `<div class="carte proj-lue"><h2>Recherches</h2><ul class="proj-recherches">${p.recherches.map((r) => { const h = lienRecherche(r); const t = bdiArabe(echapper(titreAffiche(r, racinesDejaLues()))); return `<li>${h ? `<a href="${h}">${t}</a>` : t}</li>`; }).join('')}</ul></div>` : ''}
    ${articleDe(p) ? `<p><a class="btn" href="#/article/${encodeURIComponent(articleDe(p))}/modifier">Ouvrir l’article</a></p>` : ''}
    ${elementsJoints(p).length ? `<div class="carte proj-lue"><h2>Éléments joints</h2><ul class="proj-recherches">${elementsJoints(p).map((x) => `<li>${bdiArabe(echapper(x.n || 'Sans titre'))}</li>`).join('')}</ul></div>` : ''}
    ${p.contenu?.script ? `<div class="carte proj-lue"><h2>Script</h2><p class="proj-phrase">${echapper(p.contenu.script)}</p></div>` : ''}
    ${p.mesCommentaires ? `<div class="carte proj-lue"><h2>Mes commentaires</h2><p class="proj-phrase">${echapper(p.mesCommentaires)}</p></div>` : ''}
    ${gardes.length ? `<div class="carte proj-lue"><h2>Versets gardés (${gardes.length})</h2>${versets(gardes)}</div>` : ''}
    ${ecartes.length ? `<div class="carte proj-lue"><h2>Versets écartés (${ecartes.length})</h2>${versets(ecartes)}</div>` : ''}
    ${archive ? '<p class="proj-danger"><button type="button" class="btn" data-arch-supprimer>Supprimer ce projet</button></p>'
      : '<p class="proj-danger"><button type="button" class="btn" data-lect-archiver>Archiver ce projet</button> <button type="button" class="btn" data-lect-supprimer>Supprimer ce projet</button></p>'}</section>`;
  // Passage en lecture seule : le bouton « Travailler sur ce projet » est en haut, hors de l'écran si l'on ne remonte pas.
  if (remonter) { remonter = false; window.scrollTo(0, 0); }
  const msg = contenu.querySelector('[data-arch-msg]');
  contenu.querySelector('[data-lect-travailler]')?.addEventListener('click', async (e) => { e.target.disabled = true; if (!await entrerProjet(id)) e.target.disabled = false; });
  contenu.querySelector('[data-lect-archiver]')?.addEventListener('click', () => demanderArchive(id, p));
  contenu.querySelector('[data-lect-supprimer]')?.addEventListener('click', () => demanderSuppression(id, p));
  contenu.querySelector('[data-arch-actif]')?.addEventListener('click', async (e) => {
    e.target.disabled = true; const r = await reactiverProjet(id);
    if (r === true) { avis('Projet remis en actif.'); return; } // projet-change : la page y entre
    e.target.disabled = false; msg.textContent = r === 'plein' ? PHRASE_LIMITE : 'Rien n\'a changé. Vérifie ta connexion, puis réessaie.';
  });
  contenu.querySelector('[data-arch-supprimer]')?.addEventListener('click', async (e) => {
    const b = e.target;
    if (!b.dataset.sur) { b.dataset.sur = '1'; b.textContent = `Confirmer la suppression (cela ne se défait pas${articleDe(p) ? ' ; son article reste' : ''})`; b.classList.add('danger-plein'); return; }
    b.disabled = true;
    if (await supprimerArchive(id)) { avis('Projet supprimé.'); location.hash = '#/atelier?projets'; } else { b.disabled = false; msg.textContent = 'Le projet n\'est pas supprimé.'; }
  });
}

// Retirer une recherche : si des versets ne viennent que d'elle, on demande si on les retire aussi (ceux cochés à la main restent).
async function demanderRetrait(id) {
  const cour = projetCourant(); const r = cour?.projet.recherches.find((x) => x.id === id); if (!r) return;
  const p = cour.projet; const autres = p.recherches.filter((x) => x.id !== id);
  let dansAutres = new Set(); let incertain = false;
  try {
    for (const x of autres) { const l = await versetsDeLaRecherche(x); if (l) l.forEach((v) => dansAutres.add(v)); else incertain = true; }
  } catch { dansAutres = new Set(); incertain = true; }
  const seuls = versetsApportesSeuls(p, r.cle, dansAutres);
  const titre = bdiArabe(echapper(titreAffiche(r, racinesDejaLues())));
  ouvrirFenetre(`<h2>Retirer cette recherche ?</h2><p>« ${titre} » sera retirée du projet.</p>
    ${seuls.length ? `<p><b>${seuls.length}</b> verset${seuls.length > 1 ? 's ne viennent' : ' ne vient'} que de cette recherche. Retire-${seuls.length > 1 ? 'les' : 'le'} aussi ? Les versets cochés à la main et les versets écartés restent.${incertain ? ' Une recherche de texte ne se recalcule pas : si elle redonnait un de ces versets, tu peux le remettre.' : ''}</p>` : '<p>Aucun verset ne vient que d\'elle : tes versets restent.</p>'}
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button>
      <button type="button" class="btn${seuls.length ? '' : ' principal'}" data-retrait="seule">Retirer la recherche${seuls.length ? ' seulement' : ''}</button>
      ${seuls.length ? `<button type="button" class="btn principal" data-retrait="tout">Retirer aussi les ${seuls.length} verset${seuls.length > 1 ? 's' : ''}</button>` : ''}</div>`);
  document.getElementById('fenetre').querySelectorAll('[data-retrait]').forEach((b) => b.addEventListener('click', () => {
    const { n, depart, suivante } = retirerRechercheDuProjet(id, { avecVersets: b.dataset.retrait === 'tout', dansAutres });
    fermerFenetre();
    const base = n ? `Recherche retirée, avec ${n} verset${n > 1 ? 's' : ''}.` : 'Recherche retirée. Tes versets restent.';
    avis(`${base}${depart ? (suivante ? ` « ${suivante} » devient la recherche de départ.` : ' Le projet n\'a plus de recherche de départ.') : ''}`); // un seul avis
  }));
}

const idAdresse = () => location.hash.match(/^#\/projet\/([\w-]{3,64})$/)?.[1] || '';
let montre = { id: '', vue: '' }; let jeton = 0; let remonter = false;

function brancher(contenu) {
  if (monte === contenu) return;
  monte = contenu;
  contenu.addEventListener('click', (e) => {
    const suite = e.target.closest?.('[data-proj-suite]');
    if (suite) { // « Afficher la suite » : le premier verset ajouté reçoit le focus, la page ne saute pas
      const g = suite.dataset.projSuite; const debut = montres[g]; montres[g] += PAS_VERSETS;
      const y = window.scrollY;
      dessiner(contenu).then(() => { window.scrollTo(0, y); contenu.querySelector(`[data-proj-defile-genre="${g}"] .proj-verset:nth-child(${debut + 1}) :is(a, button)`)?.focus({ preventScroll: true }); });
      return;
    }
    if (e.target.closest?.('[data-lect-suite]')) { // en lecture : dix de plus dans la même liste
      const b = e.target.closest('[data-lect-suite]'); const liste = b.closest('p').previousElementSibling;
      [...liste.querySelectorAll('[data-lect-verset][hidden]')].slice(0, PAS_VERSETS).forEach((x) => { x.hidden = false; });
      if (!liste.querySelector('[data-lect-verset][hidden]')) b.closest('p').remove();
      return;
    }
    if (e.target.closest('[data-proj-dossier]')) { garderScript(); return; } // le script tapé part avec le dossier
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if ('projRecharger' in d) { routeProjet(contenu); return; }
    if (!contenu.querySelector('.proj-page')) return;
    if (clicResultat(b, contenu) || clicElement(b)) return;
    if ('projModifier' in d) fenetreModifier();
    else if ('projType' in d) fenetreType();
    else if (d.projProduire) { const p = projetCourant().projet; changerType(d.projProduire, { perdu: resultatPerdu(p) }); avis(`Type du projet : ${LIBELLES_TYPE[d.projProduire]}.`); }
    else if ('projEcrire' in d) { b.disabled = true; ecrireDepuisProjet(projetCourant()).finally(() => { b.disabled = false; }); }
    else if ('projArchiver' in d) { const c = projetCourant(); demanderArchive(c.id, c.projet); }
    else if ('projRattacher' in d) fenetreRattacher(typeDe(projetCourant().projet, racinesDejaLues()));
    else if (d.projRetirer) demanderRetrait(d.projRetirer);
    else if (d.projEcarter) decider(d.projEcarter, false);
    else if (d.projGarder) decider(d.projGarder, true);
    else if (d.projArticle) ecarterArticleDuProjet(d.projArticle, d.ecarte === '1');
    else if ('projArticles' in d) chargerArticles(contenu, projetCourant().projet, true);
    else if ('projQuitter' in d) quitterProjet();
    else if ('projSupprimer' in d) { const c = projetCourant(); demanderSuppression(c.id, c.projet); }
  });
  contenu.addEventListener('change', (e) => { if (!e.target.closest('.proj-page')) return;
    if (!('projScript' in e.target.dataset)) saisieResultat(e.target); // le script est suivi à la frappe ; « change » effacerait « Trop long »
    saisieElement(e.target); });
  // Coller ou déposer au-delà de la limite : le navigateur coupe sans le dire, on le note avant.
  for (const [type, lire] of [['paste', (e) => e.clipboardData], ['drop', (e) => e.dataTransfer]]) {
    contenu.addEventListener(type, (e) => { if (e.target.dataset && 'projScript' in e.target.dataset) collageResultat(e.target, lire(e)?.getData('text/plain')); });
  }
  contenu.addEventListener('input', (e) => {
    if (e.target.dataset && 'projScript' in e.target.dataset) {
      saisieResultat(e.target);
      const cour = projetCourant(); const lien = contenu.querySelector('[data-proj-dossier]'); if (!cour || !lien) return;
      const ok = preparable(cour.projet, cour.id);
      lien.classList.toggle('desactive', !ok); lien.toggleAttribute('aria-disabled', !ok); contenu.querySelector('[data-proj-dossier-aide]').hidden = ok;
      return;
    }
    const g = e.target.dataset?.projFiltre; if (!g) return;
    filtre[g] = e.target.value; montres[g] = PAS_VERSETS;
    dessiner(contenu).then(() => { const z = contenu.querySelector(`[data-proj-filtre="${g}"]`); if (z) { z.focus(); z.setSelectionRange(z.value.length, z.value.length); } });
  });
  // Le projet change (une décision ici, un autre projet choisi dans la barre, un autre appareil) : la page de l'adresse est redessinée.
  document.addEventListener('projet-change', () => { if (monte?.isConnected && /^#\/projet\//.test(location.hash)) dessiner(monte); });
}

export async function routeProjet(contenu) {
  const m = location.hash.match(/^#\/projet\/([\w-]{3,64})$/);
  if (!m) return false;
  document.title = 'Projet de recherche — Alfamous';
  if (!session.pret) { contenu.innerHTML = '<p class="message">Chargement…</p>'; return true; }
  if (!session.utilisateur) {
    contenu.innerHTML = `<p class="message">Connecte-toi pour ouvrir tes projets de recherche : ils sont gardés pour toi seul.
      <button class="btn principal" data-compte="connexion">Se connecter</button></p>`;
    return true;
  }
  contenu.innerHTML = '<p class="message" role="status">Chargement du projet…</p>';
  brancher(contenu);
  filtre = { gardes: '', ecartes: '' };
  montres = { gardes: PAS_VERSETS, ecartes: PAS_VERSETS };
  montre = { id: '', vue: '' };
  remonter = false;
  await dessiner(contenu); // ouvrir sa page, c'est la lire : on y entre par « Travailler sur ce projet »
  return true;
}
