// Sous chaque verset (lot J, étape 2 ; maquette v3 validée le 14 déc. 2026) : deux sections pliables à la place du menu « No Comment ».
//  - 💬 Interprétations Alfamous, en premier : une pastille par membre ; s'ouvre d'office la mienne si j'en ai une, sinon
//    la plus récente (décision 4 ; une ampoule le dit, personne n'est mis en avant). « Modifier » ouvre la section complète
//    (écrire, historique, racines : interpretations.js) quand c'est la mienne.
//  - 🌍 Interprétations Tanzil : mes traductions choisies (3 au plus), même présentation que les pastilles d'auteurs ; « Choisir ».
// 16 déc. 2026 : toutes les sections sont fermées par défaut ; un clic sur un titre n'ouvre ou ne plie que sa section (balise <details>).
// Le titre « Interprétations Alfamous » affiche le nombre d'interprétations, section fermée comme ouverte.
// Les rangées se remplissent quand le verset approche de l'écran (une requête par verset, comme le compteur d'avant).
// Après une recherche dans les interprétations ou les traductions, ce qui a été trouvé s'ouvre, surligné.
import * as D from './donnees.js';
import { firebase, avecDelai, lireDelai } from './firebase.js';
import { session, surChangement, ouvrirFenetre } from './compte.js';
import { echapper, enrichir } from './commentaires-format.js';
import { surlignerDans } from './surligner.js';
import { ampouleTitre } from './aides-outils.js';
import { mesTraductions, corpsTraductions } from './traductions.js';
import { MES_TRADUCTIONS } from './interpretations-outils.js';
import { ordonnerInterpretations } from './recherche-textes.js';

const lienRequete = (q) => `#/q/${encodeURIComponent(q)}`;
const listes = new Map(); // cle → Promise des interprétations du verset
const trouvailles = new Map(); // cle → { mode, ids, termes } (dernière recherche)

export const AIDE_INTERPRETATIONS = '<p>La <b>lecture d\'Alfamous</b> : ce que les membres ont compris de ce verset, selon la méthode.</p><p>S\'ouvre d\'office : <b>la tienne</b> si tu en as écrit une, sinon <b>la plus récente</b>. Les autres suivent, de la plus récente à la plus ancienne. Personne n\'est mis en avant.</p>';
export const AIDE_TRADUCTIONS = '<p>Une <b>interprétation Tanzil</b> n\'est pas la lecture d\'Alfamous : elle sert seulement à comparer. Tu en choisis 3 au plus (tanzil.net, non vérifiées).</p>';

// Recherche faite (app.js) : pour chaque verset trouvé, ce qu'il faut ouvrir et surligner.
// Recherche « Les interprétations » : chaque trouvaille dit sa source (« trad » = traduction choisie, sinon
// interprétation d'un membre) ; la puce correspondante s'ouvre, surlignée, dans la bonne rangée.
export function noterTrouvailles(resultats, termes) {
  trouvailles.clear();
  for (const r of resultats) {
    const t = r.trouves || [];
    trouvailles.set(`${r.s}:${r.v}`, {
      ids: t.filter((x) => x.source !== 'trad').map((x) => x.id),
      trads: t.filter((x) => x.source === 'trad').map((x) => x.id),
      termes,
    });
  }
}
export const oublierTrouvailles = () => trouvailles.clear();

export const rangeesHtml = (cle) => `<div class="rangees" data-rangees="${echapper(cle)}"></div>`;

function interpretations(cle) {
  if (!listes.has(cle)) {
    listes.set(cle, (async () => {
      const { db, F } = await firebase();
      const snap = await lireDelai(F.getDocs(F.query(F.collection(db, 'interpretations'), F.where('cle', '==', cle))));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    })().catch((e) => { listes.delete(cle); throw e; }));
  }
  return listes.get(cle);
}

const nomDe = (c) => (c.auteurUid === session.utilisateur?.uid ? 'La mienne' : c.auteurNom || 'Membre');
const pastille = (attr, id, nom, choisie) => `<button type="button" class="puce-r${choisie ? ' choisie' : ''}" ${attr}="${echapper(id)}" aria-pressed="${choisie}">${echapper(nom)}</button>`;

// Le nombre est aussi sur le bouton de la carte (resultats.js), le bloc étant fermé.
function compterAuPied(zone, quoi, n) {
  const s = zone.closest('.verset')?.querySelector(`.verset-pied [data-ouvre="${quoi}"] small`);
  if (s) s.textContent = n;
}

function surligner(el, termes) { for (const t of termes || []) surlignerDans(el, t); }

async function remplir(zone) {
  const cle = zone.dataset.rangees;
  const trouve = trouvailles.get(cle);
  zone.dataset.pret = '1';
  // Une section dépliée par l'utilisateur le reste quand la rangée est refaite.
  const depliees = new Set([...zone.querySelectorAll('details[data-sec]')].filter((d) => d.open).map((d) => d.dataset.sec));
  zone.innerHTML = `<details class="rangee rangee-int" data-sec="int"><summary class="rangee-titre">💬 <b>Interprétations Alfamous</b><span class="rangee-nb"></span>${ampouleTitre('Interprétations Alfamous', AIDE_INTERPRETATIONS)}</summary>
      <div class="rangee-corps"><span class="discret">Chargement…</span></div></details>
    <details class="rangee rangee-trad" data-sec="trad"><summary class="rangee-titre">🌍 <b>Interprétations Tanzil</b><span class="rangee-nb"> · ${mesTraductions().length}</span>${ampouleTitre('Interprétations Tanzil', AIDE_TRADUCTIONS)}</summary>
      <div class="rangee-corps">${mesTraductions().map((t) => pastille('data-trad-lire', t.id, t.nom, false)).join('')}<a class="puce-r ajout" href="${MES_TRADUCTIONS}" data-choisir-traductions>Choisir</a></div></details>`;
  zone.querySelectorAll('details[data-sec]').forEach((d) => { d.open = depliees.has(d.dataset.sec); });
  compterAuPied(zone, 'trad', mesTraductions().length);
  // Une trouvaille de la recherche déplie sa section, pour qu'on la voie.
  if (trouve?.trads[0]) zone.querySelector('.rangee-trad').open = true;
  if (trouve?.ids.length) zone.querySelector('.rangee-int').open = true;
  // Traduction trouvée par la recherche : ouverte et surlignée.
  if (trouve?.trads[0]) await ouvrirTraduction(zone, trouve.trads[0], trouve.termes);
  let liste;
  try { liste = ordonnerInterpretations(await interpretations(cle), session.utilisateur?.uid); }
  catch { zone.querySelector('.rangee-int .rangee-corps').innerHTML = '<span class="discret">Interprétations indisponibles (réseau ?).</span>'; return; }
  if (!zone.isConnected) return;
  dessinerInterpretations(zone, liste, trouve?.ids.length ? trouve : null);
}

function dessinerInterpretations(zone, liste, trouve) {
  const corps = zone.querySelector('.rangee-int .rangee-corps');
  // Nombre d'interprétations, visible même section fermée (0 compris).
  zone.querySelector('.rangee-int .rangee-nb').textContent = ` · ${liste.length}`;
  compterAuPied(zone, 'int', liste.length);
  const membre = !!session.utilisateur && session.niveau >= 1;
  const mienne = liste.some((c) => c.auteurUid === session.utilisateur?.uid);
  const ecrire = membre && !mienne ? '<button type="button" class="puce-r ajout" data-rangee-section>＋ la mienne</button>' : '';
  if (!liste.length) {
    corps.innerHTML = `<span class="discret">Personne encore.</span>${ecrire}`;
    return;
  }
  const ouverte = (trouve && liste.find((c) => trouve.ids.includes(c.id))) || liste[0];
  corps.innerHTML = `${liste.map((c) => pastille('data-int-lire', c.id, nomDe(c), c === ouverte)).join('')}${ecrire}<div class="lecture-r"></div>`;
  zone._liste = liste;
  montrerInterpretation(zone, ouverte, trouve?.termes);
}

// Texte écrit de droite à gauche (arabe, persan, ourdou…) : sur sa propre ligne, aligné à droite (demande de l'auteur,
// 14 déc. 2026 : une traduction arabe ne doit pas commencer à gauche, derrière le nom).
const DROITE_A_GAUCHE = /^[^\p{L}]*[֐-ࣿיִ-﷿ﹰ-﻿]/u;
export const ecritADroite = (texte) => DROITE_A_GAUCHE.test(String(texte || ''));
const texteHtml = (texte, html) => (ecritADroite(texte)
  ? `<span class="texte-r texte-rtl" dir="rtl" lang="ar">${html}</span>`
  : `<span class="texte-r" dir="auto">${html}</span>`);

// « Choisir » : une fenêtre (× et Fermer), on reste sur le verset (demande de l'auteur, 14 déc. 2026).
function fenetreTraductions() {
  ouvrirFenetre(`<h2>Interprétations Tanzil</h2><p class="aide">3 au plus, pour comparer avec les interprétations (tanzil.net, non vérifiées).</p>
    <div data-traductions>${corpsTraductions()}</div>
    <div class="fenetre-bas"><button type="button" class="btn principal" data-fermer>Fermer</button></div>`);
}
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-choisir-traductions]')) { e.preventDefault(); fenetreTraductions(); }
  // L'ampoule d'un titre pliable ouvre son aide sans plier la section.
  if (e.target.closest('summary [data-ampoule]')) e.preventDefault();
});

function montrerInterpretation(zone, c, termes) {
  const l = zone.querySelector('.rangee-int .lecture-r');
  if (!l || !c) return;
  const moi = c.auteurUid === session.utilisateur?.uid;
  l.innerHTML = `<b>${echapper(nomDe(c))} :</b> ${texteHtml(c.texte, enrichir(c.texte, lienRequete))}
    ${moi ? '<button type="button" class="lien-bouton" data-rangee-section>Modifier</button>' : ''}`;
  surligner(l.querySelector('.texte-r'), termes);
}

async function ouvrirTraduction(zone, id, termes = null) {
  const corps = zone.querySelector('.rangee-trad .rangee-corps');
  const b = corps.querySelector(`[data-trad-lire="${CSS.escape(id)}"]`);
  const deja = b?.classList.contains('choisie');
  corps.querySelectorAll('[data-trad-lire]').forEach((x) => { x.classList.remove('choisie'); x.setAttribute('aria-pressed', 'false'); });
  corps.querySelector('.lecture-r')?.remove();
  if (!b || deja) return; // retouchée : refermée
  b.classList.add('choisie'); b.setAttribute('aria-pressed', 'true');
  const t = mesTraductions().find((x) => x.id === id);
  let texte = '';
  try { texte = (await D.traduction(id)).get(zone.dataset.rangees) || ''; } catch { /* indisponible */ }
  corps.querySelector('.lecture-r')?.remove();
  corps.insertAdjacentHTML('beforeend', `<div class="lecture-r"><b>${echapper(t?.nom || id)} :</b> ${texte ? texteHtml(texte, echapper(texte)) : '<span class="texte-r discret">Texte indisponible.</span>'}</div>`);
  surligner(corps.querySelector('.texte-r'), termes);
  // La dernière traduction lue sert aussi à la copie des versets (selection.js, par app.js).
  document.dispatchEvent(new CustomEvent('traduction-lue', { detail: { id } }));
}

const observateur = typeof IntersectionObserver === 'function'
  ? new IntersectionObserver((entrees) => { for (const e of entrees) if (e.isIntersecting) { observateur.unobserve(e.target); remplir(e.target); } }, { rootMargin: '300px' })
  : null;
function surveiller(racine) {
  racine.querySelectorAll('.rangees:not([data-vu])').forEach((z) => { z.dataset.vu = '1'; if (observateur) observateur.observe(z); else remplir(z); });
}
const redessiner = () => document.querySelectorAll('.rangees[data-pret]').forEach(remplir);

export function initRangees(contenu) {
  surveiller(contenu);
  new MutationObserver(() => surveiller(contenu)).observe(contenu, { childList: true, subtree: true });
  contenu.addEventListener('click', (e) => {
    const zone = e.target.closest('.rangees');
    if (!zone) return;
    const i = e.target.closest('[data-int-lire]');
    if (i) {
      // Une pastille ouverte se referme en la retouchant, comme une traduction Tanzil.
      const deja = i.classList.contains('choisie');
      zone.querySelectorAll('[data-int-lire]').forEach((x) => { x.classList.remove('choisie'); x.setAttribute('aria-pressed', 'false'); });
      if (deja) { zone.querySelector('.rangee-int .lecture-r').innerHTML = ''; return; }
      const c = zone._liste?.find((x) => x.id === i.dataset.intLire);
      i.classList.add('choisie'); i.setAttribute('aria-pressed', 'true');
      montrerInterpretation(zone, c);
      return;
    }
    const t = e.target.closest('[data-trad-lire]');
    if (t) { ouvrirTraduction(zone, t.dataset.tradLire); return; }
    // « ＋ la mienne », « Modifier » : la section complète, sous le verset (bouton Interprétations).
    if (e.target.closest('[data-rangee-section]')) {
      const b = zone.closest('.verset')?.querySelector('.bouton-int');
      if (b && b.getAttribute('aria-expanded') !== 'true') b.click();
      b?.closest('.verset')?.querySelector('.interp')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  });
  // Une interprétation publiée, modifiée ou masquée : la rangée du verset est relue.
  document.addEventListener('interpretation-publiee', (e) => {
    listes.delete(e.detail?.cle);
    document.querySelectorAll(`.rangees[data-pret][data-rangees="${CSS.escape(e.detail?.cle || '')}"]`).forEach(remplir);
  });
  document.addEventListener('traductions-choisies', redessiner);
  surChangement(() => { listes.clear(); redessiner(); });
}
