// La carte d'un verset, la même partout (31 déc. 2026, lot 1 « vues et parcours ») : la recherche (app.js) et les listes de la
// Carte des thèmes. Deux formes : compacte (choisir, référence, sourate, arabe, écouter, « Détails ») pour les longues listes, et
// complète (translittération, interprétations, boutons) quand on touche « Détails » ; « Réduire » revient à la compacte.
// La forme compacte ne lit rien de plus que le texte : interprétations, mots et compteurs n'arrivent qu'avec la forme complète.
import * as D from './donnees.js';
import { NOMS_SOURATES } from './sourates.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { boutonInterpretations } from './interpretations.js';
import { caseChoisir } from './selection.js';
import { boutonEcouter } from './lecteur.js';
import { versetVoisin } from './lecteur-outils.js';
import { piedVerset } from './resultats.js';
import { rangeesHtml } from './rangees.js';
import { compteurHtml } from './clics.js';
import { boutonPartager } from './partage.js';
import { motAMotHtml } from './mot-a-mot.js';

const PAS = 40;
const nb = (n) => n.toLocaleString('fr-CA');
const lienRequete = (q) => `#/q/${encodeURIComponent(q)}`;
const nomSourate = (s) => NOMS_SOURATES[s - 1] || ['', ''];
const ICONE_HAUT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';
const ICONE_BAS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

let nbVersets = []; // nombre de versets par sourate (index = numéro de sourate), donné par app.js
export const reglerNbVersets = (liste) => { nbVersets = liste; };

export function surlignerMots(texte, positions, attributs = () => '') {
  const set = new Set(positions || []);
  return texte.split(/\s+/).map((w, i) => `<span class="mot${set.has(i) ? ' surligne' : ''}"${attributs(i)}>${echapper(w)}</span>`).join(' ');
}

const refEtSourate = (s, x) => `<a class="ref" href="${lienRequete(`${s}:${x.v}`)}">${s}:${x.v}</a><span>${echapper(nomSourate(s)[1])} · page ${x.page ?? '?'}</span>`;

function boutonsVoisins(s, v) {
  const avant = versetVoisin(nbVersets, s, v, -1); const apres = versetVoisin(nbVersets, s, v, 1);
  const bouton = (cible, sens, icone, libelle) => (cible
    ? `<button type="button" class="voisin" data-voisin="${sens}" title="Afficher le verset ${libelle} (${cible.join(':')})" aria-label="Afficher le verset ${libelle} ${cible.join(':')}">${sens < 0 ? icone : ''}<span>${cible.join(':')}</span>${sens > 0 ? icone : ''}</button>`
    : '');
  return `<div class="voisins">${bouton(avant, -1, ICONE_HAUT, 'précédent')}${bouton(apres, 1, ICONE_BAS, 'suivant')}</div>`;
}

// ---------- Forme complète ----------
// resultat (recherche dans le Coran) : { positions } en arabe ou en lettres latines (les mots de la translittération sont alignés
// sur ceux du texte arabe ; latin : { latin: true }). motAMot : page d'un verset, avec l'aide mot à mot (mot-a-mot.js).
// reductible : carte ouverte depuis une forme compacte, elle porte « Réduire ».
export function carteVerset(s, x, motsVerset, resultat, contexte = false, { motAMot = false, reductible = false, choisir = true } = {}) {
  const nbMots = x.ar.split(/\s+/).length;
  const cliquable = motsVerset && motsVerset.length === nbMots;
  const pos = resultat?.positions?.length ? resultat.positions : null;
  const ar = surlignerMots(x.ar, pos, (i) => (cliquable ? ` tabindex="0" data-ref="${s}:${x.v}:${i}"` : ''));
  const trTrouve = !!(resultat?.latin && pos);
  const cle = `${s}:${x.v}`;
  const mam = motAMot ? motAMotHtml(s, x.v, motsVerset, nbMots) : '';
  return `<article class="verset${contexte ? ' contexte' : ''}" data-cle="${cle}"${choisir ? '' : ' data-sans-choisir'}>
    <div class="verset-entete">${refEtSourate(s, x)}${compteurHtml(`verset:${cle}`)}${reductible ? '<button type="button" class="lien-bouton carte-bascule" data-reduire aria-expanded="true">Réduire</button>' : ''}</div>
    <p class="ar" lang="ar">${ar}</p>
    <p class="verset-theme" data-verset-theme="${cle}" hidden></p>
    <details class="sec sec-tr" data-sec="tr"><summary class="sec-titre">Translittération</summary>
      <p class="tr">${trTrouve ? surlignerMots(x.tr, pos) : echapper(x.tr)}</p></details>
    ${mam}
    ${rangeesHtml(cle)}
    ${piedVerset({
      cle, mots: !!mam, ecouter: boutonEcouter(s, x.v), lienMam: `#/apprendre/4?v=${cle}&lire=mots`, ecrire: boutonInterpretations(cle),
      voisins: nbVersets.length ? boutonsVoisins(s, x.v) : '', choisir: choisir ? caseChoisir(cle) : '',
      partager: boutonPartager({ titre: `Coran ${cle}`, cible: lienRequete(cle), classe: 'partager-verset' }),
    })}
  </article>`;
}

// ---------- Forme compacte ----------
// x peut manquer (référence sans texte) : la référence reste, sans arabe.
// choisir : false là où la page a sa propre action (page d'un projet, idées) ; les formes complète et voisines le gardent.
export function carteCompacte(s, v, x, { choisir = true } = {}) {
  const cle = `${s}:${v}`;
  return `<article class="verset compacte" data-cle="${cle}"${choisir ? '' : ' data-sans-choisir'}>
    <div class="verset-entete">${choisir ? caseChoisir(cle) : ''}${refEtSourate(s, x || { v })}</div>
    <p class="ar" lang="ar">${x ? surlignerMots(x.ar) : ''}</p>
    <div class="compacte-pied">${boutonEcouter(s, v)}<button type="button" class="lien-bouton carte-bascule" data-details aria-expanded="false" aria-label="Détails du verset ${cle}">Détails</button></div>
  </article>`;
}

// refs : ['2:152', …] → les cartes compactes, dans l'ordre donné (un seul chargement par sourate).
export async function cartesCompactes(refs) {
  const textes = Object.fromEntries(await Promise.all([...new Set(refs.map((r) => r.split(':')[0]))].map(async (s) => [s, await D.texte(Number(s))])));
  return refs.map((r) => { const [s, v] = r.split(':').map(Number); return carteCompacte(s, v, textes[s].versets.find((y) => y.v === v)); }).join('');
}

// Remplit une zone avec les cartes compactes de refs, par 40, avec chargement, erreur et « Réessayer ».
export async function remplirCompactes(zone, refs) {
  zone.innerHTML = `<div data-compactes></div><p class="aide" role="status" data-compactes-etat></p>
    <p class="discret" data-compactes-pied hidden><span data-compactes-compte></span> <button type="button" class="btn" data-compactes-suite>Afficher la suite</button></p>`;
  const [liste, etat, pied, compte, plus] = ['', '-etat', '-pied', '-compte', '-suite'].map((x) => zone.querySelector(`[data-compactes${x}]`));
  let n = 0; let enCours = null;
  const suite = () => { enCours ||= lireSuite().finally(() => { enCours = null; }); return enCours; };
  // « Écouter » suit cette liste : charger la suite jusqu'au verset demandé.
  zone.listeEcoute = { refs, montrer: async (ref) => { const i = refs.indexOf(ref); while (n <= i) { const avant = n; await suite(); if (n === avant) break; } } };
  async function lireSuite() {
    plus.disabled = true; etat.className = 'aide'; etat.textContent = 'Je lis les versets…';
    const lot = refs.slice(n, n + PAS);
    try {
      liste.insertAdjacentHTML('beforeend', await cartesCompactes(lot));
      n += lot.length; etat.textContent = '';
      compte.textContent = `${nb(n)} affichés / ${nb(refs.length)}`; pied.hidden = n >= refs.length; plus.textContent = 'Afficher la suite';
    } catch (e) { etat.className = 'message erreur'; etat.textContent = `Je n’ai pas pu lire ces versets : ${messageErreur(e)}`; pied.hidden = false; plus.textContent = 'Réessayer'; }
    plus.disabled = false;
  }
  plus.addEventListener('click', suite);
  await suite();
}

// ---------- « Détails », « Réduire », verset précédent et suivant ----------
const lireVerset = async (s, v) => {
  const [t, m] = await Promise.all([D.texte(s), D.motsSiPossible(s)]);
  return { x: t.versets.find((y) => y.v === v), mots: m?.versets[v] };
};

// La carte change de forme sur place : le verset en cours de lecture le reste, le focus va sur le bouton inverse.
function remplacer(carte, html, bouton) {
  const enLecture = carte.classList.contains('en-lecture');
  carte.insertAdjacentHTML('afterend', html);
  const neuve = carte.nextElementSibling;
  neuve.classList.toggle('en-lecture', enLecture);
  carte.remove();
  neuve.querySelector(bouton)?.focus({ preventScroll: true });
}

export function initCartesVerset(contenu) {
  contenu.addEventListener('click', async (e) => {
    const bouton = e.target.closest('[data-details], [data-reduire], [data-voisin]');
    if (!bouton) return;
    const carte = bouton.closest('.verset');
    const [s, v] = carte.dataset.cle.split(':').map(Number);
    const libelle = bouton.innerHTML;
    const choisir = !carte.hasAttribute('data-sans-choisir');
    bouton.disabled = true;
    carte.querySelector('[data-carte-erreur]')?.remove();
    try {
      if (bouton.matches('[data-details]')) {
        bouton.textContent = 'Chargement…';
        const { x, mots } = await lireVerset(s, v);
        if (carte.isConnected) remplacer(carte, carteVerset(s, x, mots, null, false, { reductible: true, choisir }), '[data-reduire]');
      } else if (bouton.matches('[data-reduire]')) {
        const { x } = await lireVerset(s, v);
        if (carte.isConnected) remplacer(carte, carteCompacte(s, v, x, { choisir }), '[data-details]');
      } else {
        const sens = Number(bouton.dataset.voisin);
        const cible = versetVoisin(nbVersets, s, v, sens);
        if (!cible) return;
        const adjacente = sens < 0 ? carte.previousElementSibling : carte.nextElementSibling;
        if (adjacente?.dataset?.cle === cible.join(':')) { adjacente.classList.remove('eclair'); void adjacente.offsetWidth; adjacente.classList.add('eclair'); return; }
        const { x, mots } = await lireVerset(cible[0], cible[1]);
        carte.insertAdjacentHTML(sens < 0 ? 'beforebegin' : 'afterend', carteVerset(cible[0], x, mots, null, true, { choisir }));
        const nouvelle = sens < 0 ? carte.previousElementSibling : carte.nextElementSibling;
        nouvelle.classList.add('eclair');
        if (sens < 0) nouvelle.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    } catch (err) {
      bouton.innerHTML = libelle;
      carte.insertAdjacentHTML('beforeend', `<p class="message erreur" role="alert" data-carte-erreur>Je n’ai pas pu lire ce verset : ${echapper(messageErreur(err))} Touche encore le bouton pour réessayer.</p>`);
    } finally { bouton.disabled = false; }
  });
}
