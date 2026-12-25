// Propositions de modification d'un article (lot 5b ; maquette docs/maquettes/proposer-modification.html).
// - Sous l'article (zone [data-propositions]) : crédit « Amélioré avec la proposition de X » ; pour un autre membre, le
//   bouton « ✎ Proposer une modification » ; pour l'auteur (ou l'admin), les propositions en attente à comparer.
// - Fenêtre de proposition : titre, texte (éditeur commun sans images), « Pourquoi ce changement ? » ; brouillon gardé.
// - Fenêtre de décision : avant / après, motif de refus, Refuser / Accepter (l'article, sa version et le crédit sont
//   écrits dans le même lot).
// - Page #/propositions (« Mes propositions »). Calculs purs : propositions-outils.js.
import { firebase, avecDelai, lireDelai } from './firebase.js';
import { session, ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper, dateCourte, messageErreur } from './commentaires-format.js';
import { direDans, avis } from './avis.js';
import { ampouleTitre } from './aides-outils.js';
import { assainisseur, texteBrut } from './articles-assainir.js';
import { barreRiche, creerEditeurRiche } from './editeur-riche.js';
import {
  LIMITE_POURQUOI, LIBELLES_STATUT, idProposition, peutProposer, peutDecider, verifierProposition, documentProposition,
  diffLignes, lignesChangees, diffHtml, articleChange, creditTexte,
} from './propositions-outils.js';

const AIDE_PROPOSER = `<p>Tu as repéré une faute, une imprécision ou une meilleure formulation ? Propose le <b>titre</b> et le <b>texte</b> corrigés.</p>
  <p>L’article ne change <b>jamais</b> sans son auteur : il compare, puis accepte ou refuse en te disant pourquoi. Tu es prévenu de sa décision, et si c’est accepté ton nom apparaît sous l’article.</p>
  <p>Une seule proposition à la fois par article. Tu peux la retirer tant qu’elle attend.</p>`;
const AIDE_DECIDER = `<p>À gauche, ce qui est écrit aujourd’hui ; en couleur, ce que le membre propose : <b>retiré</b> (barré) et <b>ajouté</b>.</p>
  <p><b>Accepter</b> met ton article à jour et garde l’ancienne version dans l’historique. <b>Refuser</b> demande un motif, que le membre verra.</p>`;

const cleBrouillon = (articleId) => `alfamousProposition:${articleId}`;
const lireBrouillon = (articleId) => { try { return JSON.parse(localStorage.getItem(cleBrouillon(articleId)) || 'null'); } catch { return null; } };
const garderBrouillon = (articleId, d) => { try { localStorage.setItem(cleBrouillon(articleId), JSON.stringify(d)); } catch { /* stockage plein : tant pis */ } };
const effacerBrouillon = (articleId) => { try { localStorage.removeItem(cleBrouillon(articleId)); } catch { /* rien */ } };

const uidMoi = () => session.utilisateur?.uid || null;
const lienArticle = (p) => `#/article/${encodeURIComponent(p.articleSlug || p.article)}`;
const carteHtml = (p, { auteur = false } = {}) => `<div class="prop-carte" data-prop="${echapper(p.id)}">
  <h3>${auteur ? `Proposition de ${echapper(p.parNom)}` : `<a href="${lienArticle(p)}">${echapper(p.articleTitre)}</a>`}
    <span class="prop-etat ${p.statut}">${LIBELLES_STATUT[p.statut] || echapper(p.statut)}</span></h3>
  <p class="aide">envoyée le ${dateCourte(p.creeLe)}${p.decideLe ? ` · décidée le ${dateCourte(p.decideLe)}` : ''}</p>
  <p><b>Pourquoi :</b> « ${echapper(p.pourquoi)} »</p>
  ${p.statut === 'refusee' && p.motif ? `<p class="prop-motif"><b>Motif du refus :</b> ${echapper(p.motif)}</p>` : ''}
  <div class="prop-actions">
    ${auteur ? '<button type="button" class="btn principal" data-decider>Comparer et décider</button>' : ''}
    ${!auteur && p.statut === 'attente' ? '<button type="button" class="btn" data-retirer>Retirer ma proposition</button>' : ''}
  </div></div>`;

async function lirePropositions(contrainte) {
  const { db, F } = await firebase();
  const snap = await lireDelai(F.getDocs(F.query(F.collection(db, 'propositions'), ...contrainte(F))));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((x, y) => (y.creeLe?.toMillis?.() || 0) - (x.creeLe?.toMillis?.() || 0));
}

// ---------- Sous l'article ----------
export async function chargerPropositions(zone, a, apres) {
  if (!zone || !a?.id) return;
  const { db, F } = await firebase();
  const parts = [];
  // Crédits : visibles de tous.
  try {
    const snap = await lireDelai(F.getDocs(F.collection(db, `articles/${a.id}/credits`)));
    const texte = creditTexte(snap.docs.map((d) => ({ parNom: d.data().parNom, leMs: d.data().le?.toMillis?.() || 0 })));
    if (texte) parts.push(`<p class="prop-credit">✎ ${echapper(texte)}</p>`);
  } catch { /* le crédit est un plus : sans lui, l'article reste lisible */ }
  let proposee = null; let recues = [];
  try {
    if (peutProposer(a, session)) proposee = (await lireDelai(F.getDoc(F.doc(db, `propositions/${idProposition(a.id, uidMoi())}`)))).data() || null;
    if (peutDecider(a, session)) {
      recues = (await lirePropositions((F2) => [F2.where('article', '==', a.id), F2.where('articleAuteurUid', '==', a.auteurUid), F2.where('statut', '==', 'attente')]));
    }
  } catch (e) {
    parts.push(`<p class="message" role="alert">Les propositions ne se chargent pas : ${echapper(messageErreur(e))} <button type="button" class="lien-bouton" data-reessayer>Réessayer</button></p>`);
  }
  if (peutProposer(a, session)) {
    if (proposee?.statut === 'attente') {
      parts.push(`<div class="prop-carte"><p><b>Ta proposition est en attente.</b> ${echapper(a.auteurNom)} la lira et décidera : tu seras prévenu.</p>
        <div class="prop-actions"><button type="button" class="btn" data-retirer-ma>Retirer ma proposition</button></div></div>`);
    } else {
      const refusee = proposee?.statut === 'refusee';
      parts.push(`<p class="actions-art">${refusee ? `<span class="aide">Ta dernière proposition a été refusée${proposee.motif ? ` : ${echapper(proposee.motif)}` : ''}.</span><br>` : ''}
        <button type="button" class="btn" data-proposer>✎ Proposer une modification</button>${ampouleTitre('Proposer une modification', AIDE_PROPOSER)}</p>`);
    }
  }
  if (recues.length) {
    parts.push(`<h2>Propositions sur ton article</h2><div class="prop-liste">${recues.map((p) => carteHtml(p, { auteur: true })).join('')}</div>`);
  }
  zone.innerHTML = parts.join('');
  zone.querySelector('[data-reessayer]')?.addEventListener('click', () => chargerPropositions(zone, a, apres));
  zone.querySelector('[data-proposer]')?.addEventListener('click', () => fenetreProposer(a, proposee, apres));
  zone.querySelector('[data-retirer-ma]')?.addEventListener('click', (e) => retirer(idProposition(a.id, uidMoi()), e.currentTarget, apres));
  zone.querySelectorAll('[data-decider]').forEach((b) => b.addEventListener('click', () => {
    const p = recues.find((x) => x.id === b.closest('[data-prop]').dataset.prop);
    if (p) fenetreDecision(p, a, apres);
  }));
}

async function retirer(id, bouton, apres) {
  bouton.disabled = true;
  try {
    const { db, F } = await firebase();
    await avecDelai(F.deleteDoc(F.doc(db, `propositions/${id}`)));
    avis('Ta proposition est retirée.');
    apres?.();
  } catch (e) { bouton.disabled = false; avis(messageErreur(e)); }
}

// ---------- Fenêtre « Proposer une modification » ----------
async function fenetreProposer(a, existante, apres) {
  const assainir = await assainisseur();
  const brouillon = lireBrouillon(a.id);
  const titre0 = brouillon?.titre ?? a.titre ?? '';
  const corps0 = brouillon?.corps ?? a.corps ?? '';
  ouvrirFenetre(`<h2>Proposer une modification ${ampouleTitre('Proposer une modification', AIDE_PROPOSER)}</h2>
    <p class="aide">Article « ${echapper(a.titre)} » de ${echapper(a.auteurNom)}. Il ne change que si l’auteur accepte.</p>
    <form class="form-prop" novalidate>
      <label>Titre<input name="titre" maxlength="200" required value="${echapper(titre0)}"></label>
      <label id="prop-lib-texte">Texte</label>
      ${barreRiche('article')}
      <div class="zone-ed corps-art prop-zone" contenteditable="true" spellcheck="true" role="textbox" aria-multiline="true" aria-labelledby="prop-lib-texte" data-aide="non"></div>
      <label>Pourquoi ce changement ?<textarea name="pourquoi" rows="3" maxlength="${LIMITE_POURQUOI}" required placeholder="Ex. : le verset 2:153 est cité deux fois ; la deuxième citation est celle de 2:155.">${echapper(brouillon?.pourquoi ?? '')}</textarea></label>
      <p class="aide">Obligatoire, ${LIMITE_POURQUOI} caractères au plus. L’auteur la lit avant de comparer.${brouillon ? ' Ton brouillon est retrouvé.' : ' Ton brouillon est gardé sur cet appareil si tu fermes la fenêtre.'}</p>
      <p class="form-msg" role="alert"></p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="submit" class="btn principal">Envoyer ma proposition</button></div>
    </form>`);
  const f = document.querySelector('#fenetre');
  f.classList.add('large');
  const form = f.querySelector('.form-prop');
  const zone = form.querySelector('.zone-ed');
  const msg = form.querySelector('.form-msg');
  // Barre sans ce qu'une proposition ne peut pas porter : images, fichiers, tableau, encadré, verset, import, mode HTML.
  form.querySelectorAll('[data-action="image"], [data-action="tableau"], [data-action="encadre"], [data-action="verset"], [data-action="importer"], .modes')
    .forEach((x) => x.remove());
  const refuser = () => { throw new Error('Les images et les fichiers sont à ajouter par l’auteur.'); };
  const ed = creerEditeurRiche({
    form, zone, assainir, dire: (t, erreur = false) => { msg.style.color = erreur ? '' : 'var(--discret)'; msg.textContent = t; },
    envoyerImage: refuser, joindre: async (fichier, refuses) => { refuses.push('Les fichiers sont à ajouter par l’auteur.'); return false; },
    dejaIci: (src) => /^\/v0\/b\/|firebasestorage/.test(src), garderDistantes: true, tailleImage: 0, actions: {},
  });
  ed.poser(corps0);
  let timer = null;
  const sauver = () => {
    clearTimeout(timer);
    timer = setTimeout(() => garderBrouillon(a.id, { titre: form.titre.value, corps: ed.contenu(), pourquoi: form.pourquoi.value }), 400);
  };
  form.addEventListener('input', sauver);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    msg.style.color = ''; msg.textContent = '';
    const corps = ed.contenu();
    const probleme = verifierProposition({ article: a, titre: form.titre.value, corps, pourquoi: form.pourquoi.value, existante });
    if (probleme) { direDans(msg, probleme); return; }
    if (navigator.onLine === false) { garderBrouillon(a.id, { titre: form.titre.value, corps, pourquoi: form.pourquoi.value }); direDans(msg, 'Pas de connexion : ta proposition est gardée sur cet appareil. Envoie-la quand le réseau revient.'); return; }
    const bouton = form.querySelector('[type="submit"]');
    bouton.disabled = true;
    try {
      const { db, F } = await firebase();
      const frais = await lireDelai(F.getDocFromServer(F.doc(db, `articles/${a.id}`)));
      const art = { id: a.id, ...frais.data() };
      if (art.statut !== 'publie') throw new Error('Cet article n’est plus publié : tu ne peux plus proposer de modification.');
      const doc = documentProposition({ article: art, titre: form.titre.value, corps: assainir(corps), pourquoi: form.pourquoi.value, uid: uidMoi(), nom: session.nom }, F.serverTimestamp());
      await avecDelai(F.setDoc(F.doc(db, `propositions/${idProposition(a.id, uidMoi())}`), doc));
      clearTimeout(timer);
      effacerBrouillon(a.id);
      fermerFenetre();
      avis(`Proposition envoyée : ${a.auteurNom} sera prévenu.`);
      apres?.();
    } catch (err) {
      bouton.disabled = false;
      const refus = err?.code === 'permission-denied' ? 'Ta proposition n’a pas pu être envoyée : tu en as peut-être déjà une en attente sur cet article, ou l’article a changé. Recharge la page puis réessaie.' : messageErreur(err);
      direDans(msg, refus);
    }
  });
  form.titre.focus();
}

// ---------- Fenêtre de décision (auteur ou admin) ----------
async function fenetreDecision(p, a, apres) {
  ouvrirFenetre(`<h2>Proposition de ${echapper(p.parNom)} ${ampouleTitre('Décider d’une proposition', AIDE_DECIDER)}</h2><p class="aide">Chargement…</p>`);
  let art;
  try {
    const { db, F } = await firebase();
    art = { id: a.id, ...(await lireDelai(F.getDocFromServer(F.doc(db, `articles/${a.id}`)))).data() };
  } catch (e) { ouvrirFenetre(`<h2>Proposition de ${echapper(p.parNom)}</h2><p class="message" role="alert">${echapper(messageErreur(e))}</p><div class="fenetre-bas"><button type="button" class="btn" data-fermer>Fermer</button></div>`); return; }
  const diff = diffLignes(art.corps || '', p.corps);
  const titreChange = String(art.titre).trim() !== String(p.titre).trim();
  ouvrirFenetre(`<h2>Proposition de ${echapper(p.parNom)} ${ampouleTitre('Décider d’une proposition', AIDE_DECIDER)}</h2>
    <p><b>Pourquoi :</b> « ${echapper(p.pourquoi)} »</p>
    ${articleChange(p, art) ? `<p class="prop-avert" role="status">⚠ Ton article a changé depuis cette proposition : le texte à gauche est celui d’aujourd’hui. Relis bien avant d’accepter.</p>` : ''}
    ${titreChange ? `<p class="prop-titre-diff"><b>Titre :</b> <s>${echapper(art.titre)}</s> → <b>${echapper(p.titre)}</b></p>` : '<p class="aide">Le titre ne change pas.</p>'}
    ${diffHtml(diff)}
    <p class="aide">${lignesChangees(diff)} ligne${lignesChangees(diff) > 1 ? 's' : ''} changée${lignesChangees(diff) > 1 ? 's' : ''}.</p>
    <form class="form-decision" novalidate>
      <label>Motif du refus (seulement si tu refuses)<textarea name="motif" rows="2" maxlength="500"></textarea></label>
      <p class="form-msg" role="alert"></p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button>
        <button type="button" class="btn danger" data-refuser>Refuser</button>
        <button type="button" class="btn principal" data-accepter>Accepter et mettre à jour mon article</button></div>
    </form>
    ${session.niveau >= 3 && art.auteurUid !== uidMoi() ? '<p class="aide">Tu décides à la place de l’auteur (rattrapage de l’admin).</p>' : ''}`);
  const f = document.querySelector('#fenetre');
  f.classList.add('large');
  const form = f.querySelector('.form-decision');
  const msg = form.querySelector('.form-msg');
  const boutons = [...form.querySelectorAll('button')];
  const occupe = (oui) => boutons.forEach((b) => { b.disabled = oui; });
  form.querySelector('[data-refuser]').addEventListener('click', async () => {
    const motif = form.motif.value.trim();
    if (!motif) { direDans(msg, 'Écris le motif du refus : le membre le verra.'); form.motif.focus(); return; }
    occupe(true);
    try {
      const { db, F } = await firebase();
      await avecDelai(F.updateDoc(F.doc(db, `propositions/${p.id}`), {
        statut: 'refusee', motif, decideLe: F.serverTimestamp(), decidePar: uidMoi(), decideParNom: session.nom,
      }));
      fermerFenetre(); avis(`Proposition refusée : ${p.parNom} verra ton motif.`); apres?.();
    } catch (e) { occupe(false); direDans(msg, messageErreur(e)); }
  });
  form.querySelector('[data-accepter]').addEventListener('click', async () => {
    occupe(true);
    try {
      await accepter(p, art);
      fermerFenetre(); avis(`Proposition acceptée : ton article est mis à jour, avec le crédit de ${p.parNom}.`); apres?.();
    } catch (e) { occupe(false); direDans(msg, messageErreur(e)); }
  });
}

// Accepter : article, version, brouillon de travail, proposition et crédit dans un même lot (testé : tests/regles/propositions.test.mjs).
async function accepter(p, art) {
  const assainir = await assainisseur();
  const corps = assainir(p.corps);
  if (!texteBrut(corps)) throw new Error('Le texte proposé est vide après nettoyage.');
  const { db, F } = await firebase();
  const frais = (await lireDelai(F.getDocFromServer(F.doc(db, `articles/${art.id}`)))).data();
  if (frais.statut !== 'publie') throw new Error('Cet article n’est plus publié.');
  const n = (frais.nbVersions || 0) + 1;
  const ts = F.serverTimestamp();
  const lot = F.writeBatch(db);
  lot.update(F.doc(db, `articles/${art.id}`), { titre: p.titre, corps, statut: 'publie', modifieLe: ts, republieLe: ts, nbVersions: n });
  lot.set(F.doc(db, `articles/${art.id}/versions/${n}`), {
    titre: p.titre, corps, resume: frais.resume, famille: frais.famille, libelles: frais.libelles || [],
    le: ts, parUid: uidMoi(), parNom: session.nom, publiee: true,
  });
  // Le brouillon de travail de l'auteur suit : sinon sa prochaine publication effacerait le changement accepté.
  const atelier = await lireDelai(F.getDocFromServer(F.doc(db, `articles/${art.id}/atelier/brouillon`))).catch(() => null);
  if (atelier?.exists()) lot.update(F.doc(db, `articles/${art.id}/atelier/brouillon`), { titre: p.titre, corps, majLe: ts, majPar: uidMoi() });
  lot.update(F.doc(db, `propositions/${p.id}`), { statut: 'acceptee', motif: null, decideLe: ts, decidePar: uidMoi(), decideParNom: session.nom });
  lot.set(F.doc(db, `articles/${art.id}/credits/${p.parUid}_${n}`), { proposition: p.id, parUid: p.parUid, parNom: p.parNom, le: ts });
  await avecDelai(lot.commit());
  document.dispatchEvent(new CustomEvent('articles-changes'));
}

// ---------- Page « Mes propositions » ----------
export async function routePropositions(contenu) {
  if (location.hash !== '#/propositions') return false;
  document.title = 'Mes propositions — Alfamous';
  const entete = `<div class="titre"><h1>Mes propositions</h1>${ampouleTitre('Mes propositions', '<p>Les modifications que tu as proposées aux articles des autres membres : <b>en attente</b>, <b>acceptées</b> ou <b>refusées</b> (avec le motif). Tu peux retirer une proposition tant qu’elle attend.</p>')}<span class="resume"></span></div>`;
  if (!session.pret) { contenu.innerHTML = `${entete}<p class="message">Chargement…</p>`; return true; }
  if (!session.utilisateur || session.niveau < 1) {
    contenu.innerHTML = `${entete}<p class="message">Connecte-toi avec un courriel vérifié pour voir tes propositions. <button class="btn principal" data-compte="connexion">Se connecter</button></p>`;
    return true;
  }
  const dessiner = async () => {
    contenu.innerHTML = `${entete}<p class="message">Chargement…</p>`;
    let liste;
    try { liste = await lirePropositions((F) => [F.where('parUid', '==', uidMoi())]); } catch (e) {
      contenu.innerHTML = `${entete}<p class="message" role="alert">${echapper(messageErreur(e))} <button type="button" class="btn" data-reessayer>Réessayer</button></p>`;
      contenu.querySelector('[data-reessayer]').addEventListener('click', dessiner);
      return;
    }
    contenu.innerHTML = `${entete}${liste.length
      ? `<div class="prop-liste">${liste.map((p) => carteHtml(p)).join('')}</div>`
      : '<p class="message">Tu n’as encore rien proposé. Ouvre l’article d’un autre membre et touche « ✎ Proposer une modification » pour corriger une faute ou une formulation.</p>'}`;
    contenu.querySelector('.resume').textContent = liste.length ? `${liste.length} proposition${liste.length > 1 ? 's' : ''}` : '';
    contenu.querySelectorAll('[data-retirer]').forEach((b) => b.addEventListener('click', () => retirer(b.closest('[data-prop]').dataset.prop, b, dessiner)));
  };
  await dessiner();
  return true;
}
