// Atelier d'interprétation, lot 5a : « Ta IA a répondu ? ». Le membre colle la réponse ; Alfamous repère les blocs
// ([LEXIQUE racine], [VERSET 2.178], [COMMENTAIRE], [ARTICLE]), vérifie les versets et l'arabe contre le Coran, puis propose
// où ranger chaque bloc. RIEN n'est publié ici : « Au lexique », « Interprétation d'un verset » et « En commentaire » ouvrent
// la page avec le texte prérempli (le membre y publie lui-même) ; « Nouvel article » crée un brouillon privé.
// Calculs purs : retour-ia-outils.js (testé).
import { firebase, avecDelai, lireDelai } from './firebase.js';
import { session, ouvrirFenetre, fermerFenetre } from './compte.js';
import { avis } from './avis.js';
import { ampouleTitre } from './aides-outils.js';
import { echapper, messageErreur } from './commentaires-format.js';
import * as D from './donnees.js';
import { idInterpretation } from './interpretations-outils.js';
import { FAMILLES } from './articles-outils.js';
import { controlesDepot, epreuveProposee } from './retour-controle-outils.js';
import { lancerEpreuve } from './atelier-dossier.js';
import { lireDepots, trouverDepot } from './depot-croise-outils.js';
import { ADRESSE_TEMOIN, lireCodeTemoin } from './temoin-outils.js';
import { chiffresEpreuve } from './epreuve-statut-outils.js';
import { peutNoterStatut, noterStatut } from './retour-ia-statut.js';
import { lireReponse, controler, contenuVerifie, indexerArabe, cleRacine, cleVerset, texteSimple, avecMention } from './retour-ia-outils.js';

export const retourInitial = () => ({ texte: '', etat: 'repos', erreur: '', blocs: null, hors: 0 });

const AIDE = `<p>Quand ton IA t'a donné sa réponse finale (après ton « rédige »), colle-la ici. Alfamous repère les blocs entre crochets, <b>vérifie les versets et l'arabe</b> contre le Coran, puis te propose où les ranger.</p>
  <p><b>Éprouver un sens</b> : quand l'étude donne un sens, le bouton « Éprouver ce sens sur les versets restants » prépare un nouveau dossier avec les versets qui n'ont pas servi à le trouver. Tu le copies dans une <b>nouvelle conversation</b> : l'IA cherche ceux qui font tomber le sens.</p>
  <p><b>Rien n'est publié tout seul.</b> Pour un mot ou un verset, la page s'ouvre avec le texte déjà écrit : tu le relis, tu le changes, puis tu publies toi-même. Un article devient un <b>brouillon privé</b>.</p>
  <p>Un bloc qui contient un verset inexistant ou un arabe qui n'est pas dans le Coran est refusé, avec la raison. Corrige le texte collé et relis.</p>`;

const NOMS = { LEXIQUE: 'Lexique', VERSET: 'Verset', COMMENTAIRE: 'Commentaire', ARTICLE: 'Article', ÉPREUVE: 'Épreuve', CONTRÔLE: 'Fiche de contrôle' };
const ACTIONS = { LEXIQUE: 'Au lexique', VERSET: 'Interprétation d’un verset', COMMENTAIRE: 'En commentaire', ARTICLE: 'Nouvel article' };
const SOUS_TITRE = {
  LEXIQUE: (b) => `racine ${b.cle}`, ÉPREUVE: (b) => `racine ${b.cle}`, CONTRÔLE: () => 'lecture du dépôt', VERSET: (b) => `verset ${b.cle}`, COMMENTAIRE: () => 'sous l’article', ARTICLE: (b) => b.titre || 'sans titre',
};

// ---------- Affichage ----------
export function retourHtml(etat) {
  const r = etat.retour;
  return `<div class="carte atelier-retour" data-reponse-ia>
    <h2>3. Ta IA a répondu ? ${ampouleTitre('Retour de ton IA', AIDE)}</h2>
    <label>La réponse de ton IA<textarea name="retour-texte" data-aide="non" data-champ-retour rows="8" spellcheck="false" placeholder="Colle ici la réponse de ton IA, repères compris : [LEXIQUE عبد] … [FIN]">${echapper(r.texte)}</textarea></label>
    <p><button type="button" class="btn" data-reponse-ia-lire>Lire la réponse</button></p>
    <div data-reponse-ia-liste aria-live="polite">${listeHtml(etat)}</div>
  </div>`;
}

function listeHtml(etat) {
  const r = etat.retour;
  if (r.etat === 'lecture') return '<p class="aide" role="status">Je lis la réponse et je vérifie l’arabe…</p>';
  if (r.etat === 'erreur') return `<p class="message erreur" role="alert">${echapper(r.erreur)} <button type="button" class="lien-bouton" data-reponse-ia-lire>Réessayer</button></p>`;
  if (r.etat !== 'pret') return '<p class="aide">Colle la réponse, puis clique « Lire la réponse ».</p>';
  if (!r.blocs.length) {
    return '<p class="message" role="status">Je ne trouve aucun bloc <code>[LEXIQUE …]</code>, <code>[VERSET …]</code>, <code>[COMMENTAIRE]</code> ou <code>[ARTICLE]</code> dans ce texte. Écris « rédige » à ton IA, puis colle sa réponse complète.</p>';
  }
  const ok = r.blocs.filter((b) => !b.erreurs.length).length;
  return `<p class="aide" role="status">${r.blocs.length} bloc${r.blocs.length > 1 ? 's' : ''} trouvé${r.blocs.length > 1 ? 's' : ''}, ${ok} prêt${ok > 1 ? 's' : ''}${r.hors ? ` (${r.hors} ligne${r.hors > 1 ? 's' : ''} hors des repères : ignorée${r.hors > 1 ? 's' : ''})` : ''}.</p>
    <div class="atelier-retour-blocs">${r.blocs.map((b) => blocHtml(b, etat)).join('')}</div>`;
}

// Dit ce qui a été vérifié, et seulement cela.
function verifieHtml(v) {
  if (!v || (!v.refs && !v.lignes)) return '<p class="aide">Rien à vérifier dans ce bloc : aucune référence de verset, aucun verset cité en entier.</p>';
  const p = [];
  if (v.refs) p.push(`${v.refs} référence${v.refs > 1 ? 's' : ''} de versets existe${v.refs > 1 ? 'nt' : ''}`);
  if (v.lignes) p.push(`${v.lignes} verset${v.lignes > 1 ? 's' : ''} cité${v.lignes > 1 ? 's' : ''} en entier se trouve${v.lignes > 1 ? 'nt' : ''} dans le Coran`);
  return `<p class="aide retour-ok">✓ Vérifié : ${p.join(' ; ')}. Les mots arabes isolés ne sont pas contrôlés.</p>`;
}

function blocHtml(b, etat) {
  const apercu = b.type === 'ARTICLE' ? b.html : b.corps;
  const sansArticle = b.type === 'COMMENTAIRE' && !(etat.source?.type === 'article' && etat.source.ref);
  const bloque = b.erreurs.length > 0 || sansArticle;
  const eprouver = b.erreurs.length ? null : epreuveProposee(b); // lot F : éprouver le sens sur les versets restants
  const sansAction = !ACTIONS[b.type]; // épreuve et fiche de contrôle : lues et comparées, jamais publiées ici
  return `<section class="retour-bloc${b.erreurs.length ? ' refuse' : ''}" aria-label="${echapper(NOMS[b.type])}">
    <h3>${echapper(NOMS[b.type])} · ${echapper(SOUS_TITRE[b.type](b))}</h3>
    ${b.erreurs.length ? `<ul class="retour-erreurs" role="alert">${b.erreurs.map((e) => `<li>${echapper(e)}</li>`).join('')}</ul>` : verifieHtml(b.verifie)}
    ${sansArticle && !b.erreurs.length ? '<p class="aide">Un commentaire se publie sous un article : choisis d’abord cet article comme source, dans « D’où vient le texte ? ».</p>' : ''}
    ${(b.notes || []).length ? `<ul class="retour-notes">${b.notes.map((n) => `<li class="${n.niveau === 'ok' ? 'retour-ok' : 'retour-avert'}">${n.niveau === 'ok' ? '✓' : '⚠'} ${echapper(n.texte)}${n.renvoi ? ` <button type="button" class="lien-bouton" data-copier-renvoi="${echapper(n.renvoi)}">Copier ce que je renvoie à l’IA</button>` : ''}</li>`).join('')}</ul>` : ''}
    <div class="retour-texte" tabindex="0" aria-label="Texte du bloc">${echapper(apercu.length > 1500 ? `${apercu.slice(0, 1500)}\n(… ${apercu.length.toLocaleString('fr-CA')} caractères en tout)` : apercu)}</div>
    ${eprouver ? `<p><button type="button" class="btn" data-epreuve="${b.id}">${echapper(eprouver.libelle)}</button></p>` : ''}
    ${peutNoterStatut(b) ? `<p><button type="button" class="btn" data-statut-epreuve="${b.id}" title="Noter « provisoire » ou « éprouvé » sur ton interprétation du lexique">Noter le statut sur mon interprétation</button></p>` : ''}
    ${sansAction ? '' : `<p><button type="button" class="btn" data-reponse-ia-agir="${b.id}"${bloque ? ' disabled' : ''}>${echapper(ACTIONS[b.type])}</button></p>`}
  </section>`;
}

// ---------- Lecture ----------
let contexteControle = null; // { racines, sourates, index } : chargé une fois, gardé en mémoire
async function charger() {
  if (contexteControle) return contexteControle;
  const [R, sourates, tout] = await Promise.all([D.racines(), D.sourates(), D.toutLeTexte()]);
  contexteControle = { racines: new Set(Object.keys(R)), R, sourates, index: indexerArabe([...tout.values()].sort((a, b) => a.sourate - b.sourate)) };
  return contexteControle;
}

// Le code d'aujourd'hui de la page témoin, lu sur le réseau (le service worker ne la garde jamais) ; '' hors ligne.
const lireTemoin = () => fetch(ADRESSE_TEMOIN, { cache: 'no-store' }).then((r) => (r.ok ? r.text() : '')).then(lireCodeTemoin, () => '');

async function lireLaReponse(etat) {
  const r = etat.retour; r.etat = 'lecture'; r.erreur = '';
  try {
    const ctx = await charger();
    const lue = lireReponse(r.texte);
    r.hors = lue.hors;
    // Le dépôt d'origine : celui de la page, sinon celui que le stockage local a gardé (le rechargement ne perd plus le contrôle).
    const depots = [etat.dossier?.depot, ...lireDepots(window.localStorage)].filter(Boolean);
    const fiche = lue.blocs.find((b) => b.type === 'CONTRÔLE');
    const temoin = fiche ? await lireTemoin() : '';
    const codeFiche = (/(?<![A-Z-])[A-Z]{3}-\d{4}/.exec(String(fiche?.corps || '').toUpperCase()) || [])[0] || '';
    const genres = { ÉPREUVE: ['epreuve'], LEXIQUE: ['croisement', 'classique'], VERSET: ['verset', 'croisement', 'classique'], CONTRÔLE: [] };
    r.blocs = lue.blocs.map((b) => {
      const dep = genres[b.type] ? trouverDepot(depots, genres[b.type], codeFiche) : null;
      const ctrl = dep ? { ...dep, contientRacine: (ref) => (ctx.R[dep.racine] || []).some((z) => z.startsWith(`${ref}:`)), versetsDeRacine: (racine) => (ctx.R[racine] ? [...new Set(ctx.R[racine].map((z) => z.split(':').slice(0, 2).join(':')))] : null) } : null;
      // Statut de l'épreuve (lot G) : chiffres d'un bloc ÉPREUVE ; statut provisoire d'un bloc LEXIQUE (versets étudiés sur le total de la racine).
      const statut = b.type === 'ÉPREUVE' ? chiffresEpreuve(b, dep) : b.type === 'LEXIQUE' && dep?.refs?.length ? { total: (ctx.R[dep.racine] || []).length, etudies: dep.refs.length } : null;
      return { ...b, erreurs: controler(b, ctx), verifie: contenuVerifie(b, ctx), notes: controlesDepot(b, ctrl, { temoin }), statut };
    });
    r.etat = 'pret';
  } catch (e) { r.etat = 'erreur'; r.erreur = `Je n’ai pas pu vérifier la réponse : ${messageErreur(e)}`; }
}

// ---------- Actions ----------
const allerA = (hash) => { fermerFenetre(); location.hash = hash; };

async function auLexique(b) {
  const cle = cleRacine(b.cle); const texte = texteSimple(b.corps);
  const { db, F } = await firebase();
  const snap = await lireDelai(F.getDocs(F.query(F.collection(db, 'commentaires'), F.where('type', '==', 'lexique'), F.where('cle', '==', cle), F.where('auteurUid', '==', session.utilisateur.uid))));
  const mienne = snap.docs.map((d) => ({ id: d.id, ...d.data() })).find((c) => !c.masque);
  const page = `#/lexique/${encodeURIComponent(cle)}`;
  const prov = b.statut?.total ? { statut: 'provisoire', total: b.statut.total, etudies: Math.min(b.statut.etudies, b.statut.total), classes: Math.min(b.statut.etudies, b.statut.total), resistent: [] } : null;
  if (!mienne) { (await import('./commentaires.js')).poserBrouillonCommentaire('lexique', cle, texte, prov); location.hash = page; return; }
  fenetreRemplacer({
    titre: `Tu as déjà interprété « ${cle} »`, actuel: mienne.texte, nouveau: texte,
    note: 'Une interprétation par membre et par entrée : la tienne sera remplacée. L’ancienne reste dans l’historique.', bouton: 'Remplacer mon interprétation',
    agir: async () => { await (await import('./commentaires.js')).modifierCommentaire(mienne, texte, prov); avis('Ton interprétation est remplacée.'); allerA(page); },
  });
}

async function duVerset(b) {
  const cle = cleVerset(b.cle); const texte = texteSimple(b.corps);
  const { db, F } = await firebase();
  const snap = await lireDelai(F.getDoc(F.doc(db, `interpretations/${idInterpretation(cle, session.utilisateur.uid)}`)));
  const mienne = snap.exists() && !snap.data().masque ? snap.data() : null;
  const page = `#/tafsir/${cle}`;
  const ouvrir = async () => { (await import('./interpretations.js')).poserBrouillonInterpretation(cle, texte); allerA(page); };
  if (!mienne) { await ouvrir(); return; }
  fenetreRemplacer({
    titre: `Tu as déjà interprété le verset ${cle}`, actuel: mienne.texte, nouveau: texte,
    note: 'La page du verset s’ouvre avec le nouveau texte dans ton formulaire. Ton interprétation ne change que si tu cliques « Modifier » ; l’ancienne reste dans l’historique.', bouton: 'Ouvrir la page avec ce texte',
    agir: ouvrir,
  });
}

async function enCommentaire(b, etat) {
  const id = etat.source.ref;
  (await import('./commentaires.js')).poserBrouillonCommentaire('article', id, texteSimple(b.corps));
  location.hash = `#/article/${encodeURIComponent(id)}`;
}

async function nouvelArticle(b, etat) {
  let source = null;
  if (etat.source?.type === 'article' && etat.source.ref) {
    try { const { db, F } = await firebase(); const d = await lireDelai(F.getDoc(F.doc(db, `articles/${etat.source.ref}`))); if (d.exists()) source = { titre: d.data().titre, auteurNom: d.data().auteurNom }; } catch { /* la mention est facultative */ }
  }
  ouvrirFenetre(`<h2>Créer un brouillon d’article</h2>
    <p>« ${echapper(b.titre)} » devient un <b>brouillon privé</b> : tu le relis, tu le corriges et tu le publies depuis l’éditeur. Rien n’est publié maintenant.</p>
    ${source ? `<p class="aide">Une première ligne indique : « D’après l’article « ${echapper(source.titre)} »${source.auteurNom ? ` de ${echapper(source.auteurNom)}` : ''} ». Tu peux la retirer dans l’éditeur.</p>` : ''}
    <label>Famille <select name="famille" data-aide="non">${Object.entries(FAMILLES).map(([k, t]) => `<option value="${k}">${echapper(t)}</option>`).join('')}</select></label>
    <p class="form-msg" role="alert"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn principal" data-reponse-ia-creer>Créer le brouillon</button></div>`);
  const fen = document.getElementById('fenetre'); const ok = fen.querySelector('[data-reponse-ia-creer]'); const m = fen.querySelector('.form-msg');
  ok.addEventListener('click', async () => {
    ok.disabled = true; m.style.color = 'var(--discret)'; m.textContent = 'Création du brouillon…';
    try {
      const { brouillonDepuisNote } = await import('./articles.js');
      const r = await brouillonDepuisNote({ titre: b.titre, html: avecMention(b.html, source), pieces: [], famille: fen.querySelector('[name="famille"]').value });
      allerA(`#/article/${r.id}/modifier`); avis('Brouillon d’article créé (privé).');
    } catch (e) { m.style.color = ''; m.textContent = `Rien n’a été créé : ${messageErreur(e)}`; ok.disabled = false; }
  });
}

// Fenêtre « avant / après » : ce que le membre a déjà, ce que propose l'IA, et un seul geste pour continuer.
function fenetreRemplacer({ titre, actuel, nouveau, note, bouton, agir }) {
  ouvrirFenetre(`<h2>${echapper(titre)}</h2>
    <p class="aide">${echapper(note)}</p>
    <h3>Ton texte actuel</h3><div class="retour-texte" tabindex="0">${echapper(actuel)}</div>
    <h3>Le texte de ton IA</h3><div class="retour-texte" tabindex="0">${echapper(nouveau)}</div>
    <p class="form-msg" role="alert"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn principal" data-reponse-ia-confirmer>${echapper(bouton)}</button></div>`);
  document.getElementById('fenetre')?.classList.add('large');
  const fen = document.getElementById('fenetre'); const ok = fen.querySelector('[data-reponse-ia-confirmer]'); const m = fen.querySelector('.form-msg');
  ok.addEventListener('click', async () => {
    ok.disabled = true;
    try { await agir(); } catch (e) { m.textContent = `Rien n’a été changé : ${messageErreur(e)}`; ok.disabled = false; }
  });
}

// ---------- Épreuve (lot F) ----------
// Éprouver le sens d'un bloc sur les versets restants. Si tous ont déjà servi, on propose tous les versets, dans une nouvelle conversation.
async function epreuve(contenu, etat, bouton) {
  const b = etat.retour.blocs?.find((x) => x.id === bouton.dataset.epreuve); const p = b && epreuveProposee(b); if (!p) return;
  bouton.disabled = true;
  try {
    const r = await lancerEpreuve(contenu, etat, p);
    if (r.vide) {
      ouvrirFenetre(`<h2>Tous les versets ont servi</h2>
        <p>Les <b>${r.total}</b> versets de la racine ont déjà servi à trouver ce sens : il n’en reste aucun pour l’éprouver. Tu peux l’éprouver sur tous, dans <b>une nouvelle conversation</b> avec ton IA.</p>
        <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn principal" data-epreuve-tous>Éprouver sur les ${r.total} versets</button></div>`);
      document.querySelector('#fenetre [data-epreuve-tous]')?.addEventListener('click', async () => { fermerFenetre(); await lancerEpreuve(contenu, etat, { ...p, tous: true }); avis('Dossier d’épreuve prêt : copie-le dans une nouvelle conversation.'); });
    } else avis(`Dossier d’épreuve prêt (${r.restants} versets) : copie-le dans une nouvelle conversation avec ton IA.${r.sansEtude ? ' Le dossier de l’étude est introuvable : tous les versets sont joints.' : ''}`);
  } catch (er) { avis(`Je n’ai pas pu préparer l’épreuve : ${messageErreur(er)}`); } finally { bouton.disabled = false; }
}

// ---------- Branchement ----------
let lie = null;
export function brancherRetour(contenu, etat) {
  if (lie === contenu) return;
  lie = contenu;
  const dessiner = () => { const z = contenu.querySelector('[data-reponse-ia-liste]'); if (z) z.innerHTML = listeHtml(etat); };
  contenu.addEventListener('input', (e) => { if (e.target.matches?.('[data-champ-retour]')) etat.retour.texte = e.target.value; });
  contenu.addEventListener('click', async (e) => {
    const lire = e.target.closest?.('[data-reponse-ia-lire]');
    if (lire) {
      if (!etat.retour.texte.trim()) { etat.retour.etat = 'repos'; dessiner(); contenu.querySelector('[data-champ-retour]')?.focus(); return; }
      lire.disabled = true; etat.retour.etat = 'lecture'; dessiner();
      await lireLaReponse(etat); lire.disabled = false; dessiner(); return;
    }
    const ep = e.target.closest?.('[data-epreuve]');
    if (ep) { await epreuve(contenu, etat, ep); return; }
    const st = e.target.closest?.('[data-statut-epreuve]');
    if (st) { const b = etat.retour.blocs?.find((x) => x.id === st.dataset.statutEpreuve); if (b) { st.disabled = true; try { await noterStatut(b); } catch (er) { avis(`Je n’ai pas pu continuer : ${messageErreur(er)}`); } finally { st.disabled = false; } } return; }
    const renvoi = e.target.closest?.('[data-copier-renvoi]');
    if (renvoi) { try { await navigator.clipboard.writeText(renvoi.dataset.copierRenvoi); avis('Texte copié : colle-le à ton IA.'); } catch { avis('Je n’ai pas pu copier : sélectionne le texte à la main.'); } return; }
    const agir = e.target.closest?.('[data-reponse-ia-agir]');
    if (!agir) return;
    const b = etat.retour.blocs?.find((x) => x.id === agir.dataset.reponseIaAgir); if (!b || b.erreurs.length) return;
    agir.disabled = true;
    try {
      if (b.type === 'LEXIQUE') await auLexique(b);
      else if (b.type === 'VERSET') await duVerset(b);
      else if (b.type === 'COMMENTAIRE') await enCommentaire(b, etat);
      else await nouvelArticle(b, etat);
    } catch (er) { avis(`Je n’ai pas pu continuer : ${messageErreur(er)}`); } finally { agir.disabled = false; }
  });
}
