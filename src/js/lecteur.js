// Écouter et suivre la lecture — fenêtre de lecture et suivi du verset dans la page.
// Maquette : docs/maquettes/lecteur.html ; cadrage : docs/LECTURE-AUDIO.md.
// La fenêtre est attachée à <body> (hors de #contenu) : elle reste ouverte quand on change d'onglet.
import * as D from './donnees.js';
import { analyserRequete } from './recherche.js';
import { NOMS_SOURATES } from './sourates.js';
import { creerLecteur, departDepuisSaisie, departParDefaut, versetVoisin } from './lecteur-outils.js';
import { planEcoute, adresseSource, adresseSecours, libelleSource, debloquer } from './recitation-source.js';
import { messageBlocage, avecVoixSysteme, MESSAGES_RECITATION } from './recitation-outils.js';
import { avecVoix, adresseVoix, voixDisponible } from './voix-systeme.js';
import { arreterMots } from './mots-audio.js';
import { session } from './compte.js';
import { estInstallee } from './hors-ligne.js';

const ICONE_LIRE = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5v14l11-7z"/></svg>';
const ICONE_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';
const trait = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;
const echapper = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nombre = (x) => String(x).replace('.', ',');
const reduitMouvement = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Bouton « écouter » placé à côté de la référence de chaque verset (carteVerset dans app.js).
export function boutonEcouter(s, v) {
  return `<button type="button" class="ecouter" data-ecouter="${s}:${v}" aria-label="Écouter à partir du verset ${s}:${v}" title="Écouter à partir de ce verset">${ICONE_LIRE}</button>`;
}

// Source au moment du clic : EveryAyah, récitation personnelle, sinon la voix de l'appareil.
const planLecture = () => avecVoixSysteme(planEcoute(), voixDisponible());

let lecteur = null;
let fenetre = null;
let contenu = null;
let naviguer = (hash) => { location.hash = hash; };
let nbVersets = null;
let origine = 'recherche'; // 'sourate' | 'page' | 'recherche' : vue d'où la lecture a été lancée
let attenteSuivi = null;   // minuterie du suivi après un rendu de la page
// Lecture lancée depuis une liste (thème, passage) : l'élément qui porte la propriété listeEcoute = { refs, montrer(ref) }.
let listeEcoute = null;
let forcerSuivi = false;   // départ demandé dans « Reprendre à » ou « Aller au verset » : la page doit suivre
const preferences = {
  lire(cle, defaut) { try { return localStorage.getItem(cle) ?? defaut; } catch { return defaut; } },
  ecrire(cle, valeur) { try { localStorage.setItem(cle, valeur); } catch { /* navigation privée */ } },
};

// Vue affichée dans l'onglet Lecture : 'sourate' (sourate ou plage de versets), 'page', 'recherche', ou null (autre onglet).
function vueCourante() {
  const h = location.hash;
  if (h === '' || h === '#' || h === '#/') return 'recherche';
  const m = h.match(/^#\/q\/(.*)$/);
  if (!m) return null;
  const r = analyserRequete(decodeURIComponent(m[1]));
  if (r.type === 'sourate' || r.type === 'versets') return 'sourate';
  if (r.type === 'page') return 'page';
  return 'recherche';
}

function construireFenetre() {
  fenetre = document.createElement('section');
  fenetre.className = 'lecteur';
  fenetre.id = 'lecteur';
  fenetre.hidden = true;
  fenetre.setAttribute('role', 'region');
  fenetre.setAttribute('aria-label', 'Lecture audio');
  fenetre.innerHTML = `
    <div class="lecteur-plein">
      <div class="lecteur-tete">
        <span class="lecteur-ref" data-l="ref"></span>
        <span class="lecteur-sourate" data-l="sourate"></span>
        <button type="button" class="lecteur-icone" data-l="reduire" aria-label="Réduire la fenêtre de lecture" title="Réduire">${trait('M6 9l6 6 6-6')}</button>
        <button type="button" class="lecteur-icone" data-l="fermer" aria-label="Fermer et arrêter la lecture" title="Fermer (arrête la lecture)">${trait('M6 6l12 12M18 6L6 18')}</button>
      </div>
      <div class="lecteur-texte"><p class="ar" lang="ar" dir="rtl" data-l="ar"></p><p class="tr" data-l="tr"></p></div>
      <div class="lecteur-hors-page" data-l="hors-page" hidden>
        <span>Ce verset n'est pas affiché dans la page.</span>
        <button type="button" data-l="aller">Aller au verset</button>
      </div>
      <div class="lecteur-commandes">
        <button type="button" class="lecteur-icone" data-l="prec" aria-label="Verset précédent" title="Verset précédent">${trait('M7 6v12M18 6l-8 6 8 6z')}</button>
        <button type="button" class="lecteur-jouer" data-l="jouer"></button>
        <button type="button" class="lecteur-icone" data-l="suiv" aria-label="Verset suivant" title="Verset suivant">${trait('M17 6v12M6 6l8 6-8 6z')}</button>
        <button type="button" class="lecteur-vitesse" data-l="vitesse" title="Vitesse (clic pour changer)"></button>
      </div>
      <p class="lecteur-etat" data-l="etat" role="status"></p>
      <p class="lecteur-echec" data-l="echec" hidden><button type="button" class="btn" data-l="reessayer">Réessayer</button></p>
      <form class="lecteur-reprendre" data-l="form" novalidate>
        <label for="lecteur-saisie">Reprendre à</label>
        <input id="lecteur-saisie" type="text" autocomplete="off" spellcheck="false" dir="auto" placeholder="3.14 · 3 · p 3" aria-describedby="lecteur-erreur">
        <button type="submit">Lire</button>
      </form>
      <p class="lecteur-erreur" id="lecteur-erreur" data-l="erreur" role="alert" hidden></p>
      <p class="lecteur-source" data-l="source"></p>
      <div class="lecteur-bloque" data-l="bloque" role="status" hidden><p data-l="bloque-texte"></p><div class="lecteur-bloque-boutons" data-l="bloque-boutons"></div></div>
    </div>
    <div class="lecteur-pastille">
      <button type="button" class="lecteur-jouer" data-l="jouer2"></button>
      <span class="lecteur-ref" data-l="ref2"></span>
      <button type="button" class="lecteur-icone" data-l="agrandir" aria-label="Agrandir la fenêtre de lecture" title="Agrandir">${trait('M6 15l6-6 6 6')}</button>
      <button type="button" class="lecteur-icone" data-l="fermer2" aria-label="Fermer et arrêter la lecture" title="Fermer (arrête la lecture)">${trait('M6 6l12 12M18 6L6 18')}</button>
    </div>
    <p class="lecteur-annonce" aria-live="polite" data-l="annonce"></p>`;
  document.body.append(fenetre);
}
const el = (nom) => fenetre.querySelector(`[data-l="${nom}"]`);

function reduire(oui, focus = true) {
  fenetre.classList.toggle('reduit', oui);
  document.body.classList.toggle('lecteur-reduit', oui);
  if (!focus) return;
  (oui ? el('agrandir') : el('reduire')).focus();
}
function ouvrir() {
  fenetre.hidden = false;
  document.body.classList.add('lecteur-ouvert');
}
function fermer() {
  lecteur.arreter();
  fenetre.hidden = true;
  fenetre.classList.remove('reduit', 'bloque');
  document.body.classList.remove('lecteur-ouvert', 'lecteur-reduit');
  marquer(null);
  oublierMot();
}

// ---------- Ni récitation ni voix arabe sur l'appareil ----------
function bloquer(quoi, s, v) {
  lecteur.arreter();
  marquer(null);
  el('ref').textContent = el('ref2').textContent = `${s}:${v}`;
  const [ar, lat] = NOMS_SOURATES[s - 1] || ['', ''];
  el('sourate').textContent = `${lat} · ${ar}`;
  el('bloque-texte').textContent = messageBlocage(quoi) + (quoi === 'membre' ? ` ${MESSAGES_RECITATION.sansVoix}` : '');
  el('bloque-boutons').innerHTML = (quoi === 'visiteur'
    ? '<button type="button" class="btn principal" data-compte="inscription">Créer un compte</button><button type="button" class="btn" data-compte="connexion">Se connecter</button>'
    : '<button type="button" class="btn principal" data-compte="recitation">Ouvrir Ma récitation</button>')
    + '<button type="button" class="btn" data-l="bloque-fermer">Fermer</button>';
  el('source').textContent = '';
  el('bloque').hidden = false;
  fenetre.classList.add('bloque');
  fenetre.classList.remove('reduit');
  document.body.classList.remove('lecteur-reduit');
  ouvrir();
  el('bloque-boutons').querySelector('button')?.focus();
}

// ---------- Jamais de lecture qu'on ne peut plus arrêter (10 déc. 2026) ----------
// - Application fermée, rechargée ou quittée (écran d'accueil, autre application) : tout son s'arrête, « arret-son »
//   compris (Apprendre, clavier parlant, voix des membres). Ordinateur, simple onglet : la récitation continue quand on
//   passe à un autre onglet, la voix de l'appareil s'arrête.
// - Fenêtre modale ouverte par-dessus : pause. Clavier à l'écran : la fenêtre de lecture se réduit et reste devant lui.
// - Pendant la lecture, l'écran reste allumé (sinon l'iPhone se verrouille, ce qui vaut « application quittée »).
let veille = null;
function garderEcran(oui) {
  if (!oui) { veille?.then((v) => v?.release()).catch(() => {}); veille = null; return; }
  if (!veille && navigator.wakeLock) veille = navigator.wakeLock.request('screen').catch(() => null);
}
function toutTaire() {
  if (lecteur.etat.enLecture) lecteur.pause();
  document.dispatchEvent(new Event('arret-son'));
  try { window.speechSynthesis?.cancel(); } catch { /* pas de synthèse */ }
}
function surveillerArret() {
  // Voix restée d'une page rechargée : certains navigateurs la laissent parler.
  try { window.speechSynthesis?.cancel(); } catch { /* pas de synthèse */ }
  window.addEventListener('pagehide', toutTaire);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    const { enLecture, source } = lecteur.etat;
    const enFond = enLecture && source !== 'systeme' && !estInstallee() && !matchMedia('(pointer: coarse)').matches;
    if (!enFond) toutTaire();
  });
  document.addEventListener('fenetre-ouverte', () => { if (lecteur.etat.enLecture) lecteur.pause(); });
  document.addEventListener('ecoute-mots', () => { if (lecteur.etat.enLecture) lecteur.pause(); }); // un seul son à la fois
  document.addEventListener('clavier-ouvert', () => { if (!fenetre.hidden && !fenetre.classList.contains('bloque')) reduire(true, false); });
}

// ---------- Mise à jour de la fenêtre ----------
let dernierVerset = '';
async function majFenetre(etat) {
  if (etat.enLecture) arreterMots();
  garderEcran(etat.enLecture);
  if (etat.s == null) return;
  const cle = `${etat.s}:${etat.v}`;
  for (const b of [el('jouer'), el('jouer2')]) {
    b.innerHTML = etat.enLecture ? ICONE_PAUSE : ICONE_LIRE;
    b.setAttribute('aria-label', etat.enLecture ? 'Pause' : 'Lecture');
    b.title = etat.enLecture ? 'Pause' : 'Lecture';
  }
  if (etat.source === 'systeme') {
    const [action, libelle] = session.utilisateur ? ['recitation', 'Régler ma récitation'] : ['inscription', 'Créer un compte pour ta récitation'];
    if (!el('source').querySelector(`[data-compte="${action}"]`)) el('source').innerHTML = `Voix de l'appareil (pas une récitation) · <button type="button" class="lien-bouton" data-compte="${action}">${libelle}</button>`;
  } else if (etat.source && etat.source !== 'bloque') {
    // Nom du récitateur choisi, sa source, et l'accès au réglage (20 déc. 2026).
    const texte = `Récitation : ${libelleSource(etat.source)}`;
    if (session.utilisateur) el('source').innerHTML = `${texte} · <button type="button" class="lien-bouton" data-compte="recitation">Changer</button>`;
    else el('source').textContent = texte;
  } else el('source').textContent = '';
  el('vitesse').textContent = `${nombre(etat.vitesse)}×`;
  el('vitesse').setAttribute('aria-label', `Vitesse de lecture : ${nombre(etat.vitesse)} fois`);
  el('prec').disabled = !lecteur.peutAller(-1);
  el('suiv').disabled = !lecteur.peutAller(1);
  el('etat').textContent = etat.message;
  // Échec (réseau, refus, rien ne joue) : message en évidence et « Réessayer » ; pastille réduite : on agrandit.
  el('etat').classList.toggle('echec', !!etat.echec);
  el('echec').hidden = !etat.echec;
  if (etat.echec && fenetre.classList.contains('reduit')) reduire(false);
  // Dernier verset lu : retenu sur l'appareil (départ du bouton Réciter, champ vide).
  if (etat.enLecture && preferences.lire('lecteurDernier', '') !== cle) { preferences.ecrire('lecteurDernier', cle); document.dispatchEvent(new Event('lecteur-dernier')); }
  if (cle === dernierVerset) return;
  dernierVerset = cle;
  if (motEnCours?.cle !== cle) oublierMot();
  el('ref').textContent = el('ref2').textContent = cle;
  const [ar, lat] = NOMS_SOURATES[etat.s - 1] || ['', ''];
  el('sourate').textContent = `${lat} · ${ar}`;
  el('annonce').textContent = `Verset ${cle}`;
  suivre(etat.s, etat.v);
  try {
    const t = await D.texte(etat.s);
    if (dernierVerset !== cle) return; // un autre verset a été demandé entre-temps
    const x = t.versets.find((y) => y.v === etat.v);
    el('ar').innerHTML = (x?.ar || '').split(/\s+/).map((m) => `<span>${echapper(m)}</span>`).join(' ');
    if (motEnCours?.cle === cle) montrerMot(etat.s, etat.v, motEnCours.k);
    el('tr').textContent = x?.tr || '';
  } catch { el('ar').textContent = ''; el('tr').textContent = ''; }
}

// ---------- Mot en cours (voix de l'appareil) ----------
// Encadré dans la carte du verset et dans la fenêtre de lecture ; la page ne défile pas à chaque mot.
let motEnCours = null; // { cle, k }
function montrerMot(s, v, k) {
  oublierMot();
  motEnCours = { cle: `${s}:${v}`, k };
  carteCourante(s, v)?.querySelectorAll(':scope > p.ar > .mot')[k]?.classList.add('mot-dit');
  if (dernierVerset !== motEnCours.cle) return; // texte de la fenêtre pas encore à jour : majFenetre le reprendra
  const m = el('ar').children[k];
  if (!m) return;
  m.classList.add('mot-dit');
  const cadre = el('ar').parentElement;
  const [a, b] = [m.getBoundingClientRect(), cadre.getBoundingClientRect()];
  if (a.top < b.top || a.bottom > b.bottom) cadre.scrollTop += a.top - b.top - 8;
}
function oublierMot() {
  motEnCours = null;
  document.querySelectorAll('.mot-dit').forEach((x) => x.classList.remove('mot-dit'));
}

// ---------- Suivi dans la page ----------
function marquer(carte) {
  for (const c of document.querySelectorAll('.verset.en-lecture')) if (c !== carte) c.classList.remove('en-lecture');
  if (carte) carte.classList.add('en-lecture');
}
function carteDe(s, v) { return contenu.querySelector(`.verset[data-cle="${s}:${v}"]`); }
const listeAffichee = () => (listeEcoute?.isConnected ? listeEcoute : null);
const carteCourante = (s, v) => listeAffichee()?.querySelector(`.verset[data-cle="${s}:${v}"]`) || carteDe(s, v);
// La liste la plus large autour du bouton touché (le résultat d'un thème contient les listes de ses passages).
function listeDe(bouton) {
  let trouvee = null;
  for (let e = bouton.closest('.verset'); e; e = e.parentElement) if (e.listeEcoute) trouvee = e;
  return trouvee;
}
// Après le rendu : le cadre de la liste défile jusqu'à la carte, puis la page si la carte est sous l'en-tête ou la fenêtre de lecture.
function amener(carte) {
  clearTimeout(attenteSuivi);
  attenteSuivi = setTimeout(() => {
    const entete = document.querySelector('.entete');
    const haut = (entete && getComputedStyle(entete).position === 'sticky' ? entete.getBoundingClientRect().bottom : 0) + 12;
    const bas = (fenetre.hidden ? window.innerHeight : fenetre.getBoundingClientRect().top) - 12;
    const cadre = carte.closest('.croiser-cadre');
    if (cadre) cadre.scrollTop += carte.getBoundingClientRect().top - cadre.getBoundingClientRect().top - 8;
    const r = carte.getBoundingClientRect();
    if (r.top < haut || r.bottom > bas) window.scrollBy({ top: r.top - haut, behavior: reduitMouvement() ? 'auto' : 'smooth' });
  }, 80);
}
async function suivreListe(liste, s, v) {
  el('hors-page').hidden = true;
  await liste.listeEcoute.montrer(`${s}:${v}`); // déplie le passage ou charge la suite
  if (dernierVerset !== `${s}:${v}` || !liste.isConnected) return;
  const carte = carteCourante(s, v);
  marquer(carte);
  if (carte) amener(carte);
}

// Cherche le verset en cours dans la page ; s'il n'y est pas, applique la règle décidée par l'auteur :
// lecture lancée depuis une sourate ou une page → la page suit ; depuis une recherche → « Aller au verset ».
// La page ne suit que si elle suivait déjà (verset précédent affiché) : si l'on consulte une autre sourate
// pendant l'écoute, elle n'est pas ramenée de force.
async function suivre(s, v, { naviguerSiAbsent = true } = {}) {
  const liste = listeAffichee();
  if (liste) { await suivreListe(liste, s, v); return; }
  const vue = vueCourante();
  if (!vue) { el('hors-page').hidden = true; return; } // autre onglet : la page ne bouge pas
  const carte = carteDe(s, v);
  if (carte) {
    el('hors-page').hidden = true;
    marquer(carte);
    clearTimeout(attenteSuivi);
    // Après le rendu (le routeur remonte en haut de page à la fin) : le verset est placé entre l'en-tête
    // (fixe en haut) et la fenêtre de lecture (en bas), avec un défilement minimal.
    attenteSuivi = setTimeout(() => {
      const racine = document.documentElement.style;
      const entete = document.querySelector('.entete');
      const fixe = entete && getComputedStyle(entete).position === 'sticky';
      racine.setProperty('--marge-haut-lecture', `${(fixe ? entete.offsetHeight : 0) + 12}px`);
      racine.setProperty('--marge-bas-lecture', `${fenetre.hidden ? 12 : window.innerHeight - fenetre.getBoundingClientRect().top + 12}px`);
      carte.scrollIntoView({ block: 'nearest', behavior: reduitMouvement() ? 'auto' : 'smooth' });
    }, 80);
    return;
  }
  marquer(null);
  const avant = versetVoisin(nbVersets, s, v, -1);
  const suivait = forcerSuivi || (avant && carteDe(...avant));
  forcerSuivi = false;
  if (!naviguerSiAbsent || !suivait || origine === 'recherche' || vue === 'recherche') { el('hors-page').hidden = false; return; }
  el('hors-page').hidden = true;
  // Même sourate, liste incomplète : charger les versets suivants (bouton « Afficher … versets de plus »).
  const plus = contenu.querySelector('button.plus');
  const derniere = [...contenu.querySelectorAll('.verset[data-cle]')].pop();
  if (plus && derniere && derniere.dataset.cle.split(':')[0] === String(s)) { plus.click(); return; }
  if (origine === 'page') {
    const t = await D.texte(s);
    const page = t.versets.find((y) => y.v === v)?.page;
    if (page) { naviguer(`#/q/${encodeURIComponent(`p ${page}`)}`); return; }
  }
  naviguer(versDepuis(s, v));
}
const versDepuis = (s, v) => `#/q/${v === 1 ? s : `${s}:${v}-${nbVersets[s]}`}`;

// ---------- Recherche principale : ▶ Réciter dans le champ ----------
// Toujours visible (21 déc. 2026). Départ : le verset, la plage, la sourate ou la page que désigne la saisie (2:255, 2:1-5,
// 36, p 3) ; sinon le dernier verset lu ; sinon 1:1. Le départ est dit par le nom et l’infobulle du bouton. Le clic passe par le bouton
// data-ecouter habituel (même fenêtre, même source, même message si l'écoute est fermée).
export const REFERENCES_ECOUTABLES = ['versets', 'sourate', 'page'];
function initEcouteChamp(sourates) {
  const champ = document.getElementById('requete');
  const bouton = document.getElementById('ecouter-champ');
  if (!champ || !bouton) return;
  bouton.hidden = false;
  let jeton = 0;
  const maj = async () => {
    const n = ++jeton;
    const r = analyserRequete(champ.value);
    let depart = REFERENCES_ECOUTABLES.includes(r.type)
      ? await departDepuisSaisie(champ.value, { sourates, texte: D.texte }).catch(() => ({}))
      : {};
    if (n !== jeton) return; // une saisie plus récente a déjà répondu
    let quoi;
    if (depart.s) quoi = r.type === 'page' ? `la page ${r.page}` : r.type === 'sourate' ? `la sourate ${r.sourate}` : `le verset ${depart.s}:${depart.v}`;
    else {
      const d = departParDefaut(preferences.lire('lecteurDernier', ''), nbVersets);
      depart = d;
      quoi = d.reprise ? `le dernier verset lu, ${d.s}:${d.v}` : 'le début du Coran, 1:1';
    }
    const cle = `${depart.s}:${depart.v}`;
    bouton.dataset.ecouter = cle;
    bouton.innerHTML = ICONE_LIRE; // icône seule (2 janv. 2027) : le départ est dans le nom et l’infobulle
    bouton.title = `Réciter à partir de ${quoi}`.replace('de le ', 'du ');
    bouton.setAttribute('aria-label', `Réciter ${cle}`);
  };
  champ.addEventListener('input', maj);
  champ.addEventListener('requete-changee', maj);
  document.addEventListener('lecteur-dernier', maj);
  maj();
}

// ---------- Initialisation ----------
export async function initLecteur({ contenu: zone, naviguer: nav }) {
  contenu = zone;
  if (nav) naviguer = nav;
  construireFenetre();
  const sourates = await D.sourates();
  nbVersets = [0, ...sourates.map((x) => x.versets)];
  const element = new Audio();
  element.preload = 'auto';
  const audio = avecVoix(element, {
    texteDe: async (s, v) => (await D.texte(s)).versets.find((x) => x.v === v).ar,
    surMot: montrerMot,
    surInterruption: () => lecteur.pause(),
  });
  const precharge = new Audio();
  precharge.preload = 'auto';
  precharge.muted = true;
  // Source de chaque verset (docs/maquettes/recitation.html) : le récitateur choisi si en ligne, sinon la récitation
  // personnelle (appareil, puis lien) ; recalculée à chaque verset, avec secours si un verset échoue.
  lecteur = creerLecteur({
    audio, precharge, nbVersets, surChangement: majFenetre, enLigne: () => navigator.onLine !== false,
    source: (s, v) => {
      const p = planLecture();
      if (p.bloque) return { type: 'bloque', adresse: Promise.reject(Object.assign(new Error(messageBlocage(p.bloque)), { lisible: true })) };
      if (p.type === 'systeme') return { type: 'systeme', adresse: adresseVoix(s, v) };
      return { type: p.type, adresse: adresseSource(p.type, s, v) };
    },
    secours: (s, v, essayes) => adresseSecours(s, v, essayes),
    reseauRequis: (type) => !['appareil', 'bloque', 'systeme'].includes(type),
    debloquer,
  });
  // iPhone, application installée : session audio « lecture » (iOS 17+, si l'API existe), pour que le son ne soit pas
  // traité comme un son d'ambiance coupé par le bouton silencieux (boîte de dépôt, 7 déc. 2026). Sans effet ailleurs.
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* API absente ou refusée */ }
  surveillerArret();
  initEcouteChamp(sourates);
  const vitesse = Number(preferences.lire('lecteurVitesse', '1'));
  lecteur.regleVitesse(vitesse);

  // Bouton « écouter » d'un verset (délégation : les cartes sont redessinées à chaque recherche).
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ecouter]');
    if (!b) return;
    const [s, v] = b.dataset.ecouter.split(':').map(Number);
    origine = vueCourante() || 'recherche';
    dernierVerset = '';
    // Sans récitation (visiteur compris) : voix de l'appareil. Appareil sans voix arabe : message, aucune requête vers EveryAyah.
    const plan = planLecture();
    if (plan.bloque === 'visiteur' || plan.bloque === 'membre') { bloquer(plan.bloque, s, v); return; }
    fenetre.classList.remove('bloque');
    el('bloque').hidden = true;
    ouvrir();
    listeEcoute = listeDe(b);
    lecteur.jouerDepuis(s, v, listeEcoute?.listeEcoute.refs); // dans le geste de l'utilisateur (Safari)
  });

  for (const nom of ['jouer', 'jouer2']) el(nom).addEventListener('click', () => (lecteur.etat.echec ? lecteur.reessayer() : lecteur.basculer()));
  el('reessayer').addEventListener('click', () => lecteur.reessayer()); // dans le geste (Safari)
  el('prec').addEventListener('click', () => lecteur.aller(-1));
  el('suiv').addEventListener('click', () => lecteur.aller(1));
  el('vitesse').addEventListener('click', () => { lecteur.vitesseSuivante(); preferences.ecrire('lecteurVitesse', String(lecteur.etat.vitesse)); });
  el('reduire').addEventListener('click', () => reduire(true));
  el('agrandir').addEventListener('click', () => reduire(false));
  el('fermer').addEventListener('click', fermer);
  // Boutons du message « écoute pas encore ouverte » : Fermer, ou Mon compte / connexion (compte.js) qui ferment la fenêtre.
  el('bloque-boutons').addEventListener('click', (e) => { if (e.target.closest('button')) fermer(); });
  el('source').addEventListener('click', (e) => { if (e.target.closest('button')) fermer(); }); // Régler ma récitation
  el('fermer2').addEventListener('click', fermer);
  el('aller').addEventListener('click', () => {
    const { s, v } = lecteur.etat;
    origine = 'sourate';
    el('hors-page').hidden = true;
    naviguer(versDepuis(s, v));
  });
  fenetre.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && fenetre.classList.contains('bloque')) { e.stopPropagation(); fermer(); return; }
    if (e.key === 'Escape' && !fenetre.classList.contains('reduit')) { e.stopPropagation(); reduire(true); }
  });

  // « Reprendre à » : même règles que le champ de recherche.
  el('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const champ = el('form').querySelector('input');
    // L'élément audio a déjà été « débloqué » par le bouton écouter qui a ouvert la fenêtre :
    // la lecture peut donc démarrer après l'attente (iPhone compris).
    const r = await departDepuisSaisie(champ.value, { sourates, texte: D.texte });
    el('erreur').textContent = r.erreur || '';
    el('erreur').hidden = !r.erreur;
    if (r.erreur) return;
    // « p 3 » suit les pages ; « 3 » ou « 3.14 » suit la sourate.
    origine = analyserRequete(champ.value).type === 'page' ? 'page' : 'sourate';
    champ.value = '';
    forcerSuivi = true;
    dernierVerset = '';
    listeEcoute = null;
    lecteur.jouerDepuis(r.s, r.v);
  });

  // Quand la page est redessinée (recherche, retour à l'onglet Lecture, versets de plus) : retrouver le verset.
  new MutationObserver(() => {
    const { s, v } = lecteur.etat;
    if (fenetre.hidden || s == null) return;
    const carte = carteCourante(s, v);
    if (carte) { // marquée sans redéfiler quand la liste grandit ; hors liste, le suivi habituel
      if (carte.classList.contains('en-lecture')) return;
      if (listeAffichee()) marquer(carte); else suivre(s, v, { naviguerSiAbsent: false });
    } else { marquer(null); el('hors-page').hidden = !!listeAffichee() || !vueCourante(); }
  }).observe(contenu, { childList: true, subtree: true });
}
