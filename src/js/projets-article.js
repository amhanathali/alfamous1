// Projet de type Article (lot B, 29 déc. 2026) : le lien entre un article et son projet, l'ajout au contexte depuis le projet,
// et « Écrire un article à partir de ce projet ». Les calculs sont dans projets-article-outils.js. Rien n'est jamais cité
// ici : « cité » se coche dans l'éditeur, verset par verset.
import { titreAffiche } from './projets-titres.js';
import { firebase, avecDelai, lireDelai } from './firebase.js';
import { session, ouvrirFenetre, fermerFenetre } from './compte.js';
import { avis } from './avis.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { bdiArabe } from './arabe-isole.js';
import { ampouleTitre } from './aides-outils.js';
import { ecrireContexte, lireAtelier } from './articles-liens.js';
import { articlesDuDossier } from './depot-croise.js';
import { racinesDejaLues } from './recherche-refs.js';
import { LIMITES, versetsGardesTries, articlesEcartes, titreRecherche } from './projets-outils.js';
import { titreEcran } from './references.js';
import { articleDe, titreProjetDArticle, fusionnerContexte, contexteDeChoix, entreesProposees, etatTout } from './projets-article-outils.js';
import { projetCourant, lireProjet, placeLibre, assurerPlace, preparerProjet, renommerParId, lierResultat, entrerProjet, archiverProjet, supprimerProjet, supprimerArchive } from './projets.js';

export const ARTICLE_GARDE = 'Son article n’est pas supprimé.';
const redacteur = () => !!session.utilisateur && session.niveau >= 1;
const moi = () => session.utilisateur?.uid;
const nom = (titre) => bdiArabe(echapper(titre || 'Sans titre'));
const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;

// L'article d'un projet : null s'il n'existe plus (un document absent est refusé par les règles) ; une panne est dite.
async function lireArticle(id) {
  const { db, F } = await firebase();
  try {
    const d = await lireDelai(F.getDoc(F.doc(db, `articles/${id}`)));
    return d.exists() ? { id, ...d.data() } : null;
  } catch (e) { if (e?.code === 'permission-denied') return null; throw e; }
}

// ---------- L'éditeur d'articles (articles.js) ----------
// Le projet de l'article ouvert : { id, titre, archive }, ou null (aucun, supprimé, ou illisible pour l'instant).
export async function chargerLien(id) {
  try {
    const t = await lireProjet(id);
    return t ? { id, titre: t.projet.titre, archive: t.archive } : null;
  } catch { return null; }
}
// Le projet à créer avec l'article (même lot). null : plus de place, l'article s'enregistre sans projet et on le dit.
export async function projetPourArticle({ articleId, titre }) {
  if (!(await placeLibre())) {
    avis(`Article enregistré sans projet : tu as déjà ${LIMITES.projets} projets actifs. Archive ou supprime un projet, et le sien sera créé à la prochaine modification.`, { cle: 'article-sans-projet', duree: 12000 });
    return null;
  }
  return preparerProjet({ titre: titreProjetDArticle(titre), type: 'article', resultat: { genre: 'article', id: articleId, t: Date.now() } });
}
// Un seul titre : le projet suit l'article.
export async function suivreTitre(lien, titre) {
  const t = titreProjetDArticle(titre); if (!lien || lien.titre === t) return lien;
  try { await renommerParId(lien.id, t); return { ...lien, titre: t }; }
  catch (e) { console.warn('Titre du projet non suivi :', e?.code || e); return lien; } // il le sera au prochain enregistrement
}
// En haut de l'éditeur : le projet de l'article, et le geste pour y entrer. Jamais d'entrée sans le demander.
export function bandeauProjet(zone, lien) {
  if (!zone) return;
  if (!lien) { zone.innerHTML = ''; return; }
  const dedans = projetCourant()?.id === lien.id;
  zone.innerHTML = `<span>Projet : <a href="#/projet/${echapper(lien.id)}">${nom(titreEcran(lien.titre))}</a></span> ${lien.archive ? '<span class="discret">archivé</span>'
    : dedans ? '<span class="discret">✓ en cours</span>' : '<button type="button" class="btn" data-ed-entrer>Travailler sur ce projet</button>'}`;
  zone.querySelector('[data-ed-entrer]')?.addEventListener('click', (e) => { e.target.disabled = true; entrerProjet(lien.id).then((ok) => { if (!ok) e.target.disabled = false; }); });
}
// Résultat publié : le projet est proposé à l'archivage.
export function proposerArchive(lien) {
  if (!lien || lien.archive) return;
  avis(`Article publié. Son projet « ${lien.titre} » peut être archivé.`, { duree: 15000, action: { texte: 'Archiver le projet', fn: () => archiverProjet(lien.id) } });
}
// Suppression d'un article : le projet reste, sauf si son titulaire le demande. Rend la fonction à appeler après la suppression.
export async function choixProjetASupprimer(fenetre, article) {
  if (article.auteurUid !== moi()) return async () => {}; // le projet d'un autre ne se voit pas
  let lien = null;
  try { const { atelier } = await lireAtelier(article); lien = atelier.projet ? await chargerLien(atelier.projet) : null; } catch { /* atelier illisible : le projet reste */ }
  if (!lien) return async () => {};
  fenetre.querySelector('[data-suppr-projet]').innerHTML = `<label class="choix"><input type="checkbox"> Supprimer aussi son projet « ${nom(titreEcran(lien.titre))} »</label>`;
  const case_ = fenetre.querySelector('[data-suppr-projet] input');
  return async () => { if (case_.checked) await (lien.archive ? supprimerArchive(lien.id) : supprimerProjet(lien.id)); };
}

// ---------- Ajouter au contexte (projet Article seulement) ----------
// Rend true si c'est fait. L'éditeur ouvert sur cet article l'apprend par « article-contexte » : la saisie en cours reste.
export async function ajouterAuContexte(articleId, ajout) {
  if (!articleId) return false;
  try {
    const a = await lireArticle(articleId);
    if (!a) { avis('L’article de ce projet n’existe plus. Ouvre la page du projet pour en écrire un nouveau.'); return false; }
    await ecrireContexte(a, ajout, false);
    try { // la copie locale de l'éditeur ne doit pas effacer l'ajout si on la reprend
      const cle = `alfamous-article-${articleId}`; const copie = JSON.parse(localStorage.getItem(cle) || 'null');
      if (copie?.contexte) { fusionnerContexte(copie.contexte, ajout, false); localStorage.setItem(cle, JSON.stringify(copie)); }
    } catch { /* stockage absent */ }
    document.dispatchEvent(new CustomEvent('article-contexte', { detail: { id: articleId, ajout } }));
    const n = ajout.versets?.length || 0;
    avis(`${n ? pluriel(n, 'verset ajouté', 'versets ajoutés') : 'Entrée ajoutée'} au contexte de « ${a.titre || 'Sans titre'} ». Rien n’est cité : coche « cité » dans l’éditeur.`);
    return true;
  } catch (e) { avis(`Rien n’est ajouté au contexte : ${messageErreur(e)}`, { duree: 12000 }); return false; }
}
// Fiche du lexique : le bouton, seulement dans un projet de type Article.
export function boutonContexte(zone, cle) {
  if (!zone) return;
  zone.parentElement.querySelectorAll('.proj-contexte-entree').forEach((x) => x.remove());
  const p = document.createElement('p'); p.className = 'proj-contexte-entree';
  const dessiner = () => {
    const id = articleDe(projetCourant()?.projet);
    p.hidden = !id; p.innerHTML = id ? '<button type="button" class="btn">Ajouter au contexte de l’article</button>' : '';
    p.querySelector('button')?.addEventListener('click', async (e) => { e.target.disabled = true; await ajouterAuContexte(id, { lexique: [cle] }); e.target.disabled = false; });
  };
  zone.before(p); dessiner();
  const suivre = () => { if (p.isConnected) dessiner(); else document.removeEventListener('projet-change', suivre); };
  document.addEventListener('projet-change', suivre);
}

// ---------- La page du projet ----------
const AIDE_ARTICLE = `<p>Un <b>projet Article</b> vise un article publié. Il porte le même titre : renommer l’un renomme l’autre (un article déjà public prend son nouveau titre à sa prochaine publication).</p>
  <p>Ce que tu ajoutes au contexte sert à écrire : rien n’est cité. Tu coches « cité » dans l’éditeur, verset par verset.</p>
  <p>Depuis un autre projet, « Écrire un article » crée un projet Article relié : il reprend ce que tu coches, et ton projet ne change pas.</p>`;
const lienEditeur = (id) => `#/article/${encodeURIComponent(id)}/modifier`;
export function carteArticle(p) {
  const id = articleDe(p);
  const origine = p.origine ? `<p class="aide">Tiré d’un <a href="#/projet/${echapper(p.origine)}">autre projet</a>.</p>` : '';
  let corps = '';
  if (id) corps = `<p><a class="btn" href="${lienEditeur(id)}">Ouvrir l’article</a></p>`;
  else if (redacteur()) corps = `<p><button type="button" class="btn" data-proj-ecrire>${p.type === 'article' ? 'Écrire l’article' : 'Écrire un article à partir de ce projet'}</button></p>`;
  if (!corps && !origine) return '';
  return `<div class="carte proj-carte" data-proj-article-carte><h2>Article ${ampouleTitre('Projet Article', AIDE_ARTICLE)}</h2>${corps}${origine}</div>`;
}
// L'article a pu être supprimé : on le dit, et on offre d'en écrire un autre.
export async function verifierArticle(contenu, p) {
  const id = articleDe(p); if (!id) return;
  let a; try { a = await lireArticle(id); } catch { return; }
  const carte = contenu.querySelector('[data-proj-article-carte]');
  if (a || !carte?.isConnected) return;
  carte.querySelector('a.btn')?.closest('p').replaceWith(Object.assign(document.createElement('p'), {
    innerHTML: `L’article de ce projet n’existe plus.${redacteur() ? ' <button type="button" class="btn" data-proj-ecrire>Écrire l’article</button>' : ''}`,
  }));
}
// Le titre de travail de l'article (celui de l'éditeur, 200 caractères) ; null : l'article n'existe plus.
export async function titreDeLArticle(id) {
  const a = await lireArticle(id); if (!a) return null;
  return (await lireAtelier(a)).atelier.titre || '';
}
// Un seul titre : renommer le projet renomme l'article. Rend '' (fait, ou rien à faire) ou le message d'erreur.
export async function renommerArticle(id, titre) {
  if (!id) return '';
  try {
    if (navigator.onLine === false) return 'Pas de connexion : le titre de l’article ne peut pas changer. Réessaie une fois connecté.';
    const a = await lireArticle(id); if (!a) return '';
    const { ecrire } = await lireAtelier(a);
    await ecrire({ titre });
    if (a.statut === 'brouillon') { const { db, F } = await firebase(); await avecDelai(F.updateDoc(F.doc(db, `articles/${id}`), { titre, modifieLe: F.serverTimestamp() })); }
    else avis('L’article en ligne prendra ce titre à sa prochaine publication.');
    return '';
  } catch (e) { return `Rien n’a changé : ${messageErreur(e)}`; }
}

// Le brouillon d'un article neuf (jamais publié) et son atelier. projet : écrit dans le même lot que la fiche.
async function creerBrouillon({ titre, contexte, projet }) {
  const { db, F } = await firebase(); const ts = F.serverTimestamp(); const ref = F.doc(F.collection(db, 'articles'));
  const base = { titre, famille: 'racines', libelles: [], resume: '', image: null };
  const cible = projet(ref.id); // { id, doc?, garder? }
  const lot = F.writeBatch(db);
  lot.set(ref, { ...base, corps: '', versets: [], sourates: [], racines: (contexte.racines || []).slice(0, 100), lexique: (contexte.lexique || []).slice(0, 100), sources: [], liens: [],
    slug: null, statut: 'brouillon', auteurUid: moi(), auteurNom: session.nom, creeLe: ts, modifieLe: ts, publieLe: null, republieLe: null, nbVersions: 0 });
  if (cible.doc) lot.set(F.doc(db, `projets/${cible.id}`), cible.doc(F));
  await avecDelai(lot.commit());
  cible.garder?.();
  await avecDelai(F.setDoc(F.doc(db, `articles/${ref.id}/atelier/brouillon`), { ...base, corps: '', contexte, majLe: ts, majPar: moi(), projet: cible.id }));
  return ref.id;
}
async function creerEtOuvrir(fabrique) {
  if (navigator.onLine === false) { avis('Pas de connexion : l’article se crée en ligne. Réessaie une fois connecté.'); return false; }
  try { const id = await fabrique(); location.hash = lienEditeur(id); return true; }
  catch (e) { avis(`L’article n’est pas créé : ${messageErreur(e)}`, { duree: 12000 }); return false; }
}

// « Écrire l'article » (projet Article) ou « Écrire un article à partir de ce projet » (les autres).
export async function ecrireDepuisProjet(cour) {
  if (!cour || !redacteur()) return;
  const { id, projet } = cour;
  if (projet.type === 'article') { // le résultat de ce projet : sa matière devient le contexte
    const contexte = contexteDeChoix({ versets: versetsGardesTries(projet), recherches: projet.recherches });
    await creerEtOuvrir(async () => {
      const article = await creerBrouillon({ titre: projet.titre || 'Sans titre', contexte, projet: () => ({ id }) });
      lierResultat({ genre: 'article', id: article });
      return article;
    });
    return;
  }
  if (!(await assurerPlace())) return; // la fenêtre de limite a dit pourquoi
  await fenetreChoix(id, projet);
}

async function fenetreChoix(origine, projet) {
  const connues = racinesDejaLues();
  const versets = versetsGardesTries(projet).map((r) => ({ v: r, texte: r }));
  const recherches = projet.recherches.map((r) => ({ v: r.id, texte: titreAffiche(r, connues) }));
  const groupe = (cle, titre, liste, coche) => (liste.length ? `<fieldset class="proj-choix" data-groupe="${cle}"><legend>${titre}</legend>
    <label class="choix"><input type="checkbox" data-tout="${cle}"${coche ? ' checked' : ''}> <b>Tout (${liste.length})</b></label>
    <div class="proj-choix-liste">${liste.map((x) => `<label class="choix"><input type="checkbox" name="${cle}" value="${echapper(x.v)}"${coche ? ' checked' : ''}> <span>${nom(x.texte)}</span></label>`).join('')}</div></fieldset>` : '');
  ouvrirFenetre(`<h2>Écrire un article ${ampouleTitre('Écrire un article', AIDE_ARTICLE)}</h2>
    <form data-proj-ecrire-form><label>Titre de l’article<input name="titre" maxlength="${LIMITES.titre}" required autocomplete="off" dir="auto" value="${echapper(projet.titre)}"></label>
      ${groupe('versets', 'Versets gardés', versets, true)}${groupe('recherches', 'Recherches', recherches, true)}
      <div data-zone-lexique></div><div data-zone-articles><p class="aide" role="status">Recherche des entrées et des articles liés…</p></div>
      <p class="form-msg" role="alert"></p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="submit" class="btn principal">Écrire</button></div></form>`);
  const f = document.getElementById('fenetre').querySelector('[data-proj-ecrire-form]');
  f.addEventListener('change', (e) => {
    const tout = e.target.dataset?.tout;
    if (tout) { f.querySelectorAll(`[name="${tout}"]`).forEach((c) => { c.checked = e.target.checked; }); return; }
    const maitre = e.target.name && f.querySelector(`[data-tout="${e.target.name}"]`); if (!maitre) return;
    const lignes = [...f.querySelectorAll(`[name="${e.target.name}"]`)];
    const etat = etatTout(lignes.filter((c) => c.checked).length, lignes.length);
    maitre.checked = etat.coche; maitre.indeterminate = etat.partiel;
  });
  let articles = [];
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const titre = f.titre.value.trim(); const msg = f.querySelector('.form-msg');
    if (!titre) { msg.textContent = 'Écris un titre.'; f.titre.focus(); return; }
    const coches = (cle) => [...f.querySelectorAll(`[name="${cle}"]:checked`)].map((c) => c.value);
    const choix = { versets: coches('versets'), recherches: projet.recherches.filter((r) => coches('recherches').includes(r.id)), lexique: coches('lexique'), articles: articles.filter((a) => coches('articles').includes(a.id)) };
    const envoi = f.querySelector('[type=submit]'); envoi.disabled = true; msg.textContent = 'Création…';
    const ok = await creerEtOuvrir(() => creerBrouillon({
      titre, contexte: contexteDeChoix(choix, location.origin),
      projet: (article) => preparerProjet({
        titre: titreProjetDArticle(titre), type: 'article', resultat: { genre: 'article', id: article, t: Date.now() }, origine,
        recherches: choix.recherches, refs: Object.fromEntries(choix.versets.map((r) => [r, { s: 'm', o: '', t: Date.now() }])),
      }),
    }));
    if (ok) fermerFenetre(); else { envoi.disabled = false; msg.textContent = 'L’article n’est pas créé.'; }
  });
  // Les entrées du lexique et les articles liés se lisent après : la fenêtre est déjà utilisable.
  try {
    const [{ clesLexique }, lies] = await Promise.all([import('./lexique.js'), articlesDuDossier(projet)]);
    const entrees = entreesProposees(projet, await clesLexique());
    const ecartes = new Set(articlesEcartes(projet)); articles = (lies?.liste || []).filter((a) => !ecartes.has(a.id));
    if (!f.isConnected) return;
    f.querySelector('[data-zone-lexique]').innerHTML = groupe('lexique', 'Entrées du lexique', entrees.map((c) => ({ v: c, texte: c })), true);
    f.querySelector('[data-zone-articles]').innerHTML = groupe('articles', 'Articles liés', articles.map((a) => ({ v: a.id, texte: a.titre })), false);
  } catch (e) { if (f.isConnected) f.querySelector('[data-zone-articles]').innerHTML = `<p class="message erreur" role="alert">Je n’ai pas pu lire le lexique et les articles liés : ${echapper(messageErreur(e))} Tu peux écrire sans eux.</p>`; }
}
