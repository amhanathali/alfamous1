// Dictée : un bouton 🎤 qui écrit dans un champ ce que la personne dit (reconnaissance vocale du navigateur :
// Chrome, Edge, Safari ; absente de Firefox, le bouton n'apparaît alors pas). Rien n'est envoyé à Alfamous.
import { sessionAudio } from './serie-voix.js';

const MOteur = () => window.SpeechRecognition || window.webkitSpeechRecognition;
export const dicteePossible = () => !!MOteur();
// Langue de reconnaissance d'après la langue de la ressource (le tamazight n'existe pas : français).
export const langueDictee = (l) => ({ fr: 'fr-FR', en: 'en-US', ar: 'ar-SA' }[l] || 'fr-FR');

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
