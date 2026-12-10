// Voix de l'appareil dans la fenêtre de lecture (10 déc. 2026, demande de l'auteur) : en attendant EveryAyah ou sa propre
// récitation, un membre écoute les versets lus par la synthèse vocale arabe de son téléphone ou ordinateur. Ce n'est
// pas une récitation : aucune règle de tajwid.
// avecVoix(audio) : un objet qui se comporte comme l'élément audio donné, mais dit le verset quand son adresse est
// « systeme:2:255 » ; le moteur de lecture (lecteur-outils.js) n'a donc rien à savoir de la synthèse.

// ---------- Texte à dire (fonctions pures, tests/voix-systeme.test.mjs) ----------
const NOMS_LETTRES = { ا: 'أَلِفْ', ل: 'لَامْ', م: 'مِيمْ', ص: 'صَادْ', ر: 'رَا', ك: 'كَافْ', ه: 'هَا', ي: 'يَا', ى: 'يَا', ع: 'عَيْنْ', ط: 'طَا', س: 'سِينْ', ح: 'حَا', ق: 'قَافْ', ن: 'نُونْ' };
const VOYELLES = '\u064b-\u0652';
// Écriture du Coran → écriture courante, que les voix savent lire.
export function texteADire(ar) {
  const mots = String(ar ?? '').trim().split(/\s+/);
  // Lettres isolées en tête de sourate (الٓمٓ, يسٓ…) : dites par leur nom.
  const nu = mots[0].replace(/[\u0653ٱ]/g, (c) => (c === 'ٱ' ? 'ا' : ''));
  if (/^[المصركهيىعطسحقن]{1,5}$/.test(nu)) mots[0] = [...nu].map((l) => NOMS_LETTRES[l]).join(' ');
  return mots.join(' ')
    .replace(new RegExp(`\u0640([${VOYELLES}]*)\u0654`, 'g'), 'ئ$1')
    .replace(/[\u0640\u0653\u06d6-\u06ed]/g, '')
    .replace(/ٱ/g, 'ا')
    .replace(/ى\u0670(?=\s|$)/g, 'ى').replace(/[ىو]\u0670/g, 'ا').replace(/\u0670/g, 'ا')
    .replace(new RegExp(`(\u0650)ى|ى(?=[${VOYELLES}])`, 'g'), '$1ي');
}
// Morceaux courts : certaines voix s'arrêtent d'elles-mêmes après une quinzaine de secondes ; et « pause » reprend au
// début du morceau en cours.
export function morceaux(texte, motsMax = 18) {
  const mots = texte.split(/\s+/).filter(Boolean);
  const nb = Math.ceil(mots.length / motsMax);
  const taille = Math.ceil(mots.length / nb);
  return Array.from({ length: nb }, (_, i) => mots.slice(i * taille, (i + 1) * taille).join(' '));
}
export const adresseVoix = (s, v) => `systeme:${s}:${v}`;
export const estVoix = (adresse) => String(adresse ?? '').startsWith('systeme:');

// ---------- Synthèse ----------
const parole = () => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null);
function voixArabe() {
  const liste = parole().getVoices().filter((v) => v.lang?.toLowerCase().startsWith('ar'));
  let choisie = '';
  try { choisie = JSON.parse(localStorage.getItem('sonsVoix-ar') || '""'); } catch { /* rien */ } // choix du Clavier parlant
  return liste.find((v) => v.voiceURI === choisie) || liste[0] || null;
}
// Faux : pas de synthèse, ou des voix mais aucune arabe. Liste encore vide (chargée plus tard) : on essaie.
export function voixDisponible() {
  const p = parole();
  return !!p && (!p.getVoices().length || !!voixArabe());
}

// texteDe(s, v) : promesse du texte arabe du verset. surInterruption() : la voix a été coupée par un autre écran.
export function avecVoix(audio, { texteDe, surInterruption = () => {} }) {
  const ecouteurs = {};
  let src = ''; // adresse « systeme: » en cours, ou '' (l'élément audio sert)
  let vitesse = 1;
  let parties = null; let i = 0;
  let jeton = 0; let minuterie = null;
  let progres = 0;
  parole()?.getVoices(); // lance le chargement de la liste
  const emettre = (type) => (ecouteurs[type] || []).forEach((f) => f());
  const taire = () => { jeton += 1; clearTimeout(minuterie); if (src) parole()?.cancel(); };

  function direSuite(j) {
    if (j !== jeton) return;
    if (i >= parties.length) { i = 0; emettre('ended'); return; }
    const u = new window.SpeechSynthesisUtterance(parties[i]);
    u.lang = 'ar-SA';
    const v = voixArabe();
    if (v) { u.voice = v; u.lang = v.lang; }
    u.rate = vitesse;
    let fait = false;
    const suite = () => { if (fait || j !== jeton) return; fait = true; clearTimeout(minuterie); i += 1; direSuite(j); };
    u.onstart = () => {
      if (j !== jeton) return;
      progres += 1; emettre('playing');
      // Voix qui ne prévient pas de sa fin : on passe à la suite après un délai large.
      clearTimeout(minuterie);
      minuterie = setTimeout(() => { if (!fait && j === jeton) { parole().cancel(); suite(); } }, 6000 + ([...parties[i]].length * 350) / vitesse);
    };
    u.onend = suite;
    u.onerror = (e) => {
      if (fait || j !== jeton) return;
      fait = true; jeton += 1; clearTimeout(minuterie);
      if (['interrupted', 'canceled'].includes(e?.error)) surInterruption(); else emettre('error');
    };
    direSuite.derniere = u; // gardée : sans référence, Chrome peut perdre ses évènements
    parole().speak(u);
  }

  return {
    get src() { return src || audio.src; },
    set src(a) {
      taire();
      if (estVoix(a)) { try { audio.pause(); } catch { /* rien */ } src = a; parties = null; i = 0; progres = 0; } else { src = ''; audio.src = a; }
    },
    get playbackRate() { return vitesse; },
    // Vitesse changée pendant la lecture : vaut au morceau suivant.
    set playbackRate(x) { vitesse = x; audio.playbackRate = x; },
    get currentTime() { return src ? progres : audio.currentTime; },
    get paused() { return audio.paused; },
    play() {
      if (!src) return audio.play();
      taire();
      const j = jeton;
      if (parties) { direSuite(j); return Promise.resolve(); }
      const [, s, v] = src.split(':').map(Number);
      // iPhone : la première parole doit partir dans le geste ; un texte vide suffit à ouvrir la voix.
      if (!parole().speaking) parole().speak(new window.SpeechSynthesisUtterance(''));
      return texteDe(s, v).then((t) => { if (j !== jeton) return; parties = morceaux(texteADire(t)); direSuite(j); });
    },
    pause() { if (src) taire(); else audio.pause(); },
    addEventListener(type, f) {
      (ecouteurs[type] ||= []).push(f);
      audio.addEventListener(type, () => { if (!src) f(); });
    },
  };
}
