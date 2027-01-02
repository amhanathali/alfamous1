// Onglet « Biblio » : ressources gratuites utiles à la recherche coranique (maquette validée le 28 nov. 2026 :
// docs/maquettes/biblio.html). Un membre propose, un modérateur publie ; résumé de 200 caractères au moins.
//   #/biblio                  liste des fiches publiées (filtre texte, type, langue) ; mes propositions
//   #/biblio/<id>[?q=…]       fiche ; Modifier, Historique, Signaler un lien mort ; décisions des modérateurs
//   #/biblio/proposer[?type=] « Partager une ressource » : fichier ou lien (niveau ≥ 1) ; case « C'est ma création » (niveau ≥ 2)
//   #/biblio/nouveau?type=…   ancienne adresse (modérateurs) : même formulaire
// Tout commence en privé (11 déc. 2026) ; un modérateur rend ses fiches publiques lui-même, un membre en propose la publication.
//   #/biblio/<id>/modifier    modifier (la personne qui propose tant que non publiée ; modérateurs toujours)
//   #/biblio/valider          file des modérateurs : propositions, liens signalés morts, fiches masquées
// Règles : firestore.rules (collection biblio) ; modèle : docs/MODELE-DONNEES.md.
import { htmlJoindre, joindreCreation } from './projets-joindre.js';
import { lireConsignesListe, ouvrirConsignes } from './consignes-lecture.js';
import { avis, direDans } from './avis.js';
import { firebase, avecDelai, stockage, lireDelai } from './firebase.js';
import { supprimerEnLots } from './suppression-lots.js';
import { compter, compteurHtml } from './clics.js';
import { boutonPartager } from './partage.js';
import { session, ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper, dateCourte, messageErreur } from './commentaires-format.js';
import { compteFiltre } from './aides.js';
import { ajouterLimite } from './limite.js';
import { plages, surlignerDans, allerAuPassage, extrait, avecTerme } from './surligner.js';
import { texteEnParagraphes } from './temoignages-outils.js';
import { signatureHtml } from './profil-outils.js';
import {
  TYPES_BIBLIO, NOMS_BIBLIO, LANGUES_BIBLIO, LIMITES_BIBLIO, STATUTS_BIBLIO,
  analyserLiens, liensEnTexte, cibleLien, verifierRessource, contenuDe, memeContenu, domaine,
  usageDe, lienValide, promptIa, urlFichierPublic, typeDuFichier, typeDuLien, libelleBoutonPartager, idYoutube,
} from './biblio-outils.js';
import { fichierInterdit, nomStockage } from './notes-riches-outils.js';
import { ampouleTitre } from './aides-outils.js';
import { selecteurLangue } from './langues-choix.js';
import { htmlDepot, brancherDepot } from './depot-fichier.js';
import { titreService } from './services.js';
import { voitLesAttentes, pastilleAttente } from './validation.js';

const erreurHtml = (e) => `<p class="message erreur">${echapper(messageErreur(e))}</p>`;
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const parDate = (a, b) => (b.creeLe?.toMillis?.() ?? 0) - (a.creeLe?.toMillis?.() ?? 0);
// Filtres de la liste, gardés pendant la visite (retour à la liste).
let filtreTexte = '';
let filtreType = '';
let filtreLangue = '';
// « Les miens » (mes ressources, privées et publiques) : le choix vaut pour toutes les sous-pages, Articles compris.
export const vueMiens = { actif: false };
// Les sous-pages de La bibliothèque : mêmes boutons partout ; Articles est la page #/articles (articles.js).
export const barreTypes = (actif = '') => `<div class="barre-outils"><div class="filtres bib-types">${[['', 'Tous les types'], ...Object.entries(TYPES_BIBLIO).map(([k, l]) => [k, `${l}s`.replace('Audios', 'Audio')])]
  .map(([k, l]) => `<a class="filtre${actif === k ? ' actif' : ''}" data-type="${k}" href="${k === 'article' ? '#/articles' : k ? `#/biblio?type=${k}` : '#/biblio'}">${l}</a>`).join('')}</div></div>`;
// Mes livres (lot J, étape 3 ; maquette v3) : deux onglets, « Mes manuscrits » (livres de travail, livres.js) et « À lire ».
let ongletLivres = 'manuscrits';

export async function routeBiblio(contenu) {
  // Brouillon en attente : enregistré avant de quitter la page (30 s après la dernière modification, au plus tard ici)
  if (enregistrerAvantDeQuitter) { const enregistrer = enregistrerAvantDeQuitter; enregistrerAvantDeQuitter = null; await enregistrer().catch(() => {}); }

  const [chemin, qs] = location.hash.split('?');
  const q = new URLSearchParams(qs || '').get('q') || '';
  if (chemin === '#/biblio') {
    const type = new URLSearchParams(qs || '').get('type') || '';
    if (type === 'article') { location.replace('#/articles'); return true; }
    filtreType = TYPES_BIBLIO[type] ? type : ''; // sous-pages Livres, Audio, Vidéo, Images, Sites
    document.title = 'Biblio — Alfamous'; await vueListe(contenu); return true; }
  if (chemin === '#/biblio/proposer' || chemin === '#/biblio/nouveau') {
    const type = new URLSearchParams(qs || '').get('type') || '';
    // #/biblio/nouveau (ancienne adresse des modérateurs) ouvre le même formulaire : « C'est ma création » en est une case.
    document.title = 'Nouvelle ressource — Alfamous';
    // mode=manuscrit (bouton « + Nouveau livre » de Mes manuscrits) : le choix « le travailler comme manuscrit » est déjà coché
    const demande = new URLSearchParams(qs || '').get('mode');
    const mode = ['manuscrit', 'lien'].includes(demande) ? demande : ''; // « + Lien de livre » : mode=lien
    const projet = new URLSearchParams(qs || '').get('projet') || ''; // « Déposer le fichier » depuis un projet Contenu
    const carrousel = !!projet && new URLSearchParams(qs || '').get('format') === 'carrousel'; // un PDF, de type Image
    const joindre = new URLSearchParams(qs || '').get('joindre') || ''; // créée depuis « Aller vers » dans un projet
    await vueEditeur(contenu, null, { type: TYPES_BIBLIO[type] ? type : '', mode, projet, carrousel, joindre });
    return true;
  }
  // Livres de travail privés (livres.js, 12 déc. 2026) : #/biblio/livre/nouveau, #/biblio/livre/<id>[/<chapitre>].
  if (chemin.startsWith('#/biblio/livre/')) return (await import('./livres.js')).routeLivres(contenu);
  if (chemin === '#/biblio/valider') { document.title = 'Biblio à valider — Alfamous'; await vueValider(contenu); return true; }
  let m = chemin.match(/^#\/biblio\/([\w-]+)\/modifier$/);
  if (m) { document.title = 'Modifier une ressource — Alfamous'; await vueEditeur(contenu, m[1]); return true; }
  m = chemin.match(/^#\/biblio\/([\w-]+)$/);
  if (m) { await vueFiche(contenu, m[1], q); return true; }
  return false;
}

// ---------- Lecture des données ----------
const avecId = (d) => ({ id: d.id, ...d.data() });
async function publiees() {
  const { db, F } = await firebase();
  // Membres connectés : aussi les propositions en attente des autres (13 déc. 2026) ; les siennes sont dans mesPropositions.
  const statuts = voitLesAttentes() ? ['publiee', 'proposee'] : ['publiee'];
  const snap = await lireDelai(F.getDocsFromServer(F.query(F.collection(db, 'biblio'), F.where('statut', 'in', statuts), F.limit(1000))));
  return snap.docs.map(avecId).filter((r) => r.statut === 'publiee' || !mienne(r)).sort(parDate);
}
async function mesPropositions() {
  if (!session.utilisateur) return [];
  const { db, F } = await firebase();
  const snap = await lireDelai(F.getDocsFromServer(F.query(F.collection(db, 'biblio'), F.where('proposeParUid', '==', session.utilisateur.uid))));
  return snap.docs.map(avecId).filter((r) => r.statut !== 'publiee').sort(parDate);
}
async function lire(id) {
  const { db, F } = await firebase();
  const d = await lireDelai(F.getDocFromServer(F.doc(db, `biblio/${id}`)));
  return d.exists() ? avecId(d) : null;
}
// La personne qui a proposé peut encore modifier ou retirer (règle proposantLibre).
const proposantLibre = (r) => !!(session.utilisateur && session.niveau >= 1 && r.proposeParUid === session.utilisateur.uid
  && ['privee', 'proposee', 'refusee'].includes(r.statut));
const peutModifier = (r) => session.niveau >= 2 || proposantLibre(r);
const mienne = (r) => !!session.utilisateur && r.proposeParUid === session.utilisateur.uid;
const verbePublic = () => 'Publier';

// Page Articles (articles.js) : liens vers des articles d'autres sites, publics et à soi.
export async function articlesProposes() {
  const [publics, miens] = await Promise.all([publiees(), mesPropositions().catch(() => [])]);
  const articles = (l) => l.filter((r) => r.type === 'article' && r.origine !== 'auto'); // les fiches automatiques sont les articles eux-mêmes, déjà listés
  return { publics: articles(publics), miens: articles(miens) };
}

// ---------- Morceaux d'affichage ----------
const puceType = (t) => `<span class="bib-type">${echapper(TYPES_BIBLIO[t] || t)}</span>`;
const puceStatut = (r) => (r.statut === 'publiee' ? '' : r.statut === 'proposee' ? pastilleAttente(true) : `<span class="etat ${r.statut === 'refusee' || r.statut === 'masquee' ? 'retire' : r.statut === 'privee' ? 'prive' : 'brouillon'}">${STATUTS_BIBLIO[r.statut] || r.statut}</span>`);
function puceLiens(liens = [], cliquable = true) {
  return liens.map((l) => {
    const c = cibleLien(l);
    const cle = c.arabe ? `<span class="ar" lang="ar">${echapper(c.cle)}</span>` : echapper(c.cle);
    return cliquable ? `<a class="lien-cible" href="${c.href}">${c.libelle} ${cle}</a>` : `<span class="lien-cible">${c.libelle} ${cle}</span>`;
  }).join('');
}
const metaRessource = (r) => [r.origine === 'creee' ? '' : r.origine === 'auto' ? 'article d\'Alfamous' : 'lien proposé', r.auteurs, r.annee, LANGUES_BIBLIO[r.langue]].filter(Boolean).map((x) => `<span>${echapper(x)}</span>`).join('');

// sup : complément affiché sous la ligne (file des modérateurs).
export function ligne(r, t = '', sup = '') {
  // Fiche automatique d'un article : la ligne mène à l'article lui-même
  return `<a class="art-ligne ligne bib-ligne" href="${avecTerme(r.origine === 'auto' && r.cible ? r.cible : `#/biblio/${r.id}`, t)}">
      <span class="vignette bib-vignette">${echapper(TYPES_BIBLIO[r.type] || r.type)}</span>
      <span class="art-centre"><span class="art-titre ligne-titre" dir="auto">${echapper(r.titre)}</span>
        <span class="art-resume ligne-detail" dir="auto">${echapper(extrait(r.resume, 200, t))}</span>
        <span class="art-meta ligne-etat">${metaRessource(r)}${puceLiens(r.liens, false)}${puceStatut(r)}${r.statut === 'publiee' ? compteurHtml(`biblio:${r.id}`) : ''}</span>${sup}</span>
      <span class="art-droite ligne-etat">${dateCourte(r.valideLe || r.creeLe)}</span>
    </a>`;
}

// Filtre texte : titre, auteurs, résumé, utilité, liens (versets, racines, lexique) ; sans majuscules, accents ni voyelles.
export const trouve = (r, t) => !t || plages(`${r.titre} ${r.auteurs} ${r.resume} ${r.utilite} ${r.liens.map((l) => cibleLien(l).cle).join(' ')}`, t).length > 0;

// ---------- Liste ----------
async function vueListe(contenu) {
  contenu.innerHTML = '<p class="message">Chargement…</p>';
  let liste; let miennes = []; let attente = 0;
  try {
    [liste, miennes] = await Promise.all([publiees(), mesPropositions().catch(() => { avis('Tes propositions n’ont pas pu être lues (réseau ?) : recharge la page pour les voir.'); return []; })]);
    if (session.niveau >= 2) {
      const { db, F } = await firebase();
      attente = (await F.getCountFromServer(F.query(F.collection(db, 'biblio'), F.where('statut', '==', 'proposee')))).data().count;
    }
  } catch (e) { contenu.innerHTML = erreurHtml(e); return; }

  const membre = !!session.utilisateur && session.niveau >= 1;
  const noms = NOMS_BIBLIO[filtreType];
  const duType = (l) => l.filter((r) => !filtreType || r.type === filtreType);
  liste = duType(liste); miennes = duType(miennes);
  const dessinerListe = () => {
    const t = filtreTexte.trim();
    const vue = !membre ? 'publics' : vueMiens.actif ? 'prives' : 'tous';
    const base = vue === 'publics' ? liste : [...miennes, ...(vue === 'prives' ? liste.filter(mienne) : liste)];
    const vus = base.filter((r) => (!filtreLangue || r.langue === filtreLangue) && trouve(r, t));
    contenu.querySelector('.titre .resume').textContent = `${pluriel(liste.length, 'ressource publique').replace('ressource publiques', 'ressources publiques')} · plus récentes d'abord`;
    contenu.querySelectorAll('[data-visible]').forEach((b) => { b.classList.toggle('actif', vue === 'prives'); b.setAttribute('aria-pressed', String(vue === 'prives')); });
    compteFiltre(contenu.querySelector('.filtre-biblio'), vus.length, base.length);
    const zone = contenu.querySelector('.liste-fils');
    zone.innerHTML = vus.map((r) => ligne(r, t)).join('')
      || `<p class="vide">${base.length ? 'Aucune ressource ne correspond.' : vue === 'prives' ? 'Rien à toi pour l\'instant.' : 'Aucune ressource pour l\'instant : partage la première !'}</p>`;
    zone.querySelectorAll('.art-titre, .art-resume, .art-meta').forEach((el) => surlignerDans(el, t));
  };
  // Tête commune (maquette v3, vue 7) : icône + titre + 💡.
  const adrType = filtreType ? `#/biblio?type=${filtreType}` : '#/biblio';
  const titre = titreService('#/biblio', noms ? `La bibliothèque › ${noms.page}` : 'La bibliothèque');
  const livresMembre = filtreType === 'livre' && membre;
  contenu.innerHTML = `<div class="titre"><h1>${titre}</h1>${ampouleTitre('Biblio', `Ressources pour la recherche coranique : articles, livres, audio, vidéos, sites. Ce que tu partages reste <b>privé</b> tant que tu ne le publies pas ; une fois publié, un modérateur peut le masquer.`)}<span class="resume"></span></div>
    ${!filtreType && membre ? '<p class="aide">Pour une note écrite ou dictée : <a href="#/notes">Mes notes</a>.</p>' : ''}
    ${barreTypes(filtreType)}
    ${attente ? `<p class="bib-attente">Modération : <b>${pluriel(attente, 'proposition')}</b> en attente — <a href="#/biblio/valider">voir la file</a></p>`
      : session.niveau >= 2 ? '<p class="aide"><a href="#/biblio/valider">File de validation</a> (aucune proposition en attente).</p>' : ''}
    ${livresMembre ? `<div class="barre-outils"><div class="filtres onglets-livres" role="group" aria-label="Mes livres">${[['manuscrits', 'Mes manuscrits'], ['alire', 'À lire']].map(([k, l]) => `<button type="button" data-livres-onglet="${k}" aria-pressed="${ongletLivres === k}" class="${ongletLivres === k ? 'actif' : ''}">${l}</button>`).join('')}</div>
      <div class="gauche"><a class="btn principal" data-livre="nouveau" href="#/biblio/proposer?type=livre&mode=manuscrit">+ Nouveau livre</a> <a class="btn" href="#/biblio/proposer?type=livre&mode=lien">+ Lien de livre</a></div></div>` : ''}
    ${filtreType === 'livre' ? '<div class="mes-livres-zone"></div>' : ''}
    <div class="bib-a-lire">
    <div class="barre-outils">
      ${membre ? '<div class="filtres"><button type="button" data-visible="prives" aria-pressed="false">Les miens</button></div>' : ''}
      ${livresMembre ? '' : membre ? `<div class="gauche"><a class="btn principal" href="#/biblio/proposer${filtreType ? `?type=${filtreType}` : ''}">${libelleBoutonPartager(filtreType)}</a></div>`
        : session.utilisateur ? '<span class="aide">Vérifie ton courriel pour partager.</span>'
          : '<button class="lien-bouton" type="button" data-compte="connexion">Se connecter pour partager</button>'}
    </div>
    <div class="barre-outils">
      <input class="art-recherche filtre-biblio" type="search" dir="auto" autocomplete="off" spellcheck="false"
        data-aide="filtre-biblio" placeholder="Filtrer la biblio…" value="${echapper(filtreTexte)}" aria-label="Filtrer la biblio">
      ${selecteurLangue({ classe: 'choix-langue', titre: 'Langue', vide: 'Toutes langues', valeur: filtreLangue, avecAutre: true })}
    </div>
    <div class="liste-fils"></div></div>`;
  // Mes livres : un onglet à la fois (visiteur : tout, les manuscrits l'invitent à se connecter).
  const montrerOnglet = () => {
    if (!livresMembre) return;
    contenu.querySelector('.mes-livres-zone').hidden = ongletLivres !== 'manuscrits';
    contenu.querySelector('.bib-a-lire').hidden = ongletLivres !== 'alire';
    contenu.querySelectorAll('[data-livres-onglet]').forEach((b) => { const a = b.dataset.livresOnglet === ongletLivres; b.classList.toggle('actif', a); b.setAttribute('aria-pressed', String(a)); });
  };
  contenu.querySelectorAll('[data-livres-onglet]').forEach((b) => b.addEventListener('click', () => { ongletLivres = b.dataset.livresOnglet; montrerOnglet(); }));
  montrerOnglet();
  contenu.querySelectorAll('[data-visible]').forEach((b) => b.addEventListener('click', () => { vueMiens.actif = !vueMiens.actif; dessinerListe(); }));
  contenu.querySelector('.choix-langue').addEventListener('change', (e) => { filtreLangue = e.target.value; dessinerListe(); });
  contenu.querySelector('.filtre-biblio').addEventListener('input', (e) => { filtreTexte = e.target.value; dessinerListe(); });
  dessinerListe();
  const zoneLivres = contenu.querySelector('.mes-livres-zone');
  if (zoneLivres) import('./livres.js').then((m) => m.sectionMesLivres(zoneLivres)).catch((e) => { zoneLivres.innerHTML = erreurHtml(e); });
}

// ---------- Fiche ----------
async function vueFiche(contenu, id, q = '') {
  contenu.innerHTML = '<p class="message">Chargement…</p>';
  let r; let monSignal = false; let nbSignaux = 0;
  try {
    r = await lire(id);
    if (r && r.statut === 'publiee' && session.utilisateur) {
      const { db, F } = await firebase();
      if (session.niveau >= 2) nbSignaux = (await F.getCountFromServer(F.collection(db, `biblio/${id}/signalements`))).data().count;
      monSignal = (await F.getDocFromServer(F.doc(db, `biblio/${id}/signalements/${session.utilisateur.uid}`)).catch(() => null))?.exists() || false;
    }
  } catch (e) {
    contenu.innerHTML = e?.code === 'permission-denied' ? '<p class="message">Ressource introuvable ou pas encore publiée. <a href="#/biblio">Biblio</a></p>' : erreurHtml(e);
    return;
  }
  if (!r) { contenu.innerHTML = '<p class="message">Ressource introuvable. <a href="#/biblio">Biblio</a></p>'; return; }
  if (r.origine === 'auto' && r.cible) { location.replace(r.cible); return; } // fiche automatique : on lit l'article
  annoncerType(r.type);
  document.title = `${r.titre} — Biblio — Alfamous`;
  const n = session.niveau;
  const actions = [];
  if (r.statut === 'privee' && mienne(r)) actions.push(`<button class="btn principal" type="button" data-bib="rendre-public">${verbePublic()}</button>`);
  if (n >= 1 && r.statut === 'publiee' && r.url) actions.push(monSignal ? '<span class="aide">Lien mort signalé : merci.</span>' : '<button class="btn" type="button" data-bib="signaler">Signaler un lien mort</button>');
  if (r.id === 'traductions-tanzil') actions.push('<a class="btn principal" href="#/tafsir/donnees/traductions">Choisir</a>');
  if (peutModifier(r)) actions.push(`<a class="btn" href="#/biblio/${r.id}/modifier">Modifier</a>`);
  if (r.nbVersions > 1) actions.push(`<button class="btn" type="button" data-bib="historique">Historique (${r.nbVersions} versions)</button>`);
  if (n >= 2 && ['proposee', 'masquee'].includes(r.statut)) actions.push(`<button class="btn principal" type="button" data-bib="publier">${r.statut === 'masquee' ? 'Republier' : 'Publier'}</button>`);
  if (n >= 2 && r.statut === 'proposee') actions.push('<button class="btn" type="button" data-bib="refuser">Refuser…</button>');
  if (n >= 2 && r.statut === 'publiee') actions.push('<button class="btn" type="button" data-bib="masquer">Masquer…</button>');
  if (mienne(r) && n >= 1 && (['proposee', 'refusee', 'publiee'].includes(r.statut))) actions.push(`<button class="btn" type="button" data-bib="rendre-prive">${r.statut === 'publiee' ? 'Retirer de la Biblio' : 'Retirer la proposition'}</button>`);
  if (n >= 3) actions.push('<button class="btn danger" type="button" data-bib="supprimer">Supprimer définitivement</button>');
  else if (proposantLibre(r)) actions.push('<button class="btn danger" type="button" data-bib="retirer">Supprimer</button>');
  if (r.statut === 'publiee' || mienne(r)) actions.push(htmlJoindre('ressource', id, r.titre));
  const etat = {
    privee: 'Privé : visible de toi seul.',
    proposee: 'Proposition en attente de validation par un modérateur : visible seulement par toi et les modérateurs.',
    refusee: `Proposition refusée${r.valideParNom ? ` par ${echapper(r.valideParNom)}` : ''}. Motif : « ${echapper(r.motifRefus)} ». Tu peux la corriger : elle redeviendra une proposition.`,
    masquee: `Fiche masquée${r.valideParNom ? ` par ${echapper(r.valideParNom)}` : ''}${r.motifRefus ? ` : « ${echapper(r.motifRefus)} »` : ''}.`,
  }[r.statut];
  contenu.innerHTML = `
    <article class="art-page bib-fiche">
      <div class="art-meta">${puceType(r.type)}${puceStatut(r)}${r.statut === 'publiee' ? `${compteurHtml(`biblio:${r.id}`)}${boutonPartager({ titre: r.titre, cible: `#/biblio/${r.id}`, classe: 'lien-bouton' })}` : ''}</div>
      <h1 dir="auto">${echapper(r.titre)}</h1>
      <div class="art-meta">${metaRessource(r)}</div>
      ${etat ? `<p class="bib-attente">${etat}</p>` : ''}
      ${idYoutube(r.url) ? `<div class="bib-video"><iframe class="lecteur-video" src="https://www.youtube-nocookie.com/embed/${idYoutube(r.url)}" title="${echapper(r.titre)}" allow="fullscreen; picture-in-picture; encrypted-media" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" loading="lazy"></iframe></div>` : ''}
      ${r.url ? `<p><a class="bib-lien" href="${echapper(r.url)}" target="_blank" rel="noopener noreferrer">${idYoutube(r.url) ? 'Ouvrir sur YouTube' : 'Ouvrir la ressource'} ↗</a>
        <span class="aide">${echapper(domaine(r.url))}${r.origine === 'creee' ? '' : ' · accès gratuit et légal (attesté par la personne qui l\'a proposée)'}</span></p>` : ''}
      ${r.fichier ? '<div data-fichier><p class="aide">Chargement du fichier…</p></div>' : ''}
      ${r.resume ? `<div class="bloc"><h2>Résumé</h2><div class="corps-art bib-resume" dir="auto">${texteEnParagraphes(r.resume)}</div></div>` : ''}
      ${r.utilite ? `<div class="bloc"><h2>Utile pour la recherche coranique</h2><div class="corps-art bib-utilite" dir="auto">${texteEnParagraphes(r.utilite)}</div></div>` : ''}
      ${r.liens.length ? `<div class="bloc"><h2>Lié à</h2><p class="art-meta">${puceLiens(r.liens)}</p></div>` : ''}
      <p class="aide">${r.origine === 'creee' ? 'Par' : 'Proposée par'} ${signatureHtml(r.proposeParNom, r.proposeParUid)} le ${dateCourte(r.creeLe)}${r.statut === 'publiee' && r.valideParNom ? ` · publiée par ${echapper(r.valideParNom)} le ${dateCourte(r.valideLe)}` : ''}${r.modifieLe ? ` · modifiée le ${dateCourte(r.modifieLe)}` : ''}</p>
      ${nbSignaux ? `<p class="bib-attente">Modération : ${pluriel(nbSignaux, 'signalement')} de lien mort. <button type="button" class="lien-bouton" data-bib="signaux">Voir et effacer</button></p>` : ''}
      ${actions.length ? `<p class="actions-art">${actions.join(' ')}</p>` : ''}
      <p class="form-msg" role="alert"></p>
    </article>`;
  const premierTitre = surlignerDans(contenu.querySelector('.bib-fiche h1'), q);
  let premier = null;
  contenu.querySelectorAll('.bib-resume, .bib-utilite').forEach((el) => { premier = premier || surlignerDans(el, q); });
  if (!premierTitre) allerAuPassage(premier);
  const msg = contenu.querySelector('.form-msg');
  if (r.fichier) montrerFichier(contenu.querySelector('[data-fichier]'), r.fichier);
  if (r.statut === 'publiee') compter(`biblio:${r.id}`); // journal des clics : une consultation par session
  contenu.querySelectorAll('[data-bib]').forEach((b) => b.addEventListener('click', async () => {
    msg.textContent = '';
    try { await agir(contenu, r, b.dataset.bib); } catch (e) { msg.textContent = messageErreur(e); }
  }));
}

// Fichier d'une fiche créée : lecteur audio ou vidéo, sinon un lien.
async function montrerFichier(zone, f) {
  try {
    const { st, S } = await stockage();
    const url = echapper(await S.getDownloadURL(S.ref(st, f.chemin)));
    const balise = /^audio\//.test(f.type) ? 'audio' : /^video\//.test(f.type) ? 'video' : '';
    const image = /^image\//.test(f.type || '');
    // PDF : lu directement sur le site (visionneuse du navigateur) ; le lien reste pour l'ouvrir dans un nouvel onglet
    const pdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.nom || '');
    zone.innerHTML = `${balise ? `<${balise} controls playsinline preload="metadata" src="${url}"></${balise}>` : ''}
      ${image ? `<img class="lecteur-image" src="${url}" alt="${echapper(f.nom)}" loading="lazy">` : ''}
      ${pdf ? `<iframe class="lecteur-pdf" src="${url}" title="${echapper(f.nom)}" loading="lazy"></iframe>
      <p class="aide">Le PDF ne s'affiche pas ? Ton navigateur le télécharge au lieu de l'ouvrir. Chrome : Paramètres → Confidentialité et sécurité → Paramètres des sites → Documents PDF, puis désactive « Télécharger les fichiers PDF ». Edge : Paramètres → Cookies et autorisations de site → Documents PDF, puis désactive « Télécharger les fichiers PDF ». Recharge ensuite la page.</p>` : ''}
      <p><a class="bib-lien" href="${url}" target="_blank" rel="noopener noreferrer">${balise ? 'Ouvrir le fichier' : pdf ? 'Ouvrir dans un nouvel onglet' : 'Lire'} ↗</a>
        <span class="aide">${echapper(f.nom)} · ${(f.taille / 1048576).toLocaleString('fr-CA', { maximumFractionDigits: 1 })} Mo</span></p>`;
  } catch (e) { zone.innerHTML = erreurHtml(e); }
}

// Rendre publique une fiche privée : publiée (modérateur) ou proposée aux modérateurs (membre).
async function rendrePublique(r) {
  const err = verifierRessource(r);
  if (err) throw Object.assign(new Error(err), { code: 'fiche-incomplete' });
  await decider(r, 'publiee'); // tout membre publie tout de suite (19 déc. 2026) ; le modérateur masque
}

// Décision d'un modérateur : statut, motif, nom et date.
async function decider(r, statut, motifRefus = '') {
  const { db, F } = await firebase();
  const maj = { statut, motifRefus, valideParNom: session.nom, valideLe: F.serverTimestamp() };
  // Publication d'un fichier joint : son lien n'existe dans la fiche qu'à partir d'ici (règles : decisionBib)
  if (statut === 'publiee' && !r.url && r.fichier) {
    const { st } = await stockage();
    maj.url = urlFichierPublic(st.app.options.storageBucket, r.fichier.chemin);
  }
  await avecDelai(F.updateDoc(F.doc(db, `biblio/${r.id}`), maj));
  if (maj.url) r.url = maj.url;
}

// Fenêtre de motif (refus, masquage) ; appelle faire(motif) puis ferme.
function fenetreMotif(titre, aide, obligatoire, faire) {
  ouvrirFenetre(`<h2>${titre}</h2><p class="aide">${aide}</p>
    <textarea data-motif maxlength="${LIMITES_BIBLIO.motif}" rows="3" placeholder="Ex. : résumé insuffisant ; copie non autorisée ; lien mort"></textarea>
    <p class="form-msg" role="alert"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn principal" data-ok>Confirmer</button></div>`);
  const f = document.querySelector('#fenetre');
  f.querySelector('[data-ok]').addEventListener('click', async (e) => {
    const motif = f.querySelector('[data-motif]').value.trim();
    if (obligatoire && !motif) { direDans(f, 'Le motif est nécessaire.'); return; }
    e.target.disabled = true;
    try { await faire(motif); fermerFenetre(); } catch (err) { direDans(f, messageErreur(err)); e.target.disabled = false; }
  });
}

async function agir(contenu, r, action) {
  const { db, F } = await firebase();
  const recharger = () => vueFiche(contenu, r.id);
  if (action === 'historique') { await fenetreHistorique(r); return; }
  if (action === 'rendre-public') { await rendrePublique(r); await recharger(); return; }
  if (action === 'rendre-prive') { await avecDelai(F.updateDoc(F.doc(db, `biblio/${r.id}`), { statut: 'privee', motifRefus: '' })); await recharger(); return; }
  if (action === 'publier') { await decider(r, 'publiee'); await recharger(); return; }
  if (action === 'refuser') {
    fenetreMotif('Refuser la proposition', `Le motif est montré à ${echapper(r.proposeParNom)}, qui pourra corriger et reproposer.`, true,
      async (motif) => { await decider(r, 'refusee', motif); await recharger(); });
    return;
  }
  if (action === 'masquer') {
    fenetreMotif('Masquer la fiche', 'Elle disparaît de la Biblio ; un modérateur peut la republier. Motif facultatif.', false,
      async (motif) => { await decider(r, 'masquee', motif); await recharger(); });
    return;
  }
  if (action === 'signaler') {
    const lot = F.writeBatch(db);
    lot.set(F.doc(db, `biblio/${r.id}/signalements/${session.utilisateur.uid}`), { nom: session.nom, le: F.serverTimestamp() });
    await ajouterLimite(lot, db, F, session);
    await avecDelai(lot.commit());
    await recharger();
    return;
  }
  if (action === 'signaux') {
    const snap = await lireDelai(F.getDocsFromServer(F.collection(db, `biblio/${r.id}/signalements`)));
    ouvrirFenetre(`<h2>Liens morts signalés</h2>
      <ul>${snap.docs.map((d) => `<li>${echapper(d.data().nom)} · ${dateCourte(d.data().le)}</li>`).join('')}</ul>
      <p class="aide">Après avoir corrigé le lien (Modifier) ou vérifié qu'il marche, efface les signalements.</p>
      <p class="form-msg" role="alert"></p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Fermer</button><button type="button" class="btn principal" data-effacer>Effacer les signalements</button></div>`);
    const f = document.querySelector('#fenetre');
    f.querySelector('[data-effacer]').addEventListener('click', async () => {
      try {
        const lot = F.writeBatch(db);
        snap.docs.forEach((d) => lot.delete(d.ref));
        await avecDelai(lot.commit());
        fermerFenetre(); await recharger();
      } catch (e) { direDans(f, messageErreur(e)); }
    });
    return;
  }
  if (action === 'supprimer' || action === 'retirer') {
    const parProposant = action === 'retirer';
    ouvrirFenetre(`<h2>Supprimer cette fiche ?</h2>
      <p>La fiche et son historique sont effacés définitivement.</p><p class="form-msg" role="alert"></p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button>
      <button type="button" class="btn danger-plein" data-confirmer>Supprimer</button></div>`);
    const f = document.querySelector('#fenetre');
    f.querySelector('[data-confirmer]').addEventListener('click', async () => {
      try {
        await supprimerFiche(r, { parProposant });
        fermerFenetre();
        location.hash = pageDe(r.type);
      } catch (e) { direDans(f, messageErreur(e)); }
    });
  }
}

// Supprimer une fiche et son historique (admin ; le proposant, tant qu'elle n'est pas publiée) ; ses signalements
// aussi pour l'admin. r : la fiche, ou son identifiant (file « À valider » de Contact).
export async function supprimerFiche(r, { parProposant = false } = {}) {
  const { db, F } = await firebase();
  if (typeof r === 'string') r = { id: r, ...(await lireDelai(F.getDoc(F.doc(db, `biblio/${r}`)))).data() };
  const rattaches = (await F.getDocs(F.collection(db, `biblio/${r.id}/versions`))).docs.map((d) => d.ref);
  if (!parProposant) (await F.getDocs(F.collection(db, `biblio/${r.id}/signalements`))).docs.forEach((d) => rattaches.push(d.ref));
  await supprimerEnLots(db, F, rattaches, [F.doc(db, `biblio/${r.id}`)], avecDelai);
  if (r.fichier) await effacerFichier(r.fichier);
}

// Menu : page du type marquée (notes.js).
const annoncerType = (type) => document.dispatchEvent(new CustomEvent('biblio-type', { detail: type }));
const pageDe = (type) => (type === 'article' ? '#/articles' : type ? `#/biblio?type=${type}` : '#/biblio');
// Un fichier resté dans Storage n'est plus montré nulle part : son effacement ne bloque rien.
async function effacerFichier(f) {
  try { const { st, S } = await stockage(); await S.deleteObject(S.ref(st, f.chemin)); } catch (e) { console.warn('Fichier non effacé :', e?.message || e); }
}

async function fenetreHistorique(r) {
  ouvrirFenetre('<h2>Historique</h2><p class="aide">Chargement…</p>');
  let versions;
  try {
    const { db, F } = await firebase();
    const snap = await lireDelai(F.getDocsFromServer(F.collection(db, `biblio/${r.id}/versions`)));
    versions = snap.docs.map((d) => ({ n: Number(d.id), ...d.data() })).sort((x, y) => y.n - x.n);
  } catch (e) { ouvrirFenetre(`<h2>Historique</h2>${erreurHtml(e)}`); return; }
  const montrer = (v) => {
    ouvrirFenetre(`<h2>Historique des versions</h2>
      <div class="versions"><div class="v-liste">${versions.map((x) => `<button type="button" class="${x.n === v.n ? 'actif' : ''}" data-v="${x.n}">Version ${x.n}<br><small>${dateCourte(x.le)}</small></button>`).join('')}</div>
      <div><h3 class="v-titre" dir="auto">${echapper(v.titre)}</h3>
        <p class="aide">${echapper(TYPES_BIBLIO[v.type] || v.type)} · ${echapper([v.auteurs, v.annee, LANGUES_BIBLIO[v.langue]].filter(Boolean).join(' · '))} · ${echapper(v.url)}</p>
        <div class="corps-art apercu-version" dir="auto">${texteEnParagraphes(v.resume)}${v.utilite ? texteEnParagraphes(v.utilite) : ''}</div>
        ${v.liens?.length ? `<p class="aide">Liens : ${echapper(liensEnTexte(v.liens))}</p>` : ''}</div></div>
      <div class="fenetre-bas"><button class="btn" type="button" data-fermer>Fermer</button></div>`);
    const f = document.querySelector('#fenetre');
    f.classList.add('large');
    f.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => montrer(versions.find((x) => x.n === Number(b.dataset.v)))));
  };
  if (versions.length) montrer(versions[0]);
  else ouvrirFenetre('<h2>Historique</h2><p>Aucune version enregistrée.</p><div class="fenetre-bas"><button class="btn" data-fermer>Fermer</button></div>');
}

// ---------- File des modérateurs ----------
async function vueValider(contenu) {
  if (session.niveau < 2) { contenu.innerHTML = '<p class="message">Réservé aux modérateurs.</p>'; return; }
  contenu.innerHTML = '<p class="message">Chargement…</p>';
  let attente; let masquees; let signalees = [];
  try {
    const { db, F } = await firebase();
    const par = async (statut) => (await lireDelai(F.getDocsFromServer(F.query(F.collection(db, 'biblio'), F.where('statut', '==', statut))))).docs.map(avecId);
    [attente, masquees] = await Promise.all([par('proposee'), par('masquee')]);
    attente.sort((a, b) => -parDate(a, b)); // plus anciennes d'abord
    // Liens signalés morts : compte par fiche publiée (la Biblio reste de taille modeste).
    const pub = await publiees();
    const comptes = await Promise.all(pub.map((r) => F.getCountFromServer(F.collection(db, `biblio/${r.id}/signalements`)).then((s) => s.data().count).catch(() => 0)));
    signalees = pub.map((r, i) => ({ ...r, nbSignaux: comptes[i] })).filter((r) => r.nbSignaux);
  } catch (e) { contenu.innerHTML = erreurHtml(e); return; }
  const bloc = (titre, liste, vide, sup = () => '') => `<section class="bib-file"><h2>${titre} <small>${liste.length}</small></h2>
    <div class="liste-fils">${liste.map((r) => ligne(r, '', sup(r))).join('') || `<p class="vide">${vide}</p>`}</div></section>`;
  contenu.innerHTML = `
    <div class="titre"><h1>Biblio à valider</h1><span class="resume">ouvre une fiche pour la publier, la modifier ou la refuser (avec motif)</span></div>
    ${bloc('Propositions en attente', attente, 'Aucune proposition en attente.', (r) => `<span class="art-meta"><span>proposée par ${echapper(r.proposeParNom)}</span></span>`)}
    ${bloc('Liens signalés morts', signalees, 'Aucun lien signalé.', (r) => `<span class="art-meta"><span class="etat brouillon">${pluriel(r.nbSignaux, 'signalement')}</span></span>`)}
    ${bloc('Fiches masquées', masquees, 'Aucune fiche masquée.')}`;
}

// ---------- Proposer / modifier ----------
// Éditeur (17 déc. 2026). Une proposition commence par son envoi : fichier ou lien, puis attestation. Le brouillon
// (fiche « privée ») s'enregistre tout seul 30 s après la dernière modification, et se supprime s'il n'a ni lien ni fichier.
// Le lien d'un fichier n'est écrit dans la fiche qu'à la publication (decider / rendrePublique).
const DELAI_BROUILLON = 30000;
let enregistrerAvantDeQuitter = null; // brouillon en attente : enregistré avant de changer de page

const tronquer = (s, n = 56) => (s.length > n ? `${s.slice(0, n)}…` : s);
const devinerType = (f) => {
  const t = f ? typeDuFichier(f.name, f.type) : '';
  if (t.startsWith('audio/')) return 'audio';
  if (t.startsWith('video/')) return 'video';
  if (t.startsWith('image/')) return 'image';
  return f ? 'livre' : 'article';
};

// Fenêtre d'attestation (texte selon fichier ou lien) : true si la personne atteste et envoie.
const attester = (fichier, creee = false) => new Promise((ok) => {
  ouvrirFenetre(`<h2>Attester</h2>
    <p>${fichier
      ? 'Je suis l\'auteur de ce fichier, ou j\'ai le droit de le partager. J\'accepte qu\'il soit présenté librement dans la Biblio, jamais à des fins commerciales, et je peux le retirer à tout moment.'
      : creee ? 'J\'atteste que cette ressource est la mienne (ou que j\'ai le droit de la présenter). J\'accepte qu\'elle soit présentée librement dans la Biblio, jamais à des fins commerciales, et je peux la retirer à tout moment.'
      : 'J\'atteste que ce lien mène à une ressource accessible gratuitement et légalement (pas de copie piratée). J\'accepte qu\'elle soit présentée librement, jamais à des fins commerciales, et je peux la retirer à tout moment.'}</p>
    <p class="aide">${fichier ? 'Le fichier part dans Storage dès que tu attestes. Il reste privé tant que tu ne publies pas.' : 'La fiche reste privée tant que tu ne la publies pas.'}</p>
    <div class="gauche"><button class="btn" type="button" data-attester="non">Annuler</button> <button class="btn principal" type="button" data-attester="oui">J'atteste et j'envoie</button></div>`);
  const clic = (e) => {
    const b = e.target.closest('[data-attester]');
    if (!b) return;
    document.removeEventListener('click', clic);
    fermerFenetre();
    ok(b.dataset.attester === 'oui');
  };
  document.addEventListener('click', clic);
});

// Aperçu d'une page web (Cloud Function apercuLien, 20 par heure et par membre) ; null si la page n'a rien donné.
async function apercuDuLien(url) {
  try {
    const { fonctions, Fn } = await firebase();
    return (await Fn.httpsCallable(fonctions, 'apercuLien', { timeout: 15000 })({ url })).data || null;
  } catch { return null; }
}

async function vueEditeur(contenu, id, { type = '', mode = '', projet = '', carrousel = false, joindre = '' } = {}) {
  if (!session.utilisateur) {
    contenu.innerHTML = `<p class="message">Connecte-toi pour partager une ressource.<br>
      <button class="btn principal" data-compte="connexion">Se connecter</button>
      <button class="btn" data-compte="inscription">Créer un compte</button></p>`;
    return;
  }
  if (session.niveau < 1) {
    contenu.innerHTML = '<p class="message">Vérifie ton courriel pour partager une ressource. <button type="button" class="lien-bouton" data-compte="verifier">Que faire ?</button></p>';
    return;
  }
  let r = { titre: '', type, auteurs: '', langue: 'fr', annee: '', url: '', resume: '', utilite: '', liens: [], nbVersions: 0, origine: 'proposee', fichier: null, statut: 'privee', proposeParUid: session.utilisateur.uid };
  if (id) {
    contenu.innerHTML = '<p class="message">Chargement…</p>';
    try { r = await lire(id); } catch (e) { contenu.innerHTML = erreurHtml(e); return; }
    if (!r) { contenu.innerHTML = '<p class="message">Ressource introuvable. <a href="#/biblio">Biblio</a></p>'; return; }
    if (!peutModifier(r)) { contenu.innerHTML = `<p class="message">Une fiche publiée n'est modifiée que par les modérateurs. <a href="#/biblio/${id}">Retour</a></p>`; return; }
  }
  const L = LIMITES_BIBLIO;
  const retour = id ? `#/biblio/${id}` : pageDe(type);
  // « + Lien d'article » et « + Nouveau site » : le type est celui du bouton quand le lien n'en dit rien.
  const typeDemande = type === 'article' || type === 'site' || (type === 'livre' && mode === 'lien') ? type : '';
  const deMoi = r.origine === 'creee';
  const brouillon = !id || r.statut === 'privee'; // fiche privée : brouillon à enregistrement automatique
  const usage0 = id ? usageDe(r) : 'autre'; // case « En relation avec l'analyse coranique » décochée par défaut
  const formats = carrousel ? '.pdf,application/pdf' : '.pdf,.epub,.docx,.doc,.odt,.txt,audio/*,video/*,image/*'; // types refusés aussi par fichierInterdit
  const options = (o, v, vide) => `${vide ? `<option value="">${vide}</option>` : ''}${Object.entries(o).map(([k, l]) => `<option value="${k}"${k === v ? ' selected' : ''}>${l}</option>`).join('')}`;
  const modifiable = !id || mienne(r) || session.niveau >= 2;
  const lienFichier = r.fichier ? urlFichierPublic((await stockage()).st.app.options.storageBucket, r.fichier.chemin) : '';
  // Une page « Sites » : un lien seulement, pas de zone de dépôt. « C'est ma création » : modérateurs (origine « creee »).
  const seulLien = !id && type === 'site';

  contenu.innerHTML = `
    <div class="titre"><h1>${id ? 'Modifier la fiche' : 'Nouvelle ressource'}</h1>${id ? '' : ampouleTitre('Nouvelle ressource', seulLien
          ? 'Colle le <b>lien</b> du site. Il reste <b>privé</b> tant que tu ne le publies pas ; publier demande un résumé d\'au moins 200 caractères.'
          : 'Partage un <b>fichier</b> (PDF, EPUB, audio, vidéo, image, 100 Mo au plus), un <b>lien</b>, ou enregistre directement un <b>audio</b>, une <b>vidéo</b> ou une <b>photo</b>. Ce que tu partages reste <b>privé</b> tant que tu ne le publies pas ; publier demande un résumé d\'au moins 200 caractères (tu peux le dicter). Pour une simple note, écrite ou dictée, utilise <a href="#/notes">Mes notes</a>.')}
      <span class="resume">${brouillon ? 'brouillon privé : enregistré automatiquement' : STATUTS_BIBLIO[r.statut]}</span></div>
    <form class="editeur bib-editeur" id="editeur-bib" novalidate>
      <a class="bib-fermer" href="${retour}" aria-label="Fermer" title="Fermer">×</a>
      <div class="source">
        ${!id ? '<p class="aide">Pour une simple note écrite ou dictée : <a href="#/notes">Mes notes</a>.</p>' : ''}
        ${!id && !seulLien ? `<div class="onglets-source filtres" role="group" aria-label="Comment partager" data-onglets>
          ${[['fichier', '📎 Un fichier'], ['lien', '🔗 Un lien'], ['audio', '🎙 Audio'], ['video', '🎬 Vidéo'], ['image', '📷 Image']].map(([k, l]) => `<button type="button" data-source="${k}" aria-pressed="false">${l}</button>`).join('')}</div>` : ''}
        <div data-panneau="fichier">
        ${!id && !seulLien ? htmlDepot({ nom: 'fichier', accept: formats, titre: 'Dépose un fichier ici', aide: carrousel ? `Un PDF, une page par image · ${L.fichier / 1048576} Mo au plus` : `PDF, EPUB, audio, vidéo, image · ${L.fichier / 1048576} Mo au plus` }) : ''}
        ${r.fichier ? `<p class="fichier-ok">✓ ${echapper(r.fichier.nom)}</p>` : ''}
        </div>
        ${!id && !seulLien ? `<div data-panneau="enreg" hidden>
          <div class="enregistreur-note" data-enregistreur></div></div>` : ''}
        <div data-panneau="lien">
        <input type="url" name="url" maxlength="${L.url}" value="${echapper(r.url)}" placeholder="https://…" aria-label="Lien https"${r.fichier || (id && !mienne(r)) ? ' readonly' : ''}>
        <p class="aide" data-aide-lien>${r.fichier ? `Lien du fichier : <code>${echapper(tronquer(lienFichier))}</code>` : ''}</p>
        </div>
        ${!id && !seulLien && !projet ? `<fieldset class="choix-livre" data-choix-livre hidden><legend>Que veux-tu en faire ?</legend>
          <label class="case-ligne"><input type="radio" name="devenir" value="partager"${mode === 'manuscrit' ? '' : ' checked'}> <span>Le partager dans la Biblio</span></label>
          <label class="case-ligne"><input type="radio" name="devenir" value="manuscrit"${mode === 'manuscrit' ? ' checked' : ''}> <span>Le travailler comme manuscrit <small>(privé : découpé en chapitres, toi seul le vois)</small></span></label>
          <label class="case-ligne" data-devenir-article><input type="radio" name="devenir" value="article"> <span>En faire un article <small>(brouillon privé, le texte du Word ouvert dans l'éditeur)</small></span></label>
        </fieldset>` : ''}
        ${!id && session.niveau >= 1 ? '<label class="case-coran" data-ma-creation><input type="checkbox" id="ma-creation"> C\'est ma création <small>(tu en es l\'auteur : le résumé est libre)</small></label>' : ''}
        ${id ? '' : `<p><button class="btn principal" type="button" id="envoyer" disabled>Envoyer</button> <span class="aide" id="envoyer-indice">${seulLien ? 'Saisis un lien https.' : 'Dépose un fichier, saisis un lien https ou enregistre.'}</span></p>`}
      </div>
      <div data-suite${id ? '' : ' hidden'}>
      <label>Titre<input type="text" name="titre" maxlength="${L.titre}" required value="${echapper(r.titre)}" dir="auto"></label>
      <div class="grille2">
        <label>Type<select name="type" required>${options(TYPES_BIBLIO, r.type, 'Choisir…')}</select></label>
        <label>Langue${selecteurLangue({ nom: 'langue', titre: 'Langue de la ressource', valeur: r.langue, avecAutre: true, attrs: 'required' })}</label>
        <label>Auteur(s) <small>(facultatif)</small><input type="text" name="auteurs" maxlength="${L.auteurs}" value="${echapper(r.auteurs)}" dir="auto"></label>
        <label>Année <small>(facultatif)</small><input type="text" name="annee" maxlength="${L.annee}" value="${echapper(r.annee)}"></label>
      </div>
      <label>Résumé
        <textarea name="resume" data-aide="biblio-resume" maxlength="${L.resumeMax}" required dir="auto">${echapper(r.resume)}</textarea></label>
      <div class="compteur" data-compteur${deMoi ? ' hidden' : ''}></div>
      <div class="aide-ia-discrete" id="zone-ia" hidden>
        <button class="btn-lien" type="button" id="aide-ia" aria-expanded="false" disabled>✨ Compléter avec une IA <small>(facultatif)</small></button>
        <p class="aide" id="aide-ia-indice" hidden></p>
        <div class="aide-ia-panneau" id="panneau-ia" hidden>
          <p class="aide">Copie ce texte dans l'assistant IA de ton choix (ChatGPT, Claude…). Le lien est inclus, ou le texte demande le fichier joint : dans ce cas, joins le fichier à ton message. L'assistant propose des réponses pour remplir le formulaire, que tu corriges.</p>
          <p class="message erreur" role="alert" data-ia-erreur hidden><span></span> <button type="button" class="lien-bouton" data-ia-reessayer>Réessayer</button></p>
          <textarea id="prompt-ia" readonly rows="8" data-sans-outils></textarea>
          <p><button type="button" class="lien-bouton" data-ia-consignes>Lire les consignes</button></p>
          <div class="gauche"><button class="btn principal" type="button" id="copier-ia">Copier le texte</button> <span class="aide" id="copie-ok"></span></div>
        </div>
      </div>
      <label class="case-coran"><input type="checkbox" id="relation-coran"${usage0 === 'coran' ? ' checked' : ''}> En relation avec l'analyse coranique</label>
      <div data-coran${usage0 === 'coran' ? '' : ' hidden'}>
        <label>Pourquoi c'est utile à la recherche coranique <small>(facultatif)</small>
          <textarea name="utilite" maxlength="${L.utilite}" dir="auto" rows="2">${echapper(r.utilite)}</textarea></label>
        <label>Versets, racines ou entrées du lexique liés <small>(facultatif)</small>
          <input type="text" name="liens" data-aide="biblio-liens" dir="auto" value="${echapper(liensEnTexte(r.liens))}" placeholder="2:153 · صبر · lexique:patience · a:adresse-de-l-article"></label>
      </div>
      </div>
      <div class="editeur-bas">
        <div class="gauche">${!id ? `<a class="btn" href="${retour}">Annuler</a>`
          : brouillon ? `<button class="btn principal" type="button" data-public>${verbePublic()}</button> <span class="aide" id="etat-brouillon"></span> <a class="btn" href="${retour}">Retour à la fiche</a>`
            : `<button class="btn principal" type="submit">Enregistrer</button> <a class="btn" href="${retour}">Annuler</a>`}</div>
      </div>
      <p class="form-msg" role="alert"></p>
    </form>`;

  const form = contenu.querySelector('#editeur-bib');
  annoncerType(r.type);
  form.type.addEventListener('change', () => annoncerType(form.type.value));
  const msg = form.querySelector('.form-msg');
  const compteur = form.querySelector('[data-compteur]');
  const bloquer = (oui) => form.querySelectorAll('button, [type=submit]').forEach((b) => { b.disabled = oui; });

  // ----- Résumé, usage, aide IA -----
  const majCompteur = () => {
    const nb = form.resume.value.trim().length;
    compteur.textContent = `${nb} / ${L.resumeMin} caractères au moins pour rendre public`;
    compteur.classList.toggle('court', nb < L.resumeMin);
  };
  form.resume.addEventListener('input', majCompteur);
  // Dictée du résumé : la barre de l'éditeur commun (editeur.js) porte le bouton 🎤 (20 déc. 2026).
  majCompteur();
  const majUsage = () => { form.querySelector('[data-coran]').hidden = !form.querySelector('#relation-coran').checked; };
  form.querySelector('#relation-coran').addEventListener('change', majUsage);
  majUsage();

  const aideIa = form.querySelector('#aide-ia');
  const panneau = form.querySelector('#panneau-ia');
  const prompt = form.querySelector('#prompt-ia');
  const envoyer = form.querySelector('#envoyer');
  // Le texte à copier : lien (ou fichier joint), titre et type déjà connus
  // La consigne est lue à l'ouverture du panneau : sans elle, aucun texte n'est préparé, et on le dit.
  let consignes = null;
  const poserPrompt = () => {
    const err = form.querySelector('[data-ia-erreur]'); err.hidden = true; prompt.value = '';
    if (consignes) {
      try { prompt.value = promptIa(r.fichier ? '' : form.url.value, form.titre.value, { fichier: !!r.fichier, type: form.type.value }, consignes); }
      catch (e) { err.hidden = false; err.firstElementChild.textContent = messageErreur(e); }
    }
    form.querySelector('#copier-ia').disabled = !prompt.value;
  };
  const chargerConsignes = async () => {
    const err = form.querySelector('[data-ia-erreur]'); err.hidden = true; prompt.placeholder = 'Chargement des consignes…';
    try { consignes = await lireConsignesListe(); poserPrompt(); }
    catch (e) { err.hidden = false; err.firstElementChild.textContent = `Je n’ai pas pu lire les consignes : ${messageErreur(e)}`; }
    prompt.placeholder = '';
  };
  form.querySelector('[data-ia-reessayer]').addEventListener('click', chargerConsignes);
  form.querySelector('[data-ia-consignes]').addEventListener('click', () => ouvrirConsignes('biblio'));
  const majIa = () => {
    // Lien à résumer : celui saisi, sinon le lien du fichier déjà envoyé (brouillon)
    // Brouillon à fichier envoyé : l'IA reçoit le fichier joint, pas le lien (non lisible par une IA)
    const fichierJoint = !!r.fichier;
    const valide = fichierJoint || lienValide(form.url.value);
    aideIa.disabled = !valide;
    if (valide) poserPrompt(); else { panneau.hidden = true; aideIa.setAttribute('aria-expanded', 'false'); }
    majZoneIa();
  };
  // Discrète : fermée par défaut, et absente quand le titre et le résumé sont déjà remplis (préremplissage réussi)
  const zoneIa = form.querySelector('#zone-ia');
  function majZoneIa() {
    const manque = !form.titre.value.trim() || !form.resume.value.trim();
    zoneIa.hidden = aideIa.disabled || !manque;
    if (zoneIa.hidden) { panneau.hidden = true; aideIa.setAttribute('aria-expanded', 'false'); }
  }
  form.resume.addEventListener('input', majZoneIa);
  form.type.addEventListener('change', () => { if (!aideIa.disabled) poserPrompt(); });
  // Envoyer : seulement avec un fichier ou un lien https
  // Un livre (Word ou PDF) : partager dans la Biblio, ou le travailler comme manuscrit privé (livres.js)
  const choixLivre = form.querySelector('[data-choix-livre]');
  const manuscrit = () => {
    const f = form.fichier?.files[0];
    return !!f && !!choixLivre && !choixLivre.hidden && /\.(docx|pdf)$/i.test(f.name) && form.devenir.value === 'manuscrit';
  };
  // Un Word seulement peut devenir un article (l'éditeur n'importe pas les PDF)
  const article = () => !!choixLivre && !choixLivre.hidden && /\.docx$/i.test(form.fichier?.files[0]?.name || '') && form.devenir.value === 'article';
  const majChoix = () => {
    if (!choixLivre) return;
    const f = form.fichier?.files[0];
    choixLivre.hidden = !(f && /\.(docx|pdf)$/i.test(f.name));
    const word = /\.docx$/i.test(f?.name || '');
    choixLivre.querySelector('[data-devenir-article]').hidden = !word;
    if (!word && form.devenir.value === 'article') form.devenir.value = 'partager';
    const m = manuscrit() || article(); // ni l'un ni l'autre ne crée de fiche
    envoyer.textContent = m ? 'Continuer' : 'Envoyer';
    const creation = form.querySelector('[data-ma-creation]');
    if (creation) creation.hidden = m;
  };
  choixLivre?.addEventListener('change', majChoix);
  const majEnvoyer = () => {
    if (!envoyer) return;
    majChoix();
    const pret = !!form.fichier?.files[0] || lienValide(form.url.value);
    envoyer.disabled = !pret;
    form.querySelector('#envoyer-indice').hidden = pret;
  };
  form.url.addEventListener('input', () => {
    if (!form.fichier?.files[0] && form.type) form.type.value = typeDuLien(form.url.value) || typeDemande; // lien : type deviné, sinon celui du bouton
    majIa(); majEnvoyer();
  });
  form.titre.addEventListener('input', () => {
    if (r.fichier || lienValide(form.url.value)) poserPrompt();
    majZoneIa();
  });
  aideIa.addEventListener('click', () => { panneau.hidden = !panneau.hidden; aideIa.setAttribute('aria-expanded', String(!panneau.hidden)); if (!panneau.hidden && !consignes) chargerConsignes(); });
  form.querySelector('#copier-ia').addEventListener('click', async () => {
    const ok = form.querySelector('#copie-ok');
    try { await navigator.clipboard.writeText(prompt.value); ok.textContent = 'Copié.'; }
    catch { prompt.select(); ok.textContent = 'Copie le texte sélectionné (Ctrl+C).'; }
  });
  majIa();
  majEnvoyer();

  // ----- Fichier : choisi, retiré (nouvelle fiche seulement) -----
  const depot = form.querySelector('[data-depot]');
  if (depot) {
    const majFichier = () => {
      const f = form.fichier.files[0] || null;
      // Un fichier choisi indique le type (image, audio, vidéo, livre) : le champ Type suit, même si une page l'avait préréglé
      if (f && form.type) form.type.value = projet ? type : devinerType(f); // depuis un projet : le type est celui de son format
      if (f) form.url.value = '';
      form.url.readOnly = !!f;
      form.url.classList.toggle('verrou', !!f);
      depot.querySelector('[data-fichier-ok]').hidden = !f;
      depot.querySelector('[data-nom]').textContent = f ? f.name : '';
      form.querySelector('[data-aide-lien]').textContent = f ? 'Le lien vers le fichier est créé à la publication.' : '';
      majIa(); majEnvoyer();
    };
    brancherDepot(depot, () => majFichier());
  }

  // Trois façons de partager, un onglet chacune : un fichier, un lien, ou enregistrer (voix ou caméra). Un seul à la fois :
  // passer à un autre onglet vide le précédent. La prise devient le fichier du formulaire.
  let texteEntendu = ''; // ce que la reconnaissance vocale a entendu pendant la prise : proposé comme résumé
  let priseEnregistree = null; // fichier issu de l'enregistreur : c'est la voix de la personne, rien à attester
  const onglets = form.querySelector('[data-onglets]');
  if (onglets && depot) {
    const panneau = (k) => form.querySelector(`[data-panneau="${k}"]`);
    const zoneEnreg = form.querySelector('[data-enregistreur]');
    let actif = ''; let coupeur = null;
    const surPrise = (fichier, texte) => {
      priseEnregistree = fichier; texteEntendu = texte || '';
      const maCreation = form.querySelector('#ma-creation'); // sa propre voix : « C'est ma création » coché d'office
      if (maCreation) maCreation.checked = !!fichier;
      const dt = new DataTransfer();
      if (fichier) dt.items.add(fichier);
      form.fichier.files = dt.files;
      form.fichier.dispatchEvent(new Event('change'));
    };
    const lancer = async (genre) => {
      coupeur?.(); coupeur = null; zoneEnreg.innerHTML = '';
      try {
        const m = await import('./note-audio.js');
        if (!m.prisePossible(genre)) { zoneEnreg.innerHTML = '<p class="aide">Ce navigateur ne sait pas enregistrer ici : dépose plutôt un fichier.</p>'; return; }
        coupeur = m.installerEnregistreur(zoneEnreg, surPrise, { genre, langue: form.langue.value, surLangue: (l) => { form.langue.value = l; } }); // la langue parlée devient celle de la fiche
      } catch { zoneEnreg.innerHTML = '<p class="aide">L\'enregistreur n\'a pas pu se charger : dépose plutôt un fichier.</p>'; }
    };
    const montrer = (k) => {
      if (k !== actif) { // on quitte un onglet : ce qu'il avait produit est retiré
        coupeur?.(); coupeur = null; priseEnregistree = null; texteEntendu = '';
        if (form.fichier.files.length) { form.fichier.value = ''; form.fichier.dispatchEvent(new Event('change')); }
        if (form.url.value) { form.url.value = ''; form.url.dispatchEvent(new Event('input')); }
        const maCreation = form.querySelector('#ma-creation'); if (maCreation) maCreation.checked = false;
        zoneEnreg.innerHTML = '';
      }
      actif = k;
      const pn = ['audio', 'video', 'image'].includes(k) ? 'enreg' : k; // trois genres, un seul panneau
      ['fichier', 'lien', 'enreg'].forEach((n) => { panneau(n).hidden = n !== pn; });
      onglets.querySelectorAll('[data-source]').forEach((b) => { const on = b.dataset.source === k; b.classList.toggle('actif', on); b.setAttribute('aria-pressed', String(on)); });
      if (pn === 'enreg') lancer(k);
    };
    onglets.addEventListener('click', (e) => { const b = e.target.closest('[data-source]'); if (b) montrer(b.dataset.source); });
    montrer(projet ? 'fichier' : ['audio', 'video', 'image'].includes(type) ? type : type === 'article' || mode === 'lien' ? 'lien' : 'fichier'); // depuis un projet : « Un fichier » ; la sous-page audios / vidéos / images ouvre son enregistreur, les articles leur lien
  }

  // ----- Ce qu'il faut pour créer le brouillon (Envoyer) -----
  const lireForm = () => {
    const coran = form.querySelector('#relation-coran').checked;
    return {
      url: form.url.value.trim(), titre: form.titre.value.trim(), type: form.type.value, langue: form.langue.value,
      auteurs: form.auteurs.value.trim(), annee: form.annee.value.trim(), resume: form.resume.value.trim(),
      utilite: coran ? form.utilite.value.trim() : '', liens: coran ? analyserLiens(form.liens.value) : [],
    };
  };

  // Envoi d'une nouvelle proposition : attestation, envoi du fichier, création du brouillon, puis la fiche s'ouvre pour la suite
  envoyer?.addEventListener('click', async () => {
    const f = form.fichier?.files[0] || null;
    if (article()) { // pas de fiche Biblio : l'éditeur d'article s'ouvre avec le texte
      (await import('./articles.js')).nouvelArticleDepuisWord(f);
      return;
    }
    if (manuscrit()) { // pas de fiche Biblio : le fichier est analysé comme manuscrit privé
      const refus = await (await import('./livres.js')).ouvrirManuscrit(f);
      if (refus) msg.textContent = refus;
      return;
    }
    if (f && (f.size > L.fichier || fichierInterdit(typeDuFichier(f.name, f.type)))) { msg.textContent = f.size > L.fichier ? `Fichier trop lourd : ${L.fichier / 1048576} Mo au plus.` : 'Ce type de fichier n\'est pas accepté.'; return; }
    // Le fichier commande le type ; un lien le donne s'il le dit, sinon le champ reste vide (choisi avant la publication)
    if (carrousel && f && !/\.pdf$/i.test(f.name)) { msg.textContent = 'Un carrousel est un PDF, une page par image.'; return; }
    const typeChoisi = projet ? type : f ? devinerType(f) : typeDuLien(form.url.value.trim()) || typeDemande;
    const creation = !!form.querySelector('#ma-creation')?.checked; // modérateurs : origine « creee »
    if (creation && (typeChoisi === 'site' || (!f && !lienValide(form.url.value)))) { msg.textContent = 'Un site n\'est pas une création : décoche « C\'est ma création ».'; return; }
    if (!(f && priseEnregistree && f.name === priseEnregistree.name && f.size === priseEnregistree.size) && !(await attester(!!f, creation))) return;
    const d = lireForm();
    d.type = typeChoisi;
    // Préremplissage d'après ce que le fichier (propriétés, première page) ou la page web (fonction apercuLien) dit vraiment ;
    // sans réponse, les champs restent vides et la personne les remplit (l'aide IA reste là pour le résumé).
    bloquer(true);
    msg.textContent = f ? 'Lecture du fichier…' : 'Lecture de la page…';
    const lu = f ? await (await import('./biblio-extraction.js')).extraireDuFichier(f) : await apercuDuLien(d.url);
    const garde = (x, max) => String(x || '').trim().slice(0, max);
    if (lu) {
      d.titre ||= garde(lu.titre, L.titre); d.resume ||= garde(lu.resume, L.resumeMax);
      d.auteurs ||= garde(lu.auteurs, L.auteurs); d.annee ||= garde(lu.annee, L.annee);
      if (!d.type && TYPES_BIBLIO[lu.type]) d.type = lu.type;
      if (LANGUES_BIBLIO[lu.langue]) d.langue = lu.langue;
    }
    msg.textContent = '';
    d.titre ||= f ? f.name.replace(/\.[^.]+$/, '').slice(0, L.titre) : domaine(d.url);
    if (creation) d.auteurs = session.nom;
    d.langue ||= 'fr';
    if (f && priseEnregistree && f.name === priseEnregistree.name) {
      d.annee ||= String(new Date().getFullYear()); // année de la prise
      if (texteEntendu) d.resume ||= texteEntendu.slice(0, L.resumeMax); // texte entendu pendant la prise : à relire et corriger
    }
    d.url = f ? '' : d.url;
    bloquer(true);
    let envoye = null;
    try {
      const { db, F } = await firebase();
      const ref = F.doc(F.collection(db, 'biblio'));
      if (f) {
        msg.textContent = 'Envoi du fichier…';
        const { st, S } = await stockage();
        // Un PDF est toujours enregistré en application/pdf, affiché dans la page (inline), pour se lire sur le site
        const pdf = /\.pdf$/i.test(f.name) || f.type === 'application/pdf';
        const type = pdf ? 'application/pdf' : typeDuFichier(f.name, f.type);
        const chemin = `biblio/${session.utilisateur.uid}/${ref.id}/${nomStockage(f.name)}`;
        await S.uploadBytes(S.ref(st, chemin), f, { contentType: type, contentDisposition: 'inline' });
        envoye = { chemin, nom: f.name.slice(0, 200), type: type.slice(0, 100), taille: f.size };
      }
      const lot = F.writeBatch(db);
      lot.set(ref, {
        ...d, origine: creation ? 'creee' : 'proposee', fichier: envoye, gratuit: true, statut: 'privee', motifRefus: '', proposeParUid: session.utilisateur.uid, proposeParNom: session.nom,
        valideParNom: '', valideLe: null, creeLe: F.serverTimestamp(), modifieLe: null, nbVersions: 1,
      });
      await ajouterLimite(lot, db, F, session);
      await avecDelai(lot.commit());
      if (projet) import('./projets-resultat.js').then((m) => m.ressourceDeProjet(projet, ref.id));
      if (joindre) joindreCreation(joindre, { g: 'ressource', r: ref.id, n: d.titre || 'Sans titre' });
      location.hash = `#/biblio/${ref.id}/modifier`;
    } catch (err) {
      if (envoye) effacerFichier(envoye);
      msg.textContent = messageErreur(err);
      bloquer(false);
    }
  });

  // ----- Brouillon : enregistrement automatique 30 s après la dernière modification -----
  const etat = form.querySelector('#etat-brouillon');
  let minuterie = null;
  let dernier = JSON.stringify(contenuDe(r)); // contenu tel qu'enregistré
  const planifier = () => {
    clearTimeout(minuterie);
    if (etat) etat.textContent = 'Modifications non enregistrées';
    minuterie = setTimeout(() => enregistrer(), DELAI_BROUILLON);
  };
  if (brouillon && id) {
    form.addEventListener('input', planifier);
    form.addEventListener('change', planifier);
  }

  // Enregistre la fiche (brouillon ou modification). Brouillon sans lien ni fichier : supprimé.
  async function enregistrer({ avantDepart = false, publier = false } = {}) {
    clearTimeout(minuterie);
    const d = lireForm();
    if (d.url && !lienValide(d.url)) { if (etat) etat.textContent = 'Lien incomplet : brouillon non enregistré'; if (publier) msg.textContent = 'Lien https attendu.'; return false; }
    if (brouillon && !d.url && !r.fichier) {
      // Ni lien ni fichier : le brouillon est supprimé
      const { db, F } = await firebase();
      await avecDelai(F.deleteDoc(F.doc(db, `biblio/${id}`)));
      enregistrerAvantDeQuitter = null;
      if (!avantDepart) location.hash = pageDe(type);
      return true;
    }
    const cle = JSON.stringify(contenuDe({ ...r, ...d }));
    if (cle === dernier) return true;
    const { db, F } = await firebase();
    const ref = F.doc(db, `biblio/${id}`);
    const lot = F.writeBatch(db);
    // Brouillon : l'enregistrement automatique ne crée pas de version ; l'historique commence à la publication.
    const versionner = !brouillon || publier;
    if (versionner) lot.set(F.doc(db, `biblio/${id}/versions/${r.nbVersions}`), { ...contenuDe(r), le: r.modifieLe ?? r.creeLe });
    const maj = { ...d, modifieLe: F.serverTimestamp(), nbVersions: versionner ? r.nbVersions + 1 : r.nbVersions };
    if (session.niveau < 2 && r.statut === 'refusee') Object.assign(maj, { statut: 'proposee', motifRefus: '' });
    lot.update(ref, maj);
    await avecDelai(lot.commit());
    r = { ...r, ...d, nbVersions: maj.nbVersions };
    dernier = cle;
    if (etat) etat.textContent = `Brouillon enregistré à ${new Date().toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' })}`;
    return true;
  }
  if (brouillon && id) enregistrerAvantDeQuitter = () => enregistrer({ avantDepart: true });

  // Enregistrer (fiche publiée ou refusée, modification) : formulaire complet
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    msg.textContent = '';
    bloquer(true);
    try {
      const ok = await enregistrer();
      if (ok) location.hash = `#/biblio/${id}`;
      else bloquer(false);
    } catch (err) { msg.textContent = messageErreur(err); bloquer(false); }
  });

  // Publier (brouillon) : enregistre puis demande la publication (rendrePublique vérifie le résumé et le lien)
  form.querySelector('[data-public]')?.addEventListener('click', async (e) => {
    e.preventDefault();
    msg.textContent = '';
    bloquer(true);
    try {
      await enregistrer({ publier: true });
      enregistrerAvantDeQuitter = null;
      await rendrePublique({ ...r, id, statut: 'privee' });
      location.hash = `#/biblio/${id}`;
    } catch (err) { msg.textContent = messageErreur(err); bloquer(false); }
  });
}

// ---------- Pour le panneau Contexte des articles ----------
// Fiches publiées (titre, lien, résumé) proposées au choix dans « + Depuis Biblio ».
export async function ressourcesPourContexte() {
  return (await publiees()).map((r) => ({ id: r.id, titre: r.titre, url: r.url, resume: r.resume, info: `${TYPES_BIBLIO[r.type] || r.type} · ${[r.auteurs, r.annee].filter(Boolean).join(', ')}` }));
}
