// Dictée : un bouton 🎤 qui écrit dans un champ ce que la personne dit (reconnaissance vocale du navigateur :
// Chrome, Edge, Safari ; absente de Firefox, le bouton n'apparaît alors pas). Rien n'est envoyé à Alfamous.
import { sessionAudio } from './serie-voix.js';
import { langueDictee, estIosInstallee, messageDicteeCoupee } from './dictee-outils.js';

const MOteur = () => window.SpeechRecognition || window.webkitSpeechRecognition;
export const dicteePossible = () => !!MOteur();
// champ : textarea ou input ; langue() : code de langue au moment du clic ; retourne le bouton (déjà inséré après `apres`).
export function installerDictee(champ, apres, langue = () => 'fr') {
  if (!dicteePossible()) return null;
  const bouton = document.createElement('button');
  bouton.type = 'button'; bouton.className = 'btn dicter'; bouton.textContent = '🎤 Dicter';
  const msg = document.createElement('span'); msg.className = 'aide'; msg.setAttribute('aria-live', 'polite');
  apres.after(bouton); bouton.after(msg);
  let rec = null; let base = '';
  const fin = () => { rec = null; bouton.textContent = '🎤 Dicter'; sessionAudio('playback'); };
  bouton.addEventListener('click', () => {
    if (rec) { rec.stop(); return; }
    msg.textContent = '';
    if (!langueDictee(langue())) { msg.textContent = 'La dictée n\'existe pas dans cette langue : choisissez français, arabe, anglais ou kabyle.'; return; }
    sessionAudio('play-and-record');
    rec = new (MOteur())();
    rec.lang = langueDictee(langue()); rec.continuous = true; rec.interimResults = true;
    base = champ.value ? `${champ.value.replace(/\s+$/, '')} ` : '';
    let final = '';
    rec.onresult = (e) => {
      let provisoire = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += `${t.trim()} `; else provisoire += t;
      }
      champ.value = (base + final + provisoire).trimStart();
      champ.dispatchEvent(new Event('input', { bubbles: true }));
    };
    rec.onerror = (e) => {
      msg.textContent = e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Micro refusé pour ce site.'
        : e.error === 'no-speech' ? 'Rien entendu : réessayez.' : `Dictée impossible (${e.error}).`;
    };
    rec.onend = fin;
    try { rec.start(); bouton.textContent = '■ Arrêter la dictée'; } catch { fin(); }
  });
  return bouton;
}

// Écoute en continu pendant un enregistrement (sans champ) : accumule le texte, redémarre si le navigateur coupe la
// reconnaissance (silence, durée), et ne gêne jamais la prise : toute erreur est ignorée. Retourne { arreter(), texte() } ou null.
export function ecouterEnContinu(langue, surTexte = () => {}) {
  if (!dicteePossible() || !langueDictee(langue())) return null;
  let actif = true; let final = ''; let provisoire = ''; let rec = null;
  const lancer = () => {
    rec = new (MOteur())();
    rec.lang = langueDictee(langue()); rec.continuous = true; rec.interimResults = true;
    rec.onresult = (e) => {
      provisoire = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += `${t.trim()} `; else provisoire += t;
      }
      surTexte((final + provisoire).trim());
    };
    rec.onerror = (e) => { if (['not-allowed', 'service-not-allowed', 'audio-capture'].includes(e.error)) actif = false; };
    rec.onend = () => { if (actif) { try { lancer(); } catch { actif = false; } } };
    rec.start();
  };
  try { lancer(); } catch { return null; }
  return { arreter: () => { actif = false; try { rec?.stop(); } catch { /* déjà arrêtée */ } }, texte: () => (final + provisoire).trim() };
}

// Dictée par morceaux : chaque phrase reconnue est remise à `final(texte)` dès qu'elle est définitive (pour l'écrire dans
// un éditeur), `provisoire(texte)` donne ce qui est en cours. Redémarre seule si le navigateur coupe pendant une pause ;
// s'arrête à `arreter()`. Retourne { arreter() } ou null (pas de reconnaissance, ou langue sans dictée).
export function dicterParMorceaux(langue, { final = () => {}, provisoire = () => {}, fin = () => {}, erreur = () => {} } = {}) {
  if (!dicteePossible() || !langueDictee(langue())) return null;
  sessionAudio('play-and-record');
  let actif = true; let rec = null; let echecs = 0; // échecs : démarrages coupés aussitôt, sans rien entendu
  const lancer = () => {
    rec = new (MOteur())();
    const debut = Date.now(); let entendu = false;
    rec.lang = langueDictee(langue()); rec.continuous = true; rec.interimResults = true;
    rec.onresult = (e) => {
      entendu = true; echecs = 0;
      let prov = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) final(t.trim()); else prov += t;
      }
      provisoire(prov);
    };
    rec.onerror = (e) => {
      if (['not-allowed', 'service-not-allowed', 'audio-capture'].includes(e.error)) actif = false;
      const nav = typeof navigator === 'undefined' ? {} : navigator;
      const ios = estIosInstallee(nav.userAgent, nav.standalone === true || (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches), nav.maxTouchPoints);
      erreur(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? (ios ? messageDicteeCoupee(true) : 'Micro refusé pour ce site.') : e.error === 'no-speech' ? '' : `Dictée impossible (${e.error}).`);
    };
    rec.onend = () => {
      if (actif && !entendu && Date.now() - debut < 2500) echecs += 1;
      if (actif && echecs >= 3) { // coupée aussitôt trois fois de suite : on le dit au lieu de tourner en rond
        actif = false;
        const nav = typeof navigator === 'undefined' ? {} : navigator;
        const installee = nav.standalone === true || (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches);
        erreur(messageDicteeCoupee(estIosInstallee(nav.userAgent, installee, nav.maxTouchPoints)));
      }
      if (actif) { try { lancer(); return; } catch { actif = false; } }
      sessionAudio('playback'); provisoire(''); fin();
    };
    rec.start();
  };
  try { lancer(); } catch { sessionAudio('playback'); return null; }
  return { arreter: () => { actif = false; try { rec?.stop(); } catch { /* déjà arrêtée */ } } };
}
