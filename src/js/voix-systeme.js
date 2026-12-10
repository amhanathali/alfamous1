// Voix de l'appareil dans la fenêtre de lecture (10 déc. 2026, demande de l'auteur) : en attendant EveryAyah ou sa propre
// récitation, un membre écoute les versets lus par la synthèse vocale arabe de son téléphone ou ordinateur. Ce n'est
// pas une récitation : aucune règle de tajwid.
// avecVoix(audio) : un objet qui se comporte comme l'élément audio donné, mais dit le verset quand son adresse est
// « systeme:2:255 » ; le moteur de lecture (lecteur-outils.js) n'a donc rien à savoir de la synthèse. Le mot en cours est
// suivi : d'après la voix si elle l'annonce (« boundary »), sinon d'après un calendrier ajusté à son débit.
import { positionsMots, motAuCaractere, calendrierMots } from './apprendre-outils.js';

// ---------- Texte à dire (fonctions pures, tests/voix-systeme.test.mjs) ----------
const NOMS_LETTRES = { ا: 'أَلِفْ', ل: 'لَامْ', م: 'مِيمْ', ص: 'صَادْ', ر: 'رَا', ك: 'كَافْ', ه: 'هَا', ي: 'يَا', ى: 'يَا', ع: 'عَيْنْ', ط: 'طَا', س: 'سِينْ', ح: 'حَا', ق: 'قَافْ', ن: 'نُونْ' };
const VOYELLES = '\u064b-\u0652';
// Écriture du Coran → écriture courante, que les voix savent lire : [{ dit, k }], k = rang du mot dans le verset.
export function motsADire(ar) {
  const mots = String(ar ?? '').trim().split(/\s+/);
  let lettres = null;
  // Lettres isolées en tête de sourate (الٓمٓ, يسٓ…) : dites par leur nom.
  const nu = mots[0].replace(/[\u0653ٱ]/g, (c) => (c === 'ٱ' ? 'ا' : ''));
  if (/^[المصركهيىعطسحقن]{1,5}$/.test(nu)) lettres = [...nu].map((l) => ({ dit: NOMS_LETTRES[l], k: 0 }));
  return mots.flatMap((m, k) => (k === 0 && lettres ? lettres : [{ dit: courant(m), k }]));
}
export const texteADire = (ar) => motsADire(ar).map((m) => m.dit).join(' ');
function courant(mot) {
  return mot
    .replace(new RegExp(`\u0640([${VOYELLES}]*)\u0654`, 'g'), 'ئ$1')
    .replace(/[\u0640\u0653\u06d6-\u06ed]/g, '')
    .replace(/ٱ/g, 'ا')
    .replace(/ى\u0670(?=\s|$)/g, 'ى').replace(/[ىو]\u0670/g, 'ا').replace(/\u0670/g, 'ا')
    .replace(new RegExp(`(\u0650)ى|ى(?=[${VOYELLES}])`, 'g'), '$1ي');
}
// Morceaux courts : certaines voix s'arrêtent d'elles-mêmes après une quinzaine de secondes ; et « pause » reprend au
// mot en cours. mots : liste à couper en morceaux égaux.
export function morceaux(mots, motsMax = 18) {
  const nb = Math.ceil(mots.length / motsMax);
  const taille = Math.ceil(mots.length / nb);
  return Array.from({ length: nb }, (_, i) => mots.slice(i * taille, (i + 1) * taille));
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

// texteDe(s, v) : promesse du texte arabe du verset. surMot(s, v, k) : mot en cours (0 = premier). surInterruption() : la voix a été coupée par un autre écran.
export function avecVoix(audio, { texteDe, surMot = () => {}, surInterruption = () => {} }) {
  const ecouteurs = {};
  let src = ''; // adresse « systeme: » en cours, ou '' (l'élément audio sert)
  let vitesse = 1;
  let mots = null; let dit = 0; // mots à dire du verset, rang du mot en cours
  let parties = null; let i = 0;
  let msParLettre = 85; let calendrier = []; // sans « boundary » : débit de la voix à vitesse 1, ajusté en route
  let jeton = 0; let minuterie = null;
  let progres = 0;
  parole()?.getVoices(); // lance le chargement de la liste
  const emettre = (type) => (ecouteurs[type] || []).forEach((f) => f());
  const taire = () => { jeton += 1; clearTimeout(minuterie); calendrier.forEach(clearTimeout); calendrier = []; if (src) parole()?.cancel(); };

  function direSuite(j) {
    if (j !== jeton) return;
    if (i >= parties.length) { dit = 0; emettre('ended'); return; }
    const { liste, debut } = parties[i];
    const { texte, debuts } = positionsMots(liste.map((m) => m.dit));
    const { departs, total } = calendrierMots(liste.map((m) => m.dit), msParLettre / vitesse);
    const rapide = vitesse;
    let t0 = 0; let annoncee = false; // la voix annonce ses mots
    const mot = (n) => { if (j !== jeton) return; dit = debut + n; const [, s, v] = src.split(':').map(Number); surMot(s, v, liste[n].k); };
    const u = new window.SpeechSynthesisUtterance(texte);
    u.lang = 'ar-SA';
    const v = voixArabe();
    if (v) { u.voice = v; u.lang = v.lang; }
    u.rate = vitesse;
    let fait = false;
    const suite = () => { if (fait || j !== jeton) return; fait = true; clearTimeout(minuterie); calendrier.forEach(clearTimeout);
      const duree = Date.now() - t0;
      if (!annoncee && t0 && rapide === vitesse && duree > total * 0.4) msParLettre = Math.min(250, Math.max(45, msParLettre * (duree / total)));
      i += 1; direSuite(j);
    };
    u.onboundary = (e) => {
      if (j !== jeton || fait || (e.name && e.name !== 'word')) return;
      if (!annoncee) { annoncee = true; calendrier.forEach(clearTimeout); }
      mot(motAuCaractere(debuts, e.charIndex));
    };
    u.onstart = () => {
      if (j !== jeton) return;
      progres += 1; emettre('playing');
      t0 = Date.now();
      mot(0);
      calendrier = departs.slice(1).map((ms, n) => setTimeout(() => { if (!annoncee && !fait) mot(n + 1); }, ms));
      // Voix qui ne prévient pas de sa fin : on passe à la suite après un délai large.
      clearTimeout(minuterie);
      minuterie = setTimeout(() => { if (!fait && j === jeton) { parole().cancel(); suite(); } }, 6000 + ([...texte].length * 350) / vitesse);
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
      if (estVoix(a)) { try { audio.pause(); } catch { /* rien */ } src = a; mots = null; dit = 0; progres = 0; } else { src = ''; audio.src = a; }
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
      // Reprise après une pause : au mot en cours.
      const partir = () => {
        let debut = dit;
        parties = morceaux(mots.slice(dit)).map((liste) => { const p = { liste, debut }; debut += liste.length; return p; });
        i = 0;
        direSuite(j);
      };
      if (mots) { partir(); return Promise.resolve(); }
      const [, s, v] = src.split(':').map(Number);
      // iPhone : la première parole doit partir dans le geste ; un texte vide suffit à ouvrir la voix.
      if (!parole().speaking) parole().speak(new window.SpeechSynthesisUtterance(''));
      return texteDe(s, v).then((t) => { if (j !== jeton) return; mots = motsADire(t); dit = 0; partir(); });
    },
    pause() { if (src) taire(); else audio.pause(); },
    addEventListener(type, f) {
      (ecouteurs[type] ||= []).push(f);
      audio.addEventListener(type, () => { if (!src) f(); });
    },
  };
}
