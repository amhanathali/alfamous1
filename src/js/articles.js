// Onglet « Articles » (docs/ARTICLES.md ; maquette acceptée : docs/maquettes/articles.html).
//   #/articles                 liste (filtres famille et libellé, recherche, plus récents d'abord)
//   #/article/<adresse ou id>  lecture : texte assaini, versets cités, sources, commentaires, forum
//   #/articles/nouveau         éditeur d'un nouvel article (niveau ≥ 2)
//   #/article/<id>/modifier    éditeur : brouillon privé, versions, publication, retrait
// Modèle et règles : docs/MODELE-DONNEES.md, firestore.rules, storage.rules.
import { htmlJoindre } from './projets-joindre.js';
import { barreRiche, creerEditeurRiche } from './editeur-riche.js';
import { direDans, avis } from './avis.js';
import { ajouterLimite } from './limite.js';
import { firebase, avecDelai, stockage, lireDocs, lireDoc, lireDelai } from './firebase.js';
import { supprimerEnLots } from './suppression-lots.js';
import { compter, compteurHtml } from './clics.js';
import { boutonPartager } from './partage.js';
import { session, ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper, dateCourte, messageErreur } from './commentaires-format.js';
import { compteFiltre } from './aides.js';
import { signatureHtml } from './profil-outils.js';
import { afficherCommentaires } from './commentaires.js';
import {
  FAMILLES, LIMITES, slugifier, slugValide, nettoyerLibelles, champsCites, texteDuCorps, chapeauUtile, signeListe,
} from './articles-outils.js';
import { assainisseur, texteBrut } from './articles-assainir.js';
import { cheminDepuisUrl, nomStockage } from './notes-riches-outils.js';
import { versDocx, markdownVersHtml, texteVersHtml } from './articles-import.js';
import { surlignerDans, allerAuPassage, avecTerme, plages, extrait } from './surligner.js';
import { articlesProposes, ligne as ligneBiblio, trouve as trouveBiblio, barreTypes, vueMiens } from './biblio.js';
import { creerPanneau, normaliserContexte, developperRefs, verset, fenetreDossier } from './articles-contexte.js';
import { chargerLien, projetPourArticle, suivreTitre, bandeauProjet, proposerArchive, choixProjetASupprimer } from './projets-article.js';
import { doitCreerProjet, fusionnerContexte } from './projets-article-outils.js';
import { ajoutEnAttente, voitLesAttentes, pastilleAttente, encadreRefus, boutonsDecision, lierDecisions } from './validation.js';
import { titreService } from './services.js';
import { ampouleTitre } from './aides-outils.js';
import { racinesLexiqueHtml, aVoirHtml, chargerAVoir } from './articles-pied.js';

const AIDE_INTERPRETER = '<p>Le Coran s\'adresse à tous, pas seulement aux érudits. Cet article devient le texte de départ de l\'Atelier d\'interprétation : ton IA l\'étudie avec toi, puis tu peux publier ce que tu as trouvé (au lexique, sur un verset, en commentaire). Rien n\'est publié sans ton accord.</p>';

const PAR_PAGE = 30;
// Filtre de la liste, gardé pendant la visite et passé à l'article ouvert (?q=) pour y être surligné.
let filtreArticles = '';
const LIBELLES_CONNUS = ['Les mots du Coran', 'Développement personnel', 'Société', 'Politique', 'Divers', 'Conférences',
  'Livres', 'Outils', 'Sciences & Philosophie'];
const lienRequete = (q) => `#/q/${encodeURIComponent(q)}`;
// Rédacteurs : tout membre au courriel vérifié depuis le 13 déc. 2026 (avant : niveau 2). Article d'un membre publié :
// statut « attente » (lu par les membres connectés) jusqu'à l'acceptation d'un modérateur (validation.js).
const redacteur = () => session.utilisateur && session.niveau >= 1;
const enLigne = (a) => a.statut === 'publie' || a.statut === 'attente';
// Un article masqué n'est lu que des modérateurs (et de son auteur, sur sa propre page).
const STATUTS_LUS = () => ((session.niveau ?? 0) >= 2 ? ['publie', 'attente', 'masque'] : voitLesAttentes() ? ['publie', 'attente'] : ['publie']);
const proprio = (a) => redacteur() && (a.auteurUid === session.utilisateur.uid || session.niveau >= 3);
const erreurHtml = (e) => `<p class="message erreur">${echapper(messageErreur(e))}</p>`;
// Lecture hors connexion (robustesse, 7 déc. 2026) : la page le dit quand elle montre la copie de l'appareil.
const bandeauHorsLigne = () => '<p class="message hors-ligne-copie"><span aria-hidden="true">📴</span> Hors connexion : copie gardée sur cet appareil (elle se met à jour au retour du réseau).</p>';
const puceFamille = (f) => `<span class="famille f-${echapper(f)}">${echapper(FAMILLES[f] || f)}</span>`;
const puceEtat = (a) => (a.statut === 'brouillon' ? '<span class="etat prive">privé</span>'
  : a.statut === 'retire' ? `<span class="etat prive">privé</span><span class="etat retire">${a.refus ? 'refusé' : 'retiré'}</span>`
  : a.statut === 'masque' ? '<span class="etat retire">masqué</span>'
  : pastilleAttente(a.statut === 'attente'));
// Image d'un article : https (en ligne) ou /v0/b/… (Storage des émulateurs, relayé par servir.mjs).
const imageOk = (u) => typeof u === 'string' && /^(https:\/\/|\/v0\/b\/)/.test(u);
const adresse = (a) => `#/article/${encodeURIComponent(enLigne(a) && a.slug ? a.slug : a.id)}`;

// ---------- Routage ----------
export async function routeArticles(contenu) {
  const [chemin, qs] = location.hash.split('?');
  const params = new URLSearchParams(qs || '');
  if (chemin === '#/articles') { document.title = 'Articles — Alfamous'; await vueListe(contenu, params); return true; }
  if (chemin === '#/articles/nouveau') { document.title = 'Nouvel article — Alfamous'; await vueEditeur(contenu, null); return true; }
  let m = chemin.match(/^#\/article\/([^/]+)\/modifier$/);
  if (m) { document.title = 'Modifier un article — Alfamous'; await vueEditeur(contenu, decodeURIComponent(m[1])); return true; }
  m = chemin.match(/^#\/article\/([^/]+)$/);
  if (m) { await vueLecture(contenu, decodeURIComponent(m[1]), params.get('q') || ''); return true; }
  return false;
}

// ---------- Liste ----------
async function vueListe(contenu, params) {
  const famille = FAMILLES[params.get('famille')] ? params.get('famille') : '';
  const libelle = params.get('libelle') || '';
  contenu.innerHTML = '<p class="message">Chargement…</p>';
  let publies = []; let suite = null; let travail = []; let horsLigne = false; let proposes = { publics: [], miens: [] };
  const { db, F } = await firebase().catch((e) => { contenu.innerHTML = erreurHtml(e); throw e; });
  const requete = (apres) => {
    const c = [F.where('statut', 'in', STATUTS_LUS())];
    if (famille) c.push(F.where('famille', '==', famille));
    if (libelle) c.push(F.where('libelles', 'array-contains', libelle));
    c.push(F.orderBy('publieLe', 'desc'));
    if (apres) c.push(F.startAfter(apres));
    c.push(F.limit(PAR_PAGE));
    return F.query(F.collection(db, 'articles'), ...c);
  };
  async function charger(apres) {
    const snap = await lireDocs(requete(apres));
    horsLigne = snap.horsLigne;
    publies = publies.concat(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    suite = snap.docs.length === PAR_PAGE ? snap.docs[snap.docs.length - 1] : null;
  }
  try {
    const propositions = articlesProposes().catch(() => proposes); // hors connexion : sans les liens proposés
    await charger();
    proposes = await propositions;
    if (redacteur()) {
      // Articles privés : les siens (règles) ; l'admin les voit tous.
      const q = F.query(F.collection(db, 'articles'), F.where('statut', 'in', ['brouillon', 'retire']),
        session.niveau >= 3 ? F.orderBy('modifieLe', 'desc') : F.where('auteurUid', '==', session.utilisateur.uid));
      // Hors connexion sans copie des brouillons : la liste des articles publiés reste lisible.
      travail = await lireDocs(q).then((s) => s.docs.map((d) => ({ id: d.id, ...d.data() }))
        .sort((x, y) => (y.modifieLe?.toMillis?.() ?? 0) - (x.modifieLe?.toMillis?.() ?? 0)), (e) => { if (e.code === 'hors-ligne') return []; throw e; });
    }
  } catch (e) { contenu.innerHTML = erreurHtml(e); return; }

  const filtre = () => filtreArticles.trim();
  const lienFiltre = (f, l) => {
    const p = new URLSearchParams();
    if (f) p.set('famille', f);
    if (l) p.set('libelle', l);
    return `#/articles${p.toString() ? `?${p}` : ''}`;
  };
  // Texte brut du corps, calculé une fois par article.
  const textes = new WeakMap();
  const texteDe = (a) => { if (!textes.has(a)) textes.set(a, texteDuCorps(a.corps)); return textes.get(a); };
  const resumeLigne = (a) => {
    const f = filtre();
    if (f && !plages(`${a.titre || ''} ${a.resume || ''}`, f).length && plages(texteDe(a), f).length) {
      // Le résumé de la liste tient en deux lignes : l'extrait commence quelques mots avant le passage trouvé.
      const t = texteDe(a);
      const i = plages(t, f)[0][0];
      const coupe = i > 40 ? t.lastIndexOf(' ', i - 30) + 1 : 0;
      return `<span class="art-resume ligne-detail art-extrait">${coupe ? '…' : ''}${echapper(extrait(t.slice(coupe), 140, f))}</span>`;
    }
    return a.resume ? `<span class="art-resume ligne-detail">${echapper(a.resume)}</span>` : '';
  };
  const ligne = (a) => {
    const image = imageOk(a.image) ? `<img src="${echapper(a.image)}" alt="" loading="lazy">` : '';
    return `<a class="art-ligne ligne art-signee" href="${avecTerme(adresse(a), filtre())}">
      <span class="vignette">${image || echapper((String(a.titre || '').match(/\p{L}/u) || ['?'])[0])}</span>
      <span class="art-centre"><span class="art-titre ligne-titre">${echapper(a.titre || 'Sans titre')}</span>
        ${resumeLigne(a)}
        <span class="art-meta ligne-etat">${puceFamille(a.famille)}${(a.libelles || []).map((l) => `<span class="libelle">${echapper(l)}</span>`).join('')}${puceEtat(a)}${enLigne(a) ? compteurHtml(`article:${a.id}`) : ''}</span>
        ${signeListe(a)}</span>
    </a>`;
  };
  const dessiner = () => {
    // Filtre (7 déc. 2026) : titre, résumé ET texte complet, sans majuscules, accents ni voyelles arabes (plages,
    // surligner.js) ; trouvé seulement dans le texte : un court extrait du passage remplace le résumé (comme Mes Notes).
    const f = filtre();
    const garde = (a) => !f || plages(`${a.titre || ''} ${a.resume || ''} ${texteDe(a)}`, f).length > 0;
    const vus = publies.filter(garde);
    // Articles d'autres sites (Biblio) : ni famille ni libellé, donc cachés quand on filtre par l'un d'eux.
    const ailleurs = famille || libelle ? [] : proposes.publics.filter((r) => trouveBiblio(r, f));
    const membre = session.utilisateur && session.niveau >= 1;
    // « Les miens » : mes brouillons, mes liens proposés et mes articles publiés (l'admin voit sinon tous les brouillons).
    const uid = session.utilisateur?.uid;
    const miensSeuls = !!membre && vueMiens.actif;
    const brouillons = miensSeuls ? travail.filter((a) => a.auteurUid === uid) : travail;
    const prives = [...brouillons.filter(garde).map(ligne), ...proposes.miens.filter((r) => trouveBiblio(r, f)).map((r) => ligneBiblio(r, f))];
    const montres = miensSeuls ? vus.filter((a) => a.auteurUid === uid) : vus;
    const liensMontres = miensSeuls ? ailleurs.filter((r) => r.proposeParUid === uid) : ailleurs;
    const libs = [...new Set([...LIBELLES_CONNUS, ...publies.flatMap((a) => a.libelles || [])])];
    contenu.innerHTML = `
      ${horsLigne ? bandeauHorsLigne() : ''}
      <div class="titre"><h1>${titreService('#/biblio', 'La bibliothèque › Articles')}</h1><span class="resume">${famille ? echapper(FAMILLES[famille]) : 'toutes les familles'}${libelle ? ` · « ${echapper(libelle)} »` : ''} · les plus récents d'abord</span></div>
      ${barreTypes('article')}
      <div class="barre-outils">
        <div class="filtres">${[['', 'Toutes'], ...Object.entries(FAMILLES)].map(([k, t]) => `<a class="filtre${famille === k ? ' actif' : ''}" href="${lienFiltre(k, libelle)}">${echapper(t)}</a>`).join('')}</div>
        <div class="gauche">${redacteur() ? '<a class="btn principal" href="#/articles/nouveau">+ Nouvel article</a>' : ''}
          ${membre ? '<a class="btn" href="#/biblio/proposer?type=article">+ Lien d’article</a>' : ''}</div>
      </div>
      ${membre ? `<div class="barre-outils"><div class="filtres"><button type="button" data-visible="prives" aria-pressed="${miensSeuls}" class="${miensSeuls ? 'actif' : ''}">Les miens</button></div></div>` : ''}
      <div class="barre-outils"><input class="art-recherche" type="search" data-aide="filtre-articles" placeholder="Filtrer les articles…" value="${echapper(filtreArticles)}" aria-label="Filtrer"></div>
      <div class="libelles-filtre">Libellés : ${libs.map((l) => `<a class="${libelle === l ? 'actif' : ''}" href="${lienFiltre(famille, libelle === l ? '' : l)}">${echapper(l)}</a>`).join('')}</div>
      ${miensSeuls || travail.length + proposes.miens.length ? `<details class="bloc travail" open><summary>Articles privés · ${prives.length} <small>(tant que tu ne les rends pas publics)</small></summary>
        <div class="liste-fils">${prives.join('') || '<p class="vide">Aucun.</p>'}</div></details>` : ''}
      <div class="liste-fils">${montres.map(ligne).join('') || '<p class="vide">Aucun article.</p>'}</div>
      ${liensMontres.length ? `<h2 class="art-ailleurs">Sur d'autres sites</h2><div class="liste-fils">${liensMontres.map((r) => ligneBiblio(r, f)).join('')}</div>` : ''}
      ${suite ? '<button class="plus" type="button" data-plus>Afficher la suite</button>' : ''}`;
    contenu.querySelectorAll('.art-ligne .art-titre, .art-ligne .art-resume').forEach((el) => surlignerDans(el, filtre()));
    contenu.querySelectorAll('[data-visible]').forEach((b) => b.addEventListener('click', () => { vueMiens.actif = !vueMiens.actif; dessiner(); }));
    const champ = contenu.querySelector('.art-recherche');
    if (miensSeuls) compteFiltre(champ, prives.length + montres.length, brouillons.length + proposes.miens.length + publies.filter((a) => a.auteurUid === uid).length, { plus: !!suite });
    else compteFiltre(champ, vus.length, publies.length, { plus: !!suite });
    champ.addEventListener('input', () => { filtreArticles = champ.value; const pos = champ.selectionStart; dessiner(); const c = contenu.querySelector('.art-recherche'); c.focus(); c.setSelectionRange(pos, pos); });
    contenu.querySelector('[data-plus]')?.addEventListener('click', async (e) => {
      e.target.disabled = true;
      try { await charger(suite); dessiner(); } catch (err) { e.target.textContent = messageErreur(err); }
    });
  };
  dessiner();
}

// ---------- Lecture ----------
async function trouverArticle(cle) {
  const { db, F } = await firebase();
  if (slugValide(cle)) {
    const q = F.query(F.collection(db, 'articles'), F.where('slug', '==', cle), F.where('statut', 'in', STATUTS_LUS()), F.limit(1));
    const snap = await lireDocs(q).catch((e) => { if (e.code === 'hors-ligne') return null; throw e; });
    if (snap && !snap.empty) return { id: snap.docs[0].id, ...snap.docs[0].data(), horsLigne: snap.horsLigne };
  }
  try {
    const d = await lireDoc(F.doc(db, `articles/${cle}`));
    return d.exists() ? { id: d.id, ...d.data(), horsLigne: d.horsLigne } : null;
  } catch (e) { if (e.code === 'permission-denied') return null; throw e; }
}

async function vueLecture(contenu, cle, q = '') {
  contenu.innerHTML = '<p class="message">Chargement…</p>';
  let a; let assainir;
  try { [a, assainir] = await Promise.all([trouverArticle(cle), assainisseur()]); } catch (e) { contenu.innerHTML = erreurHtml(e); return; }
  if (!a) { contenu.innerHTML = '<p class="message">Article introuvable. <a href="#/articles">Tous les articles</a></p>'; return; }
  document.title = `${a.titre || 'Article'} — Alfamous`;
  const sources = (a.sources || []).filter((s) => s && (s.titre || s.url));
  contenu.innerHTML = `${a.horsLigne ? bandeauHorsLigne() : ''}
    <article class="art-page">
      <div class="art-meta">${puceFamille(a.famille)}${(a.libelles || []).map((l) => `<a class="libelle" href="#/articles?libelle=${encodeURIComponent(l)}">${echapper(l)}</a>`).join('')}
        <span>${signatureHtml(a.auteurNom, a.auteurUid)}${a.publieLe ? ` · publié le ${dateCourte(a.publieLe)}` : ''}${a.republieLe ? ` · mis à jour le ${dateCourte(a.republieLe)}` : ''}</span>${enLigne(a) ? compteurHtml(`article:${a.id}`) : ''}${puceEtat(a)}
        ${enLigne(a) ? boutonPartager({ titre: a.titre, texte: a.resume, cible: a.slug ? `/articles/${a.slug}/` : `#/article/${encodeURIComponent(a.id)}`, classe: 'lien-bouton' }) : ''}</div>
      <h1>${echapper(a.titre || 'Sans titre')}</h1>
      ${chapeauUtile(a.resume, a.corps) ? `<p class="chapeau">${echapper(a.resume)}</p>` : ''}
      ${a.statut === 'attente' && session.niveau >= 2 ? boutonsDecision('articles', a.id) : ''}
      ${a.statut === 'masque' ? '<p class="message">Article masqué par un modérateur : seuls son auteur et les modérateurs le voient.</p>' : ''}
      ${session.niveau >= 2 && ['publie', 'masque'].includes(a.statut) ? `<p class="actions-art"><button class="btn" type="button" data-masquer-art>${a.statut === 'masque' ? 'Démasquer l\'article' : 'Masquer l\'article'}</button><span class="aide" data-signaux-art></span></p>` : ''}
      ${session.niveau >= 1 && a.statut === 'publie' && a.auteurUid !== session.utilisateur?.uid ? '<p class="actions-art"><button class="lien-bouton" type="button" data-signaler-art>⚑ Signaler cet article aux modérateurs</button></p>' : ''}
      ${proprio(a) && a.statut === 'retire' ? encadreRefus(a.refus) : ''}
      ${proprio(a) || (redacteur() && session.niveau >= 2) ? `<p class="actions-art">${proprio(a) ? `<a class="btn principal" href="#/article/${encodeURIComponent(a.id)}/modifier">Modifier</a>` : '<span class="aide">Article d\'un autre rédacteur : lecture seule.</span>'}
        ${a.nbVersions ? `<button class="btn" type="button" data-historique>Historique (${a.nbVersions} version${a.nbVersions > 1 ? 's' : ''})</button>` : ''}
        ${session.niveau >= 3 ? '<button class="btn danger" type="button" data-supprimer-art>Supprimer définitivement</button>' : ''}</p>` : ''}
      ${imageOk(a.image) && !String(a.corps || '').includes(echapper(a.image)) ? `<img class="couverture" src="${echapper(a.image)}" alt="">` : ''}
      <div class="corps-art">${a.statut === 'brouillon' ? '<p class="aide">Article privé : le texte de travail est dans l\'éditeur.</p>' : assainir(a.corps)}</div>
      ${(a.versets || []).length ? `<div class="pied-art"><span>Versets cités :</span>${a.versets.map((r) => `<a class="lien-cible" href="${lienRequete(r)}">${echapper(r)}</a>`).join('')}</div>` : ''}
      ${racinesLexiqueHtml(a)}
      ${sources.length ? `<div class="pied-art sources-art"><b>Sources</b><ul>${sources.map((s) => `<li>${s.url && /^https?:/.test(s.url) ? `<a href="${echapper(s.url)}" target="_blank" rel="noopener noreferrer">${echapper(s.titre || s.url)}</a>` : echapper(s.titre)}${s.note ? ` — ${echapper(s.note)}` : ''}</li>`).join('')}</ul></div>` : ''}
    </article>
    ${a.statut === 'publie' ? '<div class="propositions-art" data-propositions></div>' : ''}
    ${(a.liens || []).length ? '<div class="bloc articles-lies"><h2>Articles liés</h2><div class="liste-fils" data-lies></div></div>' : ''}
    ${enLigne(a) ? aVoirHtml(a) : ''}
    ${enLigne(a) ? `<p class="article-atelier"><a class="btn" href="#/atelier?article=${encodeURIComponent(a.id)}">🔎 Préparer pour mon IA</a>${ampouleTitre('Interpréter avec une IA', AIDE_INTERPRETER)} ${htmlJoindre('article', a.id, a.titre)}</p>` : ''}
    ${enLigne(a) ? `<div class="bloc article-coms"><section class="commentaires" data-com-type="article" data-com-cle="${echapper(a.id)}"><p class="aide">Chargement…</p></section></div>` : ''}`;
  lierVersets(contenu.querySelector('.corps-art'));
  // Journal des clics : une lecture par session (l'auteur compte aussi).
  if (enLigne(a)) compter(`article:${a.id}`);
  // Terme venu du filtre de la liste : surligné dans le titre, le chapeau et le texte.
  const premierHaut = surlignerDans(contenu.querySelector('.art-page h1'), q) || surlignerDans(contenu.querySelector('.art-page .chapeau'), q);
  surlignerDans(contenu.querySelector('.art-page .chapeau'), q);
  const premierCorps = surlignerDans(contenu.querySelector('.corps-art'), q);
  if (!premierHaut) allerAuPassage(premierCorps);
  if (enLigne(a)) afficherCommentaires(contenu.querySelector('.commentaires'));
  lierDecisions(contenu, { titre: () => a.titre, apres: () => vueLecture(contenu, cle, q), apresSuppression: () => { location.hash = '#/articles'; } });
  if ((a.liens || []).length) articlesLies(contenu.querySelector('[data-lies]'), a.liens);
  if (enLigne(a)) chargerAVoir(contenu, a);
  if (a.statut === 'publie') import('./propositions.js').then((m) => m.chargerPropositions(contenu.querySelector('[data-propositions]'), a, () => vueLecture(contenu, cle, q))).catch(() => {});
  contenu.querySelector('[data-historique]')?.addEventListener('click', () => fenetreHistorique(a, null));
  contenu.querySelector('[data-masquer-art]')?.addEventListener('click', async (e) => {
    e.currentTarget.disabled = true;
    try {
      const { db, F } = await firebase();
      await avecDelai(F.updateDoc(F.doc(db, `articles/${a.id}`), { statut: a.statut === 'masque' ? 'publie' : 'masque', modifieLe: F.serverTimestamp() }));
      await vueLecture(contenu, cle, q);
    } catch (err) { e.currentTarget.disabled = false; avis(messageErreur(err)); }
  });
  contenu.querySelector('[data-signaler-art]')?.addEventListener('click', (e) => signalerArticle(a, e.currentTarget));
  if (session.niveau >= 2 && contenu.querySelector('[data-signaux-art]')) {
    firebase().then(({ db, F }) => F.getCountFromServer(F.collection(db, `articles/${a.id}/signalements`))).then((c) => {
      const n = c.data().count;
      if (n) contenu.querySelector('[data-signaux-art]').textContent = `⚑ ${n} signalement${n > 1 ? 's' : ''}`;
    }).catch(() => {});
  }
  contenu.querySelector('[data-supprimer-art]')?.addEventListener('click', () => confirmerSuppressionArticle(a, () => { location.hash = '#/articles'; }));
}

// Signaler un article publié (un signalement par membre, jamais le sien) : va aux modérateurs, l'auteur n'est pas prévenu.
async function signalerArticle(a, bouton) {
  bouton.disabled = true;
  try {
    const { db, F } = await firebase();
    const lot = F.writeBatch(db);
    lot.set(F.doc(db, `articles/${a.id}/signalements/${session.utilisateur.uid}`), { motif: 'signalé', le: F.serverTimestamp() });
    await ajouterLimite(lot, db, F, session);
    await avecDelai(lot.commit());
    bouton.replaceWith(Object.assign(document.createElement('span'), { className: 'aide', textContent: 'Signalement transmis aux modérateurs : merci.' }));
  } catch (e) {
    bouton.disabled = false;
    avis(e?.code === 'permission-denied' ? 'Tu as déjà signalé cet article.' : messageErreur(e));
  }
}

// Articles liés (choisis dans le panneau Contexte) : seuls les publiés sont affichés.
async function articlesLies(zone, ids) {
  try {
    const { db, F } = await firebase();
    const docs = await Promise.all(ids.map((id) => F.getDoc(F.doc(db, `articles/${id}`)).catch(() => null)));
    const liste = docs.filter((d) => d?.exists() && STATUTS_LUS().includes(d.data().statut)).map((d) => ({ id: d.id, ...d.data() }));
    zone.innerHTML = liste.map((x) => `<a class="art-ligne ligne art-signee" href="${adresse(x)}"><span class="vignette">${echapper((String(x.titre).match(/\p{L}/u) || ['?'])[0])}</span>
      <span class="art-centre"><span class="art-titre ligne-titre">${echapper(x.titre)}</span><span class="art-meta ligne-etat">${puceFamille(x.famille)}</span>${signeListe(x)}</span></a>`).join('');
    if (!liste.length) zone.closest('.articles-lies').remove();
  } catch { zone.closest('.articles-lies')?.remove(); }
}

// Blocs de versets insérés par l'éditeur (data-ref) : la référence ouvre la lecture du verset.
function lierVersets(racine) {
  racine?.querySelectorAll('.verset-bloc[data-ref]').forEach((b) => {
    const ref = b.dataset.ref;
    if (/^\d{1,3}:\d{1,3}$/.test(ref) && !b.querySelector('.refv')) b.insertAdjacentHTML('afterbegin', `<a class="refv" href="${lienRequete(ref)}">${ref}</a>`);
  });
}

// ---------- Historique des versions ----------
async function fenetreHistorique(a, surRestaurer) {
  ouvrirFenetre('<h2>Historique des versions</h2><p class="aide">Chargement…</p>');
  let versions; let assainir;
  try {
    const { db, F } = await firebase();
    const snap = await lireDelai(F.getDocsFromServer(F.collection(db, `articles/${a.id}/versions`)));
    versions = snap.docs.map((d) => ({ n: Number(d.id), ...d.data() })).sort((x, y) => y.n - x.n);
    assainir = await assainisseur();
  } catch (e) { ouvrirFenetre(`<h2>Historique</h2>${erreurHtml(e)}`); return; }
  if (!versions.length) { ouvrirFenetre('<h2>Historique</h2><p>Aucune version enregistrée.</p><div class="fenetre-bas"><button class="btn" data-fermer>Fermer</button></div>'); return; }
  const montrer = (v) => {
    ouvrirFenetre(`<h2>Historique des versions</h2>
      <div class="versions"><div class="v-liste">${versions.map((x) => `<button type="button" class="${x.n === v.n ? 'actif' : ''}" data-v="${x.n}">Version ${x.n}${x.publiee ? ' · <b>publiée</b>' : ''}<br><small>${dateCourte(x.le)} · ${echapper(x.parNom)}</small></button>`).join('')}</div>
      <div><h3 class="v-titre">${echapper(v.titre || 'Sans titre')}</h3><div class="corps-art apercu-version">${assainir(v.corps)}</div>
      ${surRestaurer ? '<p class="fenetre-bas"><button class="btn principal" type="button" data-restaurer>Restaurer dans le brouillon</button></p><p class="aide">Restaurer remplace le texte de l\'éditeur ; rien n\'est publié avant « Publier ».</p>' : ''}</div></div>`);
    const f = document.querySelector('#fenetre');
    f.classList.add('large');
    f.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => montrer(versions.find((x) => x.n === Number(b.dataset.v)))));
    f.querySelector('[data-restaurer]')?.addEventListener('click', () => { surRestaurer(v); fermerFenetre(); });
  };
  montrer(versions[0]);
}

// ---------- Éditeur ----------
const MODELE = () => ({
  titre: '', famille: 'racines', libelles: [], resume: '', image: null, corps: '',
  contexte: normaliserContexte(),
});
const cleLocale = (id) => `alfamous-article-${id || 'nouveau'}`;
const lireLocal = (id) => { try { return JSON.parse(localStorage.getItem(cleLocale(id)) || 'null'); } catch { return null; } };
const ecrireLocal = (id, d) => { try { localStorage.setItem(cleLocale(id), JSON.stringify({ ...d, t: Date.now() })); } catch { /* plein */ } };
const effacerLocal = (id) => { try { localStorage.removeItem(cleLocale(id)); } catch { /* rien */ } };

// « En faire un article » (Nouvelle ressource, 21 déc. 2026) : le Word choisi là est importé à l'ouverture du nouvel article.
let wordEnAttente = null;
export function nouvelArticleDepuisWord(fichier) {
  wordEnAttente = fichier;
  location.hash = '#/articles/nouveau';
}

async function vueEditeur(contenu, id) {
  if (!redacteur()) { contenu.innerHTML = '<p class="message">Réservé aux membres connectés, au courriel vérifié.</p>'; return; }
  contenu.innerHTML = '<p class="message">Chargement…</p>';
  let a = null; let travail = MODELE(); let assainir;
  try {
    assainir = await assainisseur();
    if (id) {
      const { db, F } = await firebase();
      const [s1, s2] = await Promise.all([
        lireDelai(F.getDocFromServer(F.doc(db, `articles/${id}`))),
        lireDelai(F.getDocFromServer(F.doc(db, `articles/${id}/atelier/brouillon`))),
      ]);
      if (!s1.exists()) { contenu.innerHTML = '<p class="message">Article introuvable. <a href="#/articles">Tous les articles</a></p>'; return; }
      a = { id, ...s1.data() };
      if (!proprio(a)) { contenu.innerHTML = `<p class="message">Cet article appartient à ${echapper(a.auteurNom)} : un modérateur le lit mais ne le modifie pas. <a href="${adresse(a)}">Lire</a></p>`; return; }
      // Atelier absent (création interrompue, ou article importé) : repris du document public.
      travail = s2.exists() ? { ...MODELE(), ...s2.data() }
        : { ...MODELE(), titre: a.titre, famille: a.famille, libelles: a.libelles || [], resume: a.resume || '', image: a.image, corps: a.corps || '',
          contexte: { versets: (a.versets || []).map((ref) => ({ ref, cite: true, note: '' })), sources: (a.sources || []).map((s) => ({ ...s, publique: true })), fichiers: [] } };
      travail.contexte = normaliserContexte(travail.contexte);
    }
  } catch (e) { contenu.innerHTML = erreurHtml(e); return; }

  // Copie locale plus récente que le brouillon enregistré (coupure, fermeture) : proposée.
  const local = lireLocal(id);
  const majLe = travail.majLe?.toMillis?.() || 0;
  const proposerLocal = local && local.t > majLe + 1000 && (local.corps !== travail.corps || local.titre !== travail.titre);

  const publie = !!a && enLigne(a);
  const jamaisPublie = !a || a.statut === 'brouillon';
  contenu.innerHTML = `
    ${proposerLocal ? `<div class="bandeau-local">Une copie locale plus récente (${new Date(local.t).toLocaleString('fr-CA')}) existe sur ce navigateur. <button class="btn" type="button" data-local="reprendre">La reprendre</button> <button class="lien-bouton" type="button" data-local="ignorer">L'ignorer</button></div>` : ''}
    <div class="atelier">
      <form class="editeur editeur-article" autocomplete="off">
        ${a?.statut === 'retire' ? encadreRefus(a.refus, 'Tu peux le corriger puis le rendre public de nouveau : il repassera par la validation.') : ''}
        <div class="fil-meta ed-projet" data-ed-projet></div>
        <div class="fil-meta">${a ? `${puceEtat(a) || '<span class="etat publie">publié</span>'}<span>créé le ${dateCourte(a.creeLe)}</span>${a.nbVersions ? `<span>${a.nbVersions} version${a.nbVersions > 1 ? 's' : ''}</span>` : ''}` : '<span class="etat brouillon">nouveau</span>'}</div>
        <div class="ed-champs">
          <label class="plein">Titre<input type="text" name="titre" maxlength="${LIMITES.titre}" required placeholder="Titre de l'article"></label>
          <label>Famille<select name="famille">${Object.entries(FAMILLES).map(([k, t]) => `<option value="${k}">${echapper(t)}</option>`).join('')}</select></label>
          <label>Libellés <small>(virgules, 10 au plus)</small><input type="text" name="libelles" list="libelles-connus" placeholder="Les mots du Coran, Société"></label>
          <datalist id="libelles-connus">${LIBELLES_CONNUS.map((l) => `<option value="${echapper(l)}">`).join('')}</datalist>
          <label class="plein">Résumé <small>(liste, page publique ; ${LIMITES.resume} caractères)</small><input type="text" name="resume" maxlength="${LIMITES.resume}"></label>
          <label>Image de couverture <small>(adresse)</small><span class="ligne-image"><input type="text" name="image" placeholder="https://…"><button class="btn" type="button" data-couverture title="Envoyer une image">Envoyer…</button></span></label>
          <label>Adresse <small>${jamaisPublie ? '(fixée à la première publication)' : '(fixée)'}</small><input type="text" name="slug" ${jamaisPublie ? '' : 'disabled'} pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="proposée à partir du titre"></label>
        </div>
        ${barreRiche('article')}
        <div class="zone-ed corps-art" contenteditable="true" spellcheck="true" role="textbox" aria-multiline="true" aria-label="Texte de l'article" data-aide="article"></div>
        <textarea class="zone-ed zone-html" spellcheck="false" hidden data-sans-outils aria-label="Code HTML de l'article"></textarea>
        <input type="file" name="fichier" accept=".docx,.html,.htm,.md,.txt" hidden>
        <input type="file" name="image-fichier" accept="image/png,image/jpeg,image/gif,image/webp" hidden>
        <div class="ed-etat"><span data-etat>${a ? `Brouillon privé${travail.majLe ? ` · enregistré le ${dateCourte(travail.majLe)}` : ''}` : 'Nouveau brouillon (privé)'} · copie locale automatique</span><span>HTML assaini à l'enregistrement : ni &lt;style&gt; ni &lt;script&gt;</span></div>
        <p class="form-msg" role="alert"></p>
        <div class="actions-ed">
          <div class="gauche">
            <button type="button" class="btn" data-act="enregistrer">Enregistrer le brouillon</button>
            ${a ? '<button type="button" class="btn" data-act="version">Enregistrer une version</button><button type="button" class="btn" data-act="historique">Historique</button>' : ''}
            <button type="button" class="btn" data-act="apercu">Aperçu</button>
            <button type="button" class="btn" data-act="dossier" title="Claude, GPT, Gemini, etc. : brouillon et contexte en texte structuré, versets copiés des données">Préparer pour mon IA</button>
          </div>
          <div class="droite">
            ${publie ? '<button type="button" class="btn" data-act="retirer">Rendre privé</button>' : ''}
            <button type="button" class="btn principal" data-act="publier">${publie ? 'Publier les modifications' : 'Rendre public'}</button>
          </div>
        </div>
      </form>
      <aside class="contexte" aria-label="Contexte"></aside>
    </div>`;

  const form = contenu.querySelector('.editeur-article');
  const zone = form.querySelector('.zone-ed[contenteditable]');
  const zoneHtml = form.querySelector('.zone-html');
  const msg = form.querySelector('.form-msg');
  const etat = form.querySelector('[data-etat]');
  let slugTouche = !jamaisPublie;

  // Éditeur commun (editeur-riche.js), réglage Article.
  let cibleImage = 'texte';
  const ed = creerEditeurRiche({
    form, zone, zoneHtml, assainir,
    dire: (texte, erreur = false) => { msg.style.color = erreur ? '' : 'var(--discret)'; msg.textContent = texte; },
    envoyerImage: async (f) => (await envoyer(f, 'images')).url,
    // Autres fichiers collés ou déposés : rangés dans le contexte (privé).
    joindre: async (f, refuses) => {
      if (f.size > 25 * 1024 * 1024) { refuses.push(`« ${f.name} » : 25 Mo au plus.`); return false; }
      const r = await envoyer(f, 'fichiers');
      travail.contexte.fichiers.push({ chemin: r.chemin, nom: r.nom, type: r.type, taille: r.taille });
      dessinerContexte();
      return true;
    },
    dejaIci: (src) => /^\/v0\/b\//.test(src),
    garderDistantes: true, tailleImage: 5 * 1024 * 1024, imageEnBloc: true, apresAffichage: lierVersets,
    actions: {
      tableau: () => inserer('<table><tbody><tr><th>Colonne 1</th><th>Colonne 2</th></tr><tr><td>…</td><td>…</td></tr></tbody></table><p></p>'),
      encadre: () => inserer('<div class="encadre"><p>Texte de l\'encadré</p></div><p></p>'),
      verset: () => fenetreVerset((ref, html) => { inserer(html); ajouterVerset(ref, true); }),
      importer: () => form.fichier.click(),
      image: () => { cibleImage = 'texte'; form['image-fichier'].click(); },
    },
  });
  const inserer = ed.inserer;

  // État → formulaire
  const remplir = (t, etape = false) => {
    form.titre.value = t.titre || '';
    form.famille.value = FAMILLES[t.famille] ? t.famille : 'racines';
    form.libelles.value = (t.libelles || []).join(', ');
    form.resume.value = t.resume || '';
    form.image.value = t.image || '';
    ed.poser(t.corps || '', { etape });
  };
  remplir(travail);
  form.slug.value = a?.slug || (jamaisPublie ? slugifier(travail.titre) : '');
  if (a?.slug) slugTouche = true;

  // Formulaire → état (HTML assaini)
  const lire = () => ({
    titre: form.titre.value.trim().slice(0, LIMITES.titre),
    famille: form.famille.value,
    libelles: nettoyerLibelles(form.libelles.value.split(',')),
    resume: form.resume.value.trim().slice(0, LIMITES.resume),
    image: form.image.value.trim() || null,
    corps: ed.contenu(),
    contexte: travail.contexte,
  });

  // Le projet de l'article (lot B) : lu une fois, sans retarder l'éditeur.
  let lien = null; let modifie = false;
  const zoneProjet = form.querySelector('[data-ed-projet]');
  const lienPret = travail.projet && a?.auteurUid === session.utilisateur.uid ? chargerLien(travail.projet).then((l) => { lien = l; bandeauProjet(zoneProjet, lien); }) : Promise.resolve();
  const surProjet = () => { if (!form.isConnected) document.removeEventListener('projet-change', surProjet); else bandeauProjet(zoneProjet, lien); };
  document.addEventListener('projet-change', surProjet);
  // Un ajout venu du projet (barre du bas, lexique) : dans le panneau, sans toucher à la saisie.
  const surAjout = (e) => {
    if (!form.isConnected) { document.removeEventListener('article-contexte', surAjout); return; }
    if (e.detail.id !== a?.id) return;
    fusionnerContexte(travail.contexte, e.detail.ajout, false); dessinerContexte(); ecrireLocal(a.id, lire());
  };
  document.addEventListener('article-contexte', surAjout);

  // Copie locale (toutes les 30 s et à chaque frappe, avec un délai)
  let minuterie = null;
  const sauverLocal = () => { modifie = true; clearTimeout(minuterie); minuterie = setTimeout(() => ecrireLocal(a?.id, lire()), 1500); };
  form.addEventListener('input', sauverLocal);
  const intervalle = setInterval(() => { if (!document.body.contains(form)) { clearInterval(intervalle); return; } ecrireLocal(a?.id, lire()); }, 30000);
  form.titre.addEventListener('input', () => { if (!slugTouche) form.slug.value = slugifier(form.titre.value); });
  form.slug.addEventListener('input', () => { slugTouche = true; });
  contenu.querySelector('[data-local="reprendre"]')?.addEventListener('click', (e) => {
    travail = { ...travail, ...local, contexte: normaliserContexte(local.contexte || travail.contexte) }; remplir(travail); dessinerContexte();
    e.target.closest('.bandeau-local').remove();
  });
  contenu.querySelector('[data-local="ignorer"]')?.addEventListener('click', (e) => { effacerLocal(a?.id); e.target.closest('.bandeau-local').remove(); });

  form.querySelector('[data-couverture]').addEventListener('click', () => { cibleImage = 'couverture'; form['image-fichier'].click(); });

  // Il faut un identifiant d'article pour envoyer un fichier dans Storage : l'article est créé au besoin.
  async function assurerArticle() {
    if (a) return a;
    await enregistrer({ silencieux: true });
    return a;
  }
  async function envoyer(fichier, dossier) {
    const art = await assurerArticle();
    const { st, S } = await stockage();
    const nom = `${Date.now().toString(36)}-${fichier.name.replace(/[^\w.-]+/g, '_').slice(-60)}`;
    const r = S.ref(st, `articles/${art.id}/${dossier}/${nom}`);
    await S.uploadBytes(r, fichier, { contentType: fichier.type || 'application/octet-stream' });
    return { url: dossier === 'images' ? await S.getDownloadURL(r) : null, chemin: r.fullPath, nom: fichier.name, type: fichier.type, taille: fichier.size };
  }
  form['image-fichier'].addEventListener('change', async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    if (cibleImage === 'texte') { ed.direBilan(await ed.traiterFichiers([f])); return; }
    if (f.size > 5 * 1024 * 1024) { msg.textContent = 'Image trop lourde (5 Mo au plus).'; return; }
    msg.textContent = 'Envoi de l\'image…';
    try {
      const { url } = await envoyer(f, 'images');
      form.image.value = url;
      msg.textContent = '';
      sauverLocal();
    } catch (err) { msg.textContent = `Image non envoyée : ${messageErreur(err)}`; }
  });

  // Importer un fichier (Word, HTML, Markdown, texte)
  form.fichier.addEventListener('change', async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    msg.textContent = `Lecture de « ${f.name} »…`;
    try {
      let html; let bilan = '';
      if (/\.docx$/i.test(f.name)) {
        const r = await versDocx(await f.arrayBuffer(), async (image) => (await envoyer(image, 'images')).url);
        html = r.html; bilan = r.bilan;
      } else if (/\.md$/i.test(f.name)) html = markdownVersHtml(await f.text());
      else if (/\.html?$/i.test(f.name)) html = await f.text();
      else html = texteVersHtml(await f.text());
      const propre = assainir(html);
      msg.textContent = '';
      ouvrirFenetre(`<h2>Importer « ${echapper(f.name)} »</h2>
        <p>${echapper(bilan || `${texteBrut(propre).length.toLocaleString('fr-CA')} caractères lus.`)} Couleurs, polices et mises en page ne sont pas reprises.</p>
        <label class="choix"><input type="radio" name="mode-import" value="remplacer" checked> Remplacer le texte de l'éditeur</label>
        <label class="choix"><input type="radio" name="mode-import" value="inserer"> Insérer à l'endroit du curseur</label>
        <label class="choix"><input type="checkbox" name="garder" checked> Ranger le fichier d'origine dans le contexte (privé)</label>
        <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn principal" data-importer-ok>Importer</button></div>`);
      document.querySelector('[data-importer-ok]').addEventListener('click', async () => {
        const fen = document.querySelector('#fenetre');
        const remplacer = fen.querySelector('[name="mode-import"]:checked').value === 'remplacer';
        const garder = fen.querySelector('[name="garder"]').checked;
        fermerFenetre();
        if (remplacer) ed.poser(propre, { etape: true }); else inserer(propre);
        sauverLocal();
        if (garder) {
          try { const r = await envoyer(f, 'fichiers'); travail.contexte.fichiers.push({ chemin: r.chemin, nom: r.nom, type: r.type, taille: r.taille }); dessinerContexte(); sauverLocal(); }
          catch (err) { msg.textContent = `Fichier d'origine non rangé : ${messageErreur(err)}`; }
        }
      });
    } catch (err) { msg.textContent = `Import impossible : ${messageErreur(err)}`; }
  });

  // Word venu de « Nouvelle ressource » : titre, brouillon privé, texte, puis le fichier rangé dans le contexte.
  async function importerWordInitial(f) {
    msg.style.color = 'var(--discret)';
    msg.textContent = `Lecture de « ${f.name} »…`;
    let bilan = '';
    try {
      const lu = await (await import('./biblio-extraction.js')).extraireDuFichier(f);
      form.titre.value = (lu.titre || f.name.replace(/\.docx$/i, '')).slice(0, LIMITES.titre);
      form.titre.dispatchEvent(new Event('input', { bubbles: true })); // propose l'adresse
      await assurerArticle(); // les images du Word se rangent avec l'article
      const r = await versDocx(await f.arrayBuffer(), async (image) => (await envoyer(image, 'images')).url);
      ed.poser(assainir(r.html), { etape: true });
      await enregistrer({ silencieux: true });
      bilan = `${r.bilan} Brouillon privé enregistré.`;
    } catch (err) {
      msg.style.color = '';
      msg.textContent = `Import impossible : ${messageErreur(err)} Réessaie avec « Importer un fichier ».`;
      return;
    }
    try {
      if (f.size <= 25 * 1024 * 1024) {
        const r = await envoyer(f, 'fichiers');
        travail.contexte.fichiers.push({ chemin: r.chemin, nom: r.nom, type: r.type, taille: r.taille });
        await enregistrer({ silencieux: true });
      }
    } catch (err) { bilan += ` Fichier d'origine non rangé : ${messageErreur(err)}`; }
    // Éditeur redessiné avec les boutons d'un article existant, sauf si la page a été quittée entre-temps.
    if (!document.body.contains(form)) return;
    await vueEditeur(contenu, a.id);
    const nouveau = contenu.querySelector('.editeur-article .form-msg');
    if (nouveau) { nouveau.style.color = 'var(--discret)'; nouveau.textContent = bilan; }
  }

  // ---------- Panneau Contexte (articles-contexte.js) ----------
  const ctx = creerPanneau({
    panneau: contenu.querySelector('.contexte'), ctx: () => travail.contexte, article: () => a,
    sauver: () => sauverLocal(), inserer: (html) => inserer(html), blocVerset, msg,
  });
  const ajouterVerset = (ref, cite) => ctx.ajouterVerset(ref, cite);
  const dessinerContexte = () => ctx.dessiner();

  // ---------- Enregistrer, versions, publier, retirer ----------
  const champsPublics = (d) => {
    const { versets, sourates } = champsCites(d.contexte);
    return {
      titre: d.titre, famille: d.famille, libelles: d.libelles, resume: d.resume, image: d.image, corps: d.corps,
      versets, sourates, racines: (d.contexte.racines || []).slice(0, 100), lexique: (d.contexte.lexique || []).slice(0, 100),
      sources: (d.contexte.sources || []).filter((s) => s.publique).map(({ titre, url, note }) => ({ titre, url, note })).slice(0, 50),
      liens: (d.contexte.liens || []).map((l) => l.id).filter(Boolean).slice(0, 20),
    };
  };
  const occupe = (oui) => form.querySelectorAll('.actions-ed button').forEach((b) => { b.disabled = oui; });

  async function enregistrer({ silencieux = false } = {}) {
    const d = lire();
    if (d.corps.length > LIMITES.corps) throw new Error('Texte trop long (300 000 caractères au plus).');
    if (d.image && (d.image.length > 300 || !imageOk(d.image))) throw new Error('Image de couverture : adresse https://… de 300 caractères au plus.');
    // Sans réseau : rien n'est envoyé (pas d'envoi en double au retour) ; la copie locale de l'éditeur garde tout.
    if (navigator.onLine === false) {
      ecrireLocal(a?.id, d);
      throw Object.assign(new Error('Pas de connexion : rien n’est enregistré en ligne. Ton texte est gardé sur cet appareil (copie locale de l’éditeur) ; enregistre une fois connecté.'), { code: 'hors-ligne-garde' });
    }
    const { db, F } = await firebase();
    const ts = F.serverTimestamp();
    const atelier = { titre: d.titre, famille: d.famille, libelles: d.libelles, resume: d.resume, image: d.image, corps: d.corps, contexte: d.contexte, majLe: ts, majPar: session.utilisateur.uid, ...(travail.projet ? { projet: travail.projet } : {}) };
    await lienPret;
    let nouveau = null; // le projet créé avec cet enregistrement
    if (!a) {
      // Création en deux requêtes : l'article, puis son atelier (docs/MODELE-DONNEES.md).
      const ref = F.doc(F.collection(db, 'articles'));
      const pub = { ...champsPublics({ ...d, corps: '' }), versets: [], sourates: [], sources: [] };
      const fiche = {
        ...pub, slug: null, statut: 'brouillon', auteurUid: session.utilisateur.uid, auteurNom: session.nom,
        creeLe: ts, modifieLe: ts, publieLe: null, republieLe: null, nbVersions: 0,
      };
      nouveau = await projetPourArticle({ articleId: ref.id, titre: d.titre });
      if (nouveau) { // l'article et son projet, d'un seul coup ; le projet refusé n'empêche jamais l'article
        const lot = F.writeBatch(db);
        lot.set(ref, fiche); lot.set(F.doc(db, `projets/${nouveau.id}`), nouveau.doc(F));
        try { await avecDelai(lot.commit()); }
        catch (e) { if (e?.code !== 'permission-denied') throw e; nouveau = null; await avecDelai(F.setDoc(ref, fiche)); }
      } else await avecDelai(F.setDoc(ref, fiche));
      a = { id: ref.id, statut: 'brouillon', slug: null, nbVersions: 0, auteurUid: session.utilisateur.uid, auteurNom: session.nom };
      await avecDelai(F.setDoc(F.doc(db, `articles/${a.id}/atelier/brouillon`), { ...atelier, ...(nouveau ? { projet: nouveau.id } : {}) }));
      effacerLocal(null);
      history.replaceState(history.state, '', `#/article/${a.id}/modifier`);
    } else {
      const reference = F.doc(db, `articles/${a.id}/atelier/brouillon`);
      if (doitCreerProjet({ lien: travail.projet, estAuteur: a.auteurUid === session.utilisateur.uid, modifie })) nouveau = await projetPourArticle({ articleId: a.id, titre: d.titre });
      if (nouveau) {
        const lot = F.writeBatch(db);
        lot.set(F.doc(db, `projets/${nouveau.id}`), nouveau.doc(F)); lot.set(reference, { ...atelier, projet: nouveau.id });
        try { await avecDelai(lot.commit()); }
        catch (e) { if (e?.code !== 'permission-denied') throw e; nouveau = null; await avecDelai(F.setDoc(reference, atelier)); }
      } else await avecDelai(F.setDoc(reference, atelier));
      // Brouillon jamais publié : titre, famille… tenus à jour pour la liste des rédacteurs.
      if (a.statut === 'brouillon') {
        await avecDelai(F.updateDoc(F.doc(db, `articles/${a.id}`), { titre: d.titre, famille: d.famille, libelles: d.libelles, resume: d.resume, modifieLe: ts }));
      }
    }
    travail = { ...travail, ...d };
    effacerLocal(a.id);
    if (nouveau) { nouveau.garder(); travail.projet = nouveau.id; lien = { id: nouveau.id, titre: nouveau.projet.titre, archive: false }; bandeauProjet(zoneProjet, lien); }
    else { lien = await suivreTitre(lien, d.titre); bandeauProjet(zoneProjet, lien); }
    etat.textContent = `Brouillon privé · enregistré à ${new Date().toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' })}`;
    if (!silencieux) msg.textContent = '';
    return d;
  }

  async function enregistrerVersion() {
    const d = await enregistrer();
    const { db, F } = await firebase();
    const snap = await lireDelai(F.getDocFromServer(F.doc(db, `articles/${a.id}`)));
    const art = snap.data();
    const n = art.nbVersions + 1;
    const lot = F.writeBatch(db);
    lot.set(F.doc(db, `articles/${a.id}/versions/${n}`), {
      titre: d.titre, corps: d.corps, resume: d.resume, famille: d.famille, libelles: d.libelles,
      le: F.serverTimestamp(), parUid: session.utilisateur.uid, parNom: session.nom, publiee: false,
    });
    lot.update(F.doc(db, `articles/${a.id}`), art.statut === 'brouillon' ? { nbVersions: n, modifieLe: F.serverTimestamp() } : { nbVersions: n });
    await avecDelai(lot.commit());
    compter(`article:${a.id}`, { force: true }); // version enregistrée : +1 si l'article est publié (journal des clics)
    a.nbVersions = n;
    return n;
  }

  async function publier() {
    const d = lire();
    if (ed.contientEnvoi()) throw new Error('Envoi d\'une image ou d\'un fichier en cours : attends la fin, puis publie.');
    if (!d.titre) throw new Error('Un titre est nécessaire pour publier.');
    if (!texteBrut(d.corps)) throw new Error('Le texte est vide.');
    await enregistrer({ silencieux: true });
    const { db, F } = await firebase();
    const art = (await lireDelai(F.getDocFromServer(F.doc(db, `articles/${a.id}`)))).data();
    const premiere = !art.slug;
    const slug = premiere ? form.slug.value.trim() : art.slug;
    if (premiere) {
      if (!slugValide(slug)) throw new Error('Adresse invalide : minuscules, chiffres et tirets (3 à 100 caractères).');
      const pris = await lireDelai(F.getDocFromServer(F.doc(db, `slugs/${slug}`)));
      if (pris.exists()) throw new Error(`L'adresse « ${slug} » est déjà prise : choisis-en une autre.`);
    }
    const n = art.nbVersions + 1;
    const ts = F.serverTimestamp();
    const pub = champsPublics(d);
    const lot = F.writeBatch(db);
    // Statut (règles : statutPublication) : un article déjà accepté le reste ; sinon « attente » pour un membre.
    const statut = art.statut === 'publie' || !ajoutEnAttente() ? 'publie' : 'attente';
    lot.update(F.doc(db, `articles/${a.id}`), {
      ...pub, statut, modifieLe: ts, nbVersions: n,
      ...(premiere ? { slug, publieLe: ts } : { republieLe: ts }), ...(art.refus ? { refus: null } : {}),
    });
    lot.set(F.doc(db, `articles/${a.id}/versions/${n}`), {
      titre: pub.titre, corps: pub.corps, resume: pub.resume, famille: pub.famille, libelles: pub.libelles,
      le: ts, parUid: session.utilisateur.uid, parNom: session.nom, publiee: true,
    });
    if (premiere) lot.set(F.doc(db, `slugs/${slug}`), { article: a.id });
    await avecDelai(lot.commit());
    compter(`article:${a.id}`, { force: true }); // publication : +1 (journal des clics)
    document.dispatchEvent(new CustomEvent('articles-changes'));
    return slug;
  }

  form.querySelector('.actions-ed').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    msg.style.color = ''; msg.textContent = '';
    const act = b.dataset.act;
    if (act === 'apercu') {
      const d = lire();
      ouvrirFenetre(`<h2>Aperçu</h2><article class="art-page"><div class="art-meta">${puceFamille(d.famille)}${d.libelles.map((l) => `<span class="libelle">${echapper(l)}</span>`).join('')}</div>
        <h1>${echapper(d.titre || 'Sans titre')}</h1>${chapeauUtile(d.resume, d.corps) ? `<p class="chapeau">${echapper(d.resume)}</p>` : ''}<div class="corps-art">${d.corps}</div></article>`);
      document.querySelector('#fenetre').classList.add('large');
      lierVersets(document.querySelector('#fenetre .corps-art'));
      return;
    }
    if (act === 'dossier') { fenetreDossier(lire(), a); return; }
    if (act === 'historique') { fenetreHistorique(a, (v) => { remplir({ ...lire(), titre: v.titre, corps: v.corps, resume: v.resume, famille: v.famille, libelles: v.libelles }, true); sauverLocal(); msg.textContent = `Version ${v.n} restaurée dans l'éditeur (pas encore enregistrée).`; }); return; }
    if (act === 'publier') {
      const nbCites = champsCites(travail.contexte).versets.length;
      const nbAVerifier = (travail.contexte.verification || []).filter((v) => !v.verifie).length;
      ouvrirFenetre(`<h2>${publie ? 'Publier les modifications' : 'Publier l\'article'}</h2>
        <p>${publie ? 'Le brouillon remplace la version en ligne ; une version « publiée » est enregistrée.'
          : ajoutEnAttente()
            ? `Ton article sera lu <b>tout de suite par les membres connectés</b>, avec la mention « En attente de validation »${jamaisPublie ? `, à l'adresse <code>#/article/${echapper(form.slug.value.trim())}</code>, qui ne changera plus` : ''}. Les <b>visiteurs non connectés</b> le liront dès qu'un modérateur l'aura accepté. Tu seras prévenu dans tes notifications.`
            : `L'article devient lisible par tous${jamaisPublie ? `, à l'adresse <code>#/article/${echapper(form.slug.value.trim())}</code>, qui ne changera plus` : ''}.`}</p>
        ${!publie ? '<p class="aide">Tous les membres recevront un message « Alfamous » dans Contact.</p>' : ''}
        ${nbCites ? `<p class="aide">${nbCites} verset${nbCites > 1 ? 's' : ''} marqué${nbCites > 1 ? 's' : ''} « cité » : l'article sera signalé sous ${nbCites > 1 ? 'ces versets' : 'ce verset'}.</p>` : ''}
        ${nbAVerifier ? `<div class="bandeau-local"><b>Vérification :</b> ${nbAVerifier} point${nbAVerifier > 1 ? 's' : ''} non coché${nbAVerifier > 1 ? 's' : ''} « vérifié ». Tu peux publier quand même.</div>` : ''}
        <p class="aide">La page publique indexable sera produite au déploiement (étape 6).</p>
        <p class="form-msg" role="alert"></p>
        <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn principal" data-publier-ok>Publier</button></div>`);
      const ok = document.querySelector('[data-publier-ok]');
      const msgF = document.querySelector('#fenetre .form-msg');
      ok.addEventListener('click', async () => {
        ok.disabled = true;
        try { const slug = await publier(); fermerFenetre(); proposerArchive(lien); location.hash = `#/article/${encodeURIComponent(slug)}`; }
        catch (err) { msgF.textContent = messageErreur(err); ok.disabled = false; }
      });
      return;
    }
    if (act === 'retirer') {
      ouvrirFenetre(`<h2>Rendre l'article privé</h2><p>Il ne sera plus lu que de toi et de l'administrateur ; son adresse et ses commentaires sont gardés. Tu pourras le republier.</p>
        <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn danger-plein" data-retirer-ok>Rendre privé</button></div>`);
      document.querySelector('[data-retirer-ok]').addEventListener('click', async (ev) => {
        ev.target.disabled = true;
        try {
          const { db, F } = await firebase();
          await avecDelai(F.updateDoc(F.doc(db, `articles/${a.id}`), { statut: 'retire', modifieLe: F.serverTimestamp() }));
          document.dispatchEvent(new CustomEvent('articles-changes'));
          fermerFenetre(); location.hash = `#/article/${encodeURIComponent(a.id)}`;
        } catch (err) { ev.target.disabled = false; ouvrirFenetre(`<h2>Retrait impossible</h2>${erreurHtml(err)}`); }
      });
      return;
    }
    occupe(true);
    try {
      if (act === 'enregistrer') {
        const nouveau = !a?.creeLe && !id;
        await enregistrer();
        // Premier enregistrement : l'éditeur est redessiné avec les boutons d'un article existant (version, historique).
        if (nouveau) { await vueEditeur(contenu, a.id); contenu.querySelector('.editeur-article .form-msg').textContent = 'Brouillon enregistré (privé).'; return; }
        msg.style.color = 'var(--discret)'; msg.textContent = 'Brouillon enregistré (privé).';
      }
      if (act === 'version') { const n = await enregistrerVersion(); msg.style.color = 'var(--discret)'; msg.textContent = `Version ${n} enregistrée.`; }
    } catch (err) { msg.textContent = messageErreur(err); } finally { occupe(false); }
  });

  if (!id && wordEnAttente) {
    const f = wordEnAttente; wordEnAttente = null;
    occupe(true);
    try { await importerWordInitial(f); } finally { occupe(false); }
  }
}

// ---------- Supprimer définitivement un article (admin, 13 déc. 2026) ----------
// Ordre imposé par les règles : les fichiers Storage d'abord (storage.rules lit la fiche pour reconnaître l'admin),
// puis les commentaires de l'article (avec leur historique), enfin en un lot : versions, atelier, adresse réservée
// (slugs) et l'article. Les annonces « Alfamous » de Contact sont effacées par la fonction annonceArticle.
// Les fils du forum liés à l'article appartiennent à leurs auteurs : ils restent. La page publique statique
// (blog) disparaît à la prochaine mise en ligne.
export async function supprimerArticle(id) {
  const { db, F } = await firebase();
  const art = (await lireDelai(F.getDoc(F.doc(db, `articles/${id}`)))).data();
  if (!art) return;
  const { st, S } = await stockage();
  for (const dossier of ['images', 'fichiers']) {
    const liste = await S.listAll(S.ref(st, `articles/${id}/${dossier}`)).catch(() => ({ items: [] }));
    await Promise.all(liste.items.map((r) => S.deleteObject(r).catch(() => null)));
  }
  const coms = await lireDelai(F.getDocs(F.query(F.collection(db, 'commentaires'),
    F.where('type', '==', 'article'), F.where('cle', '==', id))));
  const { supprimerCommentaire } = await import('./commentaires.js');
  for (const c of coms.docs) await supprimerCommentaire(c.id);
  const rattaches = [];
  for (const sous of ['versions', 'atelier', 'signalements', 'credits']) { // signalements : modération simple, 19 déc. 2026
    (await F.getDocs(F.collection(db, `articles/${id}/${sous}`))).docs.forEach((d) => rattaches.push(d.ref));
  }
  const finals = [...(art.slug ? [F.doc(db, `slugs/${art.slug}`)] : []), F.doc(db, `articles/${id}`)];
  await supprimerEnLots(db, F, rattaches, finals, avecDelai);
}

// Fenêtre de confirmation commune (page de l'article) ; apres() : suite une fois supprimé.
function confirmerSuppressionArticle(a, apres) {
  ouvrirFenetre(`<h2>Supprimer « ${echapper(a.titre || 'Sans titre')} » ?</h2>
    <p>L'article, son historique, ses signalements, ses images et fichiers, son adresse et ses commentaires sont effacés définitivement.
      Cette action ne peut pas être annulée.</p>
    <p class="aide">Pour le retirer de façon réversible, utilise plutôt « Rendre privé » dans l'éditeur.</p><div data-suppr-projet></div><p class="form-msg" role="alert"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button>
    <button type="button" class="btn danger-plein" data-suppr-art>Supprimer</button></div>`);
  const f = document.querySelector('#fenetre');
  const projetChoisi = choixProjetASupprimer(f, a);
  f.querySelector('[data-suppr-art]').addEventListener('click', async (ev) => {
    ev.target.disabled = true;
    try { const supprimerAussi = await projetChoisi; await supprimerArticle(a.id); await supprimerAussi(); fermerFenetre(); await apres(); }
    catch (err) { ev.target.disabled = false; direDans(f, messageErreur(err)); }
  });
}

// ---------- Transformer une note en article (étape 4 de l'éditeur unique, 9 déc. 2026) ----------
// Crée un brouillon jamais publié avec le texte et le contexte de la note ; la note n'est pas touchée. Images et pièces
// jointes sont recopiées dans le Storage de l'article (supprimer la note ne les casse pas).
// note : { id, titre, html, pieces, contexte, famille }. Retourne { id, manques } (fichiers non recopiés).
export async function brouillonDepuisNote(note) {
  if (!redacteur()) throw new Error('Réservé aux rédacteurs.');
  if (navigator.onLine === false) throw new Error('Pas de connexion : réessaie une fois connecté.');
  const assainir = await assainisseur();
  const { db, F } = await firebase();
  const { st, S } = await stockage();
  const ts = F.serverTimestamp();
  const uid = session.utilisateur.uid;
  const titre = note.titre.slice(0, LIMITES.titre);
  const contexte = normaliserContexte(note.contexte);
  if (note.id) contexte.notes.push({ id: note.id, titre: note.titre || 'Sans titre' }); // sans note : brouillon venu d'une réponse d'IA
  const base = { titre, famille: note.famille, libelles: [], resume: '', image: null };
  const ref = F.doc(F.collection(db, 'articles'));
  await avecDelai(F.setDoc(ref, {
    ...base, corps: '', versets: [], sourates: [], racines: contexte.racines.slice(0, 100), lexique: contexte.lexique.slice(0, 100), sources: [], liens: [],
    slug: null, statut: 'brouillon', auteurUid: uid, auteurNom: session.nom,
    creeLe: ts, modifieLe: ts, publieLe: null, republieLe: null, nbVersions: 0,
  }));
  const projet = await projetPourArticle({ articleId: ref.id, titre }); // un nouvel article est un projet du même nom
  if (projet) {
    try { const lot = F.writeBatch(db); lot.set(F.doc(db, `projets/${projet.id}`), projet.doc(F)); await avecDelai(lot.commit()); projet.garder(); }
    catch (e) { console.warn('Projet de l’article non créé :', e?.code || e); }
  }
  const ecrire = (corps) => avecDelai(F.setDoc(F.doc(db, `articles/${ref.id}/atelier/brouillon`), { ...base, corps, contexte, majLe: ts, majPar: uid, ...(projet ? { projet: projet.id } : {}) }));
  const t = document.createElement('template');
  t.innerHTML = assainir(note.html);
  await ecrire(t.innerHTML); // d'abord le texte : une copie d'image manquée ne le perd pas
  const manques = [];
  const recopier = async (url, dossier, nom) => {
    const rep = await fetch(url);
    if (!rep.ok) throw new Error('fichier illisible');
    const blob = await rep.blob();
    const r = S.ref(st, `articles/${ref.id}/${dossier}/${nomStockage(nom)}`);
    await S.uploadBytes(r, blob, { contentType: blob.type || 'application/octet-stream' });
    return r;
  };
  let change = false;
  for (const img of t.content.querySelectorAll('img')) {
    const chemin = cheminDepuisUrl(img.getAttribute('src'));
    if (!chemin?.startsWith('notes/')) continue;
    try { img.setAttribute('src', await S.getDownloadURL(await recopier(img.getAttribute('src'), 'images', chemin.split('/').at(-1)))); change = true; } catch { manques.push('une image'); }
  }
  for (const p of note.pieces || []) {
    try { const r = await recopier(p.url, 'fichiers', p.nom); contexte.fichiers.push({ chemin: r.fullPath, nom: p.nom, type: p.type, taille: p.taille }); change = true; } catch { manques.push(`« ${p.nom} »`); }
  }
  if (change) await ecrire(t.innerHTML);
  return { id: ref.id, manques };
}

// ---------- Versets copiés des données (jamais tapés à la main) ----------
export async function blocVerset(ref) {
  const x = await verset(ref);
  return `<div class="verset-bloc" data-ref="${ref}"><p class="ar" lang="ar" dir="rtl">${echapper(x.ar)}</p><p class="tr">${echapper(x.tr)}</p></div><p></p>`;
}
function fenetreVerset(surChoix) {
  ouvrirFenetre(`<h2>Insérer un verset</h2>
    <p class="aide">L'arabe et la translittération sont copiés des données d'Alfamous (donnees/texte), jamais tapés à la main.</p>
    <form data-verset-form><label>Référence<input name="ref" required placeholder="19:26 ou 2:183-185" autocomplete="off"></label>
      <div class="apercu-verset"></div><p class="form-msg" role="alert"></p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn principal">Insérer</button></div></form>`);
  const f = document.querySelector('[data-verset-form]');
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const refs = await developperRefs(f.ref.value);
      if (!refs.length) { direDans(f, 'Référence inconnue (exemples : 19:26, 2:183-185).'); return; }
      const blocs = await Promise.all(refs.map(blocVerset));
      fermerFenetre();
      refs.forEach((r, i) => surChoix(r, blocs[i]));
    } catch (err) { direDans(f, messageErreur(err)); }
  });
}

