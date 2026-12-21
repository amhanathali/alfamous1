// « Écouter ce mot » et « Écouter le verset mot à mot » (21 déc. 2026), pour les membres connectés, dans l'aide mot à
// mot de la page d'un verset. Sons de Quran Foundation, lus tels quels depuis audio.qurancdn.com : ni copie dans
// Storage ou le dépôt, ni mise en cache par l'application (le service worker laisse passer les autres sites).
// Ce n'est pas une récitation : les liaisons entre les mots n'y sont pas.
import { session, surChangement } from './compte.js';
import { avis } from './avis.js';
import { MOTS_AUDIO_ACTIF, VERSETS_EXCLUS, adressesMots } from './mots-audio-outils.js';

const DELAI_SILENCE = 10000;
let table = null; // promesse de SAUTS, chargée dès qu'un membre est connecté
let sauts = null;
const chargerTable = () => (table ||= import('./mots-audio-table.js')
  .then((m) => (sauts = m.SAUTS))
  .catch((e) => { table = null; throw e; }));

// Boutons de l'aide mot à mot (mot-a-mot.js) : cachés aux visiteurs par le style (html[data-connecte]).
export const boutonMot = (s, v, i) => (MOTS_AUDIO_ACTIF && !VERSETS_EXCLUS.has(`${s}:${v}`)
  ? `<button type="button" class="mam-son" data-mam-son="${i}" aria-label="Écouter le mot ${i + 1}" title="Écouter ce mot">🔊</button>` : '');
export function barreMots(s, v) {
  if (!MOTS_AUDIO_ACTIF) return '';
  if (VERSETS_EXCLUS.has(`${s}:${v}`)) return '<p class="mam-ecoute mam-mention">Pas d\'écoute pour ce verset : la découpe des mots de l\'audio ne correspond pas sûrement.</p>';
  return `<div class="mam-ecoute mam-barre"><button type="button" class="btn" data-mam-verset>▶ Écouter le verset mot à mot</button>
    <button type="button" class="btn" data-mam-stop hidden>⏹ Arrêter</button></div>`;
}
export const mentionMots = (s, v) => (MOTS_AUDIO_ACTIF && !VERSETS_EXCLUS.has(`${s}:${v}`)
  ? '<p class="mam-ecoute mam-mention">Audio des mots : <a href="https://quran.foundation/">Quran Foundation</a></p>' : '');

// ---------- Lecture : un seul son à la fois ----------
let lecture = null; // { carte, adresses, i, suite (tout le verset), pause }
let son = null; // un seul élément, réutilisé (iPhone : autorisé par le premier toucher)
let reserve = null; // charge le mot suivant d'avance
let garde = null;

function marquer() {
  document.querySelectorAll('.sec-mam .dit, .verset .mot.dit').forEach((el) => el.classList.remove('dit'));
  document.querySelectorAll('[data-mam-verset]').forEach((b) => { b.textContent = '▶ Écouter le verset mot à mot'; });
  document.querySelectorAll('[data-mam-stop]').forEach((b) => { b.hidden = true; });
  if (!lecture) return;
  const { carte, i, suite, pause, cle } = lecture;
  carte.querySelectorAll(`[data-ref="${cle}:${i}"]`).forEach((el) => el.classList.add('dit'));
  if (!suite) return;
  const b = carte.querySelector('[data-mam-verset]');
  if (b) b.textContent = pause ? '▶ Reprendre' : '⏸ Pause';
  const stop = carte.querySelector('[data-mam-stop]');
  if (stop) stop.hidden = false;
}

export function arreterMots() {
  if (!lecture) return;
  lecture = null;
  clearTimeout(garde);
  son?.pause();
  marquer();
}

function echec(e) {
  if (e?.name === 'AbortError' || !lecture) return; // remplacé ou arrêté : pas un échec
  const mot = lecture.i + 1;
  const suite = lecture.suite;
  arreterMots();
  if (e?.name === 'NotAllowedError') avis('Le navigateur a bloqué le son : touche de nouveau le bouton.', { duree: 8000 });
  else if (navigator.onLine === false) avis('L\'écoute des mots demande une connexion.', { duree: 8000 });
  else avis(`Le son du mot ${mot} n'a pas pu être lu${suite ? ' : lecture arrêtée' : ''}.`, { duree: 8000 });
}

function jouer() {
  const l = lecture;
  clearTimeout(garde);
  garde = setTimeout(() => { if (lecture === l && !l.pause) echec(null); }, DELAI_SILENCE);
  son.src = l.adresses[l.i];
  marquer();
  l.carte.querySelector(`.mam-mot[data-ref="${l.cle}:${l.i}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  son.play().catch((e) => { if (lecture === l) echec(e); });
}

function preparer() {
  if (!son) {
    son = new Audio();
    son.addEventListener('playing', () => {
      clearTimeout(garde);
      const prochain = lecture?.suite ? lecture.adresses[lecture.i + 1] : null;
      if (prochain) { reserve ||= new Audio(); reserve.preload = 'auto'; reserve.src = prochain; }
    });
    son.addEventListener('ended', () => {
      if (!lecture) return;
      if (lecture.suite && lecture.i + 1 < lecture.adresses.length) { lecture.i += 1; jouer(); } else arreterMots();
    });
    son.addEventListener('error', () => echec(null));
  }
}

async function lancer(carte, i, suite) {
  if (!session.utilisateur) return;
  const cle = carte.dataset.cle;
  const [s, v] = cle.split(':').map(Number);
  if (navigator.onLine === false) { avis('L\'écoute des mots demande une connexion.', { duree: 8000 }); return; }
  arreterMots();
  document.dispatchEvent(new Event('arret-son')); // voix d'Apprendre, clavier parlant, voix des membres
  document.dispatchEvent(new Event('ecoute-mots')); // récitation en cours (lecteur.js)
  preparer();
  try { if (!sauts) await chargerTable(); } catch { avis('L\'écoute des mots n\'est pas disponible pour le moment.'); return; }
  const adresses = adressesMots(s, v, carte.querySelectorAll('.mam-mot').length, sauts);
  if (!adresses?.[i]) return;
  lecture = { carte, cle, adresses, i, suite, pause: false };
  jouer();
}

export function initMotsAudio() {
  if (!MOTS_AUDIO_ACTIF) return;
  const majAcces = () => {
    const connecte = !!session.utilisateur;
    document.documentElement.toggleAttribute('data-connecte', connecte);
    if (connecte) chargerTable().catch(() => {}); else arreterMots();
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
      if (lecture.pause) { clearTimeout(garde); son.pause(); marquer(); } else jouer(); // reprise au mot en cours
    } else lancer(carte, 0, true);
  });
  // Rien ne continue derrière un autre écran : changement de page, application quittée, fenêtre ouverte.
  window.addEventListener('hashchange', arreterMots);
  window.addEventListener('pagehide', arreterMots);
  document.addEventListener('arret-son', arreterMots);
  document.addEventListener('fenetre-ouverte', arreterMots);
  document.addEventListener('visibilitychange', () => { if (document.hidden) arreterMots(); });
}
