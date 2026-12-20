// Annonces aux membres dans Contact et décisions de modération (maquette docs/maquettes/contributions-membres.html,
// validée le 13 déc. 2026) — fonctions pures, testées dans tests/annonces.test.mjs.
//  - Nouvel ajout (fil du forum, article, fiche Biblio) : un message « Alfamous » à tous les membres connectés.
//  - Modification d'un contenu déjà annoncé : un seul message par contenu et par jour (« 3 fois aujourd'hui »), pas le
//    jour même de l'ajout (le message « Nouveau… » suffit).
//  - Contenu retiré, refusé, masqué ou supprimé : ses messages disparaissent.
//  - Acceptation ou refus d'un ajout en attente : notification à son auteur (type « moderation »).

const ms = (t) => (t == null ? 0 : typeof t.toMillis === 'function' ? t.toMillis() : t instanceof Date ? t.getTime() : Number(t) || 0);

// Visible des membres connectés (en attente compris).
export const VISIBLE = {
  notes: (d) => !!d && d.publie === true && !d.masque,
  articles: (d) => !!d && (d.statut === 'publie' || d.statut === 'attente'),
  // Fiche automatique d'un article : l'article a déjà sa propre annonce.
  biblio: (d) => !!d && d.origine !== 'auto' && (d.statut === 'publiee' || d.statut === 'proposee'),
};
// Le contenu a-t-il été modifié (et non seulement compté, accepté…) ?
const MODIFIE = {
  notes: (a, b) => (b.nbVersions || 0) > (a.nbVersions || 0),
  articles: (a, b) => ms(b.republieLe) > ms(a.republieLe),
  biblio: (a, b) => (b.nbVersions || 0) > (a.nbVersions || 0),
};

// Événement d'une écriture : 'nouveau' | 'modifie' | 'retire' | null.
export function evenement(type, avant, apres) {
  const vis = VISIBLE[type];
  if (!vis) return null;
  const va = vis(avant); const vb = vis(apres);
  if (!va && vb) return 'nouveau';
  if (va && !vb) return 'retire';
  if (va && vb && MODIFIE[type](avant, apres)) return 'modifie';
  return null;
}

// Décision de modération : 'accepte' | 'refuse' | null.
export function decision(type, avant, apres) {
  if (!avant || !apres) return null;
  if (type === 'notes') {
    if (avant.attente === true && avant.publie === true) {
      if (apres.publie === true && apres.attente === false) return 'accepte';
      if (apres.publie === false && apres.refus) return 'refuse';
    }
    return null;
  }
  if (type === 'articles') {
    if (avant.statut !== 'attente') return null;
    if (apres.statut === 'publie') return 'accepte';
    if (apres.statut === 'retire' && apres.refus) return 'refuse';
    return null;
  }
  if (type === 'biblio') {
    if (avant.statut !== 'proposee') return null;
    if (apres.statut === 'publiee') return 'accepte';
    if (apres.statut === 'refusee') return 'refuse';
  }
  return null;
}

// Jour à Montréal (AAAA-MM-JJ) : une annonce de modification par contenu et par jour.
export function jourMontreal(t = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms(t) || t));
}

const BIBLIO = {
  livre: ['Nouveau livre', 'Livre modifié', 'le livre'],
  article: ['Nouvel article (lien)', 'Article (lien) modifié', 'l\'article'],
  audio: ['Nouvel audio', 'Audio modifié', 'l\'audio'],
  video: ['Nouvelle vidéo', 'Vidéo modifiée', 'la vidéo'],
  site: ['Nouveau site', 'Site modifié', 'le site'],
};
// Ce que dit une annonce : { objet, nom (le contenu, pour les notifications), auteurNom, lien, icone }.
export function contenuAnnonce(type, id, d, genre) {
  const titre = String(d.titre || '').trim() || '(sans titre)';
  const n = genre === 'nouveau' ? 0 : 1;
  if (type === 'notes') {
    return { objet: `${['Nouvelle discussion', 'Discussion modifiée'][n]} : « ${titre} »`, nom: `la discussion « ${titre} »`, auteurNom: d.auteurNom || '', lien: `#/discussion/${id}`, icone: '💬' };
  }
  if (type === 'articles') {
    return { objet: `${['Nouvel article', 'Article modifié'][n]} : « ${titre} »`, nom: `l'article « ${titre} »`, auteurNom: d.auteurNom || '', lien: `#/article/${encodeURIComponent(d.slug || id)}`, icone: '📰' };
  }
  const b = BIBLIO[d.type] || BIBLIO.site;
  return { objet: `${b[n]} dans Biblio : « ${titre} »`, nom: `${b[2]} « ${titre} »`, auteurNom: d.proposeParNom || '', lien: `#/biblio/${id}`, icone: '📚' };
}

// Identifiants des messages d'annonce (collection messages, signés « Alfamous ») : un pour l'ajout, un par jour de
// modification. source = « type/id », pour les retrouver et les effacer.
export const idAnnonce = (type, id, genre, jour) => (genre === 'nouveau' ? `annonce~${type}~${id}~nouveau` : `annonce~${type}~${id}~${jour}`);

// Texte du message : auteur, et le nombre de modifications du jour.
export function texteAnnonce(c, genre, nb = 1) {
  const par = c.auteurNom ? `par ${c.auteurNom}` : '';
  if (genre === 'nouveau') return par;
  return [par, nb > 1 ? `${nb} fois aujourd'hui` : ''].filter(Boolean).join(' · ');
}

// Document d'un message d'annonce (mêmes champs qu'un message de Contact, public « Membres connectés » : a = 1 ; on n'y
// répond pas). maintenant : horodatage du serveur. ancien : message du jour déjà écrit (modifications regroupées).
export function messageAnnonce({ type, id, genre, c, ancien = null, maintenant }) {
  const nb = genre === 'modifie' ? (ancien?.annonce?.nb || 0) + 1 : 1;
  return {
    a: 1, anonyme: false, auteurUid: null, auteurNom: 'Alfamous',
    objet: c.objet.slice(0, 140), texte: texteAnnonce(c, genre, nb),
    creeLe: ancien?.creeLe || maintenant, modifieLe: null, activiteLe: maintenant,
    nbReponses: 0, nbReponsesAutrui: 0, numDerniere: 0, retiree: null, nbSignalements: 0, masque: null,
    annonce: { type, id, genre, nb, lien: c.lien, icone: c.icone, source: `${type}/${id}` },
  };
}

// Phrase de la notification envoyée à l'auteur d'un ajout en attente.
export function phraseDecision(c, dec, motif = '') {
  if (dec === 'accepte') return `a accepté ${c.nom} , désormais visible de tous`;
  return `a refusé ${c.nom}${motif ? ` (motif : ${String(motif).slice(0, 300)})` : ''}`;
}
