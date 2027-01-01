// Page Versets du groupe Tafsir (#/tafsir/versets ; l'ancienne #/tafsir y renvoie, 7 déc. 2026) : liste des versets
// interprétés (chantier Tafsir 4) ; import et export au format tanzil (chantier Tafsir 3, 4 déc. 2026), affichés
// dans l'onglet Mes données depuis le 10 déc. 2026 (mes-donnees.js) ; fiche d'un verset (#/tafsir/2:255, chantier Tafsir 4).
// - Liste : « Mes versets » par défaut pour un membre connecté (décision de l'auteur), sinon tous les auteurs ; filtre
//   par auteur, filtre texte (sourate, verset, nom, mot), ordre du Coran ou plus récentes. Chaque ligne ouvre la fiche.
// - Fiche du verset : le verset (même carte que dans Lecture) et ses interprétations (interpretations.js), les racines du
//   verset avec leurs interprétations du lexique (racines-verset.js) ; verset précédent et
//   suivant, retour à la liste, lien vers la lecture de la sourate.
// - Exporter : les interprétations d'un membre (vous par défaut) dans un fichier « sourate|verset|texte », le format
//   des fichiers de tanzil.net. Ouvert à tous : les interprétations sont publiques.
// - Importer (membre au courriel vérifié) : vos interprétations depuis un tel fichier. Import partiel accepté ; un
//   aperçu montre d'abord les nouvelles, les remplacées (nouvelle version, l'ancienne reste dans l'historique), les
//   identiques et les lignes en erreur ; rien n'est écrit avant « Importer ».
// Règles : firestore.rules (interpretations, interpretes, limites) ; fonctions pures : interpretations-outils.js.
import { firebase, avecDelai, avecRelance } from './firebase.js';
import { session, surChangement } from './compte.js';
import { echapper, messageErreur, dateCourte } from './commentaires-format.js';
import { ajouterLimite } from './limite.js';
import { sourates, traduction as traductionTanzil } from './donnees.js';
import { mesTraductions } from './traductions.js';
import { NOMS_SOURATES } from './sourates.js';
import { afficherRacinesVerset } from './racines-verset.js';
import { compteFiltre } from './aides.js';
import { plier, extrait, surlignerDans } from './surligner.js';
import {
  idInterpretation, estGroupe, auteurAffiche, lireFichierTanzil, planImport, fichierTanzil, enLots, uneLigne,
  cleFiche, lienFiche, LISTE_VERSETS, versetsInterpretes, filtrerVersetsTafsir, versetAInterpreter,
  MES_DONNEES, estMesDonnees, lienDonnees, MES_TRADUCTIONS,
} from './interpretations-outils.js';
import { nomFichierAuteur, refusFichier, blocExporter, messageExport, signeesAilleurs, messageAilleurs } from './fichiers-auteur.js';
import { ampouleTitre } from './aides-outils.js';
import { boutonPartager } from './partage.js';
import { titreService } from './services.js';

// Taille des lots : chaque modification fait lire 3 documents aux règles (interprétation avant/après, version) ;
// Firestore en accepte 20 par requête. Les créations n'en lisent que 2 en tout (limite, interprète).
const LOT_CREATIONS = 20;
const LOT_MODIFICATIONS = 5;
// Un lot peut dépasser les 8 s habituels (réseau lent, premier envoi) : sinon l'import se dirait interrompu à tort.
const DELAI_LOT = 30000;

const PAR_PAGE = 100; // lignes de la liste affichées d'un coup (« Afficher plus »)

let plan = null; // aperçu en cours : { nom, lu, plan }
let ecouteInstallee = false;
// Liste : auteur choisi ('moi', 'tous' ou uid ; null = par défaut), filtre texte, ordre ('coran' ou 'recent').
let choixAuteur = null;
let saisie = '';
let ordre = 'coran';

const estListe = () => /^#\/tafsir\/versets\/?$/.test(location.hash);
const abrege = (t, n = 160) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);
const nomSourate = (s) => NOMS_SOURATES[s - 1]?.[1] || '';
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

// Carte d'un verset fournie par app.js (la même que dans Lecture) : (s, v) → HTML.
let renduVerset = async () => '';
export function definirRenduVerset(f) { renduVerset = f; }

function ecouter() {
  if (ecouteInstallee) return;
  ecouteInstallee = true;
  // Connexion ou déconnexion : la liste est redessinée (« Mes versets »). La fiche suit d'elle-même.
  surChangement(() => { if (estListe()) dessiner(document.querySelector('#contenu')); });
  document.addEventListener('click', surClic);
  document.addEventListener('change', surChangementFichier);
}

export async function routeTafsir(contenu) {
  ecouter();
  // Ancienne adresse de la liste (avant le 7 déc. 2026) : renvoi, sans entrée de plus dans l'historique.
  if (/^#\/tafsir\/?$/.test(location.hash)) { location.replace(LISTE_VERSETS); return; }
  if (!estListe()) { await vueFiche(contenu, cleFiche(location.hash)); return; }
  document.title = 'Versets — Alfamous';
  await dessiner(contenu);
}

async function interpretes() {
  const { db, F } = await firebase();
  const snap = await avecRelance(() => F.getDocsFromServer(F.collection(db, 'interpretes')));
  return snap.docs.map((d) => ({ uid: d.id, nom: d.data().nom })).filter((m) => m.nom);
}

const interpretationsDe = (uid) => lireInterpretations('auteurUid', uid);
const interpretationsSignees = (nom) => lireInterpretations('auteurNom', nom);
async function lireInterpretations(champ, valeur) {
  const { db, F } = await firebase();
  const snap = await avecRelance(() => F.getDocsFromServer(F.query(F.collection(db, 'interpretations'), F.where(champ, '==', valeur))));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

// Export et import : contenu du bloc Versets de l'onglet Mes données (mes-donnees.js). Membres triés, vous d'abord.
export async function donneesVersets() {
  plan = null;
  ecouter();
  const uid = session.utilisateur?.uid;
  let membres = null; let erreur = '';
  if (session.niveau >= 3) { try { membres = trierMembres(await interpretes(), uid); } catch (e) { erreur = messageErreur(e); } }
  return {
    exporter: erreur
      ? `<p class="aide erreur">Liste des interprètes indisponible : ${echapper(erreur)}</p>`
      : blocExporter({ membres, uid, nom: session.nom, champ: 'tafsir-auteur', attribut: 'data-tafsir', msg: 'tafsir-export-msg', echapper }),
    importer: `<p>Nom du fichier : <b>${echapper(nomFichierAuteur(session.nom, 'versets'))}</b></p>
      <div class="tafsir-ligne"><input type="file" id="tafsir-fichier" accept=".txt,text/plain" aria-label="Fichier de versets à importer"></div>
      <p class="form-msg" id="tafsir-import-msg" role="alert"></p>`,
  };
}
const trierMembres = (membres, uid) => membres.sort((a, b) => (b.uid === uid) - (a.uid === uid) || a.nom.localeCompare(b.nom, 'fr'));

async function dessiner(contenu) {
  if (!contenu) return;
  const uid = session.utilisateur?.uid;
  let membres = [];
  try { membres = await interpretes(); } catch { /* filtre par auteur indisponible ; la liste dira l'erreur */ }
  if (!estListe()) return; // l'utilisateur a changé de page entre-temps
  trierMembres(membres, uid);
  contenu.innerHTML = `<div class="titre"><h1>${titreService('#/tafsir/versets', 'Versets : Interprétations')}</h1><a class="btn renvoi-page" href="#/lexique" title="Aller au lexique">Lexique →</a>${ampouleTitre('Versets', `Cette page liste les <b>interprétations</b> des versets ; pour lire le Coran, va dans <a href="#/sourates">Les sourates</a>. Pour interpréter un verset : bouton <b>Interprétations</b> sous chaque verset. Une interprétation par membre et par verset, elle couvre tout le verset : si tu en as déjà une, tu la modifies (l'ancienne version reste dans l'historique). Clique sur un verset de la liste pour ouvrir sa fiche : ses interprétations et ses racines avec leurs interprétations du lexique.`)}<span class="resume">membres d'Alfamous et traductions de Tanzil</span></div>
    ${blocListe(membres, uid)}
    ${lienDonnees()}`;
  installerListe(contenu);
}

// ---------- Liste des versets interprétés ----------
// Auteur par défaut : « Mes versets » pour un membre connecté, « Alfamous (tous les membres) » pour un visiteur ; un choix
// « Mes versets » sans connexion (déconnexion) revient au défaut du visiteur. « t:<id> » : une traduction Tanzil parmi les trois choisies (21 déc. 2026) ; si elle n'est
// plus choisie, retour à tous.
const EST_TANZIL = /^t:/;
function auteurEffectif(uid) {
  if (choixAuteur === 'moi' && !uid) return 'alfamous';
  if (EST_TANZIL.test(choixAuteur ?? '') && !mesTraductions().some((t) => `t:${t.id}` === choixAuteur)) return uid ? 'tous' : 'alfamous'; // « tanzil » (le groupe) reste, avec son message si rien n'est choisi
  return choixAuteur ?? (uid ? 'moi' : 'alfamous');
}

function blocListe(membres, uid) {
  const choix = auteurEffectif(uid);
  const autres = membres.filter((m) => m.uid !== uid);
  const opt = (v, l) => `<option value="${echapper(v)}"${choix === v ? ' selected' : ''}>${echapper(l)}</option>`;
  const tanzil = mesTraductions();
  return `<div class="bloc tafsir-bloc tafsir-liste-bloc"><h2>Interprétations <small id="tafsir-resume"></small></h2>
    <div class="tafsir-ligne">
      <label>Auteur <select id="tafsir-filtre-auteur">${opt('tous', 'Tous (Alfamous et mes Tanzil)')}${opt('alfamous', 'Alfamous (tous les membres)')}${opt('tanzil', 'Tanzil (mes choix)')}${uid ? opt('moi', 'Mes versets') : ''}
        ${autres.length ? `<optgroup label="Alfamous">${autres.map((m) => opt(m.uid, m.nom)).join('')}</optgroup>` : ''}
        ${tanzil.length ? `<optgroup label="Tanzil — une traduction">${tanzil.map((t) => opt(`t:${t.id}`, t.nom)).join('')}</optgroup>` : ''}</select></label>
      <span class="filtres tafsir-ordre">${[['coran', 'Ordre du Coran'], ['recent', 'Plus récentes']]
        .map(([k, l]) => `<button type="button" data-tafsir-ordre="${k}" class="${ordre === k ? 'actif' : ''}">${l}</button>`).join('')}</span>
    </div>
    <div class="tafsir-ligne"><input id="filtre-tafsir" class="filtre-lexique" type="search" autocomplete="off" spellcheck="false"
      data-aide="filtre-tafsir" placeholder="Filtrer : 2, 2:255, sourate, auteur, mot…" value="${echapper(saisie)}" aria-label="Filtrer les versets interprétés"></div>
    <p class="aide tafsir-tanzil">${tanzil.length ? 'Les traductions de Tanzil que tu as choisies (3 au plus) sont dans la liste « Auteur ».' : 'Tu n’as choisi aucune traduction de Tanzil : seules les interprétations d’Alfamous sont listées.'} <a href="${MES_TRADUCTIONS}">${tanzil.length ? 'Changer mes traductions Tanzil' : 'Choisir mes traductions Tanzil'}</a></p>
    <div class="liste-lex tafsir-liste" id="tafsir-liste"><p class="aide">Chargement…</p></div></div>`;
}

// Une traduction Tanzil : ses 6 236 versets, au même format que les interprétations des membres (sans date). Chargée seulement si le groupe la demande.
async function docsTanzil(t) {
  const carte = await traductionTanzil(t.id);
  return [...carte].map(([cle, texte]) => ({ id: `t:${t.id}_${cle}`, cle, texte, auteurUid: `t:${t.id}`, auteurNom: t.nom || '' }));
}
async function docsAlfamous(auteur) {
  const { db, F } = await firebase();
  const col = F.collection(db, 'interpretations');
  const snap = await avecRelance(() => F.getDocsFromServer(auteur ? F.query(col, F.where('auteurUid', '==', auteur)) : col));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
async function chargerListe(choix, uid) {
  if (EST_TANZIL.test(choix)) return docsTanzil(mesTraductions().find((x) => `t:${x.id}` === choix) || { id: choix.slice(2) });
  if (choix === 'tanzil') return (await Promise.all(mesTraductions().map(docsTanzil))).flat();
  if (choix === 'alfamous') return docsAlfamous(null);
  if (choix === 'tous') { const [a, t] = await Promise.all([docsAlfamous(null), Promise.all(mesTraductions().map(docsTanzil))]); return [...a, ...t.flat()]; }
  return docsAlfamous(choix === 'moi' ? uid : choix);
}

let jeton = 0; // dernier chargement de la liste demandé (un chargement plus ancien qui finit après est ignoré)

async function installerListe(contenu) {
  const mien = ++jeton;
  const zone = contenu.querySelector('#tafsir-liste');
  if (!zone) return;
  const uid = session.utilisateur?.uid;
  const choix = auteurEffectif(uid);
  const unAuteur = !estGroupe(choix);
  let lignes;
  zone.innerHTML = '<p class="aide">Chargement…</p>';
  try {
    lignes = versetsInterpretes(await chargerListe(choix, uid), { voirMasquees: session.niveau >= 2, ordre });
  } catch (e) { zone.innerHTML = `<p class="aide erreur">Liste indisponible : ${echapper(messageErreur(e))}</p>`; return; }
  if (mien !== jeton || !estListe() || !zone.isConnected) return;
  const champ = contenu.querySelector('#filtre-tafsir');
  const nbInterp = lignes.reduce((n, l) => n + l.auteurs.length, 0);
  contenu.querySelector('#tafsir-resume').textContent = `${pluriel(lignes.length, 'verset')} · ${pluriel(nbInterp, 'interprétation')}`;
  let affiches = PAR_PAGE;

  const ligne = (l) => {
    const a = auteurAffiche(l, saisie, plier); // l'auteur du texte trouvé
    const texte = a.masque ? 'Interprétation masquée par un modérateur.' : extrait(a.texte, 170, saisie);
    const noms = unAuteur ? '' : `${a.nom} — `;
    return `<a class="lex-ligne" href="${lienFiche(l.cle)}" data-cle="${l.cle}">
      <span class="lex-cle">${l.cle} <span class="discret tafsir-sourate">${echapper(nomSourate(l.s))}</span></span>
      <span class="lex-droite">${unAuteur ? '' : `<b>${l.auteurs.length}</b> interprétation${l.auteurs.length > 1 ? 's' : ''}<br>`}${l.le ? dateCourte(new Date(l.le)) : ''}</span>
      <span class="lex-extrait" dir="auto">${echapper(noms)}${echapper(texte)}</span></a>`;
  };

  const vide = () => {
    if (lignes.length) return '<p class="vide">Aucun verset ne correspond.</p>';
    if (choix === 'tanzil' && !mesTraductions().length) return `<p class="vide">Tu n’as choisi aucune traduction de Tanzil. <a class="btn principal" href="${MES_TRADUCTIONS}">Choisir mes traductions Tanzil</a></p>`;
    if (choix === 'moi') {
      return `<p class="vide">Tu n'as encore interprété aucun verset. Bouton <b>Interprétations</b> sous un verset, ou
        importe un fichier (<a href="${MES_DONNEES}">Mes données</a>). <button type="button" class="lien-bouton" data-tafsir="tous">Voir tous les auteurs</button></p>`;
    }
    return '<p class="vide">Aucun verset interprété pour l\'instant.</p>';
  };

  // Filtre sur un verset absent de la liste (« 3:5 ») : lien vers sa fiche pour l'interpréter (demande de l'auteur, 9 déc. 2026).
  let nb = () => 0;
  try { const m = new Map((await sourates()).map((x) => [x.n, x.versets])); nb = (s) => m.get(s) || 0; } catch { /* sans lien */ }
  if (mien !== jeton || !zone.isConnected) return;
  const proposer = (cle) => {
    const ecrire = session.niveau >= 1;
    return `<p class="tafsir-proposer"><span>${estGroupe(choix) ? `Le verset <b>${cle}</b> n'est encore interprété par personne.` : `Aucune interprétation de <b>${cle}</b> dans cette liste.`}</span>
      <a class="btn${ecrire ? ' principal' : ''}" href="${lienFiche(cle)}" data-cle="${cle}">${ecrire ? `+ Interpréter ${cle}` : `Voir le verset ${cle}`}</a></p>`;
  };

  const afficher = () => {
    const liste = filtrerVersetsTafsir(lignes, saisie, { nomSourate, plier });
    compteFiltre(champ, liste.length, lignes.length);
    const aProposer = versetAInterpreter(saisie, liste, nb);
    zone.innerHTML = liste.slice(0, affiches).map(ligne).join('') || (aProposer ? proposer(aProposer) : vide());
    zone.querySelectorAll('.lex-cle, .lex-extrait').forEach((el) => surlignerDans(el, saisie));
    zone.nextElementSibling?.matches('.plus') && zone.nextElementSibling.remove();
    if (liste.length > affiches) {
      zone.insertAdjacentHTML('afterend', `<button type="button" class="plus">Afficher ${Math.min(PAR_PAGE, liste.length - affiches)} versets de plus (${liste.length - affiches} restants)</button>`);
      zone.nextElementSibling.onclick = () => { affiches += PAR_PAGE; afficher(); };
    }
  };
  afficher();
  champ.oninput = () => { saisie = champ.value; affiches = PAR_PAGE; afficher(); };
}

// ---------- Fiche du verset (#/tafsir/2:255) ----------
async function vueFiche(contenu, cle) {
  const nb = new Map((await sourates()).map((x) => [x.n, x.versets]));
  const [s, v] = (cle || '').split(':').map(Number);
  if (!cle || !(v >= 1 && v <= (nb.get(s) || 0))) {
    document.title = 'Tafsir — Alfamous';
    contenu.innerHTML = `<p class="message">Verset introuvable. <a href="${LISTE_VERSETS}">Liste des versets</a></p>`;
    return;
  }
  document.title = `Tafsir ${cle} — Alfamous`;
  const avant = v > 1 ? `${s}:${v - 1}` : s > 1 ? `${s - 1}:${nb.get(s - 1)}` : null;
  const apres = v < nb.get(s) ? `${s}:${v + 1}` : nb.has(s + 1) ? `${s + 1}:1` : null;
  const nav = `<nav class="nav tafsir-nav">${avant ? `<a href="${lienFiche(avant)}" title="Fiche du verset précédent">← ${avant}</a>` : '<span></span>'}
    <a href="${LISTE_VERSETS}">Liste des versets</a><a href="#/q/${encodeURIComponent(`${s}:${v}`)}" title="Lire ce verset dans Lecture">Lecture</a>
    ${apres ? `<a href="${lienFiche(apres)}" title="Fiche du verset suivant">${apres} →</a>` : '<span></span>'}</nav>`;
  const carte = await renduVerset(s, v);
  if (cleFiche(location.hash) !== cle) return; // page quittée pendant le chargement
  contenu.innerHTML = `<div class="titre"><h1>Tafsir ${cle}</h1><span class="resume">${echapper(nomSourate(s))} · verset ${v} sur ${nb.get(s)}</span>${boutonPartager({ titre: `Tafsir ${cle} — Alfamous`, cible: lienFiche(cle), classe: 'lien-bouton' })}</div>
    ${nav}<div class="fiche-tafsir">${carte}</div>
    <section class="bloc racines-verset" data-cle="${cle}"><h2>Racines du verset</h2><p class="aide">Chargement…</p></section>
    <section class="bloc croiser-verset-zone" data-cle="${cle}"></section>
    ${lienDonnees()}${nav}`;
  // Fiche complète : interprétations ouvertes d'office, racines du verset.
  contenu.querySelector('.fiche-tafsir .bouton-int')?.click();
  afficherRacinesVerset(contenu.querySelector('.racines-verset'));
  import('./croiser-verset.js').then((m) => m.initCroiserVerset(contenu.querySelector('.croiser-verset-zone'), cle)); // lot D : croiser les mots du verset (chargé à la demande)
}

// ---------- Exporter ----------
export function telecharger(nomFichier, texte, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([texte], { type: `${type};charset=utf-8` }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nomFichier });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Télécharge les versets d'un membre ; renvoie leur nombre. Aucun : rien, ou (modele) un fichier vide prêt à remplir.
export async function telechargerVersets(uid, nom, { modele = false } = {}) {
  const texte = fichierTanzil(await interpretationsDe(uid), { nom, date: new Date().toLocaleDateString('fr-CA') });
  const n = texte.split('\n').filter((l) => /^\d/.test(l)).length;
  if (n || modele) telecharger(nomFichierAuteur(nom, 'versets'), texte);
  return n;
}

async function exporter(bouton) {
  const select = document.querySelector('#tafsir-auteur');
  const msg = document.querySelector('#tafsir-export-msg');
  const uid = select?.value ?? session.utilisateur.uid;
  const nom = select?.selectedOptions[0].dataset.nom ?? session.nom;
  bouton.disabled = true; msg.textContent = 'Préparation…';
  try {
    const n = await telechargerVersets(uid, nom, { modele: true });
    msg.textContent = messageExport(nomFichierAuteur(nom, 'versets'), `${n} verset${n > 1 ? 's' : ''}`, n);
  } catch (e) { msg.textContent = messageErreur(e); } finally { bouton.disabled = false; }
}

// ---------- Importer : aperçu ----------
async function surChangementFichier(e) {
  if (e.target.id !== 'tafsir-fichier') return;
  const fichier = e.target.files?.[0];
  const msg = document.querySelector('#tafsir-import-msg');
  if (!fichier) return;
  msg.textContent = '';
  if (fichier.size > 5e6) { msg.textContent = 'Fichier trop gros (5 Mo au plus).'; return; }
  try {
    const [texte, liste] = await Promise.all([fichier.text(), sourates()]);
    const refus = refusFichier({ fichier: fichier.name, texte, auteur: session.nom, genre: 'versets' });
    if (refus) { msg.textContent = refus; return; }
    const nb = new Map(liste.map((s) => [s.n, s.versets]));
    const lu = lireFichierTanzil(texte, (s) => nb.get(s) || 0);
    if (!lu.entrees.length) {
      msg.textContent = `Aucune ligne utilisable dans ${fichier.name}${lu.erreurs.length ? ` (${lu.erreurs.length} en erreur, par exemple ligne ${lu.erreurs[0].ligne} : ${lu.erreurs[0].raison})` : ''}.`;
      return;
    }
    msg.textContent = 'Comparaison avec tes interprétations…';
    const memeNom = await interpretationsSignees(session.nom);
    const ailleurs = signeesAilleurs(memeNom, session.nom, session.utilisateur.uid);
    if (ailleurs.length) { msg.textContent = messageAilleurs(ailleurs.length, session.nom); return; }
    const existantes = await interpretationsDe(session.utilisateur.uid);
    if (!estMesDonnees(location.hash)) return; // page quittée pendant la lecture
    plan = { nom: fichier.name, lu, plan: planImport(lu.entrees, existantes) };
    dessinerApercu(document.querySelector('#contenu'));
  } catch (err) { msg.textContent = messageErreur(err); }
}

const lienVerset = (cle) => `<a href="#/q/${encodeURIComponent(cle)}" target="_blank" rel="noopener">${cle}</a>`;

function dessinerApercu(contenu) {
  const { nom, lu, plan: p } = plan;
  const aEcrire = p.nouvelles.length + p.remplacees.length;
  const liste = (titre, items, rendu, ouvert = false) => (items.length
    ? `<details class="tafsir-details"${ouvert ? ' open' : ''}><summary>${titre} (${items.length})</summary><ul>${items.map(rendu).join('')}</ul></details>` : '');
  contenu.innerHTML = `<div class="titre"><h1>Mes données</h1><span class="resume">aperçu de l'import</span></div>
    <div class="bloc tafsir-bloc">
      <h2>Aperçu : ${echapper(nom)} <small>rien n'est encore publié</small></h2>
      <div class="chiffres">
        <span><b>${p.nouvelles.length}</b> nouvelle${p.nouvelles.length > 1 ? 's' : ''}</span>
        <span><b>${p.remplacees.length}</b> remplacée${p.remplacees.length > 1 ? 's' : ''}</span>
        <span><b>${p.identiques.length}</b> identique${p.identiques.length > 1 ? 's' : ''} (ignorée${p.identiques.length > 1 ? 's' : ''})</span>
        ${p.masquees.length ? `<span><b>${p.masquees.length}</b> masquée${p.masquees.length > 1 ? 's' : ''} (ignorée${p.masquees.length > 1 ? 's' : ''})</span>` : ''}
        ${lu.erreurs.length ? `<span class="erreur"><b>${lu.erreurs.length}</b> ligne${lu.erreurs.length > 1 ? 's' : ''} en erreur</span>` : ''}
      </div>
      ${p.remplacees.length ? '<p class="aide">Une interprétation remplacée garde son ancienne version dans son historique.</p>' : ''}
      ${liste('Lignes en erreur (ignorées)', lu.erreurs, (x) => `<li>Ligne ${x.ligne} : ${echapper(x.raison)} — <span class="discret">${echapper(x.extrait)}</span></li>`, true)}
      ${liste('Versets en double (la dernière ligne l\'emporte)', lu.doublons, (x) => `<li>${lienVerset(x.cle)} : lignes ${x.lignes.join(', ')}</li>`, true)}
      ${liste('Remplacées', p.remplacees, (x) => `<li>${lienVerset(x.cle)}<div class="tafsir-avant"><span class="discret">Avant :</span> ${echapper(abrege(uneLigne(x.avant.texte)))}</div>
        <div class="tafsir-apres"><span class="discret">Après :</span> ${echapper(abrege(x.texte))}</div></li>`, p.remplacees.length <= 20)}
      ${liste('Nouvelles', p.nouvelles, (x) => `<li>${lienVerset(x.cle)} ${echapper(abrege(x.texte))}</li>`)}
      ${liste('Identiques (ignorées)', p.identiques, (x) => `<li>${lienVerset(x.cle)}</li>`)}
      ${liste('Masquées par un modérateur (ignorées : tu ne peux pas les modifier)', p.masquees, (x) => `<li>${lienVerset(x.cle)}</li>`)}
      <p class="form-msg" id="tafsir-import-msg" role="alert"></p>
      <div class="fenetre-bas">
        <button type="button" class="btn" data-tafsir="annuler">Annuler</button>
        ${aEcrire ? `<button type="button" class="btn principal" data-tafsir="importer">Importer ${aEcrire} interprétation${aEcrire > 1 ? 's' : ''}</button>` : ''}
      </div>
      ${aEcrire ? '' : '<p class="aide">Rien à importer : toutes les lignes valides sont déjà publiées à l\'identique.</p>'}
    </div>`;
  window.scrollTo(0, 0);
}

// ---------- Importer : écriture ----------
// Créations : interprétations + annuaire des interprètes + limite de fréquence (une publication par lot), comme
// une publication depuis le verset. Remplacements : version précédente + nouveau texte, comme « Modifier ».
async function importer(bouton) {
  const { plan: p } = plan;
  const msg = document.querySelector('#tafsir-import-msg');
  const annuler = document.querySelector('[data-tafsir="annuler"]');
  bouton.disabled = true; if (annuler) annuler.disabled = true;
  const uid = session.utilisateur.uid;
  const total = p.nouvelles.length + p.remplacees.length;
  let faites = 0; let creees = 0; let remplacees = 0;
  const avancer = () => { msg.textContent = `Import en cours : ${faites} / ${total}…`; };
  avancer();
  try {
    const { db, F } = await firebase();
    for (const lot of enLots(p.nouvelles, LOT_CREATIONS)) {
      const b = F.writeBatch(db);
      for (const e of lot) {
        b.set(F.doc(db, `interpretations/${idInterpretation(e.cle, uid)}`), {
          cle: e.cle, auteurUid: uid, auteurNom: session.nom, texte: e.texte,
          creeLe: F.serverTimestamp(), modifieLe: null, nbVersions: 1, masque: null,
        });
      }
      b.set(F.doc(db, `interpretes/${uid}`), { nom: session.nom, dernier: idInterpretation(lot.at(-1).cle, uid), majLe: F.serverTimestamp() });
      await ajouterLimite(b, db, F, session);
      await avecDelai(b.commit(), DELAI_LOT);
      faites += lot.length; creees += lot.length; avancer();
    }
    for (const lot of enLots(p.remplacees, LOT_MODIFICATIONS)) {
      const b = F.writeBatch(db);
      for (const e of lot) {
        const c = e.avant;
        b.set(F.doc(db, `interpretations/${c.id}/versions/${c.nbVersions}`), { texte: c.texte, le: c.modifieLe ?? c.creeLe });
        b.update(F.doc(db, `interpretations/${c.id}`), { texte: e.texte, modifieLe: F.serverTimestamp(), nbVersions: c.nbVersions + 1 });
      }
      await avecDelai(b.commit(), DELAI_LOT);
      faites += lot.length; remplacees += lot.length; avancer();
    }
    document.dispatchEvent(new CustomEvent('interpretation-publiee', { detail: { cle: null, uid } }));
    resultat(creees, remplacees);
  } catch (e) {
    // Import partiel : ce qui est écrit le reste ; un nouvel import du même fichier ne refait que le reste.
    if (creees + remplacees) document.dispatchEvent(new CustomEvent('interpretation-publiee', { detail: { cle: null, uid } }));
    msg.textContent = `Import interrompu après ${creees + remplacees} interprétation${creees + remplacees > 1 ? 's' : ''} (${creees} nouvelles, ${remplacees} remplacées) : ${messageErreur(e)} Réimporte le même fichier pour terminer : ce qui est déjà publié sera reconnu comme identique.`;
    if (annuler) { annuler.disabled = false; annuler.textContent = 'Retour'; }
  }
}

function resultat(creees, remplacees) {
  const contenu = document.querySelector('#contenu');
  const { nom } = plan;
  plan = null;
  if (!estMesDonnees(location.hash)) return; // page quittée pendant l'import
  contenu.innerHTML = `<div class="titre"><h1>Mes données</h1><span class="resume">import terminé</span></div>
    <div class="bloc tafsir-bloc"><h2>Import terminé : ${echapper(nom)}</h2>
      <p>${creees} nouvelle${creees > 1 ? 's' : ''} interprétation${creees > 1 ? 's' : ''} publiée${creees > 1 ? 's' : ''},
        ${remplacees} remplacée${remplacees > 1 ? 's' : ''} (ancienne version dans l'historique).</p>
      <p class="aide">Elles apparaissent sous chaque verset (rangée « Interprétations Alfamous »), à ton nom.</p>
      <div class="fenetre-bas"><button type="button" class="btn principal" data-tafsir="annuler">Retour</button></div></div>`;
  window.scrollTo(0, 0);
}

function surClic(e) {
  const b = e.target.closest('[data-tafsir]');
  if (!b || !(estListe() || estMesDonnees(location.hash))) return;
  const action = b.dataset.tafsir;
  if (action === 'exporter') exporter(b);
  else if (action === 'importer' && plan) importer(b);
  else if (action === 'annuler') { plan = null; document.dispatchEvent(new Event('mes-donnees')); }
  else if (action === 'tous') { choixAuteur = 'tous'; dessiner(document.querySelector('#contenu')); }
}

// Liste : changement d'auteur ou d'ordre → liste rechargée (le reste de la page ne bouge pas).
document.addEventListener('change', (e) => {
  if (e.target.id !== 'tafsir-filtre-auteur' || !estListe()) return;
  choixAuteur = e.target.value;
  installerListe(document.querySelector('#contenu'));
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-tafsir-ordre]');
  if (!b || !estListe()) return;
  ordre = b.dataset.tafsirOrdre;
  document.querySelectorAll('[data-tafsir-ordre]').forEach((x) => x.classList.toggle('actif', x === b));
  installerListe(document.querySelector('#contenu'));
});
