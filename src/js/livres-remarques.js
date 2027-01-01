// Biblio › Livres › chapitre : remarques ancrées (bulles), comme les commentaires de Word.
// Maquette docs/maquettes/livres-remarques.html, validée par l'auteur le 12 déc. 2026.
// - Une remarque est rangée À CÔTÉ du chapitre (livresTravail/{id}/chapitres/{cid}/remarques/{rid}), jamais dans son HTML :
//   le passage est retrouvé à l'affichage (citation + contexte) et surligné par-dessus (CSS Custom Highlight API).
// - Ordinateur : colonne de droite en onglets Remarques | Contexte ; les bulles s'alignent sur leur passage.
// - Téléphone (≤ 900 px) : pastille 💬 Rn au bout du passage ; la bulle s'ouvre sous le passage, par-dessus le texte.
// - Fil de réponses signé (« Signé : <nom> / Claude »), ouverte / résolue, orphelines, réponses de Claude collées
//   depuis le Dossier pour IA (bloc « Réponses aux remarques »), remarques NOUVELLES de Claude (bloc « Remarques de Claude »,
//   demande du 12 déc. 2026) ancrées sur leur passage, avec un type facultatif (Changé, Question, À vérifier) et un filtre.
// Fonctions pures : livres-remarques-outils.js ; règles : firestore.rules (remarqueValide).
import { avis } from './avis.js';
import { firebase, avecDelai, lireDelai } from './firebase.js';
import { session, ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper, enrichir, dateCourte, messageErreur } from './commentaires-format.js';
import { ampouleTitre } from './aides-outils.js';
import {
  LIMITES_REMARQUES, blocsDe, creerAncre, trouverAncre, rangeDans, selectionVersPassage, classer, ouvertes, prochainNumero,
  placerBulles, sectionDossier, lireReponses, textesDesBlocs, lireRemarquesClaude, trouverPassage, TYPES_REMARQUE,
} from './livres-remarques-outils.js';

const lienRequete = (q) => `#/q/${encodeURIComponent(q)}`;
const texteHtml = (t) => enrichir(t, lienRequete).replace(/\n/g, '<br>');
const quandHtml = (q) => {
  const d = q?.toDate ? q.toDate() : typeof q === 'number' ? new Date(q) : null;
  return d ? `${dateCourte(d)}, ${d.toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' })}` : 'à l\'instant';
};
const telephone = () => matchMedia('(max-width: 900px)').matches;
const HL = typeof CSS !== 'undefined' && CSS.highlights && typeof Highlight !== 'undefined';
const CLE_ONGLET = 'alfamous1.livres.colonne';

const AIDE = `<p><b>Remarque</b> : sélectionne un passage du texte, puis « 💬 Remarque » (barre, colonne ou petit bouton sur la sélection ;
  Ctrl+Alt+M). Le passage est surligné ; la remarque ne fait <b>jamais</b> partie du texte, ni de l'export du livre propre.</p>
  <p><b>Fil</b> : Répondre (signé de ton nom ou « Claude »), Résoudre, Rouvrir. Une remarque dont le passage a disparu devient
  <b>orpheline</b> : rattache-la à une nouvelle sélection, ou résous-la.</p>
  <p><b>Claude</b> : « Préparer pour mon IA », dans le chapitre, contient les remarques ouvertes. Recolle sa réponse avec « Coller la réponse de mon IA » :
  seuls les blocs « Réponses aux remarques » ([R1] …) et « Remarques de Claude » sont lus.</p>
  <p><b>Remarques de Claude</b> : une ligne par remarque, <code>[N1] [Question] « passage exact » : texte</code>. Chacune devient une
  remarque ouverte signée Claude, sur la première occurrence du passage (accents, apostrophes et espaces tolérés) ; passage
  introuvable : remarque orpheline. Type facultatif : [Changé], [Question], [À vérifier] ; le menu Type filtre les remarques.</p>
  <p><b>Word</b> : Exporter › Version de relecture met les remarques en commentaires Word.</p>`;

// o : { atelier (élément .atelier), form, ed (éditeur riche), zone (contenteditable), colonne (div de la colonne de droite),
//   livre, c (chapitre), chapitres, surCompte(n) (compteurs du sommaire et du livre) }.
export async function equiperRemarques(o) {
  const { form, zone, colonne, livre, c } = o;
  const chemin = `livresTravail/${livre.id}/chapitres/${c.id}/remarques`;
  const pan = zone.closest('.pan-chap');
  pan.classList.add('avec-remarques');
  let remarques = [];
  let filtre = 'ouvertes';           // ouvertes | toutes | aucune
  let filtreType = '';               // '' (tous) | change | question | verifier | sans
  let active = null;                 // id de la remarque active
  let passage = null;                // sélection courante { bloc, debut, fin, coupee }
  let nouvelle = null;               // remarque en cours d'écriture { ancre, passage }
  let edition = null;                // { id, champ: 'texte' | numéro de réponse } en cours de modification
  let repondre = null;               // id de la remarque dont le formulaire de réponse est ouvert
  let positions = new Map();         // id → { bloc, debut, fin } (absent : orpheline)
  let ouvertMobile = null;           // id de la bulle ouverte sous le passage (téléphone)

  // ---------- Colonne : onglets Remarques | Contexte ----------
  const onglets = colonne.querySelector('.onglets-col');
  const panR = colonne.querySelector('[data-col-pan="remarques"]');
  const choisirOnglet = (k, garder = true) => {
    onglets.querySelectorAll('[data-col]').forEach((b) => { const ok = b.dataset.col === k; b.classList.toggle('actif', ok); b.setAttribute('aria-selected', String(ok)); });
    colonne.querySelectorAll('[data-col-pan]').forEach((p) => { p.hidden = p.dataset.colPan !== k; });
    colonne.classList.toggle('sur-remarques', k === 'remarques');
    if (garder) try { localStorage.setItem(CLE_ONGLET, k); } catch { /* stockage refusé */ }
    planifier();
  };
  onglets.addEventListener('click', (e) => { const b = e.target.closest('[data-col]'); if (b) choisirOnglet(b.dataset.col); });

  // Calque des pastilles et des bulles du téléphone, et petit bouton sur la sélection : hors de la zone d'écriture.
  const calque = document.createElement('div');
  calque.className = 'calque-remarques';
  calque.setAttribute('aria-live', 'polite');
  pan.append(calque);
  const boutonSel = document.createElement('button');
  boutonSel.type = 'button'; boutonSel.className = 'btn principal bouton-sel-remarque'; boutonSel.hidden = true;
  boutonSel.innerHTML = '💬 Ajouter une remarque';
  pan.append(boutonSel);
  // Bouton de la barre de l'éditeur.
  const barre = form.querySelector('.barre-ed');
  const boutonBarre = document.createElement('button');
  boutonBarre.type = 'button'; boutonBarre.dataset.remarque = 'ajouter'; boutonBarre.className = 'bouton-remarque';
  boutonBarre.title = 'Sélectionne d\'abord un passage (Ctrl+Alt+M)'; boutonBarre.disabled = true;
  boutonBarre.innerHTML = '💬 <span class="long">Remarque</span>';
  const sepBarre = document.createElement('span'); sepBarre.className = 'sep';
  barre?.querySelector('.modes') ? barre.querySelector('.modes').before(sepBarre, boutonBarre) : barre?.append(sepBarre, boutonBarre);
  for (const b of [boutonSel, boutonBarre]) b.addEventListener('mousedown', (e) => e.preventDefault()); // garde la sélection

  // ---------- Données ----------
  async function charger() {
    const { db, F } = await firebase();
    const s = await lireDelai(F.getDocs(F.collection(db, chemin)));
    remarques = s.docs.map((d) => ({ id: d.id, ...d.data() }));
  }
  // Écrit une remarque (ou la supprime) et met à jour les compteurs du chapitre et du livre, en une fois.
  async function ecrire(id, donnees, { supprimer = false } = {}) {
    const { db, F } = await firebase();
    const lot = F.writeBatch(db);
    const ref = id ? F.doc(db, `${chemin}/${id}`) : F.doc(F.collection(db, chemin));
    const apres = supprimer ? remarques.filter((r) => r.id !== id) : [...remarques.filter((r) => r.id !== ref.id), { id: ref.id, ...donnees }];
    if (supprimer) lot.delete(ref);
    else lot.set(ref, { ...donnees, uid: session.utilisateur.uid, modifieLe: F.serverTimestamp(), ...(id ? {} : { creeLe: F.serverTimestamp() }) }, { merge: !!id });
    const n = ouvertes(apres);
    const numeroMax = Math.max(c.remarquesN || 0, ...apres.map((r) => r.numero || 0));
    lot.update(F.doc(db, `livresTravail/${livre.id}/chapitres/${c.id}`), { remarquesOuvertes: n, remarquesN: numeroMax, modifieLe: F.serverTimestamp() });
    const total = o.chapitres.reduce((s, x) => s + (x.id === c.id ? n : (x.remarquesOuvertes || 0)), 0);
    lot.update(F.doc(db, `livresTravail/${livre.id}`), { remarquesOuvertes: total, modifieLe: F.serverTimestamp() });
    await avecDelai(lot.commit(), 15000);
    c.remarquesOuvertes = n; c.remarquesN = numeroMax; livre.remarquesOuvertes = total;
    await charger();
    o.surCompte?.(n, total);
    return ref.id;
  }
  const signature = (par) => (par === 'claude' ? { par: 'claude', nom: 'Claude' } : { par: 'membre', nom: (session.nom || 'Auteur').slice(0, 100) });

  // ---------- Positions dans le texte ----------
  const textes = () => blocsDe(zone).map((b) => b.textContent);
  const rangeDe = (p) => { const b = blocsDe(zone)[p.bloc]; return b ? rangeDans(document, b, p.debut, p.fin) : null; };
  const bonType = (r) => !filtreType || (filtreType === 'sans' ? !r.type : r.type === filtreType);
  const visibles = () => (filtre === 'aucune' ? [] : remarques.filter((r) => (filtre === 'toutes' || r.statut !== 'resolue') && bonType(r)));
  function calculer() {
    const t = textes();
    positions = new Map();
    for (const r of remarques) { const p = trouverAncre(t, r.ancre); if (p) positions.set(r.id, p); }
  }

  // ---------- Surlignage (par-dessus le texte : rien n'est écrit dans le chapitre) ----------
  function surligner() {
    if (!HL) return;
    const normal = []; const act = []; const resolu = [];
    for (const r of visibles()) {
      const p = positions.get(r.id); if (!p) continue;
      const rg = rangeDe(p); if (!rg) continue;
      (r.id === active ? act : r.statut === 'resolue' ? resolu : normal).push(rg);
    }
    if (nouvelle) { const rg = rangeDe(nouvelle.passage); if (rg) act.push(rg); }
    CSS.highlights.set('remarque', new Highlight(...normal));
    CSS.highlights.set('remarque-active', new Highlight(...act));
    CSS.highlights.set('remarque-resolue', new Highlight(...resolu));
  }
  const effacerSurlignage = () => { if (HL) for (const k of ['remarque', 'remarque-active', 'remarque-resolue']) CSS.highlights.delete(k); };

  // ---------- Bulles ----------
  function bulleHtml(r, { orpheline = false, mobile = false } = {}) {
    if (r.id === '_nouvelle') {
      return `<div class="bulle-r active nouvelle" data-r="_nouvelle">
        <div class="ligne-r"><span class="num-r">R${r.numero}</span><b>Nouvelle remarque</b></div>
        <div class="cite-r">sur « ${echapper(r.ancre.citation.slice(0, 160))}${r.ancre.citation.length > 160 ? '…' : ''} »</div>
        <form class="form-remarque" data-form="nouvelle"><label class="cache-visuel" for="r-nouvelle">Texte de la remarque</label>
          <textarea id="r-nouvelle" name="texte" rows="3" maxlength="${LIMITES_REMARQUES.texte}" required placeholder="Ta remarque (ne fera pas partie du texte)"></textarea>
          ${signeHtml()}
          <div class="bas-r"><button type="button" class="btn" data-r-action="annuler-nouvelle">Annuler</button><button class="btn principal">Enregistrer</button></div></form></div>`;
    }
    const resolue = r.statut === 'resolue';
    const editeTexte = edition?.id === r.id && edition.champ === 'texte';
    const reps = (r.reponses || []).map((x, i) => (edition?.id === r.id && edition.champ === i
      ? `<div class="rep-r"><form class="form-remarque" data-form="modifier-rep" data-i="${i}"><textarea name="texte" rows="2" maxlength="${LIMITES_REMARQUES.texte}" required>${echapper(x.texte)}</textarea>
          <div class="bas-r"><button type="button" class="btn" data-r-action="annuler-edition">Annuler</button><button class="btn principal">Enregistrer</button></div></form></div>`
      : `<div class="rep-r${x.par === 'claude' ? ' claude' : ''}"><div class="ligne-r"><span class="qui-r">${echapper(x.nom || 'Auteur')}</span>${x.via ? `<span class="via-r">· via ${echapper(x.via)}</span>` : ''}<span class="quand-r">${quandHtml(x.quand)}</span>
          <span class="outils-rep"><button type="button" data-r-action="modifier-rep" data-i="${i}" title="Modifier cette réponse" aria-label="Modifier cette réponse">✎</button><button type="button" data-r-action="supprimer-rep" data-i="${i}" title="Supprimer cette réponse" aria-label="Supprimer cette réponse">🗑</button></span></div>
          <div class="txt-r">${texteHtml(x.texte)}</div></div>`)).join('');
    return `<div class="bulle-r${r.id === active ? ' active' : ''}${resolue ? ' resolue' : ''}${orpheline ? ' orpheline' : ''}" data-r="${r.id}" tabindex="-1">
      ${mobile ? '<button type="button" class="fermer-r" data-r-action="fermer-mobile" aria-label="Fermer">×</button>' : ''}
      <div class="ligne-r"><span class="num-r">R${r.numero}</span>${r.type && TYPES_REMARQUE[r.type] ? `<span class="type-r t-${r.type}">${TYPES_REMARQUE[r.type]}</span>` : ''}<span class="qui-r">${echapper(r.nom || 'Auteur')}</span><span class="quand-r">${quandHtml(r.dateOrigine ?? r.creeLe)}</span>
        <span class="statut-r ${resolue ? 'res' : 'ouv'}">${resolue ? `résolue${r.resoluLe ? ` le ${dateCourte(r.resoluLe)}` : ''}` : 'ouverte'}</span></div>
      ${orpheline ? `<div class="cite-r barre-r">« ${echapper(r.ancre?.citation || '')} » <small>— passage supprimé du texte</small></div>`
        : `<div class="cite-r">sur « ${echapper((r.ancre?.citation || '').slice(0, 120))}${(r.ancre?.citation || '').length > 120 ? '…' : ''} »</div>`}
      ${editeTexte ? `<form class="form-remarque" data-form="modifier"><textarea name="texte" rows="3" maxlength="${LIMITES_REMARQUES.texte}" required>${echapper(r.texte)}</textarea>
          <div class="bas-r"><button type="button" class="btn" data-r-action="annuler-edition">Annuler</button><button class="btn principal">Enregistrer</button></div></form>`
        : `<div class="txt-r">${texteHtml(r.texte)}</div>`}
      ${reps}
      ${repondre === r.id ? `<div class="rep-r"><form class="form-remarque" data-form="repondre"><label class="cache-visuel" for="r-rep-${r.id}">Réponse</label>
          <textarea id="r-rep-${r.id}" name="texte" rows="2" maxlength="${LIMITES_REMARQUES.texte}" required placeholder="Ta réponse"></textarea>
          ${signeHtml()}
          <div class="bas-r"><button type="button" class="btn" data-r-action="annuler-reponse">Annuler</button><button class="btn principal">Répondre</button></div></form></div>` : ''}
      <div class="act-r">
        ${resolue ? '' : `<button type="button" data-r-action="repondre"${repondre === r.id ? ' disabled' : ''}>Répondre</button>`}
        ${resolue ? '<button type="button" data-r-action="rouvrir">↺ Rouvrir</button>' : '<button type="button" data-r-action="resoudre">✔ Résoudre</button>'}
        ${orpheline ? `<button type="button" data-r-action="rattacher"${passage ? '' : ' disabled title="Sélectionne d\'abord le nouveau passage dans le texte"'}>Rattacher à la sélection</button>` : ''}
        <details class="plus-r"><summary title="Modifier, Supprimer" aria-label="Plus d'actions">⋯</summary><div>
          <button type="button" data-r-action="modifier">Modifier la remarque</button><button type="button" data-r-action="supprimer">Supprimer la remarque</button></div></details>
      </div></div>`;
  }
  const signeHtml = () => `<label class="signe-r">Signé : <select name="par"><option value="membre">${echapper(session.nom || 'moi')}</option><option value="claude">Claude</option></select></label>`;

  function dessinerColonne() {
    const ouv = ouvertes(remarques);
    onglets.querySelector('.compte-r').textContent = ouv || '';
    onglets.querySelector('.compte-r').hidden = !ouv;
    const vis = visibles();
    const orphelines = classer(vis.filter((r) => !positions.has(r.id)), positions);
    const enOrdre = classer(vis.filter((r) => positions.has(r.id)), positions);
    if (nouvelle) {
      const k = enOrdre.findIndex((r) => { const p = positions.get(r.id); return p.bloc > nouvelle.passage.bloc || (p.bloc === nouvelle.passage.bloc && p.debut > nouvelle.passage.debut); });
      enOrdre.splice(k < 0 ? enOrdre.length : k, 0, { id: '_nouvelle', numero: nouvelle.numero, ancre: nouvelle.ancre });
    }
    panR.innerHTML = `<div class="tete-r">
        <span class="filtre-r" role="group" aria-label="Remarques affichées">
          <button type="button" data-filtre="ouvertes" class="${filtre === 'ouvertes' ? 'actif' : ''}" aria-pressed="${filtre === 'ouvertes'}">Ouvertes ${ouv}</button>
          <button type="button" data-filtre="toutes" class="${filtre === 'toutes' ? 'actif' : ''}" aria-pressed="${filtre === 'toutes'}">Toutes ${remarques.length}</button>
          <button type="button" data-filtre="aucune" class="${filtre === 'aucune' ? 'actif' : ''}" aria-pressed="${filtre === 'aucune'}" title="Masquer les remarques pour relire le texte seul">Aucune</button></span>
        ${remarques.some((r) => r.type) || filtreType ? `<label class="filtre-type-r">Type <select data-filtre-type>
          <option value="">tous</option>${Object.entries(TYPES_REMARQUE).map(([k, v]) => `<option value="${k}"${filtreType === k ? ' selected' : ''}>${v} ${remarques.filter((r) => r.type === k).length}</option>`).join('')}
          <option value="sans"${filtreType === 'sans' ? ' selected' : ''}>sans type</option></select></label>` : ''}
        ${ampouleTitre('Remarques', AIDE)}
        <span class="boutons-r"><button type="button" class="btn" data-r-action="ajouter" ${passage ? '' : 'disabled title="Sélectionne d\'abord un passage du texte"'}>+ Remarque</button>
          <button type="button" class="btn" data-r-action="coller" title="Réponses aux remarques et Remarques de Claude">Coller la réponse de mon IA</button></span>
      </div>
      ${orphelines.length ? `<div class="orphelines-r"><p class="aide">⚠ ${orphelines.length} orpheline${orphelines.length > 1 ? 's' : ''} : passage disparu du texte.</p>${orphelines.map((r) => bulleHtml(r, { orpheline: true })).join('')}</div>` : ''}
      <div class="marge-r">${enOrdre.map((r) => bulleHtml(r)).join('')}</div>
      ${!remarques.length && !nouvelle ? '<p class="aide vide-r">Aucune remarque. Sélectionne un passage du texte, puis « 💬 Remarque ».</p>' : ''}
      ${filtre === 'aucune' && remarques.length ? '<p class="aide vide-r">Remarques masquées : le texte se relit seul.</p>' : ''}`;
    if (filtre === 'aucune') panR.querySelector('.marge-r').innerHTML = '';
    placer();
  }

  // Ordinateur : chaque bulle à la hauteur de son passage, sans chevauchement.
  function placer() {
    const marge = panR.querySelector('.marge-r');
    if (!marge) return;
    const bulles = [...marge.querySelectorAll('.bulle-r')];
    bulles.forEach((b) => { b.style.marginTop = ''; });
    if (telephone() || panR.hidden || zone.hidden || !bulles.length) { marge.classList.remove('alignee'); return; }
    marge.classList.add('alignee');
    const haut = marge.getBoundingClientRect().top;
    const voulues = bulles.map((b) => {
      const p = b.dataset.r === '_nouvelle' ? nouvelle?.passage : positions.get(b.dataset.r);
      const rg = p && rangeDe(p);
      const rect = rg?.getClientRects()[0] || rg?.getBoundingClientRect();
      return rect ? Math.max(0, rect.top - haut - 6) : 0;
    });
    const places = placerBulles(voulues, bulles.map((b) => b.offsetHeight));
    let bas = 0;
    bulles.forEach((b, i) => { b.style.marginTop = `${Math.max(0, places[i] - bas)}px`; bas = Math.max(bas, places[i]) + b.offsetHeight; });
  }

  // Téléphone : pastilles au bout des passages, bulle ouverte sous le passage.
  function dessinerCalque() {
    calque.innerHTML = '';
    if (!telephone() || zone.hidden) return;
    const base = pan.getBoundingClientRect();
    const vis = visibles().filter((r) => positions.has(r.id));
    for (const r of vis) {
      const rg = rangeDe(positions.get(r.id));
      const rects = rg ? [...rg.getClientRects()] : [];
      const der = rects[rects.length - 1];
      if (!der) continue;
      const pastille = document.createElement('button');
      pastille.type = 'button'; pastille.className = `pastille-r${r.statut === 'resolue' ? ' resolue' : ''}${r.id === ouvertMobile ? ' active' : ''}`;
      pastille.dataset.ouvrir = r.id; pastille.textContent = `💬 R${r.numero}`;
      pastille.setAttribute('aria-label', `Remarque R${r.numero}`);
      // En exposant, au-dessus de la fin du passage : elle ne cache pas le texte qui suit.
      pastille.style.top = `${der.top - base.top - 15}px`;
      pastille.style.left = `${Math.max(0, Math.min(der.right - base.left - 8, base.width - 64))}px`;
      calque.append(pastille);
      if (r.id === ouvertMobile) {
        const boite = document.createElement('div');
        boite.className = 'bulle-mobile';
        boite.style.top = `${der.bottom - base.top + 8}px`;
        boite.innerHTML = bulleHtml(r, { mobile: true });
        calque.append(boite);
      }
    }
    if (nouvelle) {
      const rg = rangeDe(nouvelle.passage);
      const der = rg ? [...rg.getClientRects()].pop() : null;
      if (der) {
        const boite = document.createElement('div');
        boite.className = 'bulle-mobile';
        boite.style.top = `${der.bottom - base.top + 8}px`;
        boite.innerHTML = bulleHtml({ id: '_nouvelle', numero: nouvelle.numero, ancre: nouvelle.ancre });
        calque.append(boite);
        boite.querySelector('textarea')?.focus({ preventScroll: true });
      }
    }
  }

  function tout() { calculer(); surligner(); dessinerColonne(); dessinerCalque(); }
  let attente = null;
  function planifier() { clearTimeout(attente); attente = setTimeout(() => { if (zone.isConnected) tout(); }, 250); }

  // ---------- Sélection ----------
  function suivreSelection() {
    if (!zone.isConnected) { document.removeEventListener('selectionchange', suivreSelection); return; }
    const s = document.getSelection();
    const rg = s?.rangeCount ? s.getRangeAt(0) : null;
    const p = rg && !zone.hidden ? selectionVersPassage(document, zone, rg) : null;
    if (p) passage = p; else if (rg && zone.contains(rg.commonAncestorContainer)) passage = null; else if (!rg || !colonne.contains(rg.commonAncestorContainer)) passage = null;
    boutonBarre.disabled = !passage;
    boutonBarre.title = passage ? 'Ajouter une remarque sur la sélection (Ctrl+Alt+M)' : 'Sélectionne d\'abord un passage (Ctrl+Alt+M)';
    panR.querySelector('[data-r-action="ajouter"]')?.toggleAttribute('disabled', !passage);
    panR.querySelectorAll('[data-r-action="rattacher"]').forEach((b) => { b.disabled = !passage; });
    // Petit bouton sur la sélection (ordinateur : au-dessus ; téléphone : barre en bas de l'écran, hors du menu d'iOS).
    if (p && rg) {
      boutonSel.hidden = false;
      boutonSel.classList.toggle('bas-ecran', telephone());
      if (!telephone()) {
        const base = pan.getBoundingClientRect(); const r = rg.getBoundingClientRect();
        boutonSel.style.top = `${Math.max(0, r.top - base.top - 40)}px`;
        boutonSel.style.left = `${Math.max(0, Math.min(r.left - base.left, base.width - 220))}px`;
      } else { boutonSel.style.top = ''; boutonSel.style.left = ''; }
    } else boutonSel.hidden = true;
  }
  document.addEventListener('selectionchange', suivreSelection);

  function commencer() {
    if (!passage) { avis('Sélectionne d\'abord un passage du texte.'); return; }
    if (zone.hidden) { avis('Passe en mode Visuel pour ajouter une remarque.'); return; }
    if (passage.coupee) avis('La remarque vise un seul paragraphe : la sélection est ramenée à la fin du premier.');
    nouvelle = { passage: { ...passage }, ancre: creerAncre(textes(), passage.bloc, passage.debut, passage.fin), numero: prochainNumero(c.remarquesN, remarques) };
    if (filtre === 'aucune') filtre = 'ouvertes';
    boutonSel.hidden = true;
    document.getSelection()?.removeAllRanges();
    if (!telephone()) choisirOnglet('remarques', false);
    tout();
    if (!telephone()) panR.querySelector('[data-r="_nouvelle"] textarea')?.focus({ preventScroll: true });
  }
  boutonSel.addEventListener('click', commencer);
  boutonBarre.addEventListener('click', commencer);
  zone.addEventListener('keydown', (e) => { if (e.ctrlKey && e.altKey && (e.key === 'm' || e.key === 'M')) { e.preventDefault(); commencer(); } });

  // Clic dans un passage surligné : sa bulle devient active (téléphone : elle s'ouvre).
  zone.addEventListener('click', () => {
    const s = document.getSelection();
    if (!s?.isCollapsed || !s.rangeCount || filtre === 'aucune') return;
    const n = s.anchorNode; const k = s.anchorOffset;
    const r = visibles().find((x) => { const p = positions.get(x.id); const rg = p && rangeDe(p); try { return rg?.isPointInRange(n, k) && rg.toString().length; } catch { return false; } });
    if (!r) return;
    activer(r.id);
  });
  function activer(id, defiler = true) {
    active = id;
    if (telephone()) { ouvertMobile = id; surligner(); dessinerCalque(); return; }
    if (colonne.querySelector('[data-col="remarques"]').getAttribute('aria-selected') !== 'true') choisirOnglet('remarques', false);
    panR.querySelectorAll('.bulle-r').forEach((b) => b.classList.toggle('active', b.dataset.r === id));
    surligner();
    const b = panR.querySelector(`.bulle-r[data-r="${CSS.escape(id)}"]`);
    if (defiler && b) b.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  // ---------- Actions ----------
  const trouver = (el) => { const b = el.closest('[data-r]'); return b ? remarques.find((r) => r.id === b.dataset.r) || (b.dataset.r === '_nouvelle' ? { id: '_nouvelle' } : null) : null; };
  async function agir(e) {
    const f = e.target.closest('[data-filtre]');
    if (f) { filtre = f.dataset.filtre; ouvertMobile = null; tout(); return; }
    const o2 = e.target.closest('[data-ouvrir]');
    if (o2) { ouvertMobile = ouvertMobile === o2.dataset.ouvrir ? null : o2.dataset.ouvrir; active = ouvertMobile; surligner(); dessinerCalque(); return; }
    const b = e.target.closest('[data-r-action]');
    if (!b) {
      const bulle = e.target.closest('.bulle-r[data-r]');
      if (bulle && bulle.dataset.r !== '_nouvelle' && !e.target.closest('a, button, textarea, select, summary, form') && !telephone()) {
        activer(bulle.dataset.r, false);
        const p = positions.get(bulle.dataset.r); const rg = p && rangeDe(p);
        rg?.startContainer.parentElement?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
      return;
    }
    const r = trouver(b);
    const action = b.dataset.rAction;
    try {
      if (action === 'ajouter') commencer();
      else if (action === 'coller') fenetreColler();
      else if (action === 'annuler-nouvelle') { nouvelle = null; tout(); } else if (action === 'fermer-mobile') { ouvertMobile = null; active = null; surligner(); dessinerCalque(); } else if (action === 'repondre') { repondre = r.id; redessiner(r.id); } else if (action === 'annuler-reponse') { repondre = null; redessiner(r.id); } else if (action === 'annuler-edition') { edition = null; redessiner(r.id); } else if (action === 'modifier') { edition = { id: r.id, champ: 'texte' }; b.closest('details')?.removeAttribute('open'); redessiner(r.id); } else if (action === 'modifier-rep') { edition = { id: r.id, champ: Number(b.dataset.i) }; redessiner(r.id); } else if (action === 'resoudre' || action === 'rouvrir') {
        const { F } = await firebase();
        await ecrire(r.id, { ...sansId(r), statut: action === 'resoudre' ? 'resolue' : 'ouverte', resoluLe: action === 'resoudre' ? F.Timestamp.now() : null });
        if (action === 'resoudre' && filtre === 'ouvertes') { active = null; ouvertMobile = null; }
        tout();
      } else if (action === 'rattacher') {
        if (!passage) return;
        await ecrire(r.id, { ...sansId(r), ancre: creerAncre(textes(), passage.bloc, passage.debut, passage.fin) });
        avis(`R${r.numero} rattachée au passage sélectionné.`);
        tout();
      } else if (action === 'supprimer') confirmerSuppression(r);
      else if (action === 'supprimer-rep') {
        const i = Number(b.dataset.i);
        ouvrirFenetre(`<h2>Supprimer cette réponse ?</h2><p>${echapper((r.reponses[i]?.texte || '').slice(0, 200))}</p>
          <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn danger" data-confirmer>Supprimer</button></div>`);
        document.querySelector('#fenetre [data-confirmer]').addEventListener('click', async (ev) => {
          ev.target.disabled = true;
          try { await ecrire(r.id, { ...sansId(r), reponses: r.reponses.filter((_, k) => k !== i) }); fermerFenetre(); tout(); } catch (err) { avis(messageErreur(err)); ev.target.disabled = false; }
        });
      }
    } catch (err) { console.error(err); avis(`Non enregistré : ${messageErreur(err)}`); }
  }
  const sansId = (r) => { const { id, creeLe, modifieLe, uid, ...reste } = r; return reste; };
  // Redessine sans perdre la place (bulle concernée gardée active).
  function redessiner(id) { if (id && id !== '_nouvelle') active = id; tout(); const t = (telephone() ? calque : panR).querySelector(`[data-r="${CSS.escape(id || '')}"] form textarea`); t?.focus({ preventScroll: true }); }

  async function soumettre(e) {
    const formR = e.target.closest('form.form-remarque');
    if (!formR) return;
    e.preventDefault();
    const texte = formR.texte.value.trim().slice(0, LIMITES_REMARQUES.texte);
    if (!texte) return;
    const bouton = formR.querySelector('.principal'); bouton.disabled = true;
    const r = trouver(formR);
    try {
      const sorte = formR.dataset.form;
      if (sorte === 'nouvelle') {
        const sig = signature(formR.par?.value);
        const id = await ecrire(null, { numero: nouvelle.numero, ancre: nouvelle.ancre, texte, ...sig, statut: 'ouverte', reponses: [], resoluLe: null });
        nouvelle = null; active = id; if (telephone()) ouvertMobile = id;
      } else if (sorte === 'repondre') {
        const { F } = await firebase();
        await ecrire(r.id, { ...sansId(r), reponses: [...(r.reponses || []), { ...signature(formR.par?.value), texte, quand: F.Timestamp.now() }].slice(-LIMITES_REMARQUES.reponses) });
        repondre = null;
      } else if (sorte === 'modifier') {
        await ecrire(r.id, { ...sansId(r), texte }); edition = null;
      } else if (sorte === 'modifier-rep') {
        const i = Number(formR.dataset.i);
        await ecrire(r.id, { ...sansId(r), reponses: r.reponses.map((x, k) => (k === i ? { ...x, texte } : x)) }); edition = null;
      }
      tout();
    } catch (err) { console.error(err); avis(`Non enregistré : ${messageErreur(err)}`); bouton.disabled = false; }
  }
  for (const el of [panR, calque]) { el.addEventListener('click', agir); el.addEventListener('submit', soumettre); }
  panR.addEventListener('change', (e) => { const t = e.target.closest('[data-filtre-type]'); if (t) { filtreType = t.value; ouvertMobile = null; tout(); } });
  // « + Remarque » et « Rattacher » gardent la sélection du texte au clic.
  panR.addEventListener('mousedown', (e) => { if (e.target.closest('[data-r-action="ajouter"], [data-r-action="rattacher"]')) e.preventDefault(); });

  function confirmerSuppression(r) {
    ouvrirFenetre(`<h2>Supprimer la remarque R${r.numero} ?</h2><p>Elle et ses ${(r.reponses || []).length} réponse(s) seront effacées. Le texte du chapitre ne change pas.
      Pour la garder sans qu'elle encombre, <b>Résoudre</b> suffit.</p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn danger" data-confirmer>Supprimer</button></div>`);
    document.querySelector('#fenetre [data-confirmer]').addEventListener('click', async (ev) => {
      ev.target.disabled = true;
      try { await ecrire(r.id, null, { supprimer: true }); fermerFenetre(); if (active === r.id) active = null; tout(); } catch (err) { avis(messageErreur(err)); ev.target.disabled = false; }
    });
  }

  // ---------- Coller de Claude : blocs « Réponses aux remarques » et « Remarques de Claude » ----------
  function fenetreColler() {
    ouvrirFenetre(`<h2>Coller la réponse de mon IA</h2>
      <p class="aide">Colle toute la réponse de Claude : seuls les blocs « Réponses aux remarques » ([R1] …) et « Remarques de Claude »
        ([N1] « passage » : texte) sont lus. Le texte du chapitre n'est pas touché.</p>
      <textarea class="zone-coller" rows="10" spellcheck="false" data-sans-outils aria-label="Réponse de Claude"></textarea>
      <div class="lu-r" aria-live="polite"></div>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn principal" data-ajouter disabled>Ajouter</button></div>`);
    const f = document.querySelector('#fenetre');
    const champ = f.querySelector('.zone-coller'); const lu = f.querySelector('.lu-r'); const bouton = f.querySelector('[data-ajouter]');
    let trouvees = []; let nouvelles = [];
    const pl = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;
    const lire = () => {
      const reps = lireReponses(champ.value);
      trouvees = reps.map((x) => ({ ...x, r: remarques.find((r) => r.numero === x.numero) })).filter((x, i, t) => t.findIndex((y) => y.numero === x.numero) === i);
      const t = textes();
      nouvelles = lireRemarquesClaude(champ.value).filter((x, i, l) => l.findIndex((y) => y.code === x.code) === i)
        .map((x) => ({ ...x, p: x.citation ? trouverPassage(t, x.citation) : null }));
      const ok = trouvees.filter((x) => x.r);
      let n = prochainNumero(c.remarquesN, remarques);
      const lignesN = nouvelles.map((x) => `<div class="lu-ligne"><span class="${x.p ? 'ok' : 'non'}">${x.p ? '✔' : '⚠'} ${x.code} → R${n++}</span>${x.type ? ` <span class="type-r t-${x.type}">${TYPES_REMARQUE[x.type]}</span>` : ''}
        — ${x.p ? `sur « ${echapper(t[x.p.bloc].slice(x.p.debut, x.p.fin).slice(0, 80))}${x.p.fin - x.p.debut > 80 ? '…' : ''} » (paragraphe ${x.p.bloc + 1})`
          : x.citation ? `passage introuvable : « ${echapper(x.citation.slice(0, 80))} » — remarque <b>orpheline</b>` : 'aucun passage entre guillemets — remarque <b>orpheline</b>'}</div>`);
      const lignesR = trouvees.map((x) => (x.r ? `<div class="lu-ligne"><span class="ok">✔ R${x.numero}</span> — 1 réponse ajoutée à la discussion, signée Claude${x.r.statut === 'resolue' ? ' (remarque résolue)' : ''}</div>`
        : `<div class="lu-ligne"><span class="non">⚠ R${x.numero}</span> — aucune remarque R${x.numero} dans ce chapitre : ignorée</div>`));
      lu.innerHTML = !champ.value.trim() ? '' : !reps.length && !nouvelles.length ? '<p class="aide">Aucun bloc trouvé (lignes [R1] … ou [N1] « passage » : …).</p>'
        : `${lignesN.length ? `<p class="aide"><b>Nouvelles remarques de Claude</b></p>${lignesN.join('')}` : ''}${lignesR.length ? `<p class="aide"><b>Réponses aux remarques</b></p>${lignesR.join('')}` : ''}`;
      bouton.disabled = !ok.length && !nouvelles.length;
      bouton.textContent = [nouvelles.length && `Ajouter ${pl(nouvelles.length, 'remarque', 'remarques')}`, ok.length && `${nouvelles.length ? '' : 'Ajouter '}${pl(ok.length, 'réponse', 'réponses')}`].filter(Boolean).join(' et ') || 'Ajouter';
    };
    champ.addEventListener('input', lire);
    champ.addEventListener('change', lire);
    bouton.addEventListener('click', async () => {
      bouton.disabled = true;
      try {
        const { F } = await firebase();
        let orph = 0;
        for (const x of nouvelles) {
          const t = textes();
          const p = x.p && trouverPassage(t, x.citation);
          if (!p) orph++;
          const ancre = p ? creerAncre(t, p.bloc, p.debut, p.fin) : { citation: (x.citation || '(passage non cité)').slice(0, LIMITES_REMARQUES.citation), avant: '', apres: '', bloc: 0 };
          await ecrire(null, { numero: prochainNumero(c.remarquesN, remarques), ancre, texte: x.texte, par: 'claude', nom: 'Claude', statut: 'ouverte', reponses: [], resoluLe: null, ...(x.type ? { type: x.type } : {}) });
        }
        for (const x of trouvees.filter((y) => y.r)) {
          const r = remarques.find((y) => y.id === x.r.id);
          await ecrire(r.id, { ...sansId(r), reponses: [...(r.reponses || []), { par: 'claude', nom: 'Claude', via: 'Dossier pour IA', texte: x.texte, quand: F.Timestamp.now() }].slice(-LIMITES_REMARQUES.reponses) });
        }
        fermerFenetre();
        const nr = trouvees.filter((y) => y.r).length;
        avis([nouvelles.length && `${pl(nouvelles.length, 'remarque', 'remarques')} de Claude ajoutée${nouvelles.length > 1 ? 's' : ''}${orph ? ` (${orph} orpheline${orph > 1 ? 's' : ''})` : ''}`, nr && `${pl(nr, 'réponse', 'réponses')} de Claude ajoutée${nr > 1 ? 's' : ''}`].filter(Boolean).join(' ; ') + '.');
        if (nouvelles.length) { if (filtre === 'aucune') filtre = 'ouvertes'; if (!telephone()) choisirOnglet('remarques', false); }
        tout();
      } catch (err) { lu.insertAdjacentHTML('beforeend', `<p class="erreur">${echapper(messageErreur(err))}</p>`); bouton.disabled = false; }
    });
  }

  // ---------- Suivi du texte et de l'écran ----------
  zone.addEventListener('input', planifier);
  new ResizeObserver(() => planifier()).observe(zone);
  window.addEventListener('resize', planifier);
  // Mode HTML, onglets Origine / Historique : calque et bouton masqués.
  new MutationObserver(planifier).observe(pan, { attributes: true, attributeFilter: ['hidden'] });
  new MutationObserver(planifier).observe(zone, { attributes: true, attributeFilter: ['hidden'] });
  const nettoyer = new MutationObserver(() => { if (!zone.isConnected) { effacerSurlignage(); document.removeEventListener('selectionchange', suivreSelection); window.removeEventListener('resize', planifier); nettoyer.disconnect(); } });
  nettoyer.observe(document.body, { childList: true, subtree: true });

  try { await charger(); } catch (e) { panR.innerHTML = `<p class="message erreur">${echapper(messageErreur(e))}</p>`; }
  let onglet = null; try { onglet = localStorage.getItem(CLE_ONGLET); } catch { /* stockage refusé */ }
  const bOnglet = onglet && colonne.querySelector(`[data-col="${onglet}"]`);
  if (!bOnglet || bOnglet.hidden) onglet = null; // onglet absent de ce chapitre (Page source sans PDF, ou fermée)
  choisirOnglet(onglet || (remarques.length ? 'remarques' : 'contexte'), false);
  tout();

  return {
    // Section du Dossier pour IA (remarques ouvertes, passages retrouvés dans le texte envoyé).
    sectionDossier: (html) => sectionDossier(remarques, textesDesBlocs(document, html)),
    ouvertes: () => ouvertes(remarques),
    rafraichir: planifier,
  };
}
