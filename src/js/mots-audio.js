// « Écouter ce mot » et « Écouter le verset mot à mot » (21 déc. 2026), pour les membres connectés, dans l'aide mot à
// mot de la page d'un verset. Sons de Quran Foundation, lus tels quels depuis audio.qurancdn.com : ni copie dans
// Storage ou le dépôt, ni mise en cache par l'application (le service worker laisse passer les autres sites).
// Ce n'est pas une récitation : les liaisons entre les mots n'y sont pas.
// Partout où un mot du Coran était dit par la voix de l'appareil (fiche, menu d'un mot, Apprendre › Lire un verset),
// un membre entend ce son ; la voix de l'appareil ne sert plus qu'en secours (son injoignable, hors connexion) et
// pour les visiteurs.
import { session, surChangement } from './compte.js';
import { avis } from './avis.js';
import { dire } from './clavier-parlant.js';
import { voixDisponible } from './voix-systeme.js';
import { voixMotsChoisie } from './recitation-source.js';
import { MOTS_AUDIO_ACTIF, adressesMots } from './mots-audio-outils.js';

const DELAI_SILENCE = 10000;
// Boutons de l'aide mot à mot (mot-a-mot.js) : cachés aux visiteurs par le style (html[data-connecte]).
export const boutonMot = (i) => (MOTS_AUDIO_ACTIF
  ? `<button type="button" class="mam-son" data-mam-son="${i}" aria-label="Écouter le mot ${i + 1}" title="Écouter ce mot">🔊</button>` : '');
export const barreMots = () => (MOTS_AUDIO_ACTIF
  ? `<div class="mam-ecoute mam-barre"><button type="button" class="btn" data-mam-verset>▶ Écouter le verset mot à mot</button>
    <button type="button" class="btn" data-mam-stop hidden>⏹ Arrêter</button></div>` : '');
export const mentionMots = () => (MOTS_AUDIO_ACTIF
  ? '<p class="mam-ecoute mam-mention">Audio des mots : <a href="https://quran.foundation/">Quran Foundation</a></p>' : '');

// ---------- Lecture : un seul son à la fois ----------
// Rang du mot qui suit le son en cours (deux mots réunis n'ont qu'un son).
const apres = (l) => { let k = l.i + 1; while (k < l.adresses.length && l.adresses[k] === l.adresses[l.i]) k += 1; return k; };
let lecture = null; // { carte, adresses, i, suite (tout le verset), pause } : aide mot à mot d'un verset
let son = null; // un seul élément, réutilisé (iPhone : autorisé par le premier toucher)
let reserve = null; // charge le mot suivant d'avance
let finirSon = null; // termine le son en cours
let parle = false; // la voix de l'appareil, en secours, est en train de dire un mot

// Joue un fichier : 'fini', 'echec' (injoignable, refusé, rien après 10 s) ou 'arrete'.
function sonner(adresse) {
  couper();
  son ||= new Audio();
  return new Promise((ok) => {
    let garde = null;
    const finir = (resultat) => {
      if (finirSon !== finir) return;
      finirSon = null;
      clearTimeout(garde);
      son.onended = son.onerror = son.onplaying = null;
      if (resultat !== 'fini') son.pause();
      ok(resultat);
    };
    finirSon = finir;
    garde = setTimeout(() => finir('echec'), DELAI_SILENCE);
    son.onplaying = () => clearTimeout(garde);
    son.onended = () => finir('fini');
    son.onerror = () => finir('echec');
    son.src = adresse;
    son.play().catch((e) => { if (e?.name !== 'AbortError') finir('echec'); });
  });
}
function couper() {
  finirSon?.('arrete');
  if (parle) { parle = false; window.speechSynthesis?.cancel(); }
}
async function secourir(texte, avertir = true) {
  if (avertir) avis('Son du mot indisponible : voix de l\'appareil.', { duree: 4000, cle: 'mot-secours' });
  parle = true;
  await dire(texte, 'ar');
  parle = false;
}
// Membre connecté qui n'a pas choisi la voix de l'appareil (Tafsir › Mes données › Ma récitation).
export const voixHumaine = () => MOTS_AUDIO_ACTIF && !!session.utilisateur && voixMotsChoisie() === 'qf';

// Les mots d'un verset à la suite, sans pause (Apprendre › Lire un verset, lecture « Normale »), depuis le rang k0.
// surMot(k) : mot en cours. actif() : faux quand la lecture est arrêtée. Rend null si tout est lu (ou arrêté), sinon le
// rang du mot où la voix humaine a échoué : l'appelant continue avec la voix de l'appareil depuis ce mot.
export async function enchainer(s, v, nb, k0, { surMot, actif }) {
  if (!voixHumaine() || navigator.onLine === false) return k0;
  arreterMots();
  document.dispatchEvent(new Event('ecoute-mots'));
  const adresses = adressesMots(s, v, nb);
  for (let k = k0; k < nb;) {
    if (!actif()) return null;
    surMot(k);
    const suivant = adresses.findIndex((a, j) => j > k && a !== adresses[k]);
    const apresMot = suivant === -1 ? nb : suivant;
    if (apresMot > k + 1) setTimeout(() => { if (actif()) surMot(k + 1); }, 350); // deux mots réunis : un seul son
    if (adresses[apresMot]) { reserve ||= new Audio(); reserve.preload = 'auto'; reserve.src = adresses[apresMot]; }
    const resultat = await sonner(adresses[k]);
    if (resultat === 'arrete') return null;
    if (resultat === 'echec') return k;
    k = apresMot;
  }
  return null;
}

// Un mot isolé du Coran (ref « s:v:i », i depuis 0) : la voix humaine pour un membre, sinon celle de l'appareil.
export async function direMot(ref, texte) {
  if (!voixHumaine()) { await dire(texte, 'ar'); return; }
  arreterMots();
  document.dispatchEvent(new Event('ecoute-mots')); // récitation en cours (lecteur.js)
  const [s, v, i] = ref.split(':').map(Number);
  const resultat = navigator.onLine === false ? 'echec' : await sonner(adressesMots(s, v, i + 1)[i]);
  if (resultat === 'echec') await secourir(texte);
}

function marquer() {
  document.querySelectorAll('.sec-mam .dit, .verset .mot.dit').forEach((el) => el.classList.remove('dit'));
  document.querySelectorAll('[data-mam-verset]').forEach((b) => { b.textContent = '▶ Écouter le verset mot à mot'; });
  document.querySelectorAll('[data-mam-stop]').forEach((b) => { b.hidden = true; });
  if (!lecture) return;
  const { carte, i, suite, pause, cle } = lecture;
  lecture.adresses.forEach((a, k) => { if (a === lecture.adresses[i]) carte.querySelectorAll(`[data-ref="${cle}:${k}"]`).forEach((el) => el.classList.add('dit')); });
  if (!suite) return;
  const b = carte.querySelector('[data-mam-verset]');
  if (b) b.textContent = pause ? '▶ Reprendre' : '⏸ Pause';
  const stop = carte.querySelector('[data-mam-stop]');
  if (stop) stop.hidden = false;
}

export function arreterMots() {
  couper();
  if (!lecture) return;
  lecture = null;
  marquer();
}

// Le mot en cours reste visible : seul le cadre de la liste défile, jamais la page.
function suivre(mot) {
  const cadre = mot?.closest('.mam-mots');
  if (!cadre) return;
  const ligne = mot.parentElement; // le cadre est positionné : offsetTop est relatif à lui
  if (ligne.offsetTop < cadre.scrollTop || ligne.offsetTop + ligne.offsetHeight > cadre.scrollTop + cadre.clientHeight) cadre.scrollTo({ top: Math.max(0, ligne.offsetTop - 8), behavior: 'smooth' });
}

async function jouer() {
  const l = lecture;
  const tour = (l.tour = (l.tour || 0) + 1);
  const courant = () => lecture === l && l.tour === tour && !l.pause;
  marquer();
  const mot = l.carte.querySelector(`.mam-mot[data-ref="${l.cle}:${l.i}"]`);
  suivre(mot);
  const choisie = voixHumaine(); // sinon : la voix de l'appareil, choisie par le membre
  const attente = !choisie || navigator.onLine === false ? Promise.resolve('echec') : sonner(l.adresses[l.i]);
  const prochain = l.suite ? l.adresses[apres(l)] : null;
  if (prochain) { reserve ||= new Audio(); reserve.preload = 'auto'; reserve.src = prochain; }
  const resultat = await attente;
  if (!courant() || resultat === 'arrete') return;
  if (resultat === 'echec') {
    // Jamais un mot sauté en silence : voix de l'appareil, sinon on s'arrête en le disant.
    if (!voixDisponible()) { arreterMots(); avis(`Le son du mot ${l.i + 1} n'a pas pu être lu : lecture arrêtée.`, { duree: 8000 }); return; }
    await secourir(mot?.querySelector('.ar')?.textContent || '', choisie);
    if (!courant()) return;
  }
  if (l.suite && apres(l) < l.adresses.length) { l.i = apres(l); jouer(); } else arreterMots();
}

function lancer(carte, i, suite) {
  if (!session.utilisateur) return;
  const cle = carte.dataset.cle;
  const [s, v] = cle.split(':').map(Number);
  arreterMots();
  document.dispatchEvent(new Event('arret-son')); // voix d'Apprendre, clavier parlant, voix des membres
  document.dispatchEvent(new Event('ecoute-mots')); // récitation en cours (lecteur.js)
  const adresses = adressesMots(s, v, carte.querySelectorAll('.mam-mot').length);
  if (!adresses[i]) return;
  lecture = { carte, cle, adresses, i, suite, pause: false };
  jouer();
}

export function initMotsAudio() {
  if (!MOTS_AUDIO_ACTIF) return;
  const majAcces = () => {
    const connecte = !!session.utilisateur;
    document.documentElement.toggleAttribute('data-connecte', connecte);
    if (!connecte) arreterMots();
  };
  majAcces();
  surChangement(majAcces);
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mam-son], [data-mam-verset], [data-mam-stop]');
    if (!b) return;
    const carte = b.closest('.verset');
    if (b.hasAttribute('data-mam-son')) lancer(carte, Number(b.dataset.mamSon), false);
    else if (b.hasAttribute('data-mam-stop')) arreterMots();
    else if (lecture?.suite && lecture.carte === carte) {
      lecture.pause = !lecture.pause;
      if (lecture.pause) { couper(); marquer(); } else jouer(); // reprise au mot en cours
    } else lancer(carte, 0, true);
  });
  // Rien ne continue derrière un autre écran : changement de page, application quittée, fenêtre ouverte.
  window.addEventListener('hashchange', arreterMots);
  window.addEventListener('pagehide', arreterMots);
  document.addEventListener('arret-son', arreterMots);
  document.addEventListener('fenetre-ouverte', arreterMots);
  document.addEventListener('visibilitychange', () => { if (document.hidden) arreterMots(); });
}
