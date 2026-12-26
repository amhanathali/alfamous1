// Atelier d'interprétation : d'où vient le texte ? Coller, un article du site, une de mes notes, ou une page web
// (le fichier déposé est dans atelier-source.js). L'article et la note sont lus dans Firestore (règles habituelles) ;
// la page web est lue par la fonction « lirePage » du dépôt privé. Le texte arrive dans le champ « texte source », modifiable.
import { firebase } from './firebase.js';
import { session, ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { ampouleTitre } from './aides-outils.js';
import { htmlEnTexte, LIMITES_ATELIER } from './atelier-outils.js';
import { reprendreDocument, phraseReprise } from './atelier-source.js';
import { entreesRecherches, croisementEtChoix, versetEtChoix } from './depot-croise.js';
import { completerSelection } from './selection.js';

// « Une page web » : lue par la fonction lirePage, réservée aux admins pour l'instant (dépôt privé) ; les membres ont les autres sources.
export const SOURCES = [['texte', 'Coller un texte'], ['article', 'Un article'], ['note', 'Une note'], ['recherches', 'Mes recherches'], ['lien', 'Une page web']];
const sourcesVisibles = () => SOURCES.filter(([k]) => k !== 'lien' || session.niveau >= 3);
const AIDE = `<p>D'où vient le texte à étudier ? <b>Coller un texte</b> ou <b>déposer un fichier</b> (ci-dessous) ; <b>un article</b> du site (publié ou privé) ;
  <b>une de tes notes</b> ; <b>une de tes recherches</b> (tes croisements de mots en cours et tes recherches récentes, 50 au plus) ; <b>une page web</b> (adresse https://, lue sur le serveur).</p>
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
  async recherches() { return entreesRecherches(); },
  async note() {
    const { db, F } = await firebase();
    const snap = await F.getDocs(F.query(F.collection(db, 'notes'), F.where('auteurUid', '==', session.utilisateur.uid), F.orderBy('modifieLe', 'desc'), F.limit(60)));
    return snap.docs.map((d) => ({ id: d.id, titre: d.data().titre || 'Sans titre', info: d.data().publie ? 'discussion' : 'privée',
      texte: String(d.data().texte || htmlEnTexte(d.data().html)).trim().slice(0, LIMITES_ATELIER.source) }));
  },
};

const zoneHtml = (s) => {
  if (s.type === 'lien') {
    return `<label>Adresse de la page<input type="url" inputmode="url" name="adresse" data-aide="atelier-adresse" maxlength="300" placeholder="https://…" value="${echapper(s.adresse || '')}"></label>
      <p><button type="button" class="btn" data-lire-lien>Lire cette page</button></p>`;
  }
  if (!['article', 'note', 'recherches'].includes(s.type)) return '';
  if (s.erreur) return `<p class="message erreur" role="alert">${echapper(s.erreur)} <button type="button" class="lien-bouton" data-source="${s.type}">Réessayer</button></p>`;
  if (!s.liste) return '<p class="aide" role="status">Chargement…</p>';
  if (!s.liste.length) return `<p class="aide">${s.type === 'note' ? 'Tu n’as pas encore de note : écris-en une dans « Mes notes », ou colle ton texte.' : s.type === 'recherches' ? 'Aucune recherche pour l’instant : fais une recherche, ou croise des mots dans l’onglet « Amis » d’une racine.' : 'Aucun article pour l’instant : colle ton texte.'}</p>`;
  const q = (s.filtre || '').trim().toLowerCase();
  const vus = s.liste.filter((x) => !q || x.titre.toLowerCase().includes(q));
  return `<label>Chercher dans la liste<input type="search" data-filtre-source data-aide="non" value="${echapper(s.filtre || '')}"></label>
    <p class="aide">${vus.length} / ${s.liste.length}</p>
    <ul class="atelier-sources">${vus.map((x) => `<li><button type="button" class="lien-bouton${s.ref === x.id ? ' actif' : ''}" data-choisir-source="${echapper(x.id)}">${echapper(x.titre)}</button> <span class="aide">${echapper(x.info)}</span></li>`).join('') || '<li class="aide">Rien ne correspond.</li>'}</ul>`;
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
    msg(phraseReprise(r, texte.length));
    dessinerZone();
  }

  // Un croisement : si le membre n'a pas tout choisi, on le lui dit avant de continuer (« Choisir les 48 » ou « Continuer avec 2 »).
  async function choisirCroisement(x) {
    const verset = !!x.croiseV; const c = x.croiseV || x.croise; // un verset croisé (lot D) ou une racine croisée
    const reprendreCe = async () => { etat.source.depot = verset ? { verset: c.ref, etat: c.etat } : { racine: c.racine, etat: c.etat }; await reprendre(x.texte, x.titre, x.id, { remplacerD: true }); };
    const { liste, choisis } = await (verset ? versetEtChoix(c) : croisementEtChoix(c));
    if (choisis.length === liste.length) { await reprendreCe(); return; }
    ouvrirFenetre(`<h2>Tous les versets du croisement ?</h2>
      <p>Le croisement donne <b>${liste.length}</b> versets, et tu en as choisi <b>${choisis.length}</b>. Le dépôt ne contient que les versets choisis : ton IA les étudiera seuls.</p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button>
        <button type="button" class="btn" data-cr-continuer${choisis.length ? '' : ' disabled'}>Continuer avec ${choisis.length}</button>
        <button type="button" class="btn principal" data-cr-tous>Choisir les ${liste.length}</button></div>`);
    const fen = document.getElementById('fenetre');
    fen?.querySelector('[data-cr-continuer]')?.addEventListener('click', async () => { fermerFenetre(); await reprendreCe(); });
    fen?.querySelector('[data-cr-tous]')?.addEventListener('click', async () => { completerSelection(liste.map((v) => v.ref), verset ? `croiserV:${c.ref}` : `croiser:${c.racine}`); fermerFenetre(); await reprendreCe(); });
  }

  contenu.addEventListener('click', async (e) => {
    if (!dans(e)) return;
    const b = e.target.closest('button'); if (!b) return;
    const s = etat.source;
    if (b.dataset.source) {
      const type = b.dataset.source;
      Object.assign(s, { type, ref: type === s.type ? s.ref : '', filtre: '', erreur: '', liste: type === s.type ? s.liste : null, depot: type === s.type ? s.depot : null });
      if (type !== 'recherches') s.depot = null; // le dépôt d'un croisement ne suit pas une autre source
      contenu.querySelectorAll('[data-source]').forEach((x) => { const on = x.dataset.source === type; x.classList.toggle('actif', on); x.setAttribute('aria-checked', String(on)); });
      dessinerZone();
      if (lireListe[type] && (!s.liste || type === 'recherches')) { // « Mes recherches » : relue à chaque fois (un croisement a pu changer)
        try { s.liste = await lireListe[type](); } catch (err) { s.erreur = messageErreur(err); }
        if (s.type === type) dessinerZone();
      }
    } else if (b.dataset.choisirSource) {
      const x = s.liste?.find((y) => y.id === b.dataset.choisirSource);
      if (x && (x.croise || x.croiseV)) await choisirCroisement(x); else if (x) { s.depot = null; await reprendre(x.texte, x.titre, x.id, { remplacerD: s.type === 'recherches' }); }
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
  // Page rouverte sur « Mes recherches » : la liste est relue (les croisements et les choix ont pu changer depuis).
  contenu.addEventListener('atelier:recherches', async () => {
    const s = etat.source;
    try { s.liste = await lireListe.recherches(); s.erreur = ''; } catch (err) { s.erreur = messageErreur(err); }
    if (s.type === 'recherches') dessinerZone();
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
