// Atelier d'interprétation, lot 3 : le bloc « Que doit faire ton IA ? » (liste déroulante de tâches, ajouts facultatifs,
// « Lire les consignes »). Les consignes sont lues dans la collection Firestore « consignes » (membres connectés) et collées
// en tête du dossier ; le calcul du texte est dans consignes-outils.js (pur, testé). Le mot « skill » n'apparaît jamais à
// l'écran : on dit « consignes ».
import { firebase, avecDelai, lireDelai } from './firebase.js';
import { TEXTE_CHOISIR_TACHE } from './projets-outils.js';
import { ouvrirFenetre, fermerFenetre } from './compte.js';
import { modifierHtml, brancherModifier } from './consignes-admin.js';
import { ampouleTitre } from './aides-outils.js';
import { echapper, messageErreur } from './commentaires-format.js';
import * as D from './donnees.js';
import { classer, tacheConseillee, assemblerConsignes, valeursConsignes, remplacerConsignes, formatConseille, tailleCompletEstimee, AUCUNE } from './consignes-outils.js';
import { elementsActifs, tailleDossier, phraseTaille, limiteDossier } from './atelier-dossier-outils.js';

export const consignesInitial = () => ({ etat: 'repos', erreur: '', liste: null, tache: '', choisi: false, ajouts: [], lecture: null });

const AIDE_CONSIGNES = `<p>Les consignes sont ce que ton IA lit en premier : <b>ce qu'elle doit faire</b> (étudier un mot, interpréter un verset, réviser un article, écrire un article) et les règles d'Alfamous (le sens se déduit du Coran, rien de mémoire…).</p>
  <p>Choisis <b>une seule tâche</b> : deux tâches ensemble donneraient des ordres contraires. Alfamous en conseille une selon ce que tu as donné ; dès que tu choisis, il ne change plus ton choix.</p>
  <p>« Lire les consignes » montre le texte exact. Le champ « Mes commentaires » reste l'endroit où tu écris ta propre demande.</p>`;

// ---------- Lecture ----------
async function lireConsignes() {
  const { db, F } = await firebase();
  const snap = await lireDelai(F.getDocs(F.collection(db, 'consignes')));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

// La lecture est gardée dans l'état (c.lecture) : une page dessinée deux fois au démarrage attend la même lecture, et
// l'affichage se fait toujours dans la zone qui est à l'écran à ce moment-là (zoneActuelle).
async function charger(etat, lire = lireConsignes) {
  const c = etat.consignes; c.etat = 'charge'; c.erreur = '';
  c.lecture = lireEtRanger(etat, lire);
  await c.lecture;
}
async function lireEtRanger(etat, lire) {
  const c = etat.consignes;
  try {
    c.liste = await lire();
    c.etat = classer(c.liste).taches.length ? 'pret' : 'erreur';
    if (c.etat === 'erreur') c.erreur = 'Aucune consigne n’est installée pour l’instant.';
  } catch (e) { c.etat = 'erreur'; c.erreur = `Je n’ai pas pu lire les consignes : ${messageErreur(e)}`; }
}

// ---------- Choix ----------
export function tacheEffective(etat) {
  const c = etat.consignes;
  if (c.etat !== 'pret') return AUCUNE;
  if (c.choisi) return c.tache;
  if (etat.source?.depot) { const t = etat.source.depot.verset ? 'verset' : 'etudier'; return classer(c.liste).taches.some((x) => x.id === t) ? t : AUCUNE; } // dépôt d'un croisement (racine ou verset)
  if (etat.source?.tacheProjet) { const t = etat.source.tacheProjet; return t !== 'choisir' && classer(c.liste).taches.some((x) => x.id === t) ? t : AUCUNE; } // projet sans croisement : une racine -> étudier un mot ; sinon le membre choisit
  const el = elementsActifs(etat.dossier.reperes || []);
  return tacheConseillee({ sourceArticle: etat.source?.type === 'article' && !!etat.source.ref, racines: el.racines.length, versets: el.versets.length, croisement: !!etat.source?.depot }, classer(c.liste).taches);
}

export function texteConsignes(etat) {
  const c = etat.consignes; if (c.etat !== 'pret') return '';
  const tache = tacheEffective(etat); const el = elementsActifs(etat.dossier.reperes || []);
  const valeurs = valeursConsignes({ tache, texte: etat.texte, racines: etat.epreuve ? [etat.epreuve.racine] : etat.source?.depot?.racine ? [etat.source.depot.racine] : etat.source?.racineProjet ? [etat.source.racineProjet] : el.racines, versets: etat.source?.depot?.verset ? [etat.source.depot.verset] : el.versets, origine: location.origin });
  if (tache === 'eprouver' && etat.epreuve) valeurs.choix = etat.epreuve.sens; // « Sens à éprouver : … »
  return assemblerConsignes({ liste: c.liste, tache, ajouts: c.ajouts, valeurs });
}
// « Rassembler » attend la fin de la lecture : jamais de dossier parti sans consignes sans que le membre le sache.
export async function attendreConsignes(etat) { if (etat.consignes.etat === 'charge' || etat.consignes.etat === 'repos') await etat.consignes.lecture; }

// Change la partie « consignes » du champ unique quand la tâche ou les ajouts changent. Intacte : remplacée sans bruit.
// Modifiée par le membre : on la lui demande (demander) ou on la laisse (changement automatique du conseil).
export function appliquerConsignes(contenu, etat, { demander = false } = {}) {
  const d = etat.dossier; const z = contenu.querySelector('textarea.dossier');
  if (d.etat !== 'pret' || !z) return;
  const nouveau = texteConsignes(etat);
  const r = remplacerConsignes(z.value, d.haut ?? '', nouveau);
  if (!r.change) { d.haut = nouveau; return; }
  const poser = () => { z.value = r.texte; d.texte = r.texte; d.haut = nouveau; majTaille(contenu, etat); };
  if (!r.conflit) { poser(); return; }
  if (!demander) return;
  ouvrirFenetre(`<h2>Remplacer les consignes ?</h2>
    <p>Tu as modifié les consignes dans le texte à copier. Les remplacer par celles de ton nouveau choix effacera tes changements dans cette partie. Le dossier, lui, ne change pas.</p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Garder ma version</button><button type="button" class="btn principal" data-consignes-remplacer>Remplacer</button></div>`);
  document.querySelector('#fenetre [data-consignes-remplacer]')?.addEventListener('click', () => { poser(); fermerFenetre(); });
}

// ---------- Affichage ----------
export function consignesHtml(etat) {
  const c = etat.consignes;
  const tete = `<h2>Que doit faire ton IA ?${ampouleTitre('Les consignes', AIDE_CONSIGNES)}</h2>`;
  const bloc = (corps) => `<div class="atelier-consignes" data-consignes>${tete}${corps}</div>`;
  if (c.etat === 'repos' || c.etat === 'charge') return bloc('<p class="aide" role="status">Chargement des consignes…</p>');
  if (c.etat === 'erreur') return bloc(`<p class="message erreur" role="alert">${echapper(c.erreur)} <button type="button" class="lien-bouton" data-consignes-recharger>Réessayer</button> <button type="button" class="lien-bouton" data-consignes-sans>Continuer sans consigne</button></p>`);
  if (c.etat === 'sans') return bloc('<p class="aide">Sans consigne : le dossier part seul. <button type="button" class="lien-bouton" data-consignes-recharger>Charger les consignes</button></p>');
  const { taches, ajouts } = classer(c.liste);
  return bloc(`<label>Ce que ton IA fera<select name="consigne-tache" data-aide="non" data-consigne-tache>
      <option value="">Choisis…</option>${taches.map((t) => `<option value="${echapper(t.id)}">${echapper(t.titre)}</option>`).join('')}<option value="${AUCUNE}">Aucune consigne</option></select></label>
    <p class="aide" data-consigne-desc aria-live="polite"></p>
    ${ajouts.map((a) => `<label class="case-ligne"><input type="checkbox" name="consigne-ajout-${echapper(a.id)}" data-aide="non" data-consigne-ajout="${echapper(a.id)}"${c.ajouts.includes(a.id) ? ' checked' : ''}> <span>${echapper(a.titre)} <small>${echapper(a.description || '')}</small></span></label>`).join('')}
    <p><button type="button" class="lien-bouton" data-lire-consignes>Lire les consignes</button></p>
    <p class="aide" data-consigne-conseil aria-live="polite"></p>`);
}

// Met à jour la liste (valeur, « (conseillé) »), la description, le conseil de format et la taille, sans redessiner.
export async function rafraichirConsignes(contenu, etat) {
  const c = etat.consignes; const zone = contenu.querySelector('[data-consignes]'); if (!zone || c.etat !== 'pret') return;
  const sel = zone.querySelector('[data-consigne-tache]'); if (!sel) return;
  const { taches } = classer(c.liste);
  const el = elementsActifs(etat.dossier.reperes || []);
  const delaSource = etat.source?.depot?.verset ? 'verset' : tacheConseillee({ sourceArticle: etat.source?.type === 'article' && !!etat.source.ref, racines: el.racines.length, versets: el.versets.length, croisement: !!etat.source?.depot }, taches);
  const conseillee = etat.source?.tacheProjet ? (etat.source.tacheProjet === 'choisir' ? '' : etat.source.tacheProjet) : delaSource; // projet sans croisement : la tâche suit ses racines
  [...sel.options].forEach((o) => { const t = taches.find((x) => x.id === o.value); if (t) o.textContent = `${t.titre}${t.id === conseillee ? ' (conseillé)' : ''}`; });
  const actuelle = c.choisi ? c.tache : conseillee;
  if (sel.value !== actuelle) sel.value = actuelle;
  const t = taches.find((x) => x.id === actuelle);
  zone.querySelector('[data-consigne-desc]').textContent = actuelle === AUCUNE ? 'Le dossier part seul, sans consigne.' : t ? t.description || '' : etat.source?.tacheProjet === 'choisir' ? (etat.source.phraseTache || TEXTE_CHOISIR_TACHE) : '';
  const conseil = zone.querySelector('[data-consigne-conseil]');
  conseil.innerHTML = '';
  if (etat.dossier.format === 'court' && ['etudier', 'etudier-mot', 'reviser'].includes(actuelle) && el.racines.length) {
    try {
      const R = await D.racines();
      const taille = tailleCompletEstimee(el.racines.map((r) => (R[r] || []).length));
      if (formatConseille(actuelle, taille) === 'complet') conseil.innerHTML = `Pour cette tâche, le format « Complet » est conseillé : le dossier resterait sous la limite (environ ${(Math.round(taille / 1000) * 1000).toLocaleString('fr-CA')} caractères). <button type="button" class="lien-bouton" data-format="complet">Passer en Complet</button>`;
    } catch { /* le conseil est facultatif */ }
  }
  majTaille(contenu, etat);
}

export function majTaille(contenu, etat) {
  const t = contenu.querySelector('[data-taille-dossier]'); const z = contenu.querySelector('textarea.dossier');
  if (t && z) t.textContent = phraseTaille(tailleDossier(z.value, limiteDossier(etat.dossier)));
}

// ---------- Branchement ----------
let lie = null;
let zoneActuelle = null;
export async function brancherConsignes(contenu, etat, lire = lireConsignes) { // lire : remplaçable par les tests
  zoneActuelle = contenu;
  const redessiner = () => { const page = zoneActuelle; const z = page?.querySelector('[data-consignes]'); if (z) z.outerHTML = consignesHtml(etat); if (page) rafraichirConsignes(page, etat); };
  const recharger = async () => { await charger(etat, lire); redessiner(); };
  if (lie !== contenu) {
    lie = contenu;
    contenu.addEventListener('change', (e) => {
      const c = etat.consignes;
      if (e.target.matches?.('[data-consigne-tache]')) { c.tache = e.target.value; c.choisi = e.target.value !== ''; if (c.tache !== 'eprouver') etat.epreuve = null; rafraichirConsignes(contenu, etat); appliquerConsignes(contenu, etat, { demander: true }); }
      else if (e.target.dataset?.consigneAjout) {
        const id = e.target.dataset.consigneAjout; c.ajouts = e.target.checked ? [...new Set([...c.ajouts, id])] : c.ajouts.filter((x) => x !== id);
        majTaille(contenu, etat); appliquerConsignes(contenu, etat, { demander: true });
      }
    });
    contenu.addEventListener('click', (e) => {
      const b = e.target.closest?.('button'); if (!b) return;
      if ('consignesRecharger' in b.dataset) recharger();
      else if ('consignesSans' in b.dataset) { etat.consignes.etat = 'sans'; redessiner(); majTaille(contenu, etat); }
      else if ('lireConsignes' in b.dataset) {
        const t = texteConsignes(etat);
        ouvrirFenetre(`<h2>Les consignes</h2><p class="aide">Voici le texte exact qui sera placé avant ton dossier.</p>
          <textarea class="dossier" readonly name="consignes-lues" data-aide="non" aria-label="Les consignes">${echapper(t || 'Aucune consigne n’est choisie : le dossier part seul.')}</textarea>
          <div data-skill-zone>${modifierHtml(etat.consignes.liste || [])}</div>
          <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Fermer</button></div>`);
        document.getElementById('fenetre')?.classList.add('large');
        const zoneSkill = document.querySelector('#fenetre [data-skill-zone]'); if (zoneSkill?.firstChild) brancherModifier(zoneSkill, etat.consignes.liste);
      }
    });
    // Le conseil dépend du repérage, du texte et de la source : mis à jour après chaque geste, sans changer un choix déjà fait.
    let attente = null;
    const bientot = () => { clearTimeout(attente); attente = setTimeout(async () => { await rafraichirConsignes(contenu, etat); appliquerConsignes(contenu, etat); }, 200); };
    contenu.addEventListener('click', bientot);
    contenu.addEventListener('input', bientot);
  }
  if (etat.consignes.etat === 'repos') await recharger();
  else if (etat.consignes.etat === 'charge') { await etat.consignes.lecture; redessiner(); } // même lecture, autre zone
  else rafraichirConsignes(contenu, etat);
}
