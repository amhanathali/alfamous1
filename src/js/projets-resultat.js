// Lot C des types de projet (29 déc. 2026) : le résultat d'un projet Mot, Verset, Livre ou Contenu. Le projet garde un lien
// vers son résultat, jamais une copie. Les calculs sont dans projets-resultat-outils.js et projets-elements-outils.js.
import { firebase, avecDelai, lireDelai } from './firebase.js';
import { session } from './compte.js';
import { avis } from './avis.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { bdiArabe } from './arabe-isole.js';
import { ampouleTitre } from './aides-outils.js';
import { phraseStatut } from './epreuve-statut-outils.js';
import { racinesDejaLues } from './recherche-refs.js';
import { LIMITES, versetsGardesTries } from './projets-outils.js';
import { typeDe } from './projets-types.js';
import { devientResultat, phraseAvancement } from './projets-resultat-outils.js';
import { FORMATS_CONTENU, SCRIPT_MAX, normaliserContenu, elementsJoints, typeBiblioDuFormat, compteScript, phraseDepassement } from './projets-elements-outils.js';
import { projetCourant, lierResultat, modifierProjet, renommerParId, lireProjet, placeLibre, assurerPlace, preparerProjet, entrerProjet, archiverProjet } from './projets.js';
import { titreProjet } from './barre-projet-outils.js';

const redacteur = () => !!session.utilisateur && session.niveau >= 1;
const nom = (t) => bdiArabe(echapper(t || 'Sans titre'));
const LIVRE_A_LIER = 'projet:livre-a-lier'; // « Créer le livre » depuis la page d'un projet
const saisies = new Map(); // script tapé, pas encore enregistré
let messageScript = { id: '', texte: '', le: 0 }; // gardé ici : la page se redessine après l'enregistrement
const MESSAGE_MS = 6000;
let depassement = { id: '', texte: '' }; // la fin d'un collage perdue : dit tant que le script n'est pas retouché
const perdus = new Set(); // résultats supprimés : le lien reste, mais le projet en accepte un autre
const COLLECTIONS = { interpretation: 'interpretations', lexique: 'commentaires', biblio: 'biblio', livre: 'livresTravail', article: 'articles' };
const cleResultat = (r) => `${r.genre}:${r.id}`;
export const resultatPerdu = (p) => !!p?.resultat && perdus.has(cleResultat(p.resultat));
// Faux seulement quand le serveur dit qu'il n'existe plus ; hors connexion, le doute garde le lien.
async function existe(r) {
  if (!COLLECTIONS[r.genre]) return true;
  try { if (await lireDoc(`${COLLECTIONS[r.genre]}/${r.id}`)) { perdus.delete(cleResultat(r)); return true; } } catch { return true; }
  perdus.add(cleResultat(r)); return false;
}

function proposerArchive(phrase, id) {
  avis(phrase, { duree: 15000, action: { texte: 'Archiver le projet', fn: () => archiverProjet(id) } });
}

// Une interprétation publiée pendant qu'on travaille sur un projet Mot ou Verset qui l'attend.
export function initResultats() {
  document.addEventListener('publication-membre', async (e) => {
    const cour = projetCourant(); const publie = e.detail;
    if (!cour) return;
    const { resultat, ...sans } = cour.projet;
    const libre = resultat && !(await existe(resultat)) ? sans : cour.projet; // l'ancien résultat a été supprimé : remplacé
    if (projetCourant()?.id !== cour.id || !devientResultat(libre, publie, racinesDejaLues())) return;
    const titre = cour.projet.titre || 'Sans titre';
    lierResultat({ genre: publie.genre, id: publie.id }, typeDe(cour.projet, racinesDejaLues()));
    proposerArchive(`Cette interprétation est le résultat du projet « ${titre} » : il peut être archivé.`, cour.id);
  });
}

// ---------- Livre ----------
// Le projet d'un livre qu'on crée : celui d'où l'on vient (projet Livre), sinon un nouveau du même nom. null : plus de place.
export async function preparerLienLivre(livre, titre) {
  try {
    let demande = ''; try { demande = sessionStorage.getItem(LIVRE_A_LIER) || ''; sessionStorage.removeItem(LIVRE_A_LIER); } catch { /* sans stockage */ }
    const cour = projetCourant();
    const id = demande || (cour && cour.projet.type === 'livre' && (!cour.projet.resultat || resultatPerdu(cour.projet)) ? cour.id : '');
    const resultat = { genre: 'livre', id: livre, t: Date.now() };
    // Le projet prend le titre de son livre.
    if (id) return { id, ecrire: () => modifierProjet(id, (p) => ({ ...p, type: 'livre', resultat, titre: titre.slice(0, LIMITES.titre), metaT: Date.now() })) };
    if (!(await placeLibre())) {
      avis(`Livre créé sans projet : tu as déjà ${LIMITES.projets} projets actifs.`, { duree: 12000 });
      return null;
    }
    const cible = preparerProjet({ titre: titre.slice(0, LIMITES.titre), type: 'livre', resultat });
    return { id: cible.id, ecrire: async () => { const { db, F } = await firebase(); await avecDelai(F.setDoc(F.doc(db, `projets/${cible.id}`), cible.doc(F))); cible.garder(); } };
  } catch (e) { console.warn('Projet du livre non préparé :', e?.code || e); return null; } // le livre se crée quand même
}
// Le titre du projet suit celui de son livre.
export async function suivreTitreLivre(livre) {
  try { if (livre.projet) await renommerParId(livre.projet, livre.titre.slice(0, LIMITES.titre)); }
  catch (e) { console.warn('Titre du projet non suivi :', e?.code || e); }
}
async function lireDoc(chemin) {
  const { db, F } = await firebase();
  try { const d = await lireDelai(F.getDoc(F.doc(db, chemin))); return d.exists() ? { id: d.id, ...d.data() } : null; }
  catch (e) { if (e?.code === 'permission-denied') return null; throw e; }
}
// Le titre du livre d'un projet (200 caractères, plus qu'un projet) ; null : plus de livre lié.
export async function titreDuLivre(projetId, livreId) {
  const l = await lireDoc(`livresTravail/${livreId}`);
  return l && l.projet === projetId ? l.titre || '' : null;
}
// Renommer le projet renomme le livre. Rend '' ou le message d'erreur.
export async function renommerLivre(projetId, p, titre) {
  if (p.resultat?.genre !== 'livre') return '';
  try {
    if (navigator.onLine === false) return 'Pas de connexion : le titre du livre ne peut pas changer. Réessaie une fois connecté.';
    const l = await lireDoc(`livresTravail/${p.resultat.id}`);
    if (!l || l.projet !== projetId) return '';
    const { db, F } = await firebase();
    await avecDelai(F.updateDoc(F.doc(db, `livresTravail/${l.id}`), { titre, modifieLe: F.serverTimestamp() }));
    return '';
  } catch (e) { return `Rien n’a changé : ${messageErreur(e)}`; }
}
// Suppression d'un livre : son projet reste, sauf si le membre le demande. Rend la fonction à appeler après la suppression.
export async function choixProjetDuLivre(fenetre, livre) {
  const zone = fenetre.querySelector('[data-suppr-projet]');
  let t = null; try { t = livre.projet ? await lireProjet(livre.projet) : null; } catch { /* illisible : le projet reste */ }
  if (!t || !zone?.isConnected) return async () => {};
  zone.innerHTML = `<label class="choix"><input type="checkbox"> Supprimer aussi son projet « ${nom(titreProjet(t.projet))} »</label>`;
  const c = zone.querySelector('input');
  return async () => {
    if (!c.checked) return;
    const { supprimerProjet, supprimerArchive } = await import('./projets.js');
    await (t.archive ? supprimerArchive(livre.projet) : supprimerProjet(livre.projet));
  };
}

// ---------- La carte « Résultat » de la page du projet ----------
const AIDE = {
  mot: '<p>L’interprétation que tu publies au lexique pendant que tu travailles sur ce projet devient son résultat. Son épreuve (provisoire, mise à l’épreuve, éprouvée) est celle du lexique.</p>',
  verset: '<p>L’interprétation que tu publies sous le verset de ce projet, pendant que tu travailles dessus, devient son résultat.</p>',
  livre: '<p>Un <b>projet Livre</b> porte le même titre que son livre : renommer l’un renomme l’autre. Les chapitres sont ses parties ; l’avancement vient de leurs statuts (Brut, En révision, Validé).</p>',
  contenu: '<p>Un <b>projet Contenu</b> vise un carrousel, une image, un audio ou une vidéo de la Biblio. Un carrousel est un PDF, une page par image. Choisis le format, écris le script, fabrique le fichier avec tes outils, puis dépose-le : la ressource devient le résultat. Alfamous ne fabrique ni image ni vidéo.</p>',
};
const TITRES = { mot: 'Résultat', verset: 'Résultat', livre: 'Livre', contenu: 'Contenu' };
const carte = (type, corps) => `<div class="carte proj-carte" data-proj-resultat="${type}"><h2>${TITRES[type]} ${ampouleTitre(`Projet ${type}`, AIDE[type])}</h2>${corps}</div>`;
const boutonLivre = '<p><button type="button" class="btn" data-proj-livre>Créer le livre</button></p>';

const PERDU = {
  mot: 'L’interprétation de ce projet n’existe plus. Publie-en une autre au lexique depuis ce projet : elle la remplacera.',
  verset: 'L’interprétation de ce projet n’existe plus. Publie-en une autre depuis ce projet : elle la remplacera.',
  livre: 'Le livre de ce projet n’existe plus.',
  contenu: 'La ressource de ce projet n’existe plus : dépose un nouveau fichier.',
};
const phrasePerdu = (type) => `<p role="status">${PERDU[type]}</p>`;

function corpsContenu(p, id) {
  const c = normaliserContenu(p.contenu) || { format: '', script: '' };
  if (p.resultat && !resultatPerdu(p)) return `<div data-resultat><p class="aide" role="status">Chargement…</p></div>${c.script ? `<details><summary>Script</summary><p class="proj-phrase">${echapper(c.script)}</p></details>` : ''}`;
  return `${resultatPerdu(p) ? phrasePerdu('contenu') : ''}<fieldset class="proj-types"><legend>Format</legend>${Object.entries(FORMATS_CONTENU).map(([k, n]) => `<label class="choix"><input type="radio" name="format" data-proj-format value="${k}"${c.format === k ? ' checked' : ''}> ${n}</label>`).join('')}</fieldset>
    <label>Script <small>(facultatif)</small><textarea data-proj-script rows="6" maxlength="${SCRIPT_MAX}" data-aide="non">${echapper(saisies.get(id) ?? c.script)}</textarea></label>
    <p class="aide" data-proj-script-compte>${compteScript((saisies.get(id) ?? c.script).length)}</p>
    <p class="form-msg" role="alert" data-proj-script-trop${depassement.id === id ? '' : ' hidden'}>${depassement.id === id ? echapper(depassement.texte) : ''}</p>
    <p class="aide" role="status" data-proj-script-msg>${messageScript.id === id && Date.now() - messageScript.le < MESSAGE_MS ? echapper(messageScript.texte) : ''}</p>
    <div class="proj-boutons"><button type="button" class="btn" data-proj-script-garder>Enregistrer le script</button>${redacteur() ? '<button type="button" class="btn" data-proj-deposer>Déposer le fichier dans la Biblio</button>' : ''}</div>`;
}

export function carteResultat(p, id) {
  const type = typeDe(p, racinesDejaLues());
  const attente = '<div data-resultat><p class="aide" role="status">Chargement…</p></div>';
  if (type === 'mot' || type === 'verset') return p.resultat ? carte(type, resultatPerdu(p) ? phrasePerdu(type) : attente) : '';
  if (type === 'livre') return carte(type, p.resultat && !resultatPerdu(p) ? attente : `${resultatPerdu(p) ? phrasePerdu(type) : ''}${redacteur() ? boutonLivre : '<p class="aide">Vérifie ton courriel pour créer un livre.</p>'}`);
  if (type === 'contenu') return carte(type, corpsContenu(p, id));
  return '';
}
// « Tirer un contenu de ce projet » : sur les autres types.
export const boutonContenu = (p) => (redacteur() && typeDe(p, racinesDejaLues()) !== 'contenu' && versetsGardesTries(p).length + p.recherches.length + elementsJoints(p).length
  ? '<p><button type="button" class="btn" data-proj-contenu>Préparer un contenu à partir de ce projet</button></p>' : '');

// null : le résultat n'existe plus.
async function corpsResultat(p, id) {
  const { genre, id: cible } = p.resultat;
  if (genre === 'interpretation') {
    const i = await lireDoc(`interpretations/${cible}`);
    if (!i) return null;
    return `<p><a class="btn" href="#/tafsir/${encodeURIComponent(i.cle)}">Voir mon interprétation de ${echapper(i.cle)}</a></p>${i.masque ? '<p class="aide">Elle est masquée.</p>' : ''}`;
  }
  if (genre === 'lexique') {
    const c = await lireDoc(`commentaires/${cible}`);
    if (!c) return null;
    const s = c.epreuve ? phraseStatut(c.epreuve) : '';
    return `<p><a class="btn" href="#/lexique/${encodeURIComponent(c.cle)}">Voir au lexique : ${bdiArabe(echapper(c.cle))}</a></p><p>Épreuve : ${s ? echapper(s) : 'aucune pour l’instant'}</p>${c.masque ? '<p class="aide">Elle est masquée.</p>' : ''}`;
  }
  if (genre === 'biblio') {
    const r = await lireDoc(`biblio/${cible}`);
    if (!r) return null;
    return `<p><a class="btn" href="#/biblio/${encodeURIComponent(cible)}">Voir « ${nom(r.titre)} » dans la Biblio</a></p>`;
  }
  if (genre === 'livre') {
    const l = await lireDoc(`livresTravail/${cible}`);
    if (!l || l.projet !== id) return null;
    const { db, F } = await firebase();
    const col = F.collection(db, `livresTravail/${cible}/chapitres`);
    let avancement = 'Avancement indisponible sans connexion.';
    try {
      const n = await Promise.all(['brut', 'revision', 'valide'].map((s) => lireDelai(F.getCountFromServer(F.query(col, F.where('statut', '==', s)))).then((r) => r.data().count)));
      avancement = phraseAvancement({ brut: n[0], revision: n[1], valide: n[2] });
    } catch { /* la phrase reste */ }
    return `<p><a class="btn" href="#/biblio/livre/${encodeURIComponent(cible)}">Ouvrir le livre</a></p><p>${echapper(avancement)}</p>`;
  }
  return '';
}
export async function chargerResultat(contenu, p, id) {
  const zone = () => contenu.querySelector('[data-proj-resultat] [data-resultat]');
  if (!p.resultat || resultatPerdu(p) || !zone()) return;
  let html;
  try { html = await corpsResultat(p, id); }
  catch (e) { html = `<p class="message erreur" role="alert">Je n’ai pas pu lire le résultat : ${echapper(messageErreur(e))} <button type="button" class="lien-bouton" data-proj-relire>Réessayer</button></p>`; }
  if (projetCourant()?.id !== id) return;
  if (html === null) { perdus.add(cleResultat(p.resultat)); document.dispatchEvent(new Event('projet-change')); return; } // la page propose d'en faire un autre
  if (zone()) zone().innerHTML = html;
}

// ---------- Les gestes de ces cartes ----------
const changerContenu = (id, champs) => modifierProjet(id, (p) => ({ ...p, type: 'contenu', contenu: { ...(normaliserContenu(p.contenu) || { format: '', script: '' }), ...champs, t: Date.now() } }));

async function tirerContenu(origine, p) {
  if (!(await assurerPlace())) return;
  const t = Date.now();
  const joints = Object.fromEntries(Object.entries(p.elements || {}).filter(([, x]) => x.e)); // les éléments suivent, avec leurs cases
  const cible = preparerProjet({ titre: p.titre || 'Sans titre', type: 'contenu', origine, recherches: p.recherches, elements: joints, refs: Object.fromEntries(versetsGardesTries(p).map((r) => [r, { s: 'm', o: '', t }])), contenu: { format: '', script: '', t } });
  try {
    const { db, F } = await firebase();
    await avecDelai(F.setDoc(F.doc(db, `projets/${cible.id}`), cible.doc(F)));
    cible.garder();
    await entrerProjet(cible.id);
    location.hash = `#/projet/${cible.id}`;
  } catch (e) { avis(`Le projet n’est pas créé : ${messageErreur(e)}`, { duree: 12000 }); }
}

// Branchés une fois sur la page du projet (projet-page.js).
export function clicResultat(b, contenu) {
  const cour = projetCourant(); if (!cour) return false;
  const d = b.dataset; const dire = (t) => { messageScript = { id: cour.id, texte: t, le: Date.now() }; const m = contenu.querySelector('[data-proj-script-msg]'); if (m) m.textContent = t; };
  const garder = () => garderScript();
  if ('projLivre' in d) {
    try { sessionStorage.setItem(LIVRE_A_LIER, cour.id); } catch { /* sans stockage : le projet en cours suffit */ }
    location.hash = '#/biblio/proposer?type=livre&mode=manuscrit';
  } else if ('projScriptGarder' in d) { garder(); dire('Script enregistré.'); }
  else if ('projDeposer' in d) {
    const format = normaliserContenu(cour.projet.contenu)?.format;
    if (!format) { dire('Choisis d’abord le format.'); contenu.querySelector('[data-proj-format]')?.focus(); return true; }
    garder(); location.hash = `#/biblio/proposer?type=${typeBiblioDuFormat(format)}&projet=${cour.id}${format === 'carrousel' ? '&format=carrousel' : ''}`;
  } else if ('projContenu' in d) { b.disabled = true; tirerContenu(cour.id, cour.projet).finally(() => { b.disabled = false; }); }
  else if ('projRelire' in d) chargerResultat(contenu, cour.projet, cour.id);
  else return false;
  return true;
}
function direDepassement(champ, id, n) {
  depassement = { id, texte: phraseDepassement(n) }; if (!depassement.texte) depassement.id = '';
  const z = champ.closest('[data-proj-resultat]')?.querySelector('[data-proj-script-trop]');
  if (z) { z.textContent = depassement.texte; z.hidden = !depassement.texte; }
}
let colle = 0; // longueur qu'aurait eue le texte collé ou déposé, avant la coupe du navigateur
export function collageResultat(champ, ajout) {
  const n = champ.value.length - (champ.selectionEnd - champ.selectionStart) + String(ajout || '').replace(/\r\n/g, '\n').length;
  colle = n > SCRIPT_MAX ? n : 0;
}
export function saisieResultat(cible) {
  const cour = projetCourant(); if (!cour) return;
  if ('projScript' in cible.dataset) {
    const n = Math.max(colle, cible.value.length); colle = 0;
    if (cible.value.length > SCRIPT_MAX) cible.value = cible.value.slice(0, SCRIPT_MAX); // dicté ou posé par un outil : maxlength ne joue pas
    direDepassement(cible, cour.id, n);
    const compte = cible.closest('[data-proj-resultat]')?.querySelector('[data-proj-script-compte]'); if (compte) compte.textContent = compteScript(cible.value.length);
    saisies.set(cour.id, cible.value); messageScript = { id: '', texte: '', le: 0 }; const m = cible.closest('[data-proj-resultat]')?.querySelector('[data-proj-script-msg]'); if (m) m.textContent = ''; }
  else if ('projFormat' in cible.dataset && cible.checked) changerContenu(cour.id, { format: cible.value });
}

// Le script tapé et pas encore enregistré (avant de partir vers l'Atelier ou la Biblio).
export function garderScript() {
  const cour = projetCourant(); const s = cour && saisies.get(cour.id); if (s === undefined || s === null) return;
  changerContenu(cour.id, { script: s.slice(0, SCRIPT_MAX) }); saisies.delete(cour.id);
}
export const scriptTape = (id) => saisies.get(id);

// ---------- La Biblio ----------
// La ressource créée depuis un projet Contenu devient son résultat.
export async function ressourceDeProjet(projetId, ressource) {
  if (!projetId) return;
  try {
    const avant = (projetCourant()?.id === projetId ? projetCourant() : await lireProjet(projetId))?.projet?.resultat;
    const perdu = avant && !(await existe(avant)) ? avant.id : '';
    const fait = await modifierProjet(projetId, (p) => (p.resultat && p.resultat.id !== perdu ? p : { ...p, type: 'contenu', resultat: { genre: 'biblio', id: ressource, t: Date.now() }, metaT: Date.now() }));
    if (fait) proposerArchive('La ressource est le résultat de ton projet : il peut être archivé.', projetId);
  } catch (e) { console.warn('Projet non lié à la ressource :', e?.code || e); }
}
