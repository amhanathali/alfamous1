// Note audio : enregistrer sa voix depuis la page « Partager » (Mes audios). Un gros bouton, un chrono, un lecteur ;
// la prise devient le fichier du formulaire (titre automatique Audio_aaaa_mm_jj_HHhMM), puis le parcours habituel
// (Envoyer → titre, description → privé ou public) continue sans changement.
import { formatEnregistrement } from './banque-voix-outils.js';
import { titreAuto } from './biblio-outils.js';
import { ouvrirMicro, messageMicro, sessionAudio } from './serie-voix.js';

const DUREE_MAX_NOTE = 600; // secondes (10 min) ; la limite de 100 Mo du dépôt reste la règle de fond

export const priseAudioPossible = () => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
  && !!formatEnregistrement((m) => MediaRecorder.isTypeSupported(m));

// zone : conteneur vide ; onFichier(File) : appelée quand la prise est prête (ou null si elle est effacée).
export function installerEnregistreurAudio(zone, onFichier) {
  zone.innerHTML = `<div class="note-audio">
    <button type="button" class="btn principal note-audio-gros" data-na="bouton">🎙 Enregistrer</button>
    <span class="note-audio-temps aide" data-na="temps" aria-live="polite"></span>
    <audio controls hidden data-na="lecteur"></audio>
    <button type="button" class="lien-bouton" data-na="refaire" hidden>Recommencer</button>
    <p class="aide" data-na="msg" role="alert"></p>
  </div>`;
  const $ = (k) => zone.querySelector(`[data-na="${k}"]`);
  const format = formatEnregistrement((m) => MediaRecorder.isTypeSupported(m));
  let flux = null; let rec = null; let morceaux = []; let debut = 0; let chrono = null; let url = '';
  const liberer = () => { flux?.getTracks().forEach((p) => p.stop()); flux = null; sessionAudio('playback'); };
  const efface = () => { if (url) URL.revokeObjectURL(url); url = ''; $('lecteur').hidden = true; $('refaire').hidden = true; $('temps').textContent = ''; $('bouton').textContent = '🎙 Enregistrer'; onFichier(null); };

  const arreter = () => { if (rec && rec.state !== 'inactive') rec.stop(); };
  const demarrer = async () => {
    $('msg').textContent = '';
    try { flux = await ouvrirMicro(flux); } catch (err) { $('msg').textContent = messageMicro(err); return; }
    if (url) efface();
    morceaux = [];
    rec = new MediaRecorder(flux, { mimeType: format.mime });
    rec.ondataavailable = (e) => { if (e.data.size) morceaux.push(e.data); };
    rec.onstop = () => {
      clearInterval(chrono);
      liberer();
      const blob = new Blob(morceaux, { type: format.type });
      if (!blob.size) { $('msg').textContent = 'Aucun son enregistré : réessayez.'; $('bouton').textContent = '🎙 Enregistrer'; return; }
      const nom = `${titreAuto('Audio')}.${format.ext}`;
      const fichier = new File([blob], nom, { type: format.type });
      url = URL.createObjectURL(blob);
      $('lecteur').src = url; $('lecteur').hidden = false; $('refaire').hidden = false;
      $('bouton').textContent = `✓ ${nom}`; $('bouton').disabled = true;
      onFichier(fichier);
    };
    rec.start();
    debut = Date.now();
    $('bouton').textContent = '■ Arrêter';
    chrono = setInterval(() => {
      const s = Math.floor((Date.now() - debut) / 1000);
      $('temps').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      if (s >= DUREE_MAX_NOTE) arreter();
    }, 250);
  };
  $('bouton').addEventListener('click', () => { if (rec?.state === 'recording') arreter(); else demarrer(); });
  $('refaire').addEventListener('click', () => { $('bouton').disabled = false; efface(); });
}
