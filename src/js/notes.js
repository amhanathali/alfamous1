// Mes Notes et forum (maquette validée le 23 nov. 2026 : docs/maquettes/notes-forum.html).
// Une note est privée (Mes Notes) ; « Publier » en fait un fil du forum, lisible par tous.
// Routes : #/notes, #/note/nouvelle[?type=verset&cle=112:1], #/note/<id>, #/discussions[?cle=112:1], #/discussion/<id>
// (lot J, étape 4 : « Forum » devient « Discussions » ; les anciennes adresses #/forum et #/fil/<id> y renvoient, app.js).
// Modèle et règles : docs/MODELE-DONNEES.md, firestore.rules (collection notes).
import { htmlJoindre, joindreCreation } from './projets-joindre.js';
import { firebase, avecDelai, lireDoc, lireDocs, lireDelai } from './firebase.js';
import { supprimerEnLots } from './suppression-lots.js';
import { envoyer, MESSAGE_EN_ATTENTE } from './file-attente.js';
import { avis, direDans } from './avis.js';
import { session, ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper, enrichir, dateCourte, initiale, messageErreur, TEXTE_MAX } from './commentaires-format.js';
import { compteFiltre } from './aides.js';
import { ajouterLimite } from './limite.js';
import { signatureHtml } from './profil-outils.js';
import { ampouleTitre, lienBibliotheque } from './aides-outils.js';
import { titreService } from './services.js';
import { compter, compteurHtml } from './clics.js';
import { boutonPartager } from './partage.js';
import { plages, surlignerDans, allerAuPassage, extrait, avecTerme } from './surligner.js';
import { assainisseur } from './articles-assainir.js';
import { barreRiche } from './editeur-riche.js';
import { creerPanneau, normaliserContexte, contexteDeNote, fenetreDossier } from './articles-contexte.js';
import { FAMILLES } from './articles-outils.js';
import { installerEditeurNote, htmlNote, piecesHtml, effacerFichiersNote } from './notes-riches.js';
import { ajoutEnAttente, voitLesAttentes, pastilleAttente, encadreRefus, confirmerPublication, boutonsDecision, lierDecisions } from './validation.js';
import { majMenu } from './accueil.js';
import { selecteurLangue, lierLangueParlee } from './langues-choix.js';
import { titreAuto } from './biblio-outils.js';
import { filtrerNotes, estArchivee } from './notes-archives-outils.js';
import { archiverNote } from './notes-archives.js';

const lienRequete = (q) => `#/q/${encodeURIComponent(q)}`;
const NOTE_MAX = 20000;
const TITRE_MAX = 140;
let filtreForum = 'tous';
let filtreTexteForum = ''; // gardé pendant la visite ; passé au fil ouvert (?q=) pour y être surligné
let forumAffiche = null; // fils de la dernière liste du forum affichée
const reponsesForum = new Map(); // id du fil → { nb, reps } : réponses lues pour le filtre (gardées pendant la visite)
let filtreNotes = 'toutes';
let filtreTexteNotes = ''; // filtre texte de Notes, gardé pendant la visite (retour à la liste depuis une note)
let filCourant = null; // { note, reponses } du fil affiché
let assainirNotes = null; // assainisseur du HTML des notes riches (chargé à l'ouverture d'un fil)

// ---------- Outils ----------
// cliquable = false dans les listes : chaque ligne est déjà un lien (pas de lien dans un lien).
function puceLien(l, cliquable = true) {
  if (!l) return '<span class="lien-cible">libre</span>';
  const balise = (href, html) => (cliquable && href ? `<a class="lien-cible" href="${href}">${html}</a>` : `<span class="lien-cible">${html}</span>`);
  if (l.type === 'verset') return balise(lienRequete(l.cle), `verset ${echapper(l.cle)}`);
  if (l.type === 'racine') return balise(lienRequete(`r:${l.cle}`), `racine <span class="ar" lang="ar">${echapper(l.cle)}</span>`);
  if (l.type === 'article') return balise(`#/article/${encodeURIComponent(l.cle)}`, 'article');
  return balise(`#/lexique/${encodeURIComponent(l.cle)}`, `lexique <span class="ar" lang="ar">${echapper(l.cle)}</span>`);
}
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const titreAffiche = (n) => (n.masque ? 'Discussion masquée par un modérateur' : n.titre || 'Sans titre');
const erreurHtml = (e) => `<p class="message erreur">${echapper(messageErreur(e))}</p>`;

// Nombre de messages non lus de Contact (src/js/contact.js), affiché sur l'onglet.
let nbContact = 0;
export function pastilleContact(n) {
  if (n === nbContact) return;
  nbContact = n;
  menuNotes();
}

// Menu (lot J, 14 déc. 2026) : le tiroir ☰ et le fil d'Ariane viennent de la liste unique des services (services.js,
// accueil.js). Les anciens bandeaux de sous-pages (#sous-menu, #sous-menu-2) sont supprimés (étape 3). Il ne reste ici
// que l'état du bouton 👤 de l'en-tête (compte.js) : actif sur Mon compte, son profil (Qui suis-je) et Membres.
// (Notifications : c'est la cloche qui s'allume, notifications.js.)
export function menuNotes() {
  const h = location.hash;
  majMenu(nbContact);
  const profil = `#/profil/${encodeURIComponent(session.utilisateur?.uid ?? '')}`;
  const moi = !!session.utilisateur && (/^#\/moi$/.test(h) || h.split('?')[0] === profil || /^#\/membres/.test(h));
  document.querySelector('#compte .compte-moi')?.classList.toggle('actif', moi);
}

// ---------- Routage ----------
export async function routeNotes(contenu) {
  const h = location.hash;
  const [chemin, qs] = h.split('?');
  const params = new URLSearchParams(qs || '');
  menuNotes();
  if (chemin === '#/notes') { document.title = 'Notes — Alfamous'; await vueMesNotes(contenu); return true; }
  if (chemin === '#/discussions') { document.title = 'Discussions — Alfamous'; await vueForum(contenu, params.get('cle')); return true; }
  let m = chemin.match(/^#\/note\/(.+)$/);
  if (m) { document.title = 'Note — Alfamous'; await vueEditeur(contenu, decodeURIComponent(m[1]), params); return true; }
  m = chemin.match(/^#\/discussion\/(.+)$/);
  if (m) { document.title = 'Discussion — Alfamous'; await vueFil(contenu, decodeURIComponent(m[1]), params.get('q') || ''); return true; }
  return false;
}

// ---------- Mes Notes ----------
async function vueMesNotes(contenu) {
  if (!session.utilisateur) {
    contenu.innerHTML = `<p class="message">Connecte-toi pour utiliser Notes : tes notes privées, que tu peux publier dans les Discussions.<br>
      <button class="btn principal" data-compte="connexion">Se connecter</button>
      <button class="btn" data-compte="inscription">Créer un compte</button></p>`;
    return;
  }
  if (session.niveau < 1) {
    contenu.innerHTML = `<p class="message">Vérifie ton courriel pour utiliser Notes.
      <button type="button" class="lien-bouton" data-compte="verifier">Que faire ?</button></p>`;
    return;
  }
  contenu.innerHTML = '<p class="message">Chargement…</p>';
  try {
    const { db, F } = await firebase();
    const q = F.query(F.collection(db, 'notes'), F.where('auteurUid', '==', session.utilisateur.uid), F.orderBy('modifieLe', 'desc'));
    const snapNotes = await lireDocs(q); // sans réseau : la copie de l'appareil (robustesse, 7 déc. 2026)
    const notes = snapNotes.docs.map((d) => ({ id: d.id, ...d.data(), enAttente: d.metadata.hasPendingWrites }));
    // Filtre texte : titre, texte et cible (verset, racine…) ; sans majuscules ni accents ni voyelles (surligner.js).
    const trouve = (n, t) => !t || plages(`${n.titre || ''} ${n.texte} ${n.lien?.cle || ''}`, t).length > 0;
    // Seule la liste est redessinée pendant la frappe : le champ garde le focus (et le clavier arabe reste ouvert).
    const dessinerListe = () => {
      const t = filtreTexteNotes.trim();
      const { liste, total, dansArchives } = filtrerNotes(notes, filtreNotes, (n) => trouve(n, t), !!t);
      contenu.querySelector('.titre .resume').textContent = `${pluriel(notes.filter((n) => !estArchivee(n)).length, 'note')} · privées tant qu'elles ne sont pas publiées`;
      compteFiltre(contenu.querySelector('.filtre-notes'), liste.length, total);
      const vide = t ? 'Aucune note ne correspond.' : filtreNotes === 'archivees' ? 'Aucune note archivée.' : total ? 'Aucune note ici.' : notes.length ? 'Aucune note en cours : tes notes sont sous « Archivées ».' : 'Aucune note pour l\'instant.';
      const zone = contenu.querySelector('.liste-fils');
      zone.innerHTML = liste.map((n) => {
        // Extrait : début du texte, ou passage trouvé quand le terme n'est pas dans le titre.
        const ext = t && !plages(n.titre || '', t).length ? extrait(n.texte, 160, t) : `${n.texte.slice(0, 90)}${n.texte.length > 90 ? '…' : ''}`;
        return `<div class="note-rang"><a class="fil-ligne ligne" href="#/note/${n.id}">
            <div><div class="fil-titre ligne-titre">${echapper(n.masque ? 'Discussion masquée par un modérateur' : n.titre || 'Sans titre')}</div>
              <div class="fil-meta ligne-etat"><span class="etat ${n.publie ? 'publie' : 'prive'}">${n.publie ? 'publiée' : 'privée'}</span>${n.enAttente ? '<span class="en-attente">⏳ en attente d’envoi</span>' : ''}${puceLien(n.lien, false)}
                <span class="extrait" dir="auto">${echapper(ext)}</span></div></div>
            <div class="fil-droite ligne-etat">modifiée le<b>${dateCourte(n.modifieLe)}</b>${n.publie ? pluriel(n.nbReponses, 'réponse') : ''}</div></a>
            <button type="button" class="btn" data-archiver="${n.id}">${estArchivee(n) ? 'Désarchiver' : 'Archiver'}</button></div>`;
      }).join('') || `<p class="vide">${vide}</p>`;
      if (dansArchives) zone.insertAdjacentHTML('beforeend', `<button type="button" class="ligne lien-bouton note-dans-archives">${dansArchives} dans les archives</button>`);
      zone.querySelectorAll('.fil-titre, .fil-meta').forEach((el) => surlignerDans(el, t));
    };
    const dessiner = () => {
      contenu.innerHTML = `<div class="titre"><h1>${titreService('#/notes')}</h1>${ampouleTitre('Mes notes', 'Une note est <b>privée</b> tant que tu ne la publies pas. Publiée, elle devient une <b>discussion</b>, lisible par tous (Discussions). « Archiver » range une note finie sous « Archivées » : rien n\'est effacé.')}<span class="resume"></span></div>
        <p class="aide">Pour ajouter un fichier, un lien, un audio, une vidéo ou une photo : <a href="#/biblio/proposer">Nouvelle ressource</a>. Toutes les ressources : <a href="#/biblio">La bibliothèque</a>.</p>
        <div class="barre-outils">
          <div class="filtres">${[['toutes', 'Les miennes'], ['privees', 'Privées'], ['publiees', 'Publiées'], ['archivees', 'Archivées']].map(([k, l]) => `<button data-filtre-notes="${k}" class="${filtreNotes === k ? 'actif' : ''}">${l}</button>`).join('')}<a class="lien-filtre" href="#/discussions">Toutes les discussions</a></div>
          <span class="gauche"><a class="btn principal" href="#/note/nouvelle">+ Nouvelle note</a>${window.SpeechRecognition || window.webkitSpeechRecognition ? ` <a class="btn" href="#/note/nouvelle?dicter=1">${ICONE_MICRO} Dicter</a>` : ''}</span>
        </div>
        <div class="barre-outils"><input class="art-recherche filtre-notes" type="search" dir="auto" autocomplete="off" spellcheck="false"
          data-aide="filtre-notes" placeholder="Filtrer mes notes…" value="${echapper(filtreTexteNotes)}" aria-label="Filtrer mes notes"></div>
        ${snapNotes.horsLigne ? '<p class="aide hors-ligne-copie">Hors connexion : notes gardées sur cet appareil ; ce que tu écris sera envoyé au retour du réseau.</p>' : ''}
        <div class="liste-fils"></div>`;
      contenu.querySelectorAll('[data-filtre-notes]').forEach((b) => b.addEventListener('click', () => { filtreNotes = b.dataset.filtreNotes; dessiner(); }));
      contenu.querySelector('.filtre-notes').addEventListener('input', (e) => { filtreTexteNotes = e.target.value; dessinerListe(); });
      contenu.querySelector('.liste-fils').addEventListener('click', (e) => {
        if (e.target.closest('.note-dans-archives')) { filtreNotes = 'archivees'; dessiner(); return; }
        const b = e.target.closest('[data-archiver]');
        if (!b) return;
        const note = notes.find((n) => n.id === b.dataset.archiver);
        // La page a pu changer avant « Annuler » : on ne redessine que la liste encore affichée.
        archiverNote(note, !estArchivee(note), () => { if (contenu.querySelector('.filtre-notes')) dessinerListe(); });
      });
      dessinerListe();
    };
    dessiner();
  } catch (e) { contenu.innerHTML = erreurHtml(e); }
}

// ---------- Éditeur de note ----------
// Copie de secours sur l'appareil (comme les articles) : proposée à l'ouverture si elle est plus récente que la note.
const ICONE_MICRO = '<svg class="icone-micro" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6"/></svg>';
const cleCopie = (id) => `alfamous-note-${session.utilisateur?.uid}-${id || 'nouvelle'}`;
const lireCopie = (id) => { try { return JSON.parse(localStorage.getItem(cleCopie(id)) || 'null'); } catch { return null; } };
const ecrireCopie = (id, d) => { try { localStorage.setItem(cleCopie(id), JSON.stringify({ ...d, t: Date.now() })); } catch { /* plein */ } };
const effacerCopie = (id) => { try { localStorage.removeItem(cleCopie(id)); } catch { /* rien */ } };

async function vueEditeur(contenu, id, params) {
  if (!session.utilisateur || session.niveau < 1) { contenu.innerHTML = '<p class="message">Réservé aux membres connectés.</p>'; return; }
  let n;
  if (id === 'nouvelle') {
    const type = params.get('type');
    n = { id: null, titre: titreAuto(params.get('dicter') === '1' ? 'Audio' : 'Note'), texte: '', lien: type ? { type, cle: params.get('cle') || '' } : null, publie: false, nbReponsesAutrui: 0 };
  } else {
    try {
      const { db, F } = await firebase();
      const snap = await lireDoc(F.doc(db, `notes/${id}`));
      if (!snap.exists()) { contenu.innerHTML = '<p class="message">Note introuvable. <a href="#/notes">Mes Notes</a></p>'; return; }
      n = { id, ...snap.data() };
      if (n.auteurUid !== session.utilisateur.uid) { location.hash = `#/discussion/${id}`; return; }
      if (n.masque) { contenu.innerHTML = '<p class="message">Cette discussion a été masquée par un modérateur : il ne peut plus être modifié.</p>'; return; }
    } catch (e) { contenu.innerHTML = erreurHtml(e); return; }
  }
  // Contexte (privé, même si la note est publiée). Illisible (réseau) : panneau caché, rien n'est écrasé.
  let contexte = normaliserContexte();
  let contexteChange = false;
  let contexteLisible = true;
  if (n.id) {
    try {
      const { db, F } = await firebase();
      const c = await lireDoc(F.doc(db, `notes/${n.id}/atelier/contexte`));
      if (c.exists()) contexte = normaliserContexte(c.data().contexte);
    } catch { contexteLisible = false; }
  }
  const copie = lireCopie(n.id);
  const proposerCopie = copie && (copie.texte || copie.titre) && copie.t > (n.modifieLe?.toMillis?.() || 0) + 1000 && (copie.html !== (n.html ?? '') || copie.titre !== n.titre);
  const l = n.lien || { type: 'aucun', cle: '' };
  const peutDepublier = n.publie && !n.nbReponsesAutrui;
  // Identifiant choisi dès l'ouverture : les images et pièces jointes sont rangées sous notes/{uid}/{id} avant le
  // premier enregistrement (notes riches, 8 déc. 2026).
  const { db: db0, F: F0 } = await firebase();
  const idNote = n.id || F0.doc(F0.collection(db0, 'notes')).id;
  const cheminFichiers = `notes/${n.auteurUid || session.utilisateur.uid}/${idNote}`;
  contenu.innerHTML = `
    <div class="titre"><h1>${n.id ? (n.publie ? 'Ma discussion' : 'Ma note') : 'Nouvelle note'}</h1>${ampouleTitre('Écrire une note', 'Écris, <b>dicte</b> (🎤, la voix devient du texte) ou colle : texte mis en forme, images, tableaux, fichiers. Une note est <b>privée</b> tant que tu ne la publies pas ; publiée, elle devient une <b>discussion</b>, lisible par tous. Coche « En relation avec l\'analyse coranique » pour la lier à un verset, une racine ou une entrée du lexique.')}</div>
    <p class="aide">Pour ajouter un fichier, un lien, un audio, une vidéo ou une photo : <a href="#/biblio/proposer">Nouvelle ressource</a>. Toutes les ressources : <a href="#/biblio">La bibliothèque</a>.</p>
    ${proposerCopie ? `<div class="bandeau-local">Une copie plus récente (${new Date(copie.t).toLocaleString('fr-CA')}) de ${n.id ? 'cette note' : 'ta nouvelle note'} est gardée sur cet appareil. <button class="btn" type="button" data-copie="reprendre">La reprendre</button> <button class="lien-bouton" type="button" data-copie="ignorer">L'ignorer</button></div>` : ''}
    <div class="atelier">
    <form class="editeur" id="editeur">
      <div class="fil-meta"><span class="etat ${n.publie ? 'publie' : 'prive'}">${n.publie ? 'publiée dans les Discussions' : 'privée'}</span>
        <span data-archivee></span>${n.id ? `<span>créée le ${dateCourte(n.creeLe)}</span>` : ''}${n.publie ? `<a href="#/discussion/${n.id}">voir la discussion</a>` : ''}${pastilleAttente(n.publie && n.attente)}</div>
      ${!n.publie ? encadreRefus(n.refus) : ''}
      <label>Titre ${n.publie ? '(obligatoire pour une discussion)' : ''}
        <input type="text" name="titre" maxlength="${TITRE_MAX}" value="${echapper(n.titre)}" placeholder="Ex. : Le mot « aḥad » dans 112:1"></label>
      <label class="case-coran"><input type="checkbox" name="coran"${l.type !== 'aucun' ? ' checked' : ''}> En relation avec l'analyse coranique</label>
      <div data-coran${l.type !== 'aucun' ? '' : ' hidden'}>
        <label>${l.type === 'article' ? 'Article lié' : 'Verset, racine ou entrée du lexique'} <small>(le type est reconnu seul)</small>
          <input type="text" name="cle" value="${echapper(l.cle)}" placeholder="112:1 · أحد · expression du lexique" dir="auto"${l.type === 'article' ? ' readonly' : ''}></label>
        <input type="hidden" name="type" value="${l.type === 'article' ? 'article' : ''}">
      </div>
      <label id="note-texte-titre">Texte <small>(colle tout : texte mis en forme, images, tableaux, fichiers)</small></label>
      <div class="dictee-note" data-dictee-note hidden>
        <button type="button" class="btn principal dictee-gros" data-dictee="bouton"><svg class="icone-micro" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6"/></svg> <span data-dictee="libelle">Dicter</span></button>
        ${selecteurLangue({ titre: 'Langue parlée', attrs: 'data-dictee="langue"' })}
        <span class="dictee-etat" data-dictee="etat" aria-live="polite">Parle : le texte s'écrit dans la note.</span>
      </div>
      ${barreRiche('note')}
      <div class="zone-ed zone-note corps-art" contenteditable="true" spellcheck="true" role="textbox" aria-multiline="true"
        aria-labelledby="note-texte-titre" data-aide="note" data-placeholder="Ta note…"></div>
      <div class="pieces-note"></div>
      <input type="file" name="note-image" accept="image/*" multiple hidden>
      <input type="file" name="note-joindre" multiple hidden>
      <div class="editeur-bas">
        <div class="gauche">
          ${n.id ? '<button type="button" class="btn" data-note="archiver"></button>' : ''}
          ${!n.publie && n.id ? '<button type="button" class="btn" data-note="supprimer">Supprimer</button>' : ''}
          ${n.publie ? `<button type="button" class="btn" data-note="depublier" ${peutDepublier ? '' : 'disabled data-desactive title="Impossible : la discussion a des réponses d\'autres membres"'}>Dépublier</button>` : ''}
        </div>
        <div class="gauche">
          <button type="button" class="btn" data-note="dossier" title="Claude, GPT, Gemini, etc. : note et contexte en texte structuré, versets copiés des données">Préparer pour mon IA</button>
          <button type="button" class="btn" data-note="article" title="Crée un brouillon d'article avec le texte et le contexte ; la note reste">Transformer en article</button>
          ${n.id ? htmlJoindre('note', n.id, n.titre, !n.publie) : ''}
        </div>
        <div class="droite">
          <button type="submit" class="btn" data-note="enregistrer">Enregistrer</button>
          ${!n.publie ? '<button type="button" class="btn principal" data-note="publier">Publier dans les Discussions</button>' : ''}
        </div>
      </div>
      <p class="aide-pub">${n.publie
        ? (peutDepublier ? 'Dépublier : la discussion redevient une note privée (possible tant qu\'aucun autre membre n\'y a répondu). Chaque modification est gardée dans l\'historique. Archiver ne la range que chez toi : les autres la voient toujours.'
          : 'Cette discussion a des réponses d\'autres membres : tu peux la modifier (historique conservé), pas la dépublier ni la supprimer. Archiver ne la range que chez toi.')
        : `Publier : la note devient une discussion, lisible par tous et signé « ${echapper(session.nom)} ».`}</p>
      <p class="form-msg" role="alert"></p>
    </form>
    <aside class="contexte" aria-label="Contexte"></aside>
    </div>`;

  const form = contenu.querySelector('#editeur');
  const msg = form.querySelector('.form-msg');
  const dire = (texte, erreur = false) => { msg.style.color = erreur ? '' : 'var(--discret)'; msg.textContent = texte; };
  // Archivée ou non : seuls la puce et le bouton changent, la saisie en cours reste.
  const montrerArchive = () => {
    const b = form.querySelector('[data-note="archiver"]');
    if (b) b.textContent = estArchivee(n) ? 'Désarchiver' : 'Archiver';
    form.querySelector('[data-archivee]').innerHTML = estArchivee(n) ? `<span class="etat prive">archivée${n.publie ? ' chez toi, visible des autres' : ''}</span>` : '';
  };
  montrerArchive();
  // Boutons inactifs tant que l'éditeur riche n'est pas prêt (sinon un clic rapide enregistrerait une note vide).
  const boutons = [...form.querySelectorAll('[data-note]')];
  boutons.forEach((b) => { b.disabled = true; });
  let editeur;
  try { editeur = await installerEditeurNote(form, { n, chemin: cheminFichiers, dire }); } catch (e) { msg.textContent = messageErreur(e); return; }
  if (!form.isConnected) return;
  boutons.forEach((b) => { if (!b.hasAttribute('data-desactive')) b.disabled = false; });
  form.dataset.pret = '1';
  // Dictée : la voix devient du texte dans la note (reconnaissance vocale du navigateur, gratuite ; rien n'est gardé)
  import('./dictee.js').then(async (m) => {
    const zoneDictee = form.querySelector('[data-dictee-note]');
    if (!zoneDictee || !m.dicteePossible()) return;
    zoneDictee.hidden = false;
    const bouton = zoneDictee.querySelector('[data-dictee="bouton"]');
    const choixLangue = zoneDictee.querySelector('[data-dictee="langue"]');
    const etat = zoneDictee.querySelector('[data-dictee="etat"]');
    const libelle = zoneDictee.querySelector('[data-dictee="libelle"]');
    const texteAide = etat.textContent;
    const parle = lierLangueParlee(choixLangue); // le même choix que les enregistreurs : retenu sur l'appareil
    let dictee = null;
    const arreter = () => { dictee?.arreter(); };
    const demarrer = () => {
      dictee = m.dicterParMorceaux(parle.lire, {
        final: (t) => { if (t) { editeur.inserer(`${echapper(t)} `); garderCopie(); } },
        provisoire: (t) => { etat.textContent = t ? `… ${t}` : 'Je t’écoute…'; },
        fin: () => { dictee = null; libelle.textContent = 'Dicter'; bouton.classList.remove('ecoute'); etat.textContent = texteAide; },
        erreur: (txt) => { if (txt) etat.textContent = txt; },
      });
      if (dictee) { libelle.textContent = 'Arrêter'; bouton.classList.add('ecoute'); etat.textContent = 'Je t’écoute…'; } else etat.textContent = 'La dictée n\'existe pas dans cette langue.';
    };
    bouton.addEventListener('click', () => { if (dictee) arreter(); else demarrer(); });
    // Quitter la page coupe la dictée
    window.addEventListener('hashchange', arreter, { once: true });
    if (params.get('dicter') === '1' && !n.id) demarrer(); // « 🎤 Dicter » de la liste : on commence tout de suite
  }).catch(() => { /* sans dictée : on écrit */ });
  // Copie de secours : à chaque frappe (avec un délai), effacée à l'enregistrement.
  let minuterie = null;
  const garderCopie = () => {
    clearTimeout(minuterie);
    minuterie = setTimeout(() => { if (form.isConnected) ecrireCopie(n.id, { titre: form.titre.value.trim(), ...editeur.lire(), contexte }); }, 1500);
  };
  const oublierCopie = () => { clearTimeout(minuterie); effacerCopie(n.id); };
  form.addEventListener('input', garderCopie);
  // Panneau Contexte, réglage Note (articles-contexte.js).
  const aside = contenu.querySelector('aside.contexte');
  let panneau = null;
  if (contexteLisible) {
    panneau = creerPanneau({
      panneau: aside, note: true, ctx: () => contexte, article: () => null, msg, inserer: editeur.inserer,
      blocVerset: async (ref) => (await import('./articles.js')).blocVerset(ref),
      sauver: () => { contexteChange = true; garderCopie(); },
    });
  } else aside.innerHTML = '<h2>Contexte</h2><p class="aide ctx-suite">Illisible pour l\'instant (réseau ?) : recharge la page une fois connecté.</p>';
  // Contexte enregistré dans le même lot que la note (jamais dans le document public).
  const ajouterContexte = (lot, db, F, id) => { if (contexteChange) lot.set(F.doc(db, `notes/${id}/atelier/contexte`), { contexte, majLe: F.serverTimestamp() }); };
  contenu.querySelector('[data-copie="reprendre"]')?.addEventListener('click', (e) => {
    form.titre.value = copie.titre || '';
    editeur.poser(copie.html || '');
    if (copie.contexte && panneau) { contexte = normaliserContexte(copie.contexte); contexteChange = true; panneau.dessiner(); }
    e.target.closest('.bandeau-local').remove();
  });
  contenu.querySelector('[data-copie="ignorer"]')?.addEventListener('click', (e) => { effacerCopie(n.id); e.target.closest('.bandeau-local').remove(); });
  form.coran.addEventListener('change', () => { form.querySelector('[data-coran]').hidden = !form.coran.checked; if (form.coran.checked) form.cle.focus(); });
  const lire = () => {
    const cle = form.cle.value.trim();
    // Un seul champ : le type se reconnaît à la saisie (113:1 → verset ; un mot arabe de 2 à 4 lettres → racine ; le reste → lexique)
    const type = !form.coran.checked ? 'aucun' : form.type.value === 'article' ? 'article'
      : /^\d/.test(cle) ? 'verset'
        : /^[ء-ي]{2,4}$/.test(cle.replace(/[\u064B-\u065F\u0670\u0640\s]/g, '')) && !/\s/.test(cle.trim()) ? 'racine' : 'lexique';
    const riche = editeur.lire();
    // Note faite seulement d'une image ou d'une pièce : un mot pour les listes et les filtres (texte requis par les règles).
    const texte = riche.texte || (/<img\b/i.test(riche.html) ? '[image]' : riche.pieces.length ? '[pièce jointe]' : '');
    return { titre: form.titre.value.trim(), texte, html: riche.html, pieces: riche.pieces, lien: type === 'aucun' ? null : { type, cle } };
  };
  const verifier = (d, publier) => {
    if (editeur.contientEnvoi()) return 'Envoi d\'une image ou d\'un fichier en cours : attends la fin, puis enregistre.';
    if (!d.texte) return 'Le texte est vide.';
    if (d.texte.length > NOTE_MAX) return `Texte trop long : ${d.texte.length.toLocaleString('fr-CA')} caractères (${NOTE_MAX.toLocaleString('fr-CA')} au plus).`;
    if (d.html.length > 300000) return 'Mise en forme trop lourde : retire une partie du texte collé.';
    if (publier && !d.titre) return 'Un titre est nécessaire pour publier dans les Discussions.';
    if (d.lien?.type === 'verset' && !/^\d{1,3}:\d{1,3}$/.test(d.lien.cle)) return 'Verset attendu sous la forme 112:1.';
    if (d.lien && !d.lien.cle) return 'Indique le verset, la racine ou l\'entrée du lexique, ou décoche « En relation avec l\'analyse coranique ».';
    return '';
  };

  // Trace dans la file d'attente hors connexion (file-attente.js) : libellé, page, document et texte à vérifier.
  const quoi = (id, d, quoiFait) => ({ genre: 'note', libelle: `${quoiFait} : ${d.titre || d.texte.slice(0, 40)}`, lien: `#/note/${id}`, chemin: `notes/${id}`, texte: d.texte });
  async function agir(action) {
    msg.style.color = ''; msg.textContent = '';
    const d = lire();
    if (action === 'dossier') {
      // Images : leurs adresses privées ne partent pas dans le dossier.
      fenetreDossier({ note: true, titre: d.titre, corps: d.html.replace(/<img\b[^>]*>/gi, '[image]'), contexte: contexteDeNote(contexte, d.lien), libelles: [] }, null);
      return;
    }
    if (action === 'article') { transformer(d); return; }
    if (action === 'archiver') { archiverNote(n, !estArchivee(n), () => { if (form.isConnected) montrerArchive(); }); return; }
    const { db, F } = await firebase();
    const ts = F.serverTimestamp();
    try {
      if (action === 'enregistrer' || action === 'publier') {
        const publier = action === 'publier' || n.publie;
        const err = verifier(d, publier);
        if (err) { msg.textContent = err; return; }
        // Fil d'un membre : en attente de validation (validation.js) ; la fenêtre dit qui le lira et quand.
        if (action === 'publier' && !n.publie && !(await confirmerPublication({ quoi: 'ta discussion', titre: d.titre }))) return;
        if (!n.id) {
          const ref = F.doc(db, `notes/${idNote}`);
          const lot = F.writeBatch(db);
          lot.set(ref, {
            auteurUid: session.utilisateur.uid, auteurNom: session.nom, ...d, publie: publier,
            creeLe: ts, modifieLe: ts, activiteLe: ts, publieLe: publier ? ts : null,
            nbReponses: 0, nbReponsesAutrui: 0, nbVersions: 1, masque: null, ...(publier ? { attente: ajoutEnAttente() } : {}),
          });
          ajouterContexte(lot, db, F, ref.id);
          await ajouterLimite(lot, db, F, session);
          const r = await envoyer(lot, quoi(ref.id, d, publier ? 'Publication dans les Discussions' : 'Nouvelle note'));
          oublierCopie();
          if (!r.enAttente) await editeur.apresEnregistrement(d);
          location.hash = publier ? `#/discussion/${ref.id}` : `#/note/${ref.id}`;
          if (r.enAttente) avis(MESSAGE_EN_ATTENTE);
          const projet = params.get('joindre'); // créée depuis « Aller vers » dans un projet
          if (projet) joindreCreation(projet, { g: 'note', r: ref.id, n: d.titre || 'Sans titre', prive: !publier });
          return;
        }
        if (!n.publie && action === 'publier') {
          const lot = F.writeBatch(db);
          lot.update(F.doc(db, `notes/${n.id}`), { ...d, publie: true, publieLe: ts, activiteLe: ts, modifieLe: ts, attente: ajoutEnAttente(), ...(n.refus ? { refus: null } : {}) });
          ajouterContexte(lot, db, F, n.id);
          const r = await envoyer(lot, quoi(n.id, d, 'Publication dans les Discussions'));
          oublierCopie();
          if (!r.enAttente) await editeur.apresEnregistrement(d);
          location.hash = `#/discussion/${n.id}`;
          if (r.enAttente) avis(MESSAGE_EN_ATTENTE);
          return;
        }
        let enAttente = false;
        if (!n.publie) {
          const lot = F.writeBatch(db);
          lot.update(F.doc(db, `notes/${n.id}`), { ...d, modifieLe: ts });
          ajouterContexte(lot, db, F, n.id);
          enAttente = (await envoyer(lot, quoi(n.id, d, 'Note modifiée'))).enAttente;
          if (!enAttente) await editeur.apresEnregistrement(d);
        } else {
          if (d.titre === n.titre && d.texte === n.texte && d.html === (n.html ?? '') && JSON.stringify(d.pieces) === JSON.stringify(n.pieces ?? [])
            && JSON.stringify(d.lien) === JSON.stringify(n.lien)) {
            if (!contexteChange) { msg.textContent = 'Aucun changement.'; return; }
            // Seul le contexte (privé) a changé : pas de nouvelle version du fil.
            const seul = F.writeBatch(db);
            ajouterContexte(seul, db, F, n.id);
            const r = await envoyer(seul, quoi(n.id, d, 'Contexte de la note'));
            contexteChange = false;
            oublierCopie();
            dire(r.enAttente ? MESSAGE_EN_ATTENTE : 'Contexte enregistré.');
            return;
          }
          const lot = F.writeBatch(db);
          lot.set(F.doc(db, `notes/${n.id}/versions/${n.nbVersions}`), {
            titre: n.titre, texte: n.texte, lien: n.lien, le: n.modifieLe,
            ...(n.html !== undefined ? { html: n.html } : {}), ...(n.pieces !== undefined ? { pieces: n.pieces } : {}),
          });
          lot.update(F.doc(db, `notes/${n.id}`), { ...d, modifieLe: ts, nbVersions: n.nbVersions + 1 });
          ajouterContexte(lot, db, F, n.id);
          enAttente = (await envoyer(lot, quoi(n.id, d, 'Discussion modifiée'))).enAttente;
          if (!enAttente) await editeur.apresEnregistrement(d);
          if (!enAttente) compter(`fil:${n.id}`, { force: true }); // fil modifié : +1 (journal des clics)
        }
        oublierCopie();
        await vueEditeur(contenu, n.id, params);
        const m2 = contenu.querySelector('.form-msg'); m2.style.color = 'var(--discret)'; m2.textContent = enAttente ? MESSAGE_EN_ATTENTE : 'Enregistré.';
        return;
      }
      if (action === 'depublier') {
        const lot = F.writeBatch(db);
        lot.update(F.doc(db, `notes/${n.id}`), { publie: false, publieLe: null });
        await envoyer(lot, { ...quoi(n.id, d, 'Dépublication'), texte: null });
        await vueEditeur(contenu, n.id, params);
        const m2 = contenu.querySelector('.form-msg'); m2.style.color = 'var(--discret)'; m2.textContent = 'La discussion est redevenue une note privée.';
        return;
      }
      if (action === 'supprimer') {
        ouvrirFenetre(`<h2>Supprimer cette note ?</h2><p>La note privée est effacée définitivement.</p>
          <p class="form-msg" role="alert"></p>
          <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button>
          <button type="button" class="btn danger-plein" data-note-confirmer="${n.id}">Supprimer</button></div>`);
      }
    } catch (e) { msg.textContent = messageErreur(e); }
  }
  // « Transformer en article » (tout membre vérifié depuis le 13 déc. 2026) : brouillon d'article, la note reste intacte.
  function transformer(d) {
    if (editeur.contientEnvoi()) { msg.textContent = 'Envoi d\'une image ou d\'un fichier en cours : attends la fin.'; return; }
    if (!n.id) { msg.textContent = 'Enregistre d\'abord la note.'; return; }
    if (!d.texte) { msg.textContent = 'Le texte est vide.'; return; }
    ouvrirFenetre(`<h2>Transformer en article</h2>
      <p>Un brouillon d'article est créé avec le texte, les images et le contexte de la note. La note ne change pas ; le brouillon la garde dans ses « Notes liées ».</p>
      <p class="aide"><b>Attention :</b> un brouillon d'article peut être lu par les autres rédacteurs (modérateurs, admin), contexte compris. Ta note, elle, reste ${n.publie ? 'publiée dans les Discussions' : 'privée'}.</p>
      <label>Famille <select name="famille">${Object.entries(FAMILLES).map(([k, t]) => `<option value="${k}">${echapper(t)}</option>`).join('')}</select></label>
      <p class="form-msg" role="alert"></p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn principal" data-article-ok>Créer le brouillon</button></div>`);
    const fen = document.querySelector('#fenetre');
    const ok = fen.querySelector('[data-article-ok]');
    ok.addEventListener('click', async () => {
      ok.disabled = true;
      const m = fen.querySelector('.form-msg');
      m.style.color = 'var(--discret)'; m.textContent = 'Création du brouillon…';
      try {
        const { brouillonDepuisNote } = await import('./articles.js');
        const r = await brouillonDepuisNote({ id: n.id, titre: d.titre, html: d.html, pieces: d.pieces, contexte: contexteDeNote(contexte, d.lien), famille: fen.querySelector('[name="famille"]').value });
        fermerFenetre();
        avis(`Brouillon d'article créé.${r.manques.length ? ` Non recopié : ${r.manques.join(', ')}.` : ''}`);
        location.hash = `#/article/${r.id}/modifier`;
      } catch (e) { m.style.color = ''; m.textContent = messageErreur(e); ok.disabled = false; }
    });
  }
  form.addEventListener('submit', (e) => { e.preventDefault(); agir('enregistrer'); });
  form.querySelectorAll('[data-note]').forEach((b) => {
    if (b.type !== 'submit') b.addEventListener('click', () => agir(b.dataset.note));
  });
}

// Suppression d'une note et de tout ce qu'elle contient (réponses et historiques).
export async function supprimerNote(id) {
  const { db, F } = await firebase();
  const auteurUid = (await F.getDoc(F.doc(db, `notes/${id}`)).catch(() => null))?.data()?.auteurUid;
  const rattaches = [];
  const reponses = await F.getDocs(F.collection(db, `notes/${id}/reponses`));
  for (const r of reponses.docs) {
    for (const sous of ['versions', 'prive', 'signalements']) {
      (await F.getDocs(F.collection(db, `notes/${id}/reponses/${r.id}/${sous}`)).catch(() => ({ docs: [] }))).docs.forEach((d) => rattaches.push(d.ref));
    }
    rattaches.push(r.ref);
  }
  for (const sous of ['versions', 'prive', 'signalements']) {
    (await F.getDocs(F.collection(db, `notes/${id}/${sous}`)).catch(() => ({ docs: [] }))).docs.forEach((d) => rattaches.push(d.ref));
  }
  rattaches.push(F.doc(db, `notes/${id}/atelier/contexte`)); // panneau Contexte (privé)
  await supprimerEnLots(db, F, rattaches, [F.doc(db, `notes/${id}`)], avecDelai);
  effacerCopie(id);
  if (auteurUid) await effacerFichiersNote(`notes/${auteurUid}/${id}`); // images et pièces jointes (notes riches)
}

// ---------- Forum ----------
async function vueForum(contenu, cle) {
  contenu.innerHTML = '<p class="message">Chargement des discussions…</p>';
  try {
    const { db, F } = await firebase();
    // Visiteur : les fils acceptés seulement (règles : attente == false) ; membre connecté : tous, en attente compris.
    const q = F.query(F.collection(db, 'notes'), F.where('publie', '==', true), ...(voitLesAttentes() ? [] : [F.where('attente', '==', false)]),
      F.orderBy('activiteLe', 'desc'), F.limit(200));
    const fils = (await lireDocs(q)).docs.map((d) => ({ id: d.id, ...d.data() }));
    forumAffiche = fils;
    // Réponses des fils (pour le filtre) : lues fil par fil au premier terme tapé, puis gardées pendant la visite
    // (relues si le nombre de réponses a changé). Une requête « groupe de collections » n'est pas possible : la
    // lecture d'une réponse dépend de son fil (publié ou non) dans les règles.
    let chargementReponses = null;
    const chargerReponses = () => {
      chargementReponses ||= Promise.all(fils.filter((n) => n.nbReponses > 0).map(async (n) => {
        const memo = reponsesForum.get(n.id);
        if (memo && memo.nb === n.nbReponses) return;
        try {
          const snap = await F.getDocs(F.collection(db, `notes/${n.id}/reponses`));
          const reps = snap.docs.map((d) => d.data()).filter((r) => !r.masque).map((r) => ({ auteurNom: r.auteurNom, texte: r.texte }));
          reponsesForum.set(n.id, { nb: n.nbReponses, reps });
        } catch { reponsesForum.set(n.id, { nb: n.nbReponses, reps: [] }); }
      }));
      return chargementReponses;
    };
    const reponsesDe = (n) => reponsesForum.get(n.id)?.reps || [];
    // Filtre texte : titre, texte du fil, auteur, cible (verset, racine…) et réponses ; sans majuscules ni accents ni voyelles.
    const trouve = (n, t) => !t
      || plages(`${titreAffiche(n)} ${n.masque ? '' : n.texte} ${n.auteurNom} ${n.lien?.cle || ''}`, t).length > 0
      || reponsesDe(n).some((r) => plages(`${r.auteurNom} ${r.texte}`, t).length > 0);
    // Seule la liste est redessinée pendant la frappe : le champ garde le focus (et le clavier arabe reste ouvert).
    const dessinerListe = () => {
      const t = filtreTexteForum.trim();
      const zone = contenu.querySelector('.liste-fils');
      // Premier terme tapé : les réponses sont chargées, puis la liste est redessinée avec elles.
      let enCours = false;
      if (t && !chargementReponses) {
        enCours = true;
        // Redessiner seulement si le forum est encore affiché (l'utilisateur a pu changer d'onglet entre-temps).
        chargerReponses().then(() => { if (forumAffiche === fils && contenu.querySelector('.filtre-forum')) dessinerListe(); });
      }
      let liste = fils;
      // Total du compteur : tous les fils (ceux de la cible quand le forum est ouvert sur un verset ou une racine).
      const total = cle ? fils.filter((n) => n.lien?.cle === cle).length : fils.length;
      if (cle) liste = liste.filter((n) => n.lien?.cle === cle);
      else if (filtreForum === 'verset') liste = liste.filter((n) => n.lien?.type === 'verset');
      else if (filtreForum === 'racine') liste = liste.filter((n) => n.lien && n.lien.type !== 'verset');
      else if (filtreForum === 'libre') liste = liste.filter((n) => !n.lien);
      liste = liste.filter((n) => trouve(n, t));
      compteFiltre(contenu.querySelector('.filtre-forum'), liste.length, total);
      contenu.querySelector('.titre .resume').textContent = `${pluriel(total, 'discussion')} · par dernière activité${enCours ? ' · recherche dans les réponses…' : ''}`;
      zone.innerHTML = liste.map((n) => {
        // Terme absent du titre : un extrait montre le passage trouvé, dans le texte du fil ou dans une réponse.
        let ext = '';
        if (t && !n.masque && !plages(n.titre || '', t).length) {
          if (plages(n.texte || '', t).length) ext = echapper(extrait(n.texte, 160, t));
          else {
            const r = reponsesDe(n).find((x) => plages(`${x.auteurNom} ${x.texte}`, t).length);
            if (r) ext = `<span class="fil-reponse">↪ ${echapper(r.auteurNom)} :</span> ${echapper(extrait(r.texte, 140, t))}`;
          }
        }
        return `<a class="fil-ligne ligne${n.masque ? ' masque' : ''}" href="${avecTerme(`#/discussion/${n.id}`, t)}">
            <div><div class="fil-titre ligne-titre">${echapper(titreAffiche(n))}</div>
              ${ext ? `<div class="fil-extrait ligne-detail" dir="auto">${ext}</div>` : ''}
              <div class="fil-meta ligne-etat"><span>${echapper(n.auteurNom)}</span>${pastilleAttente(n.attente)}${puceLien(n.lien, false)}<span>publié le ${dateCourte(n.publieLe)}</span>${n.masque ? '' : compteurHtml(`fil:${n.id}`)}</div></div>
            <div class="fil-droite ligne-etat"><b>${n.nbReponses}</b>${n.nbReponses > 1 ? 'réponses' : 'réponse'}<br>activité ${dateCourte(n.activiteLe)}</div></a>`;
      }).join('') || `<p class="vide">${t ? 'Aucune discussion ne correspond.' : 'Aucune discussion pour l\'instant.'}</p>`;
      zone.querySelectorAll('.fil-titre, .fil-extrait, .fil-meta').forEach((el) => surlignerDans(el, t));
    };
    const dessiner = () => {
      contenu.innerHTML = `<div class="titre"><h1>${titreService('#/discussions')}${cle ? ` · ${echapper(cle)}` : ''}</h1><span class="resume"></span></div>
        <div class="barre-outils">
          ${cle ? `<a href="#/discussions">← Toutes les discussions</a>` : `<div class="filtres">${[['tous', 'Tous'], ['verset', 'Sur un verset'], ['racine', 'Racine ou lexique'], ['libre', 'Libres']]
            .map(([k, l]) => `<button data-filtre-forum="${k}" class="${filtreForum === k ? 'actif' : ''}">${l}</button>`).join('')}</div>`}
          ${session.niveau >= 1 ? `<a class="btn principal" href="#/note/nouvelle${cle && /^\d+:\d+$/.test(cle) ? `?type=verset&cle=${cle}` : ''}">+ Nouvelle discussion</a>`
            : '<button class="lien-bouton" data-compte="connexion">Se connecter pour publier ou répondre</button>'}
        </div>
        <div class="barre-outils"><input class="art-recherche filtre-forum" type="search" dir="auto" autocomplete="off" spellcheck="false"
          data-aide="filtre-forum" placeholder="Filtrer les discussions…" value="${echapper(filtreTexteForum)}" aria-label="Filtrer les discussions"></div>
        <div class="liste-fils"></div>`;
      contenu.querySelectorAll('[data-filtre-forum]').forEach((b) => b.addEventListener('click', () => { filtreForum = b.dataset.filtreForum; dessiner(); }));
      contenu.querySelector('.filtre-forum').addEventListener('input', (e) => { filtreTexteForum = e.target.value; dessinerListe(); });
      dessinerListe();
    };
    dessiner();
  } catch (e) { contenu.innerHTML = erreurHtml(e); }
}

// ---------- Un fil ----------
async function chargerFil(id) {
  const { db, F } = await firebase();
  const snap = await lireDoc(F.doc(db, `notes/${id}`)); // sans réseau : la copie de l'appareil
  if (!snap.exists()) return null;
  const note = { id, ...snap.data(), enAttente: snap.metadata.hasPendingWrites, horsLigne: snap.horsLigne };
  const reps = await lireDocs(F.query(F.collection(db, `notes/${id}/reponses`), F.orderBy('creeLe', 'asc')), 8000, { videPermis: true });
  const reponses = reps.docs.map((d) => ({ id: d.id, ...d.data(), enAttente: d.metadata.hasPendingWrites }));
  if (session.niveau >= 2) {
    const prive = async (chemin) => (await F.getDoc(F.doc(db, chemin)).catch(() => null))?.data();
    const compte = async (chemin) => (await F.getCountFromServer(F.collection(db, chemin)).catch(() => null))?.data().count || 0;
    if (note.masque) note.prive = await prive(`notes/${id}/prive/texte`);
    note.signalements = await compte(`notes/${id}/signalements`);
    await Promise.all(reponses.map(async (r) => {
      if (r.masque) r.prive = await prive(`notes/${id}/reponses/${r.id}/prive/texte`);
      r.signalements = await compte(`notes/${id}/reponses/${r.id}/signalements`);
    }));
  }
  return { note, reponses };
}

function blocMessage(m, { tete, note }) {
  const n = session.niveau;
  const mien = session.utilisateur && m.auteurUid === session.utilisateur.uid;
  const acts = [];
  if (m.nbVersions > 1 && (!m.masque || n >= 2)) acts.push(`<button data-fil-act="historique" data-cible="${tete ? 'note' : m.id}">Historique (${m.nbVersions} versions)</button>`);
  if (mien && !m.masque && n >= 1) acts.push(tete ? `<a href="#/note/${note.id}">Modifier</a>` : `<button data-fil-act="modifier" data-cible="${m.id}">Modifier</button>`);
  if (n === 1 && !mien && !m.masque) acts.push(`<button data-fil-act="signaler" data-cible="${tete ? 'note' : m.id}">Signaler</button>`);
  if (n >= 2) acts.push(`<button data-fil-act="${m.masque ? 'demasquer' : 'masquer'}" data-cible="${tete ? 'note' : m.id}">${m.masque ? 'Démasquer' : tete ? 'Masquer la discussion' : 'Masquer'}</button>`);
  if (n >= 3) acts.push(`<button class="danger" data-fil-act="supprimer" data-cible="${tete ? 'note' : m.id}">${tete ? 'Supprimer la discussion' : 'Supprimer définitivement'}</button>`);
  if (n >= 2 && m.signalements) acts.push(`<span class="signal">⚑ ${pluriel(m.signalements, 'signalement')}</span>`);
  let corps;
  if (m.masque && n < 2) corps = `<p class="com-texte placeholder">${tete ? 'Discussion masquée par un modérateur.' : 'Message masqué par un modérateur.'}</p>`;
  else if (m.masque) corps = `<p class="com-texte barre">${enrichir(m.prive?.texte ?? '', lienRequete)}</p>
      <span class="bandeau-masque">Masqué par ${echapper(m.masque.parNom)} le ${dateCourte(m.masque.le)}</span>`;
  else corps = tete ? `${htmlNote(assainirNotes, m)}${piecesHtml(m.pieces)}` : `<p class="com-texte">${enrichir(m.texte, lienRequete)}</p>`;
  return `<div class="message-fil${m.masque ? ' masque' : ''}" data-msg="${tete ? 'note' : m.id}">
    <div class="avatar" aria-hidden="true">${echapper(initiale(m.auteurNom))}</div>
    <div class="com-corps"><div class="com-meta">${signatureHtml(m.auteurNom, m.auteurUid, 'auteur')}${mien ? '<span class="toi">toi</span>' : ''}
      <span>${dateCourte(tete ? m.publieLe : m.creeLe)}</span>${m.nbVersions > 1 ? '<span>· modifié</span>' : ''}${m.enAttente ? '<span class="en-attente" title="Envoi automatique au retour du réseau">⏳ en attente d’envoi</span>' : ''}</div>
      ${corps}${acts.length ? `<div class="com-actions">${acts.join('')}</div>` : ''}</div></div>`;
}

async function vueFil(contenu, id, q = '') {
  contenu.innerHTML = '<p class="message">Chargement de la discussion…</p>';
  assainirNotes ||= await assainisseur().catch(() => null); // notes riches ; à défaut, le texte simple
  let donnees;
  try { donnees = await chargerFil(id); } catch (e) {
    contenu.innerHTML = e?.code === 'permission-denied' ? '<p class="message">Discussion introuvable (supprimée, ou redevenue une note privée). <a href="#/discussions">Discussions</a></p>' : erreurHtml(e);
    return;
  }
  if (!donnees) { contenu.innerHTML = '<p class="message">Discussion introuvable (supprimée, ou redevenue une note privée). <a href="#/discussions">Discussions</a></p>'; return; }
  filCourant = donnees;
  const { note, reponses } = donnees;
  let cite = '';
  if (note.lien?.type === 'verset' && !note.masque) {
    try {
      const { texte } = await import('./donnees.js');
      const [s, v] = note.lien.cle.split(':').map(Number);
      const x = (await texte(s)).versets.find((y) => y.v === v);
      if (x) cite = `<div class="verset-cite"><a href="${lienRequete(note.lien.cle)}">${note.lien.cle}</a><p class="ar" lang="ar">${echapper(x.ar)}</p></div>`;
    } catch { /* citation facultative */ }
  }
  const titre = note.masque && session.niveau >= 2 ? `${note.prive?.titre ?? ''} (masqué)` : titreAffiche(note);
  document.title = `${titre} — Discussions Alfamous`;
  const peutRepondre = note.publie && !note.masque;
  contenu.innerHTML = `
    ${note.horsLigne ? '<p class="aide hors-ligne-copie">Hors connexion : discussion gardée sur cet appareil.</p>' : ''}
    <div class="fil-tete">
      <div class="fil-meta">${puceLien(note.lien)}${!note.publie ? '<span class="etat prive">note privée</span>' : ''}${pastilleAttente(note.publie && note.attente)}${note.publie && !note.masque ? `${compteurHtml(`fil:${id}`)}${boutonPartager({ titre, cible: `#/discussion/${id}`, classe: 'lien-bouton' })}` : ''}</div>
      <h1>${echapper(titre)}</h1>${cite}
      ${note.publie && note.attente && session.niveau >= 2 ? boutonsDecision('notes', id) : ''}
      ${blocMessage(note, { tete: true, note })}
    </div>
    <div class="reponses">
      <h2>Réponses · ${reponses.length} ${reponses.length > 1 ? '<span class="aide">— de la plus ancienne à la plus récente</span>' : ''}</h2>
      ${reponses.map((r) => blocMessage(r, { tete: false, note })).join('') || '<p class="aide">Aucune réponse pour l\'instant.</p>'}
      ${!peutRepondre ? ''
        : session.niveau >= 1
          ? `<form class="ecrire" id="repondre"><textarea name="texte" maxlength="${TEXTE_MAX}" required data-aide="reponse" placeholder="Ta réponse…"></textarea>
              <div class="ecrire-bas"><span>Signée « ${echapper(session.nom)} »</span>
              <button class="btn principal">Répondre</button></div><p class="form-msg" role="alert"></p></form>`
          : `<div class="ecrire connexion">Pour répondre, connecte-toi avec un compte au courriel vérifié.<br>
              <button type="button" class="btn principal" data-compte="connexion">Se connecter</button>
              <button type="button" class="btn" data-compte="inscription">Créer un compte</button></div>`}
    </div>`;
  contenu.querySelector('#repondre')?.addEventListener('submit', (e) => { e.preventDefault(); repondre(contenu, e.target); });
  lierDecisions(contenu, { titre: () => titre, apres: () => routeNotes(contenu), apresSuppression: () => { location.hash = '#/discussions'; } });
  // Journal des clics : une ouverture par session (l'auteur compte aussi).
  if (note.publie && !note.masque) compter(`fil:${id}`);
  // Terme venu du filtre du forum : surligné dans le titre et les messages ; on descend jusqu'au premier passage.
  const premierTitre = surlignerDans(contenu.querySelector('.fil-tete h1'), q);
  contenu.querySelectorAll('.com-texte, .com-meta .auteur').forEach((el) => surlignerDans(el, q));
  if (!premierTitre) allerAuPassage(contenu.querySelector('mark.surligne-filtre'));
}

async function repondre(contenu, form) {
  const texte = form.texte.value.trim();
  const msg = form.querySelector('.form-msg');
  if (!texte) return;
  const bouton = form.querySelector('.principal');
  // Une réponse prend le numéro suivant, connu du serveur seulement : pas de file d'attente ici ; le texte reste dans le champ.
  if (navigator.onLine === false) { msg.textContent = 'Pas de connexion : la réponse ne peut pas partir maintenant. Ton texte reste dans le champ ; réponds une fois connecté.'; return; }
  bouton.disabled = true; msg.textContent = '';
  const { db, F } = await firebase();
  const id = filCourant.note.id;
  // Numéro de réponse = nbReponses + 1 (vérifié par les règles) ; un essai de plus si deux membres répondent en même temps.
  for (let essai = 0; essai < 2; essai++) {
    try {
      const note = (await F.getDocFromServer(F.doc(db, `notes/${id}`))).data();
      const lot = F.writeBatch(db);
      lot.set(F.doc(db, `notes/${id}/reponses/${note.nbReponses + 1}`), {
        auteurUid: session.utilisateur.uid, auteurNom: session.nom, texte,
        creeLe: F.serverTimestamp(), modifieLe: null, nbVersions: 1, masque: null,
      });
      lot.update(F.doc(db, `notes/${id}`), {
        nbReponses: F.increment(1), nbReponsesAutrui: F.increment(note.auteurUid === session.utilisateur.uid ? 0 : 1), activiteLe: F.serverTimestamp(),
      });
      await ajouterLimite(lot, db, F, session);
      await avecDelai(lot.commit());
      compter(`fil:${id}`, { force: true }); // réponse publiée : +1 au fil
      await vueFil(contenu, id);
      return;
    } catch (e) {
      if (essai === 1 || e?.code !== 'permission-denied') { msg.textContent = messageErreur(e); bouton.disabled = false; return; }
    }
  }
}

// ---------- Actions dans un fil ----------
function chemins(cible) {
  const id = filCourant.note.id;
  const base = cible === 'note' ? `notes/${id}` : `notes/${id}/reponses/${cible}`;
  const m = cible === 'note' ? filCourant.note : filCourant.reponses.find((r) => r.id === cible);
  return { base, m };
}

async function actionFil(contenu, b) {
  const { db, F } = await firebase();
  const { base, m } = chemins(b.dataset.cible);
  const tete = b.dataset.cible === 'note';
  const ts = F.serverTimestamp();
  const signature = { par: session.utilisateur.uid, parNom: session.nom, le: ts };
  switch (b.dataset.filAct) {
    case 'historique': {
      const snap = await lireDelai(F.getDocs(F.collection(db, `${base}/versions`)));
      const anciennes = snap.docs.map((d) => ({ n: Number(d.id), ...d.data() })).sort((a, c) => c.n - a.n);
      const actuelle = { n: m.nbVersions, titre: m.masque ? m.prive?.titre : m.titre, texte: m.masque ? m.prive?.texte ?? '' : m.texte,
        html: m.masque ? m.prive?.html : m.html, le: tete ? m.modifieLe : m.modifieLe ?? m.creeLe };
      ouvrirFenetre(`<h2>Historique</h2>${[actuelle, ...anciennes].map((v, i) => `<div class="version${i === 0 ? ' actuelle' : ''}">
        <small>Version ${v.n} · ${dateCourte(v.le)}${i === 0 ? ' · affichée' : ''}</small>${v.titre !== undefined && tete ? `<b>${echapper(v.titre)}</b><br>` : ''}${tete && v.html ? htmlNote(assainirNotes, v) : enrichir(v.texte, lienRequete)}</div>`).join('')}
        <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Fermer</button></div>`);
      return;
    }
    case 'modifier': {
      const corps = contenu.querySelector(`[data-msg="${m.id}"] .com-corps`);
      corps.querySelector('.com-texte').outerHTML = `<form class="ecrire" data-edition-rep="${m.id}"><textarea name="texte" maxlength="${TEXTE_MAX}" required data-aide="reponse">${echapper(m.texte)}</textarea>
        <div class="ecrire-bas"><span>L'ancienne version reste dans l'historique.</span>
        <span><button type="button" class="btn" data-annuler>Annuler</button> <button class="btn principal">Enregistrer</button></span></div><p class="form-msg" role="alert"></p></form>`;
      corps.querySelector('.com-actions')?.remove();
      const f = corps.querySelector('form');
      f.querySelector('[data-annuler]').addEventListener('click', () => vueFil(contenu, filCourant.note.id));
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const texte = f.texte.value.trim();
        if (!texte || texte === m.texte) return vueFil(contenu, filCourant.note.id);
        try {
          const lot = F.writeBatch(db);
          lot.set(F.doc(db, `${base}/versions/${m.nbVersions}`), { texte: m.texte, le: m.modifieLe ?? m.creeLe });
          lot.update(F.doc(db, base), { texte, modifieLe: ts, nbVersions: m.nbVersions + 1 });
          const r = await envoyer(lot, { genre: 'note', libelle: `Réponse modifiée : ${titreAffiche(filCourant.note)}`, lien: `#/discussion/${filCourant.note.id}`, chemin: base, texte });
          if (!r.enAttente) compter(`fil:${filCourant.note.id}`, { force: true }); // message du fil modifié : +1 au fil
          await vueFil(contenu, filCourant.note.id);
          if (r.enAttente) avis(MESSAGE_EN_ATTENTE);
        } catch (err) { direDans(f, messageErreur(err)); }
      });
      f.texte.focus();
      return;
    }
    case 'signaler':
      ouvrirFenetre(`<h2>Signaler ${tete ? 'cette discussion' : 'ce message'}</h2>
        <p>Le signalement va aux modérateurs, qui décident de le masquer ou non. L'auteur n'est pas prévenu.</p>
        <form data-signal-fil="${b.dataset.cible}"><label>Motif (facultatif)<textarea name="motif" maxlength="500" rows="3"></textarea></label>
        <p class="form-msg" role="alert"></p>
        <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn principal">Signaler</button></div></form>`);
      return;
    case 'masquer': {
      const lot = F.writeBatch(db);
      if (tete) {
        // Note riche : le HTML et les pièces jointes sont mis à part aussi (firestore.rules).
        lot.set(F.doc(db, `${base}/prive/texte`), { titre: m.titre, texte: m.texte, ...(m.html !== undefined ? { html: m.html } : {}), ...(m.pieces !== undefined ? { pieces: m.pieces } : {}) });
        lot.update(F.doc(db, base), { titre: '', texte: '', masque: signature, ...(m.html !== undefined ? { html: '' } : {}), ...(m.pieces !== undefined ? { pieces: [] } : {}) });
      } else {
        lot.set(F.doc(db, `${base}/prive/texte`), { texte: m.texte });
        lot.update(F.doc(db, base), { texte: '', masque: signature });
      }
      await avecDelai(lot.commit());
      return vueFil(contenu, filCourant.note.id);
    }
    case 'demasquer': {
      const lot = F.writeBatch(db);
      lot.delete(F.doc(db, `${base}/prive/texte`));
      lot.update(F.doc(db, base), tete ? {
        titre: m.prive?.titre ?? '', texte: m.prive?.texte ?? '', masque: null,
        ...(m.prive?.html !== undefined || m.html !== undefined ? { html: m.prive?.html ?? '' } : {}),
        ...(m.prive?.pieces !== undefined || m.pieces !== undefined ? { pieces: m.prive?.pieces ?? [] } : {}),
      } : { texte: m.prive?.texte ?? '', masque: null });
      await avecDelai(lot.commit());
      return vueFil(contenu, filCourant.note.id);
    }
    case 'supprimer':
      ouvrirFenetre(`<h2>Supprimer définitivement ?</h2>
        <p>${tete ? 'La discussion, toutes ses réponses et leurs historiques seront effacés.' : `Le message de <b>${echapper(m.auteurNom)}</b> et son historique seront effacés.`} Cette action ne peut pas être annulée.</p>
        <p class="aide">Pour le retirer de façon réversible, utilise plutôt « Masquer ».</p><p class="form-msg" role="alert"></p>
        <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button>
        <button type="button" class="btn danger-plein" data-suppr-fil="${b.dataset.cible}">Supprimer</button></div>`);
  }
}

async function supprimerReponse(id, rid) {
  const { db, F } = await firebase();
  const rattaches = [];
  for (const sous of ['versions', 'prive', 'signalements']) {
    (await F.getDocs(F.collection(db, `notes/${id}/reponses/${rid}/${sous}`))).docs.forEach((d) => rattaches.push(d.ref));
  }
  await supprimerEnLots(db, F, rattaches, [F.doc(db, `notes/${id}/reponses/${rid}`)], avecDelai);
}

// ---------- Sous le verset : fils du forum et notes de l'utilisateur ----------
export async function ligneForum(zone, cle, type = 'verset') {
  if (!zone) return;
  if (type === 'verset' && !/^\d{1,3}:\d{1,3}$/.test(cle)) return;
  const quoi = type === 'verset' ? cle : type === 'article' ? 'cet article' : `« ${echapper(cle)} »`;
  const surQuoi = type === 'verset' ? 'ce verset' : type === 'article' ? 'cet article' : 'cette entrée';
  try {
    const { db, F } = await firebase();
    const col = F.collection(db, 'notes');
    const nbFils = (await lireDelai(F.getCountFromServer(F.query(col, F.where('publie', '==', true), ...(voitLesAttentes() ? [] : [F.where('attente', '==', false)]),
      F.where('lien.type', '==', type), F.where('lien.cle', '==', cle))))).data().count;
    let nbMiennes = 0;
    if (session.utilisateur && session.niveau >= 1) {
      nbMiennes = (await F.getCountFromServer(F.query(col, F.where('auteurUid', '==', session.utilisateur.uid), F.where('publie', '==', false), F.where('lien.cle', '==', cle))).catch(() => null))?.data().count || 0;
    }
    zone.innerHTML = `<span>Discussions : ${nbFils ? `<a href="#/discussions?cle=${encodeURIComponent(cle)}">${pluriel(nbFils, 'discussion')} sur ${quoi}</a>` : `aucune discussion sur ${quoi}`}</span>
      ${session.niveau >= 1 ? `<a href="#/note/nouvelle?type=${type}&cle=${encodeURIComponent(cle)}">+ Ouvrir une discussion sur ${quoi}</a>` : ''}
      ${nbMiennes ? `<a class="mes-notes-verset" href="#/notes">Mes notes sur ${surQuoi} : ${nbMiennes}</a>` : ''}`;
  } catch { zone.innerHTML = ''; }
}

// ---------- Événements globaux ----------
export function initNotes(contenu) {
  document.addEventListener('click', async (e) => {
    const conf = e.target.closest('[data-note-confirmer]');
    if (conf) {
      conf.disabled = true;
      try { await supprimerNote(conf.dataset.noteConfirmer); fermerFenetre(); location.hash = '#/notes'; }
      catch (err) { direDans(conf.closest('dialog'), messageErreur(err)); conf.disabled = false; }
      return;
    }
    const suppr = e.target.closest('[data-suppr-fil]');
    if (suppr) {
      suppr.disabled = true;
      try {
        if (suppr.dataset.supprFil === 'note') { await supprimerNote(filCourant.note.id); fermerFenetre(); location.hash = '#/discussions'; }
        else { await supprimerReponse(filCourant.note.id, suppr.dataset.supprFil); fermerFenetre(); vueFil(contenu, filCourant.note.id); }
      } catch (err) { direDans(suppr.closest('dialog'), messageErreur(err)); suppr.disabled = false; }
      return;
    }
    const b = e.target.closest('[data-fil-act]');
    if (b && filCourant) {
      b.disabled = true;
      try { await actionFil(contenu, b); } catch (err) {
        ouvrirFenetre(`<h2>Action impossible</h2><p>${echapper(messageErreur(err))}</p><div class="fenetre-bas"><button type="button" class="btn" data-fermer>Fermer</button></div>`);
      } finally { b.disabled = false; }
    }
  });
  document.addEventListener('submit', async (e) => {
    const f = e.target.closest('[data-signal-fil]');
    if (!f) return;
    e.preventDefault();
    const { db, F } = await firebase();
    const { base } = chemins(f.dataset.signalFil);
    try {
      const lot = F.writeBatch(db);
      lot.set(F.doc(db, `${base}/signalements/${session.utilisateur.uid}`), { motif: f.motif.value.trim(), le: F.serverTimestamp() });
      await ajouterLimite(lot, db, F, session);
      await avecDelai(lot.commit());
      ouvrirFenetre('<h2>Merci</h2><p>Le signalement a été transmis aux modérateurs.</p><div class="fenetre-bas"><button type="button" class="btn" data-fermer>Fermer</button></div>');
    } catch (err) {
      direDans(f, err?.code === 'permission-denied' ? 'Tu as déjà signalé ce message.' : messageErreur(err));
    }
  });
}

