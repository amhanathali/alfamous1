// Carte des thèmes, lot 2 : la carte hors de sa page. Un seul point d'entrée pour les fiches (verset, racine), l'Atelier (bloc
// « Thèmes des passages ») et l'étude d'un verset (« Le passage du verset »). La carte se lit une fois par visite (themes-donnees.js
// la garde en mémoire) ; si elle n'est pas lisible (visiteur, courriel non vérifié, carte non installée, réseau absent), ces
// endroits restent comme avant : rien n'est affiché, aucune erreur. Calculs : themes-outils.js et themes-textes.js (purs, testés).
import { session, surChangement } from './compte.js';
import { echapper } from './commentaires-format.js';
import { themesDesRefs, blocThemesDossier, refsPassage } from './themes-outils.js';
import { phraseFois, pluriel, ligneThemeVerset } from './themes-textes.js';
import { ampouleTheme, ampouleThemes } from './themes-ampoules.js';

// On garde le module, jamais la carte : themes-donnees.js garde la sienne en mémoire et la remplace après une correction, un import
// ou une annulation ; relire à chaque fois la rend à jour sans nouvelle lecture réseau. Deux appels en même temps au démarrage
// partagent la même lecture.
let module = null; let enLecture = null;
// La carte construite, ou null. Jamais d'exception : appelée depuis des pages qui n'ont rien à voir avec la carte.
export async function carteLisible() {
  if (!session.utilisateur || session.niveau < 1) return null;
  try {
    module ??= import('./themes-donnees.js');
    enLecture ??= (await module).lireCarte().finally(() => { enLecture = null; });
    return (await enLecture).carte;
  } catch { return null; }
}

// Ces pages ne sont pas redessinées quand la session arrive ou part (elles ne sont pas dans la liste du routeur) :
// chacune s'abonne ici, et se désabonne en rendant false quand sa page a disparu.
const apresSession = new Set();
surChangement(() => { for (const f of [...apresSession]) if (f() === false) apresSession.delete(f); });
export const surRetourDeSession = (f) => { apresSession.add(f); };

// ---------- H : « Thème : … » sous un verset (Lecture, fiche Tafsir) ----------
export const MAX_CARTES_AVEC_THEME = 3; // une page de verset seul, jamais une sourate entière (286 lignes)
// Remplit les emplacements [data-verset-theme] de la page, après coup : le verset s'affiche d'abord, la ligne arrive ensuite.
export function initThemesVersets(contenu) {
  let minuterie = null;
  const remplir = async () => {
    const zones = [...contenu.querySelectorAll('[data-verset-theme]:not([data-fait])')];
    if (!zones.length || zones.length > MAX_CARTES_AVEC_THEME) return;
    const c = await carteLisible(); if (!c) return;
    for (const z of zones) {
      if (z.dataset.fait) continue; z.dataset.fait = '1';
      const html = ligneThemeVerset(c, z.dataset.versetTheme); if (html) { const [s, v] = z.dataset.versetTheme.split(':').map(Number); z.innerHTML = html + ampouleThemes(c, c.themesDe(s, v), 'Les thèmes de ce verset'); z.hidden = false; } // une seule ampoule pour toute la ligne
    }
  };
  new MutationObserver(() => { clearTimeout(minuterie); minuterie = setTimeout(remplir, 250); }).observe(contenu, { childList: true, subtree: true });
  surRetourDeSession(() => {
    if (!session.utilisateur || session.niveau < 1) contenu.querySelectorAll('[data-verset-theme][data-fait]').forEach((z) => { z.hidden = true; z.innerHTML = ''; delete z.dataset.fait; }); // déconnexion : la ligne part
    else remplir(); // connexion après l'affichage du verset : la ligne arrive
    return true;
  });
}

// ---------- I : les thèmes d'une racine (onglet de sa fiche, près des Amis) ----------
export function afficherThemesRacine(contenu, racine, refs) {
  const bouton = contenu.querySelector('[data-onglet="themes"]'); const zone = contenu.querySelector('#o-themes'); if (!bouton || !zone) return;
  const dessiner = async () => {
    const c = await carteLisible(); const l = c ? themesDesRefs(c, refs).slice(0, 8) : [];
    if (!zone.isConnected) return;
    if (!l.length) { // carte illisible (ou aucun passage) : l'onglet disparaît, et on rend la main à « Versets » s'il était ouvert
      if (bouton.classList.contains('actif')) contenu.querySelector('[data-onglet="versets"]')?.click();
      bouton.hidden = true; zone.innerHTML = ''; return;
    }
    const n = new Set(refs).size;
    zone.innerHTML = `<p class="aide">Les thèmes des passages où se trouve ${echapper(racine)}. Un thème range les versets ; il ne prouve pas le sens d’un mot.</p>
      <ul class="themes-racine">${l.map((x) => `<li><a href="#/themes?theme=${x.code}">${echapper(c.themes[x.code]?.nom || x.code)}</a>${ampouleTheme(c, x.code)} : ${pluriel(x.refs.length, 'verset')} sur ${n.toLocaleString('fr-CA')} <span class="discret">${phraseFois(x.fois)}</span></li>`).join('')}</ul>
      <p><a href="#/themes?q=${encodeURIComponent(`r:${racine}`)}">Ouvrir cette racine dans la carte des thèmes</a></p>`;
    bouton.hidden = false;
  };
  dessiner();
  surRetourDeSession(() => { if (!zone.isConnected) return false; dessiner(); return true; });
}

// ---------- J : le bloc facultatif du dossier de l'Atelier ----------
// groupes : [{ titre, refs }]. Rend { texte } (peut être vide si aucun verset n'a de passage) ou { indisponible: true } si la carte n'est pas lisible.
export async function blocThemesPour(groupes) {
  const c = await carteLisible(); if (!c) return { indisponible: true };
  return { texte: blocThemesDossier(c, groupes) };
}
// Pour les trois lecteurs de dossier (texte libre, racine croisée, verset croisé) : le bloc si la case est cochée, sinon null.
// Carte illisible : le dossier le dit dans « Dossier incomplet » et part sans le bloc.
export async function themesDuDossier(options, groupes, incomplets) {
  if (!options?.themes) return null;
  const r = await blocThemesPour(groupes);
  if (r.indisponible) { incomplets.push('Thèmes des passages indisponibles : la carte des thèmes n\'a pas pu être lue.'); return null; }
  return r.texte || null;
}

// ---------- K : « Le passage du verset » à la place des versets d'avant et d'après ----------
export const MAX_PASSAGE_CONTEXTE = 20; // un passage peut faire plus de 40 versets : on garde les plus proches du verset étudié
// Les refs du passage du verset, hors le verset lui-même ; null si la carte n'est pas lisible ou si le verset n'a pas de passage.
export async function refsDuPassage(ref) {
  const c = await carteLisible(); if (!c) return null;
  return refsPassage(c, ref, MAX_PASSAGE_CONTEXTE);
}
