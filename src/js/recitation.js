// Tafsir › Mes données › Ma récitation, depuis le 11 déc. 2026 (maquette docs/maquettes/recitation.html, vues 2 à 6, validée le 7 déc. 2026).
// Le bloc est dessiné dans la page Mes données (mes-donnees.js) : corpsRecitation() donne son cadre,
// remplirRecitation() son contenu, qui change pendant la copie des fichiers.
import { confirmer } from './confirmer.js';
import * as D from './donnees.js';
import { session } from './compte.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { ICONES_AIDE } from './aides-outils.js';
import { validerModele, urlDepuisModele, VERSETS_TEMOINS, estGoogleDrive, nomAppareil, octetsLisibles } from './recitation-outils.js';
import {
  chargerAppareil, etatAppareil, appareilRegle, reglerAppareil, retirerAppareil, resoudreAppareil,
  peutLireSurPlace, peutOuvrirZipSurPlace,
} from './recitation-appareil.js';
import { perso, chargerPerso, enregistrerPerso, idAppareil, debloquer, choixRecitateur, enregistrerChoix, voixMotsChoisie, enregistrerVoixMots } from './recitation-source.js';
import { RECITATEURS, EVERYAYAH_ACTIF, PERSO, recitateurParId } from './recitateurs.js';
import { urlAudio } from './lecteur-outils.js';

const dateCourte = (ms) => new Date(ms).toLocaleDateString('fr-CA', { day: 'numeric', month: 'short', year: 'numeric' });
const estIos = () => /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
// Dossier : lu sur place (Chrome, Edge) ou copié (Firefox, Safari sur Mac) ; jamais proposé sur iPhone et iPad.
const peutChoisirDossier = () => peutLireSurPlace() || (!estIos() && 'webkitdirectory' in document.createElement('input'));

let copie = null; // { annuler: bool } pendant un réglage
let remplacement = false; // « Remplacer… » : les boutons de choix s'affichent sous la récitation réglée

// Résumé affiché dans le titre replié de la section.
export function resumeRecitation() {
  const e = etatAppareil();
  const parts = [];
  const c = choixRecitateur();
  if (c === PERSO) parts.push('ma propre récitation');
  else if (EVERYAYAH_ACTIF) parts.push(recitateurParId(c).nom);
  if (appareilRegle()) parts.push(`cet appareil · ${e.versets || e.sourates} ${e.versets ? 'versets' : 'sourates'}`);
  if (perso.lien) parts.push('lien personnel');
  return parts.join(' · ') || 'aucune';
}

const ampoule = (id, titre) => `<button type="button" class="rc-amp" data-rc-bulle="${id}" aria-expanded="false" aria-controls="rc-bulle-${id}" title="À savoir" aria-label="À savoir : ${titre}">${ICONES_AIDE.ampoule}</button>`;
const bulle = (id, html) => `<div class="rc-bulle" id="rc-bulle-${id}" hidden>${html}</div>`;

// Voix des mots du Coran (mot à mot, fiche d'un mot, Apprendre) : Quran Foundation d'office, ou la voix de l'appareil.
function blocVoixMots() {
  const c = voixMotsChoisie();
  const ligne = (id, nom, detail) => `<label class="rc-reciteur${c === id ? ' actif' : ''}"><input type="radio" name="rc-voixmots" value="${id}"${c === id ? ' checked' : ''}>
      <span class="rc-nom"><b>${nom}</b></span><span></span><small>${detail}</small></label>`;
  return `<p class="rc-ligne"><b>Voix des mots</b> ${ampoule('mots', 'Voix des mots')}</p>
    ${bulle('mots', `<b>Voix des mots</b><br>Le mot à mot d'un verset, la fiche d'un mot et « Lire un verset » (Apprendre) font entendre un mot ou
      un verset mot après mot. Les sons viennent de <a href="https://quran.foundation/">Quran Foundation</a>, lus chez elle, sans copie ;
      ils demandent une connexion. Si un son ne vient pas, la voix de l'appareil prend le relais. Ton choix te suit sur tous tes appareils.`)}
    <div class="rc-liste" role="radiogroup" aria-label="Voix des mots">
      ${ligne('qf', 'Quran Foundation', 'Voix humaine · choisie d\'office')}
      ${ligne('appareil', 'Voix de l\'appareil', 'Synthèse vocale · marche sans connexion')}</div>`;
}

// Liste à choix unique (comme « Interprétations Tanzil », mais boutons radio) : le récitateur d'EveryAyah, ou « Ma propre récitation ».
let essaiChoix = null; // Audio du ▶ d'essai en cours
function blocChoix() {
  if (!EVERYAYAH_ACTIF) return '';
  const c = choixRecitateur();
  const ligne = (r) => `<label class="rc-reciteur${c === r.id ? ' actif' : ''}"><input type="radio" name="rc-recitateur" value="${echapper(r.id)}"${c === r.id ? ' checked' : ''}>
      <span class="rc-nom"><b>${echapper(r.nom)}</b> <span class="rc-ar" lang="ar" dir="rtl">${r.nomArabe}</span></span>
      <button type="button" class="rc-essai" data-rc-action="essai-recitateur" data-id="${echapper(r.id)}" title="Écouter un essai (1:1)" aria-label="Écouter un essai : ${echapper(r.nom)}">▶</button>
      <small>${r.style} · débit ${r.debit}${r.extra ? ` · ${r.extra}` : ''}</small></label>`;
  return `<p class="rc-p">Choisis la voix que tu veux écouter. Ton choix te suit sur tous tes appareils.</p>
    <div class="rc-liste" role="radiogroup" aria-label="Ma récitation">${RECITATEURS.map(ligne).join('')}
      <label class="rc-reciteur${c === PERSO ? ' actif' : ''}"><input type="radio" name="rc-recitateur" value="${PERSO}"${c === PERSO ? ' checked' : ''}>
        <span class="rc-nom"><b>Ma propre récitation</b></span><span></span>
        <small>Fichiers de cet appareil ou lien personnel (réglages plus bas) · aucune requête vers EveryAyah</small></label></div>`;
}

function blocAppareil() {
  const e = etatAppareil();
  const ailleurs = Object.entries(perso.appareils || {}).filter(([id]) => id !== idAppareil());
  const ligneAilleurs = ailleurs.length ? `<p class="mc-limite">Ailleurs : ${ailleurs.map(([, a]) => `<b>${echapper(a.nom)}</b> · ${a.versets} versets · réglé le ${dateCourte(a.le)}`).join(' ; ')} — chaque appareil garde sa propre récitation.</p>` : '';
  const aide = `${ampoule('app', 'Sur cet appareil')}`;
  const texteAide = bulle('app', `<b>Sur cet appareil</b><br>
    <u>Ordinateur (Chrome, Edge)</u> : choisis le dossier ou le zip ; il est lu sur place, rien n'est copié. Le navigateur
    redemande l'accès une fois par session (un clic).<br>
    <u>iPhone, iPad, Firefox, Safari sur Mac</u> : le navigateur ne peut pas garder l'accès à un dossier ; les fichiers sont
    donc <b>copiés dans l'espace de l'application</b> sur l'appareil (environ 1,9 Go pour une récitation complète à 128 kbps).
    L'application demande de ne pas effacer cet espace, mais retirer l'application de l'écran d'accueil ou manquer de place
    peut l'effacer : il faudrait alors refaire ce réglage.<br>
    Noms reconnus : <code>003014.mp3</code> (sourate 3, verset 14), <code>3_14.mp3</code>, dans n'importe quel dossier ;
    <code>003.mp3</code> = toute la sourate (sans suivi verset par verset). Les fichiers <code>SSS000.mp3</code> sont ignorés
    (la basmala est le verset 1:1).<br>
    Le fichier <code>000_checksum.md5</code>, s'il est joint, sert à vérifier les fichiers (plus lent).`);
  if (copie) {
    return `<p class="rc-ligne"><b>Sur cet appareil</b></p>
      <div class="rc-etat" data-rc="progres" role="status">Préparation…<div class="rc-barre"><span style="width:0%"></span></div>
        Garde l'application ouverte pendant la copie (quelques minutes).</div>
      <div class="rc-ligne"><button type="button" class="btn" data-rc-action="annuler">Annuler la copie</button></div>`;
  }
  if (appareilRegle()) {
    const m = e.manquants || { plages: [], total: 0 };
    const total = e.versets + (e.sourates ? ` (+ ${e.sourates} fichier${e.sourates > 1 ? 's' : ''} de sourate)` : '');
    return `<p class="rc-ligne"><b>Sur cet appareil</b> ${aide}</p>${texteAide}
      <div class="rc-etat${m.total ? ' manque' : ''}">${echapper(nomAppareil(navigator.userAgent))} · réglé le ${dateCourte(e.le)} ·
        ${e.mode === 'copie' ? 'copié dans l\'application' : `lu sur place (${e.mode === 'zip' ? 'zip' : 'dossier'})`}<br>
        ${total} versets sur 6 236 · ${octetsLisibles(e.octets || 0)}
        ${m.total ? `<br>Manquent ${m.total} versets : ${echapper(m.plages.slice(0, 4).join(', '))}${m.plages.length > 4 ? ` <button type="button" class="lien-bouton" data-rc-action="manquants">voir la liste</button><span data-rc="manquants" hidden>, ${echapper(m.plages.slice(4).join(', '))}</span>` : ''}.` : ''}</div>
      ${ligneAilleurs}
      <div class="rc-ligne">
        <button type="button" class="btn" data-rc-action="essai">▶ Écouter un essai</button>
        <button type="button" class="btn" data-rc-action="remplacer">Remplacer…</button>
        <button type="button" class="btn danger" data-rc-action="retirer">Retirer de cet appareil</button>
      </div>${remplacement ? boutonsChoix() : ''}`;
  }
  return `<p class="rc-ligne"><b>Sur cet appareil</b> ${aide}</p>${texteAide}
    <p class="mc-limite">Un dossier, des fichiers ou un zip. Fonctionne aussi sans connexion. Vaut seulement sur cet appareil.</p>
    ${boutonsChoix()}${ligneAilleurs}`;
}
// Choix des fichiers. iPhone, iPad, Firefox, Safari : le bouton EST le champ de fichier (<label> qui l'entoure) :
// Safari sur iPhone ignore parfois un clic « par programme » sur un champ caché (essai de l'auteur, 7 déc. 2026).
// Chrome et Edge sur ordinateur : sélecteur du navigateur, lecture sur place (boutons).
const champFichier = (texte, quoi, attributs, principal = false) => `<label class="btn${principal ? ' principal' : ''} rc-choisir" data-rc-choisir="${quoi}">${texte}<input type="file" class="rc-fichier" data-rc="input-${quoi}" ${attributs}></label>`;
function boutonsChoix() {
  const zip = peutOuvrirZipSurPlace()
    ? '<button type="button" class="btn principal" data-rc-action="zip">Choisir le zip…</button>'
    // Pas de filtre « accept » : un zip venu de Google Drive peut être mal typé ; le contenu est vérifié ensuite.
    : champFichier('Choisir le zip…', 'zip', '', true);
  const dossier = peutLireSurPlace() ? '<button type="button" class="btn" data-rc-action="dossier">Choisir un dossier…</button>'
    : peutChoisirDossier() ? champFichier('Choisir un dossier…', 'dossier', 'webkitdirectory multiple') : '';
  return `<div class="rc-ligne">${zip}
      ${champFichier('Choisir des fichiers…', 'fichiers', 'multiple accept=".mp3,.m4a,.aac,.ogg,.opus,.wav,.zip,.md5,audio/*,application/zip"')}
      ${dossier}
    </div>
    <label class="rc-case"><input type="checkbox" data-rc="md5"> <span>Vérifier avec <code>000_checksum.md5</code> s'il est joint (plus lent)</span></label>`;
}

function blocLien() {
  const exemple = perso.lien ? urlDepuisModele(perso.lien, 3, 14) : '';
  return `<p class="rc-ligne"><b>Lien personnel</b> ${ampoule('lien', 'Lien personnel')}</p>
    ${bulle('lien', `<b>Lien personnel</b><br>Donne l'adresse d'un fichier en remplaçant la sourate par <code>{SSS}</code> et le
      verset par <code>{VVV}</code> (sur 3 chiffres), ou <code>{S}</code> et <code>{V}</code> (sans zéros). L'espace doit
      t’appartenir (ton propre Firebase Storage, ton serveur…) et accepter la lecture depuis un navigateur.<br>
      <u>Google Drive</u> ne convient pas : chaque fichier y a une adresse sans rapport avec son nom.<br>
      Le lien est enregistré dans ton compte, en privé : personne d'autre ne le lit. Il demande le réseau.`)}
    <form class="rc-form" data-rc="form-lien" novalidate>
      <label>Modèle d'adresse<input name="modele" type="url" inputmode="url" spellcheck="false" autocomplete="off" placeholder="https://…/{SSS}{VVV}.mp3" value="${echapper(perso.lien)}"></label>
      <p class="mc-limite" data-rc="exemple">${exemple ? `Exemple pour 3:14 : ${echapper(exemple)}` : 'Vaut sur tous tes appareils ; demande le réseau.'}</p>
      <div class="rc-etat" data-rc="essai-lien" hidden></div>
      <p class="form-msg" role="alert" data-rc="msg-lien"></p>
      <div class="fenetre-bas">
        ${perso.lien ? '<button type="button" class="btn danger" data-rc-action="retirer-lien">Retirer le lien</button>' : ''}
        <button type="button" class="btn" data-rc-action="essayer-lien">Essayer le lien</button>
        <button type="submit" class="btn principal">Enregistrer</button></div>
    </form>`;
}

// Ampoule du titre « Ma récitation » (mes-donnees.js).
export const AIDE_RECITATION = `<p>C'est la récitation que tu entends avec le bouton <b>écouter</b> d'un verset. Choisis un récitateur dans la
  liste (▶ pour un essai) : ton choix te suit sur tous tes appareils. Les récitations sont diffusées verset par verset par
  <a href="https://everyayah.com/">EveryAyah</a>, lues sur place et sans modification, pour un usage gratuit et non commercial. Alfamous n'en
  héberge aucune copie. Chaque récitation reste la propriété de son récitateur et de son éditeur.</p>
  <p><b>Ma propre récitation</b> : tu peux aussi indiquer la tienne (fichiers de ton appareil ou lien personnel). Elle reste privée,
  n'est jamais envoyée à Alfamous, et sert de secours sans connexion ou si le récitateur choisi ne répond pas. Tu en trouveras dans
  les ressources de la <a href="#/biblio?type=audio">Biblio › Audio</a> : télécharge un zip « verset par verset » (par exemple
  <code>000_versebyverse.zip</code>), puis « Choisir le zip… ».</p>
  <p>Format attendu : un fichier par verset, nommé comme <code>003014.mp3</code> (sourate 3, verset 14), ou le zip de ces
  fichiers. Si les deux sont réglés, l'appareil passe avant le lien.</p>`;

// Cadre du bloc dans la page Mes données (mes-donnees.js).
export function corpsRecitation() {
  if (session.niveau < 1) return '<p class="mc-limite">Vérifie ton courriel pour régler ta récitation.</p>';
  return `<div class="rc" data-rc="racine">
      <p class="rc-ligne">${EVERYAYAH_ACTIF ? 'Ta propre récitation sert aussi de secours, sans connexion ou si le récitateur choisi ne répond pas.' : 'Où se trouve la récitation que tu veux écouter ?'}</p>
      <div data-rc="contenu"></div>
    </div>`;
}

let racine = null;
let message = null; // { texte, ok } affiché sous la partie appareil
export async function remplirRecitation(zone) {
  racine = zone.querySelector('[data-rc="racine"]');
  if (!racine) return;
  try {
    await Promise.all([chargerAppareil(), chargerPerso()]);
    dessiner();
  } catch (e) {
    // Jamais une section vide et muette.
    racine.querySelector('[data-rc="contenu"]').innerHTML = `<p class="form-msg" role="alert">Ma récitation n'a pas pu s'afficher : ${echapper(messageErreur(e))}</p>`;
  }
}
function dessiner() {
  if (!racine?.isConnected) return;
  const c = racine.querySelector('[data-rc="contenu"]');
  c.innerHTML = `<div class="rc-partie">${blocVoixMots()}</div>${blocChoix()}<div class="rc-partie">${blocAppareil()}
      <p class="form-msg${message?.ok ? ' ok' : ''}" role="alert" data-rc="msg">${message?.texte || ''}</p></div>
    <div class="rc-partie">${blocLien()}</div>`;
  const resume = racine.closest('details')?.querySelector('summary .actuel');
  if (resume) resume.textContent = resumeRecitation();
}
const dire = (texte, ok = false) => { message = { texte, ok }; const p = racine?.querySelector('[data-rc="msg"]'); if (p) { p.innerHTML = texte; p.classList.toggle('ok', ok); } };

// ---------- Réglage de l'appareil ----------
async function regler(source, verifierMd5) {
  const nbVersets = [0, ...(await D.sourates()).map((x) => x.versets)];
  copie = { annuler: false };
  remplacement = false;
  message = null;
  dessiner();
  const barre = () => racine.querySelector('[data-rc="progres"]');
  const recu = source.fichiers?.find((f) => /\.zip$/i.test(f.name)) || source.fichiers?.[0];
  if (recu && barre()) {
    barre().innerHTML = `Fichier reçu : <b>${echapper(recu.name)}</b>${source.fichiers.length > 1 ? ` (+ ${source.fichiers.length - 1})` : ''} · ${octetsLisibles(recu.size)}. Lecture…<div class="rc-barre"><span style="width:0%"></span></div>Garde l'application ouverte (quelques minutes).`;
  }
  try {
    const r = await reglerAppareil(source, {
      nbVersets, verifierMd5, arret: () => copie?.annuler,
      progres: ({ fait, total, texte }) => {
        const b = barre();
        if (!b) return;
        const pc = total ? Math.round((fait / total) * 100) : 0;
        b.innerHTML = `${echapper(texte)}${total ? ` : ${fait} / ${total}` : ''}<div class="rc-barre"><span style="width:${pc}%"></span></div>Garde l'application ouverte (quelques minutes).`;
      },
    });
    copie = null;
    const md5 = r.md5 ? (r.md5.faux.length ? ` <b>${r.md5.faux.length} fichier(s) abîmé(s)</b> selon 000_checksum.md5 : ${echapper(r.md5.faux.slice(0, 5).join(', '))}.` : ` ${r.md5.verifies} fichiers vérifiés avec 000_checksum.md5.`) : '';
    // Le compte retient seulement sur quels appareils une récitation est réglée (jamais les fichiers).
    await enregistrerPerso({ appareils: { ...perso.appareils, [idAppareil()]: { nom: nomAppareil(navigator.userAgent), versets: r.versets, le: Date.now() } } }).catch(() => {});
    message = { texte: `Récitation prête sur cet appareil.${md5}`, ok: !r.md5?.faux.length };
  } catch (e) {
    copie = null;
    message = { texte: echapper(e?.lisible ? e.message : `Réglage impossible : ${messageErreur(e)}`) };
  }
  dessiner();
}
async function choisir(action) {
  const md5 = !!racine.querySelector('[data-rc="md5"]')?.checked;
  try {
    if (action === 'dossier' && peutLireSurPlace()) return await regler({ dossier: await window.showDirectoryPicker({ id: 'recitation', mode: 'read' }) }, md5);
    if (action === 'zip' && peutOuvrirZipSurPlace()) {
      const [h] = await window.showOpenFilePicker({ id: 'recitation', types: [{ description: 'Zip', accept: { 'application/zip': ['.zip'] } }] });
      return await regler({ zip: h }, md5);
    }
  } catch (e) {
    if (e?.name === 'AbortError') return; // choix annulé
    dire(echapper(messageErreur(e)));
    return;
  }
}

// Lecture d'essai : premier verset présent (1:1 en principe), dans le geste.
let audioEssai = null;
async function essaiAppareil() {
  audioEssai?.pause();
  const a = new Audio();
  audioEssai = a;
  debloquer(a);
  const e = etatAppareil();
  const [s, v] = (e?.manquants?.plages || []).some((p) => p.startsWith('1:1')) ? [2, 255] : [1, 1];
  try {
    const r = await resoudreAppareil(s, v);
    a.src = r.src;
    await a.play();
    dire(`Essai : ${s}:${v} en lecture.`, true);
  } catch (err) { dire(echapper(err?.lisible ? err.message : `Lecture d'essai impossible : ${messageErreur(err)}`)); }
}

// ▶ d'essai d'un récitateur (1:1), sans changer le choix ; un second clic arrête.
function essaiRecitateur(id) {
  if (essaiChoix) { essaiChoix.pause(); essaiChoix = null; dire('', true); return; }
  const r = recitateurParId(id);
  const a = new Audio(urlAudio(1, 1, r));
  essaiChoix = a;
  a.addEventListener('ended', () => { if (essaiChoix === a) essaiChoix = null; });
  a.addEventListener('error', () => { if (essaiChoix === a) essaiChoix = null; dire(`Essai impossible : ${echapper(r.nom)} ne répond pas (réseau ?).`); });
  a.play().catch(() => { if (essaiChoix === a) essaiChoix = null; });
}
// Choix appliqué tout de suite ; en cas d'échec d'enregistrement, le choix revient.
async function choisirVoixMots(choix) {
  const avant = voixMotsChoisie();
  try {
    await enregistrerVoixMots(choix);
    message = { texte: choix === 'appareil' ? 'Choix enregistré : voix de l\'appareil pour les mots.' : 'Choix enregistré : Quran Foundation pour les mots.', ok: true };
  } catch (err) {
    perso.voixMots = avant;
    message = { texte: echapper(`Choix non enregistré : ${messageErreur(err)}`) };
  }
  dessiner();
}
async function choisirRecitateur(id) {
  const avant = choixRecitateur();
  try {
    await enregistrerChoix(id);
    message = { texte: id === PERSO ? 'Choix enregistré : ma propre récitation.' : `Choix enregistré : ${echapper(recitateurParId(id).nom)}.`, ok: true };
  } catch (err) {
    perso.recitateur = avant;
    message = { texte: echapper(`Choix non enregistré : ${messageErreur(err)}`) };
  }
  dessiner();
}

// ---------- Lien personnel ----------
function essayerAdresse(url) {
  return new Promise((ok) => {
    const a = new Audio();
    a.preload = 'metadata';
    const fin = (r) => { clearTimeout(t); a.removeAttribute('src'); a.load?.(); ok(r); };
    const t = setTimeout(() => fin(false), 10000);
    a.addEventListener('loadedmetadata', () => fin(true), { once: true });
    a.addEventListener('error', () => fin(false), { once: true });
    a.src = url;
  });
}
async function essayerLien(form) {
  const v = validerModele(form.modele.value);
  const msg = form.querySelector('[data-rc="msg-lien"]');
  const zone = form.querySelector('[data-rc="essai-lien"]');
  msg.textContent = '';
  if (v.erreur) { msg.textContent = v.erreur; return null; }
  if (estGoogleDrive(v.modele)) { msg.textContent = 'Google Drive ne convient pas : chaque fichier y a une adresse sans rapport avec son nom.'; return null; }
  if (navigator.onLine === false) { msg.textContent = 'Pas de connexion : impossible d\'essayer le lien maintenant.'; return v.modele; }
  zone.hidden = false;
  zone.textContent = 'Essai en cours…';
  const r = await Promise.all(VERSETS_TEMOINS.map(([s, n]) => essayerAdresse(urlDepuisModele(v.modele, s, n))));
  zone.textContent = `Essai : ${VERSETS_TEMOINS.map(([s, n], i) => `${s}:${n} ${r[i] ? '✓' : '✗'}`).join(' · ')} — ${r.every(Boolean) ? 'le lien fonctionne.' : r.some(Boolean) ? 'certains versets manquent.' : 'aucun fichier trouvé : vérifie l\'adresse et que l\'espace accepte la lecture depuis un navigateur.'}`;
  zone.classList.toggle('manque', !r.every(Boolean));
  return v.modele;
}

export function initRecitationCompte() {
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-rc-bulle]');
    if (b) {
      const d = document.getElementById(`rc-bulle-${b.dataset.rcBulle}`);
      if (d) { d.hidden = !d.hidden; b.setAttribute('aria-expanded', String(!d.hidden)); }
      return;
    }
    const choix = e.target.closest('[data-rc-choisir]');
    if (choix && racine?.contains(choix)) {
      dire("Choisis le fichier. S'il est dans Google Drive ou iCloud, l'appareil le télécharge d'abord (1,86 Go pour une récitation complète : plusieurs minutes, sans indicateur ici). Alfamous commence dès qu'il le reçoit.");
      return;
    }
    const a = e.target.closest('[data-rc-action]');
    if (!a || !racine?.contains(a)) return;
    const action = a.dataset.rcAction;
    if (['zip', 'dossier'].includes(action)) return choisir(action);
    if (action === 'annuler') { if (copie) copie.annuler = true; return; }
    if (action === 'manquants') { racine.querySelector('[data-rc="manquants"]').hidden = false; a.remove(); return; }
    if (action === 'essai-recitateur') { e.preventDefault(); return essaiRecitateur(a.dataset.id); }
    if (action === 'essai') return essaiAppareil();
    if (action === 'remplacer') { remplacement = !remplacement; dessiner(); return; }
    if (action === 'retirer') {
      if (!(await confirmer({ titre: 'Retirer la récitation de cet appareil ?', texte: 'Les fichiers copiés dans l’application seront effacés (tes fichiers d’origine ne sont pas touchés).', action: 'Retirer' }))) return;
      await retirerAppareil();
      try {
        const { firebase } = await import('./firebase.js');
        const { db, F } = await firebase();
        await F.updateDoc(F.doc(db, `recitationsPerso/${session.utilisateur.uid}`), { [`appareils.${idAppareil()}`]: F.deleteField(), majLe: F.serverTimestamp() });
        delete perso.appareils[idAppareil()];
      } catch { /* hors connexion : la ligne « Ailleurs » sera corrigée au prochain réglage */ }
      message = { texte: 'Récitation retirée de cet appareil.', ok: true };
      dessiner();
      return;
    }
    if (action === 'essayer-lien') { await essayerLien(a.closest('form')); return; }
    if (action === 'retirer-lien') {
      try { await enregistrerPerso({ lien: '' }); dessiner(); } catch (err) { a.closest('form').querySelector('[data-rc="msg-lien"]').textContent = messageErreur(err); }
    }
  });
  document.addEventListener('submit', async (e) => {
    const form = e.target.closest('[data-rc="form-lien"]');
    if (!form) return;
    e.preventDefault();
    const msg = form.querySelector('[data-rc="msg-lien"]');
    const modele = await essayerLien(form);
    if (!modele) return;
    try {
      await enregistrerPerso({ lien: modele });
      msg.classList.add('ok');
      msg.textContent = 'Lien enregistré dans ton compte (privé).';
      form.querySelector('[data-rc="exemple"]').textContent = `Exemple pour 3:14 : ${urlDepuisModele(modele, 3, 14)}`;
      const resume = racine?.closest('details')?.querySelector('summary .actuel');
      if (resume) resume.textContent = resumeRecitation();
    } catch (err) { msg.classList.remove('ok'); msg.textContent = messageErreur(err); }
  });
  document.addEventListener('change', (e) => {
    const m = e.target.closest?.('input[name="rc-voixmots"]');
    if (m && racine?.contains(m)) choisirVoixMots(m.value);
  });
  document.addEventListener('change', (e) => {
    const r = e.target.closest?.('input[name="rc-recitateur"]');
    if (r && racine?.contains(r)) choisirRecitateur(r.value);
  });
  // Fichiers, zip ou dossier choisis par les champs de fichier (iPhone, Firefox, Safari ; ou repli).
  document.addEventListener('change', (e) => {
    const input = e.target.closest?.('input[type="file"][data-rc^="input-"]');
    if (!input || !racine?.contains(input)) return;
    const fichiers = [...input.files];
    const md5 = !!racine.querySelector('[data-rc="md5"]')?.checked;
    input.value = '';
    if (fichiers.length) regler({ fichiers }, md5);
  });
  document.addEventListener('input', (e) => {
    const champ = e.target.closest('[data-rc="form-lien"] input[name="modele"]');
    if (!champ) return;
    const v = validerModele(champ.value);
    const ex = champ.closest('form').querySelector('[data-rc="exemple"]');
    ex.textContent = v.modele ? `Exemple pour 3:14 : ${urlDepuisModele(v.modele, 3, 14)}` : 'Vaut sur tous tes appareils ; demande le réseau.';
  });
}
