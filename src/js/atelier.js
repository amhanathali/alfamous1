// Atelier de posts, étape 1 (admin, niveau 3) — route #/atelier. Maquette validée le 22 déc. 2026.
// Quatre écrans : Texte → Format → Script → Résultat. Le script est collé (fait avec Claude sur claude.ai) puis corrigé ici.
// Le dessin des pages se fait sur le serveur (fonction « fabriquerPages » du dépôt privé amhanathali/atelier-posts) ;
// ici : l'arabe des versets est copié des données du site, jamais tapé ; les images reviennent en PNG, puis sont rangées dans la Biblio.
import { firebase, stockage } from './firebase.js';
import { session, ouvrirFenetre, fermerFenetre } from './compte.js';
import { cleBrouillon, effacerBrouillon } from './brouillon-local.js';
import { ampouleTitre } from './aides-outils.js';
import { htmlDepot, brancherDepot } from './depot-fichier.js';
import { FORMATS_ATELIER, POIDS_MAX_ATELIER, verifierFichier, verifierTexte, lireFichier } from './atelier-fichier.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { ajouterLimite } from './limite.js';
import * as D from './donnees.js';
import {
  LIMITES_ATELIER, MODELES_ATELIER, MODELE_ATELIER_DEFAUT, SIGNATURE_DEFAUT, analyserScript, extraitArabe, blocage,
  demandeFabrication, liensDuScript, titreDuPost, nomPage, octetsDeBase64, promptPourClaude,
} from './atelier-outils.js';

const etat = {
  ecran: 'texte', titre: '', texte: '', format: 'carrousel', nbPages: 7, signature: SIGNATURE_DEFAUT, modele: MODELE_ATELIER_DEFAUT,
  scriptBrut: '', pages: [], extraits: {}, sourates: null, images: [], index: 0, brouillons: null, brouillonId: null, rangee: null,
};
const ECRANS = [['texte', '1 · Texte'], ['format', '2 · Format'], ['script', '3 · Script'], ['resultat', '4 · Résultat']];

function libererImages() { etat.images.forEach((i) => URL.revokeObjectURL(i.url)); etat.images = []; }

export async function routeAtelier(contenu) {
  if (location.hash !== '#/atelier') return false;
  document.title = 'Atelier de posts — Alfamous';
  if (!session.pret) { contenu.innerHTML = '<p class="message">Chargement…</p>'; return true; }
  if (session.niveau < 3) { contenu.innerHTML = '<p class="message">Réservé aux admins.</p>'; return true; }
  etat.sourates = etat.sourates || await D.sourates();
  if (!etat.brouillons) await chargerBrouillons();
  dessiner(contenu);
  return true;
}

async function chargerBrouillons() {
  try {
    const { db, F } = await firebase();
    const snap = await F.getDocs(F.query(F.collection(db, `ateliers/${session.utilisateur.uid}/posts`), F.orderBy('modifieLe', 'desc'), F.limit(20)));
    etat.brouillons = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (e) { console.warn('Brouillons non lus :', e?.message || e); etat.brouillons = []; }
}

function barre() {
  const i = ECRANS.findIndex(([k]) => k === etat.ecran);
  return `<nav class="filtres atelier-etapes" aria-label="Étapes">${ECRANS.map(([k, n], j) => `<button type="button" class="${k === etat.ecran ? 'actif' : ''}"${k === etat.ecran ? ' aria-current="step"' : ''} data-ecran="${k}"${j > i && k === 'resultat' ? ' disabled' : ''}>${n}</button>`).join('')}</nav>`;
}

function dessiner(contenu) {
  const corps = { texte: ecranTexte, format: ecranFormat, script: ecranScript, resultat: ecranResultat }[etat.ecran]();
  contenu.innerHTML = `<section class="atelier-posts"><div class="titre"><h1>Atelier de posts</h1>${ampouleTitre('Atelier de posts', AIDE_PAGE)}</div>${barre()}${corps}<p class="message" data-msg role="status"></p></section>`;
  lier(contenu);
  if (etat.ecran === 'texte') brancherFichier(contenu);
  if (etat.ecran === 'script') chargerArabe(contenu);
}

// ---------- Écrans ----------
const AIDE_PAGE = `<p>Tu donnes un texte ; l’application en fait un carrousel ou une image, en quatre étapes : <b>1 · Texte</b>, <b>2 · Format</b>, <b>3 · Script</b> (tu corriges page par page), <b>4 · Résultat</b> (tu télécharges ou tu ranges dans la Biblio).</p>
  <p>Rien n’est publié tout seul : le résultat reste une fiche privée de la Biblio.</p>`;
const radio = (actif) => `${actif ? 'actif' : ''}" role="radio" aria-checked="${actif ? 'true' : 'false'}`;

function ecranTexte() {
  const bro = (etat.brouillons || []).map((b) => `<li><button type="button" class="lien-bouton" data-reprendre="${echapper(b.id)}">${echapper(b.titre || 'Sans titre')}</button> <span class="aide">${b.script?.length || 0} pages</span>
    <button type="button" class="btn" data-effacer-bro="${echapper(b.id)}" aria-label="Effacer le brouillon « ${echapper(b.titre || 'Sans titre')} »" title="Effacer ce brouillon">×</button></li>`).join('');
  return `<h2>Quel texte veux-tu mettre en post ?</h2>
    <label>Titre du post<input type="text" name="titre" data-aide="atelier-titre" data-champ="titre" maxlength="${LIMITES_ATELIER.titre}" value="${echapper(etat.titre)}"></label>
    ${htmlDepot({ nom: 'fichier', accept: FORMATS_ATELIER, titre: 'Dépose un fichier ici', aide: `Word (.docx), PDF, texte (.txt) ou Markdown (.md) · ${POIDS_MAX_ATELIER / 1048576} Mo au plus · ${LIMITES_ATELIER.source.toLocaleString('fr-CA')} caractères au plus` })}
    <label>Le texte source (article, note…)<textarea name="texte" data-aide="atelier-source" data-champ="texte" rows="10">${echapper(etat.texte)}</textarea></label>
    <p class="aide" data-compte-source aria-live="polite"></p>
    <p><button type="button" class="btn" data-copier-demande>Copier la demande pour Claude</button>
      <button type="button" class="btn principal" data-ecran="format">Suivant ›</button></p>
    ${bro ? `<h3>Brouillons</h3><ul class="atelier-brouillons">${bro}</ul>` : ''}`;
}

function ecranFormat() {
  const f = etat.format;
  return `<h2>Quel format ?${ampouleTitre('Format', '<p><b>Carrousel</b> : plusieurs pages à faire défiler. <b>Une image</b> : seule la première page (la couverture) est fabriquée.</p>')}</h2>
    <div class="filtres atelier-choix" role="radiogroup" aria-label="Format">
      <button type="button" class="${radio(f === 'carrousel')}" data-format="carrousel">Carrousel</button>
      <button type="button" class="${radio(f === 'image')}" data-format="image">Une image</button></div>
    <label>Nombre de pages demandé à Claude<input type="number" name="pages" data-aide="atelier-pages" data-champ="nbPages" min="2" max="${LIMITES_ATELIER.pagesMax}" value="${etat.nbPages}"></label>
    <label>Signature<input type="text" name="signature" data-aide="atelier-signature" data-champ="signature" maxlength="${LIMITES_ATELIER.signature}" value="${echapper(etat.signature)}"></label>
    <p><button type="button" class="btn" data-ecran="texte">‹ Précédent</button> <button type="button" class="btn principal" data-ecran="script">Suivant ›</button></p>`;
}

function carte(p, i) {
  const gen = `<span class="aide">Page ${i + 1} · ${p.t === 'couv' ? 'couverture' : p.t === 'fin' ? 'page finale' : p.t === 'verset' ? 'verset' : 'texte'}</span>
    <button type="button" class="btn" data-suppr-page="${i}" aria-label="Retirer la page ${i + 1}" title="Retirer cette page">×</button>`;
  if (p.t !== 'verset') {
    return `<article class="atelier-page">${gen}
      <textarea data-aide="non" data-page="${i}" data-k="texte" rows="3" maxlength="${LIMITES_ATELIER.texte}" aria-label="Texte de la page ${i + 1}">${echapper(p.texte)}</textarea>
      <label class="aide">Référence (facultatif)<input type="text" data-aide="non" data-page="${i}" data-k="ref" value="${echapper(p.ref || '')}" placeholder="26:22"></label></article>`;
  }
  return `<article class="atelier-page atelier-verset">${gen}
    <div class="atelier-refs"><label>Du verset<input type="text" data-aide="non" data-page="${i}" data-k="de" value="${echapper(p.de)}" size="7"></label>
      <label>au verset<input type="text" data-aide="non" data-page="${i}" data-k="a" value="${echapper(p.a)}" size="7"></label>
      <label>1<sup>er</sup> mot<input type="number" data-aide="non" min="1" data-page="${i}" data-k="motDebut" value="${echapper(p.motDebut)}" placeholder="tous"></label>
      <label>dernier mot<input type="number" data-aide="non" min="1" data-page="${i}" data-k="motFin" value="${echapper(p.motFin)}" placeholder="tous"></label></div>
    <p class="arabe" lang="ar" dir="rtl" data-arabe="${i}">…</p>
    <label>Traduction française (la tienne)<textarea data-aide="non" data-page="${i}" data-k="fr" rows="3" maxlength="${LIMITES_ATELIER.fr}">${echapper(p.fr)}</textarea></label>
    <p><button type="button" class="btn${p.valide ? ' principal' : ''}" data-valider="${i}">${p.valide ? '✓ Traduction validée' : 'Je valide cette traduction'}</button></p></article>`;
}

function ecranScript() {
  return `<h2>Script${ampouleTitre('Le script', '<p>Une carte par page. Tu changes le texte, tu retires ou tu ajoutes des pages. Pour un verset, tu donnes la référence : l’arabe est copié des données du site. <b>Ta traduction française doit être validée</b> (bouton sous chaque verset) avant de fabriquer les pages.</p>')}</h2>
    ${etat.pages.length ? '' : `<label>Colle ici le script de Claude<textarea name="texte" data-aide="atelier-script" data-champ="scriptBrut" rows="10">${echapper(etat.scriptBrut)}</textarea></label>
      <p><button type="button" class="btn principal" data-analyser>Lire le script</button></p>`}
    <div class="atelier-pages">${etat.pages.map(carte).join('')}</div>
    ${etat.pages.length ? `<p><button type="button" class="btn" data-ajouter-page>＋ Page de texte</button>
      <button type="button" class="btn" data-ajouter-verset>＋ Page de verset</button>
      <button type="button" class="btn" data-recommencer>Coller un autre script</button></p>` : ''}
    <p><button type="button" class="btn" data-ecran="format">‹ Précédent</button>
      <button type="button" class="btn" data-sauver>Garder le brouillon</button>
      <button type="button" class="btn principal" data-fabriquer${etat.pages.length ? '' : ' disabled'}>Fabriquer les pages</button></p>`;
}

function ecranResultat() {
  if (!etat.images.length) return '<h2>Résultat</h2><p class="aide">Rien n’est encore fabriqué.</p><p><button type="button" class="btn" data-ecran="script">‹ Retour au script</button></p>';
  const i = etat.index; const n = etat.images.length;
  return `<h2>Résultat${ampouleTitre('Le résultat', '<p>Les flèches (ou ← →) font défiler les pages. Les boutons de modèle changent l’habillage et refabriquent les pages. « Ranger dans la Biblio » crée une fiche <b>privée</b> : rien n’est publié.</p>')}</h2>
    <div class="atelier-vue"><button type="button" class="btn" data-fleche="-1" aria-label="Page précédente"${i === 0 ? ' disabled' : ''}>‹</button>
      <img src="${etat.images[i].url}" alt="Page ${i + 1} sur ${n}" class="atelier-image"><button type="button" class="btn" data-fleche="1" aria-label="Page suivante"${i === n - 1 ? ' disabled' : ''}>›</button></div>
    <p class="aide">Page ${i + 1} / ${n}</p>
    <div class="filtres atelier-choix" role="radiogroup" aria-label="Modèle">${Object.entries(MODELES_ATELIER).map(([k, nom]) => `<button type="button" class="${radio(etat.modele === k)}" data-modele="${k}">${nom}</button>`).join('')}</div>
    <p><button type="button" class="btn" data-telecharger>Télécharger</button>
      ${navigator.canShare ? '<button type="button" class="btn" data-partager>Partager</button>' : ''}
      <button type="button" class="btn principal" data-ranger${etat.rangee ? ' disabled' : ''}>${etat.rangee ? '✓ Rangé dans la Biblio' : 'Ranger dans la Biblio'}</button>
      ${etat.rangee ? `<a class="btn" href="#/biblio/${echapper(etat.rangee)}">Ouvrir la fiche</a>` : ''}</p>
    <p><button type="button" class="btn" data-ecran="script">‹ Corriger le script</button></p>`;
}

// ---------- Arabe des versets (copié des données) ----------
async function chargerArabe(contenu) {
  etat.extraits = {};
  for (const [i, p] of etat.pages.entries()) {
    if (p.t !== 'verset') continue;
    const zone = contenu.querySelector(`[data-arabe="${i}"]`);
    const s = Number(String(p.de).split(':')[0]);
    try {
      const versets = s >= 1 && s <= 114 ? (await D.texte(s)).versets || [] : [];
      etat.extraits[i] = extraitArabe(versets, p.de, p.a, p.motDebut, p.motFin);
    } catch (e) { etat.extraits[i] = { erreur: 'Le texte de la sourate n’a pas pu être lu.' }; }
    if (zone) zone.innerHTML = etat.extraits[i].ar ? echapper(etat.extraits[i].ar) : `<span class="erreur" dir="ltr" lang="fr">${echapper(etat.extraits[i].erreur)}</span>`;
  }
}

// ---------- Texte source : compteur, fichier déposé ----------
const LIM = LIMITES_ATELIER.source;
function majCompte(contenu) {
  const z = contenu.querySelector('[data-compte-source]'); if (!z) return;
  const n = etat.texte.length;
  z.textContent = `${n.toLocaleString('fr-CA')} / ${LIM.toLocaleString('fr-CA')} caractères${n > LIM ? ' — trop long : raccourcis le texte pour continuer.' : ''}`;
  z.classList.toggle('erreur', n > LIM);
}

// Les brouillons locaux des champs sont effacés une fois le travail gardé ailleurs (brouillon enregistré ou fiche rangée).
function oublierLocal() {
  try { ['atelier-source', 'atelier-script'].forEach((c) => effacerBrouillon(window.localStorage, cleBrouillon('#/atelier', c))); } catch { /* sans stockage local */ }
}

function confirmerRemplacement() {
  return new Promise((ok) => {
    ouvrirFenetre(`<h2>Remplacer ton texte ?</h2><p>Le champ contient déjà du texte : celui du fichier va le remplacer.</p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn principal" data-remplacer>Remplacer</button></div>`);
    const f = document.getElementById('fenetre');
    let choisi = false;
    f.querySelector('[data-remplacer]').addEventListener('click', () => { choisi = true; fermerFenetre(); });
    f.addEventListener('close', () => ok(choisi), { once: true });
  });
}

const signaler = (champ) => { champ.dispatchEvent(new Event('input', { bubbles: true })); };

async function traiterFichier(contenu, f, depot) {
  const rejeter = (t) => { depot.input.value = ''; depot.afficher(null); msg(contenu, t); };
  const probleme = verifierFichier(f); if (probleme) { rejeter(probleme); return; }
  msg(contenu, 'Lecture du fichier…');
  let lu;
  try { lu = await lireFichier(f, (p, t) => msg(contenu, `Lecture du PDF : page ${p} / ${t}…`)); }
  catch (e) { rejeter(`Je n’ai pas pu lire ce fichier : ${messageErreur(e)}`); return; }
  const v = verifierTexte(lu.texte, LIM); if (v.erreur) { rejeter(v.erreur); return; }
  const champ = contenu.querySelector('textarea[data-champ="texte"]');
  if (champ.value.trim() && champ.value.trim() !== v.texte && !(await confirmerRemplacement())) { rejeter('Ton texte est gardé : le fichier n’a pas été repris.'); return; }
  champ.value = v.texte; champ.dispatchEvent(new Event('editeur:base')); signaler(champ);
  const titre = contenu.querySelector('input[data-champ="titre"]');
  if (titre && !titre.value.trim() && lu.titre) { titre.value = lu.titre; signaler(titre); }
  depot.afficher(f);
  msg(contenu, `Texte repris de « ${f.name} » : ${v.texte.length.toLocaleString('fr-CA')} caractères. Tu peux le modifier.`);
}

function brancherFichier(contenu) {
  majCompte(contenu);
  const zone = contenu.querySelector('[data-depot]'); if (!zone) return;
  const depot = brancherDepot(zone, (f) => { if (f) traiterFichier(contenu, f, depot); else { depot.afficher(null); msg(contenu, ''); } });
}

// ---------- Actions ----------
const sauverChamps = (contenu) => contenu.querySelectorAll('[data-champ]').forEach((c) => { etat[c.dataset.champ] = c.type === 'number' ? Number(c.value) || 7 : c.value; });
const msg = (contenu, t) => { const m = contenu.querySelector('[data-msg]'); if (m) m.textContent = t; };

async function fabriquer(contenu) {
  const probleme = blocage(etat.pages, etat.sourates, etat.extraits);
  if (probleme) { msg(contenu, probleme); return; }
  msg(contenu, 'Fabrication des pages… (quelques secondes)');
  try {
    const { fonctions, Fn } = await firebase();
    const demande = demandeFabrication({ pages: etat.pages, extraits: etat.extraits, modele: etat.modele, signature: etat.signature, format: etat.format });
    const rep = (await Fn.httpsCallable(fonctions, 'fabriquerPages', { timeout: 120000 })(demande)).data;
    libererImages();
    etat.images = rep.pages.map((p) => ({ octets: octetsDeBase64(p.png), url: '' }));
    etat.images.forEach((im) => { im.url = URL.createObjectURL(new Blob([im.octets], { type: 'image/png' })); });
    etat.index = 0; etat.rangee = null; etat.ecran = 'resultat';
    dessiner(contenu);
  } catch (e) { msg(contenu, messageErreur(e)); }
}

async function sauverBrouillon(contenu) {
  try {
    const { db, F } = await firebase();
    const col = F.collection(db, `ateliers/${session.utilisateur.uid}/posts`);
    const ref = etat.brouillonId ? F.doc(col, etat.brouillonId) : F.doc(col);
    const script = etat.pages.map((p) => (p.t === 'verset' ? `Verset ${p.de}-${p.a}\n${p.fr}` : `${p.texte}${p.ref ? ` (${p.ref})` : ''}`));
    await F.setDoc(ref, {
      titre: titreDuPost(etat.titre, etat.pages), source: { type: 'texte', ref: '', texte: etat.texte },
      format: etat.format, modele: etat.modele, script, corrections: 0, creeLe: F.serverTimestamp(), modifieLe: F.serverTimestamp(),
    });
    etat.brouillonId = ref.id; oublierLocal(); msg(contenu, 'Brouillon gardé.');
    await chargerBrouillons();
  } catch (e) { msg(contenu, messageErreur(e)); }
}

async function ranger(contenu) {
  msg(contenu, 'Envoi des images…');
  const chemins = [];
  try {
    const { db, F } = await firebase();
    const { st, S } = await stockage();
    const ref = F.doc(F.collection(db, 'biblio'));
    const uid = session.utilisateur.uid;
    for (const [i, im] of etat.images.entries()) {
      const chemin = `biblio/${uid}/${ref.id}/pages/${nomPage(i)}`;
      await S.uploadBytes(S.ref(st, chemin), new Blob([im.octets], { type: 'image/png' }), { contentType: 'image/png' });
      chemins.push(chemin);
    }
    const lot = F.writeBatch(db);
    lot.set(ref, {
      titre: titreDuPost(etat.titre, etat.pages), type: 'carrousel', auteurs: etat.signature, langue: 'fr', annee: '', url: '', resume: '', utilite: '',
      liens: liensDuScript(etat.pages, etat.format), origine: 'creee', fichier: null, fichiers: chemins, gratuit: true, statut: 'privee', motifRefus: '',
      proposeParUid: uid, proposeParNom: session.nom, valideParNom: '', valideLe: null, creeLe: F.serverTimestamp(), modifieLe: null, nbVersions: 1,
    });
    await ajouterLimite(lot, db, F, session);
    await lot.commit();
    etat.rangee = ref.id; oublierLocal(); dessiner(contenu); msg(contenu, 'Rangé dans la Biblio (fiche privée).');
  } catch (e) {
    try { const { st, S } = await stockage(); await Promise.all(chemins.map((c) => S.deleteObject(S.ref(st, c)))); } catch { /* rien à effacer */ }
    msg(contenu, messageErreur(e));
  }
}

function telecharger() {
  etat.images.forEach((im, i) => { const a = document.createElement('a'); a.href = im.url; a.download = nomPage(i); a.click(); });
}

async function partager(contenu) {
  const fichiers = etat.images.map((im, i) => new File([im.octets], nomPage(i), { type: 'image/png' }));
  try { if (navigator.canShare?.({ files: fichiers })) await navigator.share({ files: fichiers }); else msg(contenu, 'Le partage de fichiers n’est pas possible ici : utilise Télécharger.'); }
  catch (e) { if (e?.name !== 'AbortError') msg(contenu, messageErreur(e)); }
}

let lie = null;
function lier(contenu) {
  if (lie === contenu) return;
  lie = contenu;
  contenu.addEventListener('click', async (e) => {
    if (!contenu.querySelector('.atelier-posts')) return;
    const b = e.target.closest('button'); if (!b) return;
    sauverChamps(contenu);
    const d = b.dataset;
    if ((etat.ecran === 'texte' && d.ecran && d.ecran !== 'texte') || 'copierDemande' in d) {
      if (etat.texte.length > LIM) { majCompte(contenu); msg(contenu, `Le texte dépasse ${LIM.toLocaleString('fr-CA')} caractères : raccourcis-le, il ne sera pas coupé tout seul.`); return; }
    }
    if (d.ecran) { etat.ecran = d.ecran; dessiner(contenu); return; }
    if (d.format) { etat.format = d.format; dessiner(contenu); return; }
    if ('copierDemande' in d) {
      try { await navigator.clipboard.writeText(promptPourClaude({ titre: etat.titre, texte: etat.texte, nbPages: etat.format === 'image' ? 1 : etat.nbPages })); msg(contenu, 'Demande copiée : colle-la dans claude.ai.'); }
      catch { msg(contenu, 'Copie impossible ici.'); }
      return;
    }
    if ('analyser' in d) { etat.pages = analyserScript(etat.scriptBrut); if (!etat.pages.length) msg(contenu, 'Je ne trouve aucune page dans ce texte.'); else dessiner(contenu); return; }
    if ('recommencer' in d) { etat.pages = []; dessiner(contenu); return; }
    if (d.supprPage !== undefined) { etat.pages.splice(Number(d.supprPage), 1); dessiner(contenu); return; }
    if ('ajouterPage' in d) { etat.pages.push({ t: 'texte', texte: '' }); dessiner(contenu); return; }
    if ('ajouterVerset' in d) { etat.pages.push({ t: 'verset', de: '', a: '', motDebut: '', motFin: '', fr: '', valide: false }); dessiner(contenu); return; }
    if (d.valider !== undefined) { const p = etat.pages[Number(d.valider)]; p.valide = !p.valide; dessiner(contenu); return; }
    if ('sauver' in d) { await sauverBrouillon(contenu); return; }
    if ('fabriquer' in d) { await fabriquer(contenu); return; }
    if (d.fleche) { etat.index = Math.max(0, Math.min(etat.images.length - 1, etat.index + Number(d.fleche))); dessiner(contenu); return; }
    if (d.modele) { etat.modele = d.modele; await fabriquer(contenu); return; }
    if ('telecharger' in d) { telecharger(); return; }
    if ('partager' in d) { await partager(contenu); return; }
    if ('ranger' in d) { await ranger(contenu); return; }
    if (d.reprendre) { reprendre(contenu, d.reprendre); return; }
    if (d.effacerBro) {
      try { const { db, F } = await firebase(); await F.deleteDoc(F.doc(db, `ateliers/${session.utilisateur.uid}/posts/${d.effacerBro}`)); await chargerBrouillons(); dessiner(contenu); }
      catch (err) { msg(contenu, messageErreur(err)); }
    }
  });
  // Frappe : on garde la valeur dans l'état sans redessiner (le curseur ne bouge pas) ; modifier le français retire la validation.
  contenu.addEventListener('input', (e) => {
    const c = e.target; if (!c.closest?.('.atelier-posts')) return;
    if (c.dataset.champ) { etat[c.dataset.champ] = c.type === 'number' ? Number(c.value) || 7 : c.value; if (c.dataset.champ === 'texte') majCompte(contenu); return; }
    if (c.dataset.page === undefined) return;
    const p = etat.pages[Number(c.dataset.page)]; p[c.dataset.k] = c.value;
    if (p.t === 'verset' && c.dataset.k === 'fr' && p.valide) { p.valide = false; const bt = contenu.querySelector(`[data-valider="${c.dataset.page}"]`); if (bt) { bt.textContent = 'Je valide cette traduction'; bt.classList.remove('principal'); } }
  });
  // Changer une référence ou un mot : l'arabe est relu des données.
  contenu.addEventListener('change', (e) => {
    const c = e.target; if (!c.closest?.('.atelier-posts') || c.dataset.page === undefined || !['de', 'a', 'motDebut', 'motFin'].includes(c.dataset.k)) return;
    chargerArabe(contenu);
  });
  document.addEventListener('keydown', (e) => {
    if (etat.ecran !== 'resultat' || location.hash !== '#/atelier' || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { etat.index = Math.max(0, Math.min(etat.images.length - 1, etat.index + (e.key === 'ArrowRight' ? 1 : -1))); dessiner(contenu); }
  });
}

function reprendre(contenu, id) {
  const b = (etat.brouillons || []).find((x) => x.id === id); if (!b) return;
  etat.brouillonId = id; etat.titre = b.titre; etat.texte = b.source?.texte || ''; etat.format = b.format; etat.modele = b.modele;
  etat.scriptBrut = (b.script || []).join('\n\n');
  etat.pages = analyserScript(etat.scriptBrut);
  etat.ecran = 'script'; dessiner(contenu);
}
