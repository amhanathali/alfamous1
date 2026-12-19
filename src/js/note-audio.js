// Note audio ou vidéo : enregistrer depuis la page « Partager » (Mes audios, Mes vidéos). Un gros bouton, un chrono,
// un lecteur ; la prise devient le fichier du formulaire (titre automatique Audio_aaaa_mm_jj_HHhMM ou Video_…), puis le
// parcours habituel (Envoyer → titre, description → privé ou public) continue sans changement.
import { formatEnregistrement } from './banque-voix-outils.js';
import { titreAuto } from './biblio-outils.js';
import { ecouterEnContinu } from './dictee.js';
import { langueSysteme } from './dictee-outils.js';
import { ouvrirMicro, messageMicro, sessionAudio } from './serie-voix.js';

// Durée maximale : la limite de 100 Mo du dépôt reste la règle de fond. Vidéo bridée à 1 Mb/s (≈ 8 min pour 65 Mo).
const DUREE_MAX = { audio: 600, video: 480 };
const DEBIT_VIDEO = 1_000_000;
const MIMES_VIDEO = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
const EXT_VIDEO = { 'video/webm': 'webm', 'video/mp4': 'mp4' };

// { mime, type, ext } du format que le navigateur sait produire pour ce genre, ou null.
function formatPour(genre) {
  if (genre === 'audio') return formatEnregistrement((m) => MediaRecorder.isTypeSupported(m));
  // Safari (iPhone, Mac) : le mp4 d'abord, que tous les appareils Apple relisent ; ailleurs : webm d'abord.
  const safari = /safari/i.test(navigator.userAgent) && !/chrome|chromium|android|edg/i.test(navigator.userAgent);
  const ordre = safari ? ['video/mp4', ...MIMES_VIDEO.filter((m) => m !== 'video/mp4')] : MIMES_VIDEO;
  const mime = ordre.find((m) => MediaRecorder.isTypeSupported(m));
  if (!mime) return null;
  const type = mime.split(';')[0];
  return { mime, type, ext: EXT_VIDEO[type] };
}
// Message précis selon la cause (err.name) quand la caméra ne s'ouvre pas.
export function messageCamera(err) {
  const n = err?.name || 'inconnue';
  const aide = {
    NotAllowedError: 'la caméra est refusée pour ce site. Chrome ou Edge : cliquez sur le cadenas (ou l\'icône caméra barrée) à gauche de l\'adresse, mettez Caméra sur « Autoriser », puis rechargez la page. Si c\'est déjà autorisé, Windows la bloque peut-être : Paramètres > Confidentialité et sécurité > Caméra, activez « Autoriser les applications de bureau à accéder à votre caméra ». Safari : Réglages > Sites web > Caméra.',
    NotFoundError: 'aucune caméra détectée sur cet appareil.',
    NotReadableError: 'la caméra est utilisée par une autre application (Zoom, Teams, un autre onglet) ou bloquée par le système ; fermez-la, puis réessayez.',
    OverconstrainedError: 'cette caméra ne convient pas à la demande ; essayez l\'autre caméra.',
    SecurityError: 'le navigateur bloque la caméra sur cette page.',
  }[n] || 'le navigateur n\'a pas pu ouvrir la caméra.';
  return `Caméra impossible (${n}) : ${aide}`;
}
// Une seule caméra (la plupart des ordinateurs) : le bouton avant / arrière ne sert à rien, on le masque.
// À appeler une fois la caméra ouverte (avant l'autorisation, le navigateur ne liste pas les caméras).
async function masquerBasculeSiUneSeule(bouton) {
  try {
    const n = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput').length;
    if (bouton && n < 2) bouton.hidden = true;
  } catch { /* on laisse le bouton */ }
}
export const prisePossible = (genre = 'audio') => !!navigator.mediaDevices?.getUserMedia && (genre === 'image' || (typeof MediaRecorder !== 'undefined' && !!formatPour(genre)));

// zone : conteneur vide ; onFichier(File, texte) : appelée quand la prise est prête (ou null si elle est effacée) ;
// le texte est ce que la reconnaissance vocale du navigateur a entendu pendant la prise (chaîne vide si elle est absente) ;
// langue() : langue de la ressource, pour la reconnaissance ; genre : 'audio' ou 'video'.
// options : { genre ('audio' | 'video'), langue (code de départ), surLangue(code) : appelée quand la personne change de langue }.
export function installerEnregistreur(zone, onFichier, { genre = 'audio', langue: langueDepart = 'fr', surLangue = () => {} } = {}) {
  if (genre === 'image') return installerPhoto(zone, onFichier);
  const video = genre === 'video';
  const CLE_LANGUE = 'noteLangue';
  // Langue de départ : celle déjà choisie sur cet appareil, sinon la première langue du système (clavier), sinon celle de la fiche.
  let langue = (() => { try { return localStorage.getItem(CLE_LANGUE) || langueSysteme(navigator.languages || [navigator.language]) || langueDepart; } catch { return langueDepart; } })();
  if (!['fr', 'ar', 'en', 'ber'].includes(langue)) langue = 'fr';
  let camera = 'user'; // 'user' : devant ; 'environment' : arrière
  const etiquette = video ? '🎬 Enregistrer' : '🎙 Enregistrer';
  zone.innerHTML = `<div class="note-audio">
    <button type="button" class="btn principal note-audio-gros" data-na="bouton">${etiquette}</button>
    ${video ? '<button type="button" class="btn" data-na="camera">🔄 Caméra arrière</button>' : ''}
    <label class="note-langue aide">Langue parlée <select data-na="langue" aria-label="Langue parlée"><option value="fr">Français</option><option value="ar">العربية</option><option value="en">English</option><option value="ber">Kabyle (texte approximatif en français)</option></select></label>
    <span class="note-audio-temps aide" data-na="temps" aria-live="polite"></span>
    ${video ? '<video class="note-video" data-na="apercu" playsinline muted hidden></video>' : ''}
    <${video ? 'video' : 'audio'} controls playsinline hidden data-na="lecteur" class="${video ? 'note-video' : ''}"></${video ? 'video' : 'audio'}>
    <button type="button" class="lien-bouton" data-na="refaire" hidden>Recommencer</button>
    <p class="aide note-audio-texte" data-na="texte" hidden></p>
    <p class="aide" data-na="msg" role="alert"></p>
  </div>`;
  const $ = (k) => zone.querySelector(`[data-na="${k}"]`);
  let format = formatPour(genre);
  $('langue').value = langue;
  surLangue(langue);
  $('langue').addEventListener('change', () => { langue = $('langue').value; try { localStorage.setItem(CLE_LANGUE, langue); } catch { /* sans stockage */ } surLangue(langue); });
  $('camera')?.addEventListener('click', () => { camera = camera === 'user' ? 'environment' : 'user'; $('camera').textContent = camera === 'user' ? '🔄 Caméra arrière' : '🔄 Caméra avant'; });
  let flux = null; let rec = null; let morceaux = []; let debut = 0; let chrono = null; let url = ''; let ecoute = null; let abandonne = false;
  const liberer = () => {
    flux?.getTracks().forEach((p) => p.stop()); flux = null; sessionAudio('playback');
    if (video) { $('apercu').srcObject = null; $('apercu').hidden = true; }
  };
  const efface = () => { if (url) URL.revokeObjectURL(url); url = ''; $('lecteur').hidden = true; $('refaire').hidden = true; $('temps').textContent = ''; $('bouton').textContent = etiquette; onFichier(null); };

  const arreter = () => {
    if ($('camera')) $('camera').disabled = false; ecoute?.arreter(); if (rec && rec.state !== 'inactive') rec.stop(); };
  const demarrer = async () => {
    $('msg').textContent = '';
    let sonSeul = false; // vidéo demandée mais pas de caméra : le son seul prend le relais
    format = formatPour(genre);
    try {
      flux = await ouvrirMicro(flux, video ? { audio: true, video: { facingMode: { ideal: camera }, width: { ideal: 1280 }, height: { ideal: 720 } } } : { audio: true });
    } catch (err) {
      if (!video || err?.name === 'SecurityError') { $('msg').textContent = messageMicro(err); return; }
      try { flux = await ouvrirMicro(null, { audio: true }); sonSeul = true; format = formatPour('audio'); } catch (err2) { $('msg').textContent = messageMicro(err2); return; }
      $('msg').textContent = `${messageCamera(err)} Seul le son est enregistré.`;
    }
    if (url) efface();
    if (video && !sonSeul) masquerBasculeSiUneSeule($('camera'));
    morceaux = [];
    rec = new MediaRecorder(flux, video && !sonSeul ? { mimeType: format.mime, videoBitsPerSecond: DEBIT_VIDEO, audioBitsPerSecond: 64000 } : { mimeType: format.mime });
    rec.ondataavailable = (e) => { if (e.data.size) morceaux.push(e.data); };
    rec.onstop = () => {
      clearInterval(chrono);
      const texte = ecoute?.texte() || ''; ecoute = null;
      liberer();
      if (abandonne) return; // la personne a changé d'onglet : la prise est jetée
      const blob = new Blob(morceaux, { type: format.type });
      if (!blob.size) { $('msg').textContent = `Rien d'enregistré : réessayez.`; $('bouton').textContent = etiquette; return; }
      const nom = `${titreAuto(video && !sonSeul ? 'Video' : 'Audio')}.${format.ext}`;
      const fichier = new File([blob], nom, { type: format.type });
      url = URL.createObjectURL(blob);
      $('lecteur').src = url; $('lecteur').hidden = false; $('refaire').hidden = false;
      $('lecteur').style.height = video && sonSeul ? '54px' : ''; // son seul dans un lecteur vidéo : pas de grand cadre noir
      $('bouton').textContent = `✓ ${nom}`; $('bouton').disabled = true;
      $('texte').hidden = !texte; $('texte').textContent = texte ? `Texte entendu (proposé dans le résumé) : ${texte}` : '';
      onFichier(fichier, texte);
    };
    rec.start();
    if (video && !sonSeul) {
      const ap = $('apercu'); // aperçu en direct : muet (sinon écho et blocage de la lecture automatique), en ligne sur iPhone
      ap.muted = true; ap.defaultMuted = true; ap.playsInline = true; ap.setAttribute('playsinline', ''); ap.setAttribute('webkit-playsinline', '');
      ap.srcObject = flux; ap.hidden = false;
      ap.onloadedmetadata = () => ap.play().catch(() => { $('msg').textContent = 'Aperçu bloqué par le navigateur : la prise se fait quand même.'; });
      ap.play().catch(() => {});
    }
    $('texte').hidden = true;
    ecoute = ecouterEnContinu(() => langue, (t) => { $('texte').hidden = !t; $('texte').textContent = t; });
    debut = Date.now();
    $('bouton').textContent = '■ Arrêter';
    if ($('camera')) $('camera').disabled = true;
    chrono = setInterval(() => {
      const s = Math.floor((Date.now() - debut) / 1000);
      $('temps').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      if (s >= DUREE_MAX[genre]) arreter();
    }, 250);
  };
  $('bouton').addEventListener('click', () => { if (rec?.state === 'recording') arreter(); else demarrer(); });
  $('refaire').addEventListener('click', () => { $('bouton').disabled = false; efface(); });
  // Abandon (changement d'onglet) : arrête la prise en cours, libère le micro ou la caméra.
  return () => { abandonne = true; arreter(); liberer(); if (url) { URL.revokeObjectURL(url); url = ''; } };
}

// Photo : la caméra en direct, un bouton « Prendre la photo », puis l'image prise (JPEG) devient le fichier du formulaire.
function installerPhoto(zone, onFichier) {
  zone.innerHTML = `<div class="note-audio">
    <button type="button" class="btn principal note-audio-gros" data-na="bouton">📷 Ouvrir la caméra</button>
    <button type="button" class="btn" data-na="camera">🔄 Caméra arrière</button>
    <video class="note-video" data-na="apercu" playsinline muted hidden></video>
    <img class="note-video" data-na="photo" alt="Photo prise" hidden>
    <button type="button" class="lien-bouton" data-na="refaire" hidden>Recommencer</button>
    <p class="aide" data-na="msg" role="alert"></p>
  </div>`;
  const $ = (k) => zone.querySelector(`[data-na="${k}"]`);
  let flux = null; let camera = 'user'; let url = ''; let abandonne = false;
  const liberer = () => { flux?.getTracks().forEach((p) => p.stop()); flux = null; sessionAudio('playback'); $('apercu').srcObject = null; $('apercu').hidden = true; };
  const efface = () => { if (url) URL.revokeObjectURL(url); url = ''; $('photo').hidden = true; $('refaire').hidden = true; onFichier(null); };
  const ouvrir = async () => {
    $('msg').textContent = '';
    try { flux = await ouvrirMicro(null, { video: { facingMode: { ideal: camera }, width: { ideal: 1920 }, height: { ideal: 1080 } } }); } catch (err) {
      $('msg').textContent = `${messageCamera(err)} Vous pouvez aussi déposer une photo (onglet « Un fichier »).`; sessionAudio('playback'); return;
    }
    efface();
    masquerBasculeSiUneSeule($('camera'));
    const ap = $('apercu'); ap.muted = true; ap.playsInline = true; ap.setAttribute('playsinline', ''); ap.srcObject = flux; ap.hidden = false;
    ap.onloadedmetadata = () => ap.play().catch(() => {}); ap.play().catch(() => {});
    $('bouton').textContent = '📷 Prendre la photo'; $('bouton').dataset.etat = 'vise';
  };
  const prendre = () => {
    const ap = $('apercu'); const w = ap.videoWidth; const h = ap.videoHeight;
    if (!w) { $('msg').textContent = 'La caméra n\'est pas encore prête : un instant.'; return; }
    const c = document.createElement('canvas'); const e = Math.min(1, 1920 / Math.max(w, h));
    c.width = Math.round(w * e); c.height = Math.round(h * e);
    c.getContext('2d').drawImage(ap, 0, 0, c.width, c.height);
    c.toBlob((blob) => {
      if (abandonne) return;
      liberer();
      if (!blob) { $('msg').textContent = 'La photo n\'a pas pu être prise : réessayez.'; $('bouton').textContent = '📷 Ouvrir la caméra'; delete $('bouton').dataset.etat; return; }
      const nom = `${titreAuto('Image')}.jpg`;
      url = URL.createObjectURL(blob);
      $('photo').src = url; $('photo').hidden = false; $('refaire').hidden = false;
      $('bouton').textContent = `✓ ${nom}`; $('bouton').disabled = true; delete $('bouton').dataset.etat;
      onFichier(new File([blob], nom, { type: 'image/jpeg' }), '');
    }, 'image/jpeg', 0.9);
  };
  $('bouton').addEventListener('click', () => { if ($('bouton').dataset.etat === 'vise') prendre(); else ouvrir(); });
  $('camera').addEventListener('click', async () => {
    camera = camera === 'user' ? 'environment' : 'user'; $('camera').textContent = camera === 'user' ? '🔄 Caméra arrière' : '🔄 Caméra avant';
    if ($('bouton').dataset.etat === 'vise') { liberer(); await ouvrir(); }
  });
  $('refaire').addEventListener('click', () => { $('bouton').disabled = false; $('bouton').textContent = '📷 Ouvrir la caméra'; efface(); });
  return () => { abandonne = true; liberer(); if (url) { URL.revokeObjectURL(url); url = ''; } };
}
