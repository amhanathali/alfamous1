// Contributions des membres vérifiés (maquette docs/maquettes/contributions-membres.html, validée le 13 déc. 2026) :
// un ajout d'un membre (fil du forum, article, fiche Biblio proposée) est lu tout de suite par les membres connectés,
// avec la mention « En attente de validation », et par les visiteurs une fois accepté par un modérateur. Les ajouts des
// modérateurs et des admins sont acceptés d'office ; une modification d'un contenu accepté ne repasse pas par la validation.
import { session, ouvrirFenetre, fermerFenetre } from './compte.js';
import { direDans } from './avis.js';
import { echapper } from './commentaires-format.js';

// Un ajout de la personne connectée attend-il une validation ?
// Plus de validation préalable (19 déc. 2026) : tout ajout d'un membre est publié tout de suite ; le modérateur masque.
export const ajoutEnAttente = () => false;
// Les membres connectés lisent les ajouts en attente ; un visiteur, non.
export const voitLesAttentes = () => (session.niveau ?? 0) >= 1;

export const pastilleAttente = (enAttente) => (enAttente
  ? '<span class="pastille-attente" title="Visible des membres connectés ; les visiteurs le verront quand un modérateur l\'aura accepté">⏳ En attente de validation</span>'
  : '');

// Encadré d'un ajout refusé, pour son auteur : motif et suite à donner.
export function encadreRefus(refus, suite = 'Vous pouvez le corriger puis le publier de nouveau.') {
  if (!refus?.motif) return '';
  return `<p class="encadre-refus" role="note"><b>Refusé par ${echapper(refus.parNom || 'un modérateur')}</b> : ${echapper(refus.motif)}<br>${suite}</p>`;
}

// Fenêtre « Publier » d'un membre (niveau 1) : ce que voient les membres et les visiteurs. Résout true pour publier.
// quoi : « votre article », « votre fil »… (vouvoiement, comme la maquette) ; titre : titre du contenu. Modérateurs et admins : pas de fenêtre (true).
export function confirmerPublication({ quoi, titre = '', bouton = 'Publier', feminin = false }) {
  if (!ajoutEnAttente()) return Promise.resolve(true);
  return new Promise((resolve) => {
    let reponse = false;
    ouvrirFenetre(`<h2>${echapper(bouton)}${titre ? ` « ${echapper(titre)} »` : ''}</h2>
      <p>${echapper(quoi.charAt(0).toUpperCase() + quoi.slice(1))} sera ${feminin ? 'lue' : 'lu'} <b>tout de suite par les membres connectés</b>, avec la mention « En attente de validation ».</p>
      <p>Les <b>visiteurs non connectés</b> ${feminin ? 'la' : 'le'} liront dès qu'un modérateur l'aura accepté. Vous serez prévenu dans vos notifications.</p>
      <p class="aide">Tous les membres recevront un message « Alfamous » dans Contact. Vos modifications après l'acceptation sont publiées tout de suite, sans nouvelle validation.</p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn principal" data-publier-ok>${echapper(bouton)}</button></div>`);
    const f = document.querySelector('#fenetre');
    f.querySelector('[data-publier-ok]').addEventListener('click', () => { reponse = true; fermerFenetre(); });
    f.addEventListener('close', () => resolve(reponse), { once: true });
  });
}

// ---------- Décisions des modérateurs (niveau ≥ 2) : accepter, refuser avec motif ----------
// type : 'notes' | 'articles' | 'biblio'. Mêmes écritures que les règles Firestore (acceptationNote, refusArticle,
// decisionBib…). Refusé : le contenu redevient privé ; son auteur reçoit le motif dans ses notifications.
export const LIBELLE_ACCEPTER = { notes: '✓ Accepter', articles: '✓ Accepter', biblio: '✓ Publier' };

export function ecrituresDecision(type, decision, motif, F) {
  const qui = { par: session.utilisateur.uid, parNom: session.nom, le: F.serverTimestamp() };
  if (type === 'biblio') {
    return decision === 'accepte'
      ? { statut: 'publiee', motifRefus: '', valideParNom: session.nom, valideLe: F.serverTimestamp() }
      : { statut: 'refusee', motifRefus: motif, valideParNom: session.nom, valideLe: F.serverTimestamp() };
  }
  if (type === 'notes') {
    return decision === 'accepte'
      ? { attente: false, validation: qui }
      : { publie: false, publieLe: null, attente: false, refus: { motif, ...qui } };
  }
  return decision === 'accepte' ? { statut: 'publie', validation: qui } : { statut: 'retire', refus: { motif, ...qui } };
}

async function decider(type, id, decision, motif = '') {
  const { firebase, avecDelai } = await import('./firebase.js');
  const { db, F } = await firebase();
  await avecDelai(F.updateDoc(F.doc(db, `${type}/${id}`), ecrituresDecision(type, decision, motif, F)));
}

export const boutonsDecision = (type, id) => `<div class="decision-modo" data-decision-type="${type}" data-decision-id="${echapper(id)}">
  <span class="aide">En attente de validation :</span>
  <button type="button" class="btn principal" data-decision="accepte">${LIBELLE_ACCEPTER[type]}</button>
  <button type="button" class="btn danger" data-decision="refuse">Refuser…</button>
  ${(session.niveau ?? 0) >= 3 ? '<button type="button" class="btn danger" data-decision="supprimer" title="Admin : effacer définitivement, sans motif envoyé">Supprimer…</button>' : ''}</div>`;

// Suppression définitive (admin seulement, firestore.rules) : la fonction du module du contenu, chargée à la demande.
export async function supprimerContenu(type, id) {
  if (type === 'notes') return (await import('./notes.js')).supprimerNote(id);
  if (type === 'articles') return (await import('./articles.js')).supprimerArticle(id);
  if (type === 'biblio') return (await import('./biblio.js')).supprimerFiche(id);
  throw new Error(`Type inconnu : ${type}`);
}
const QUOI_SUPPRIME = {
  notes: 'La discussion, ses réponses et leurs historiques',
  articles: 'L\'article, son historique, ses fichiers, son adresse et ses commentaires',
  biblio: 'La fiche et son historique',
};

// Branche les boutons de décision d'une zone. titre(el) : titre du contenu (fenêtre de refus) ; apres() : redessiner ;
// apresSuppression() : suite d'une suppression (page du contenu : revenir à la liste), apres() par défaut.
export function lierDecisions(zone, { titre = () => '', apres = () => {}, apresSuppression = apres } = {}) {
  zone.querySelectorAll('.decision-modo').forEach((bloc) => bloc.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-decision]');
    if (!b) return;
    const { decisionType: type, decisionId: id } = bloc.dataset;
    const { avis } = await import('./avis.js');
    const { messageErreur } = await import('./commentaires-format.js');
    if (b.dataset.decision === 'accepte') {
      bloc.querySelectorAll('button').forEach((x) => { x.disabled = true; });
      try { await decider(type, id, 'accepte'); avis('Accepté : visible de tous. Son auteur est prévenu.'); await apres(); }
      catch (err) { avis(messageErreur(err)); bloc.querySelectorAll('button').forEach((x) => { x.disabled = false; }); }
      return;
    }
    const t = titre(bloc);
    if (b.dataset.decision === 'supprimer') {
      ouvrirFenetre(`<h2>Supprimer${t ? ` « ${echapper(t)} »` : ''} ?</h2>
        <p>${QUOI_SUPPRIME[type]} sont effacés définitivement. Son auteur n'est pas prévenu. Cette action ne peut pas être annulée.</p>
        <p class="aide">Pour lui laisser une chance de corriger, utilisez plutôt « Refuser… » avec un motif.</p><p class="form-msg" role="alert"></p>
        <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button>
        <button type="button" class="btn danger-plein" data-suppr-ok>Supprimer</button></div>`);
      const f = document.querySelector('#fenetre');
      f.querySelector('[data-suppr-ok]').addEventListener('click', async (ev) => {
        ev.target.disabled = true;
        try { await supprimerContenu(type, id); fermerFenetre(); avis('Supprimé définitivement.'); await apresSuppression(); }
        catch (err) { ev.target.disabled = false; direDans(f, messageErreur(err)); }
      });
      return;
    }
    ouvrirFenetre(`<h2>Refuser${t ? ` « ${echapper(t)} »` : ''}</h2><form class="form-refus">
      <label>Motif <small>(envoyé à l'auteur dans ses notifications)</small><textarea name="motif" rows="3" maxlength="500" required></textarea></label>
      <p class="aide">${type === 'biblio' ? 'La proposition est refusée : son auteur peut la corriger, elle redevient alors une proposition.'
        : `Le contenu redevient privé (${type === 'notes' ? 'Mes Notes' : 'article retiré'}) : son auteur peut le corriger et le publier de nouveau.`}</p>
      <p class="form-msg" role="alert"></p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn danger">Refuser</button></div></form>`);
    const form = document.querySelector('#fenetre .form-refus');
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const motif = form.motif.value.trim();
      if (!motif) return;
      form.querySelector('.danger').disabled = true;
      try { await decider(type, id, 'refuse', motif); fermerFenetre(); avis('Refusé. Son auteur a reçu le motif.'); await apres(); }
      catch (err) { direDans(form, messageErreur(err)); form.querySelector('.danger').disabled = false; }
    });
  }));
}
