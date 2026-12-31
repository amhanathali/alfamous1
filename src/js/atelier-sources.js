// Atelier d'interprétation : d'où vient le texte ? Coller, un article du site, une de mes notes, ou une page web
// (le fichier déposé est dans atelier-source.js). L'article et la note sont lus dans Firestore (règles habituelles) ;
// la page web est lue par la fonction « lirePage » du dépôt privé. Le texte arrive dans le champ « texte source », modifiable.
import { firebase } from './firebase.js';
import { session } from './compte.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { ampouleTitre } from './aides-outils.js';
import { htmlEnTexte, LIMITES_ATELIER } from './atelier-outils.js';
import { reprendreDocument, phraseReprise } from './atelier-source.js';
import { noterTexteDeProjet } from './atelier-texte-projet.js';
import { texteVerset, texteCroisement } from './depot-croise.js';
import { listerProjets, entrerProjet, projetCourant, nouveauProjetFenetre, phraseProjet } from './projets.js';
import { racinesDejaLues, racinesConnues } from './recherche-refs.js';
import { phraseChoisir, tacheAffichee } from './projets-depart-outils.js';
import { contenuSansVerset } from './projets-elements-outils.js';
import { reinitialiserChoix } from './atelier-dossier.js';
import { TEXTE_CHOISIR_TACHE, recherchePrincipale, tacheDeProjet, racineSeule, versetsGardesTries, versetsEcartes, articlesEcartes, etatTaille, versetsMax } from './projets-outils.js';
import { normaliserEtat, refPoint } from './croiser-outils.js';
import { normaliserEtatVerset } from './croiser-verset-outils.js';

// « Une page web » : lue par la fonction lirePage, réservée aux admins pour l'instant (dépôt privé) ; les membres ont les autres sources.
export const SOURCES = [['texte', 'Coller un texte'], ['article', 'Un article'], ['note', 'Une note'], ['recherches', 'Mes recherches'], ['lien', 'Une page web']];
const sourcesVisibles = () => SOURCES.filter(([k]) => k !== 'lien' || session.niveau >= 3);
const AIDE = `<p>D'où vient le texte à étudier ? <b>Coller un texte</b> ou <b>déposer un fichier</b> (ci-dessous) ; <b>un article</b> du site (publié ou privé) ;
  <b>une de tes notes</b> ; <b>un de tes projets de recherche</b> (tes recherches, les versets que tu gardes et les articles liés, réunis dans un seul dossier ; tu les ajoutes depuis les résultats de recherche ; la recherche de départ du projet propose aussi la tâche de ton IA) ; <b>une page web</b> (adresse https://, lue sur le serveur).</p>
  <p>Dans tous les cas le texte arrive dans le champ « texte source » : tu peux le corriger avant de passer au format. Une page web qui se charge par script
  n'a presque pas de texte à lire : colle alors son texte.</p>`;

const lireListe = {
  async article() {
    const { db, F } = await firebase();
    const c = (...w) => F.getDocs(F.query(F.collection(db, 'articles'), ...w, F.limit(60)));
    const [pub, priv] = await Promise.all([
      c(F.where('statut', '==', 'publie'), F.orderBy('publieLe', 'desc')),
      // Articles privés : les siens (règles) ; l'admin les voit tous.
      c(F.where('statut', 'in', ['brouillon', 'retire']), ...(session.niveau >= 3 ? [] : [F.where('auteurUid', '==', session.utilisateur.uid)]), F.orderBy('modifieLe', 'desc')).catch(() => ({ docs: [] })),
    ]);
    return [...pub.docs.map((d) => [d, 'publié']), ...priv.docs.map((d) => [d, 'privé'])]
      .map(([d, info]) => ({ id: d.id, titre: d.data().titre || 'Sans titre', info, texte: htmlEnTexte(d.data().corps) }));
  },
  // « Mes recherches » : les projets de recherche du membre (le plus récent d'abord).
  async recherches() {
    const { liste } = await listerProjets();
    return liste.map(({ id, projet }) => ({ id: `projet:${id}`, titre: projet.titre || 'Sans titre', info: phraseProjet(projet), projetId: id }));
  },
  async note() {
    const { db, F } = await firebase();
    const snap = await F.getDocs(F.query(F.collection(db, 'notes'), F.where('auteurUid', '==', session.utilisateur.uid), F.orderBy('modifieLe', 'desc'), F.limit(60)));
    return snap.docs.map((d) => ({ id: d.id, titre: d.data().titre || 'Sans titre', info: d.data().publie ? 'discussion' : 'privée',
      texte: String(d.data().texte || htmlEnTexte(d.data().html)).trim().slice(0, LIMITES_ATELIER.source) }));
  },
};

const AIDE_PROJETS = '<p>Touche le titre d\'un projet pour préparer son dossier. « Ouvrir la page du projet » sert à revoir ses recherches et à écarter des versets.</p>';

const zoneHtml = (s) => {
  if (s.type === 'lien') {
    return `<label>Adresse de la page<input type="url" inputmode="url" name="adresse" data-aide="atelier-adresse" maxlength="300" placeholder="https://…" value="${echapper(s.adresse || '')}"></label>
      <p><button type="button" class="btn" data-lire-lien>Lire cette page</button></p>`;
  }
  if (!['article', 'note', 'recherches'].includes(s.type)) return '';
  if (s.erreur) return `<p class="message erreur" role="alert">${echapper(s.erreur)} <button type="button" class="lien-bouton" data-source="${s.type}">Réessayer</button></p>`;
  if (!s.liste) return '<p class="aide" role="status">Chargement…</p>';
  const nouveau = s.type === 'recherches' ? `<p class="atelier-nouveau"><button type="button" class="btn" data-nouveau-projet>Nouveau projet</button>${ampouleTitre('Mes recherches', AIDE_PROJETS)}</p>` : '';
  if (!s.liste.length) return `${nouveau}<p class="aide">${s.type === 'note' ? 'Tu n’as pas encore de note : écris-en une dans « Mes notes », ou colle ton texte.' : s.type === 'recherches' ? 'Tu n’as pas encore de projet de recherche. Crée-en un ci-dessous, ou fais une recherche et touche « Ajouter à un projet ». <a href="#/idees">Voir des idées de projets</a>.' : 'Aucun article pour l’instant : colle ton texte.'}</p>`;
  const q = (s.filtre || '').trim().toLowerCase();
  const vus = s.liste.filter((x) => !q || x.titre.toLowerCase().includes(q));
  return `${nouveau}<label>Chercher dans la liste<input type="search" data-filtre-source data-aide="non" value="${echapper(s.filtre || '')}"></label>
    <p class="aide">${vus.length} / ${s.liste.length}</p>
    <ul class="atelier-sources">${vus.map((x) => `<li><button type="button" class="lien-bouton${s.ref === x.id ? ' actif' : ''}" data-choisir-source="${echapper(x.id)}">${echapper(x.titre)}</button> <span class="aide">${echapper(x.info)}</span>${x.projetId ? ` <a class="lien-bouton" href="#/projet/${echapper(x.projetId)}">Ouvrir la page du projet</a>` : ''}</li>`).join('') || '<li class="aide">Rien ne correspond.</li>'}</ul>`;
};

export const sourcesHtml = (etat) => `<h3 class="atelier-sous-titre">D'où vient le texte ?${ampouleTitre('Source du texte', AIDE)}</h3>
  <div class="filtres atelier-choix" role="radiogroup" aria-label="Source du texte">${sourcesVisibles().map(([k, n]) => `<button type="button" class="${etat.source.type === k ? 'actif' : ''}" role="radio" aria-checked="${etat.source.type === k}" data-source="${k}">${n}</button>`).join('')}</div>
  <div data-zone-source>${zoneHtml(etat.source)}</div>`;

let lieA = null;
export function brancherSources(contenu, etat) {
  if (lieA === contenu) return;
  lieA = contenu;
  const dans = (e) => e.target.closest?.('.atelier-interp');
  const msg = (t) => { const m = contenu.querySelector('[data-msg]'); if (m) m.textContent = t; };
  const zone = () => contenu.querySelector('[data-zone-source]');
  const dessinerZone = () => { const z = zone(); if (z) z.innerHTML = zoneHtml(etat.source); };

  // Texte et titre du document choisi : comme le fichier déposé (confirmation avant d'écraser).
  async function reprendre(texte, titre, ref, options = {}) {
    if (!texte.trim()) { msg('Cette source n’a pas de texte à reprendre.'); return; }
    const r = await reprendreDocument(contenu, texte, titre, 'de cette source', options);
    if (!r.ok) { msg(phraseReprise(r, texte.length)); return; }
    etat.source.ref = ref;
    reinitialiserChoix(contenu, etat); // nouvelle source : la tâche proposée et le repérage repartent de zéro
    // Le texte d'un projet seul (pas « à la suite ») part avec le projet s'il est supprimé sans avoir été modifié.
    noterTexteDeProjet(r.mode !== 'ajout' && ref.startsWith('projet:') ? ref.slice(7) : '', contenu.querySelector('textarea[data-champ="texte"]')?.value || '');
    msg(phraseReprise(r, texte.length));
    dessinerZone();
  }

  // Un projet : il devient le projet en cours, puis le dossier réunit ses versets gardés (jamais deux fois le même), sans les articles écartés.
  // La recherche qui porte le dossier est choisie par la question du projet ; sans recherche de ce genre, le texte reprend la question et les versets.
  async function choisirProjet(x) {
    if (!(await entrerProjet(x.projetId))) return;
    const { projet } = projetCourant(); const gardes = versetsGardesTries(projet);
    if (!gardes.length && !contenuSansVerset(projet)) { msg(projet.type === 'contenu' ? 'Il n’y a rien à mettre dans le dossier : sur la page du projet, garde un verset, joins un élément coché ou écris un script.' : 'Ce projet n’a aucun verset gardé : ouvre-le pour en choisir, ou ajoutes-y une recherche.'); return; }
    const p = ['article', 'contenu'].includes(projet.type) ? null : recherchePrincipale(projet); // un article ou un contenu : leur tâche, pas le dossier d'un croisement
    // « Mes commentaires » suit le projet en cours (atelier-dossier.js) ; la phrase d'un ancien projet y est reprise une seule fois, elle ne part plus dans le texte à étudier.
    const commun = { gardes, ecartes: versetsEcartes(projet), articlesEcartes: articlesEcartes(projet), projet: x.projetId };
    let texte;
    if (p?.type === 'verset') { const e = normaliserEtatVerset(p.etat); etat.source.depot = { verset: p.ref, etat: e, ...commun }; texte = texteVerset({ ref: p.ref, etat: e }); }
    else if (p) { const e = normaliserEtat(p.etat, p.racine); etat.source.depot = { racine: p.racine, etat: e, ...commun }; texte = texteCroisement({ racine: p.racine, etat: e }); }
    else { // pas de croisement : la tâche suit les racines du projet (une seule : étudier un mot ou une racine ; sinon le membre choisit)
      const connues = racinesDejaLues() || await racinesConnues().catch(() => null);
      const { tache, racine, genre, nbRacines } = tacheDeProjet(projet, connues);
      etat.source.depot = null; etat.source.tacheProjet = tache; etat.source.racineProjet = racine; etat.source.phraseTache = tache === 'choisir' ? phraseChoisir(genre, nbRacines, projet.recherches.length) : '';
      texte = `${racine ? `Étudier la racine ${racine}.\n` : ''}${projet.titre}\n${gardes.map(refPoint).join(' ; ')}`.trim();
    }
    if (p) { etat.source.tacheProjet = ''; etat.source.racineProjet = ''; etat.source.phraseTache = ''; }
    etat.source.conseil = tacheAffichee(projet, racinesDejaLues()); // « Que doit faire ton IA ? » le rappelle si le choix en diffère
    await reprendre(texte, projet.titre, x.id, { remplacerD: true });
    if (etat.source.tacheProjet === 'choisir') msg(etat.source.phraseTache || TEXTE_CHOISIR_TACHE);
    if (etatTaille(gardes.length).etat === 'trop') msg(`Attention : ${gardes.length} versets gardés, le dossier risque de dépasser 40 000 caractères (environ ${versetsMax()} versets au plus). Écarte des versets sur la page du projet, ou décoche « textes des articles ».`);
  }

  contenu.addEventListener('click', async (e) => {
    if (!dans(e)) return;
    const b = e.target.closest('button'); if (!b) return;
    const s = etat.source;
    if (b.dataset.source) {
      const type = b.dataset.source;
      Object.assign(s, { type, ref: type === s.type ? s.ref : '', filtre: '', erreur: '', liste: type === s.type ? s.liste : null, depot: type === s.type ? s.depot : null });
      if (type !== 'recherches') { s.depot = null; s.tacheProjet = ''; s.racineProjet = ''; s.phraseTache = ''; } // le dépôt d'un croisement ne suit pas une autre source
      contenu.querySelectorAll('[data-source]').forEach((x) => { const on = x.dataset.source === type; x.classList.toggle('actif', on); x.setAttribute('aria-checked', String(on)); });
      dessinerZone();
      if (lireListe[type] && (!s.liste || type === 'recherches')) { // « Mes recherches » : relue à chaque fois (un croisement a pu changer)
        try { s.liste = await lireListe[type](); } catch (err) { s.erreur = messageErreur(err); }
        if (s.type === type) dessinerZone();
      }
    } else if (b.dataset.choisirSource) {
      const x = s.liste?.find((y) => y.id === b.dataset.choisirSource);
      if (x?.projetId) await choisirProjet(x); else if (x) { s.depot = null; await reprendre(x.texte, x.titre, x.id, { remplacerD: s.type === 'recherches' }); }
    } else if ('nouveauProjet' in b.dataset) {
      nouveauProjetFenetre(async (id) => { s.liste = await lireListe.recherches(); await choisirProjet(s.liste.find((y) => y.projetId === id)); dessinerZone(); });
    } else if ('lireLien' in b.dataset) {
      s.adresse = contenu.querySelector('input[name="adresse"]')?.value.trim() || '';
      if (!s.adresse) { msg('Colle d’abord l’adresse de la page.'); return; }
      msg('Lecture de la page…'); b.disabled = true;
      try {
        const { fonctions, Fn } = await firebase();
        const r = (await Fn.httpsCallable(fonctions, 'lirePage', { timeout: 40000 })({ adresse: s.adresse })).data;
        await reprendre(r.texte, r.titre, r.adresse);
      } catch (err) { msg(messageErreur(err)); } finally { b.disabled = false; }
    }
  });
  // Un projet créé depuis la barre pendant que « Mes recherches » est à l'écran : la liste est relue tout de suite.
  document.addEventListener('projet-change', () => {
    const s = etat.source; const id = projetCourant()?.id;
    if (contenu.querySelector('.atelier-interp') && s.type === 'recherches' && s.liste && id && !s.liste.some((x) => x.projetId === id)) contenu.dispatchEvent(new CustomEvent('atelier:recherches'));
  });
  // Page rouverte sur « Mes recherches » : la liste est relue (les croisements et les choix ont pu changer depuis).
  contenu.addEventListener('atelier:recherches', async () => {
    const s = etat.source;
    try { s.liste = await lireListe.recherches(); s.erreur = ''; } catch (err) { s.erreur = messageErreur(err); }
    if (s.type === 'recherches') dessinerZone();
  });
  // Venu de la page d'un projet (#/atelier?projet=<id>) : la liste se charge, puis le projet est repris comme si on l'avait choisi.
  contenu.addEventListener('atelier:projet', async (e) => {
    const s = etat.source;
    dessinerZone();
    try { s.liste = await lireListe.recherches(); s.erreur = ''; } catch (err) { s.erreur = messageErreur(err); }
    dessinerZone();
    const x = s.liste?.find((y) => y.projetId === e.detail);
    if (x) await choisirProjet(x); else if (!s.erreur) msg('Je ne retrouve pas ce projet : choisis-le dans la liste.');
  });
  // Venu d'un article (#/atelier?article=<id>) : la liste se charge, puis l'article est repris comme si on l'avait choisi.
  contenu.addEventListener('atelier:article', async (e) => {
    const s = etat.source, id = e.detail;
    dessinerZone();
    try {
      s.liste = await lireListe.article();
      let x = s.liste.find((y) => y.id === id);
      if (!x) { // au-delà des 60 premiers : lecture directe
        const { db, F } = await firebase();
        const d = await F.getDoc(F.doc(db, 'articles', id));
        if (d.exists()) x = { id, titre: d.data().titre || 'Sans titre', texte: htmlEnTexte(d.data().corps) };
      }
      dessinerZone();
      if (x) await reprendre(x.texte, x.titre, x.id); else msg('Je ne retrouve pas cet article : choisis-le dans la liste.');
    } catch (err) { s.erreur = messageErreur(err); dessinerZone(); }
  });
  contenu.addEventListener('input', (e) => {
    if (!dans(e) || !('filtreSource' in e.target.dataset)) return;
    etat.source.filtre = e.target.value; dessinerZone();
    const n = zone()?.querySelector('[data-filtre-source]'); n?.focus(); n?.setSelectionRange(n.value.length, n.value.length);
  });
}
