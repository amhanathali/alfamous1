// Firestore bloqué (26 déc. 2026, étape 1 de la page Notion « Firestore bloqué : cause et solution proposée »).
// Quand deux lectures de suite restent sans réponse alors que l'appareil est en ligne, une fenêtre le dit (au lieu d'une
// page vide) : « Réessayer », ou « Recharger sans copie locale » (réglage « aucune », qui coupe la lecture et l'écriture
// hors connexion). Les saisies en cours sont gardées puis remises au rechargement. Un bandeau propose ensuite de remettre
// le réglage normal. Calculs purs : connexion-bloquee-outils.js.
import { ouvrirFenetre, fermerFenetre } from './compte.js';
import { avis } from './avis.js';
import { copier } from './editeur.js';
import { echapper } from './commentaires-format.js';
import { CLE_REGLAGE, REGLAGE_DEFAUT, reglageConnexion, relancerReseau } from './firebase.js';
import {
  TITRE_BLOQUE, TEXTE_BLOQUE, TEXTE_SANS_COPIE, TEXTE_BANDEAU, CLE_SANS_COPIE,
  garderSaisies, saisiesARemettre, oublierSaisies, clesChamps, champGardable, reglageSansCopie, reglageNormal, planRemise,
  TITRE_NON_REMIS, TEXTE_NON_REMIS,
} from './connexion-bloquee-outils.js';

const SELECTEUR = 'textarea, input';
const champsDeLaPage = () => [...document.querySelectorAll(SELECTEUR)].filter((e) => !e.closest('#fenetre'));
const decrire = (e) => ({ tag: e.tagName.toLowerCase(), type: e.type, name: e.name, id: e.id, aide: e.dataset?.aide, value: e.value });
const stockageLocal = () => { try { return window.localStorage; } catch { return null; } };
const stockageSession = () => { try { return window.sessionStorage; } catch { return null; } };

// Garde les saisies, écrit le réglage, recharge. reglage = objet à écrire, ou null pour retirer la clé.
function recharger(reglage, sansCopie) {
  const ss = stockageSession(); const sl = stockageLocal();
  if (ss) garderSaisies(ss, location.hash, champsDeLaPage().map(decrire));
  try {
    if (reglage) sl.setItem(CLE_REGLAGE, JSON.stringify(reglage)); else sl.removeItem(CLE_REGLAGE);
    if (sansCopie) sl.setItem(CLE_SANS_COPIE, '1'); else sl.removeItem(CLE_SANS_COPIE);
  } catch (e) { avis(`Réglage non enregistré : ${e.message}`); return; }
  location.reload();
}

let ouverte = false;
export function afficherBlocage() {
  if (ouverte || typeof document === 'undefined') return;
  ouverte = true;
  const sansCopie = reglageConnexion().cache === 'aucune';
  ouvrirFenetre(`<h2>${TITRE_BLOQUE}</h2>
    <p>${TEXTE_BLOQUE}</p>
    ${sansCopie ? '' : `<p class="aide">${TEXTE_SANS_COPIE}</p>`}
    <p class="form-msg" role="status"></p>
    <div class="fenetre-bas">
      ${sansCopie ? '<button type="button" class="lien-bouton" data-cb="normal">Remettre le réglage normal</button>'
    : '<button type="button" class="lien-bouton" data-cb="sans-copie">Recharger sans copie locale</button>'}
      <button type="button" class="btn principal" data-cb="reessayer">Réessayer</button>
    </div>`);
  const f = document.querySelector('#fenetre');
  f.addEventListener('close', () => { ouverte = false; }, { once: true });
  f.querySelector('[data-cb="reessayer"]').addEventListener('click', async (e) => {
    e.currentTarget.disabled = true;
    f.querySelector('.form-msg').textContent = 'Nouvel essai…';
    await relancerReseau();
    fermerFenetre();
    window.dispatchEvent(new HashChangeEvent('hashchange')); // la page se relit
  });
  f.querySelector('[data-cb="sans-copie"]')?.addEventListener('click', () => recharger(reglageSansCopie(reglageConnexion()), true));
  f.querySelector('[data-cb="normal"]')?.addEventListener('click', () => recharger(reglageNormal(reglageConnexion(), REGLAGE_DEFAUT), false));
}

// Au démarrage : remet les saisies gardées avant un rechargement, et rappelle le réglage « sans copie locale ».
export function initConnexionBloquee() {
  const sl = stockageLocal(); const ss = stockageSession();
  if (ss) remettreSaisies(ss);
  if (sl && sl.getItem(CLE_SANS_COPIE) === '1') {
    if (reglageConnexion().cache !== 'aucune') { sl.removeItem(CLE_SANS_COPIE); return; } // réglage changé ailleurs (À propos)
    const b = document.createElement('div');
    b.className = 'bandeau-app sans-copie'; b.setAttribute('role', 'status');
    b.innerHTML = `<span>${TEXTE_BANDEAU}</span><button type="button" class="btn" data-cb="normal">Remettre le réglage normal</button><button type="button" class="fermer" aria-label="Fermer" title="Fermer">×</button>`;
    b.querySelector('[data-cb="normal"]').addEventListener('click', () => recharger(reglageNormal(reglageConnexion(), REGLAGE_DEFAUT), false));
    b.querySelector('.fermer').addEventListener('click', () => { clearInterval(suivi); b.remove(); });
    document.body.append(b);
    // Au-dessus de la barre du bas (projet, aperçu, loupe), toujours là sauf clavier ouvert (elle le cacherait sinon).
    const placer = () => { const barre = document.querySelector('#barre-projet'); b.style.bottom = `${barre && barre.offsetHeight ? barre.offsetHeight + 10 : 10}px`; };
    const suivi = setInterval(placer, 400); placer();
  }
}

// La page se redessine après le rechargement : on réessaie pendant 20 s, champ par champ. La saisie gardée l'emporte sur un
// brouillon plus ancien, sauf si la personne a déjà retapé dans le champ. Rien n'est dit « remis » qui ne le soit pas :
// le reste est montré dans une fenêtre, avec « Copier ».
const retape = new WeakSet();
function remettreSaisies(ss) {
  const aRemettre = saisiesARemettre(ss, location.hash);
  if (!aRemettre.length) return;
  const restantes = new Map(aRemettre.map((x) => [x.k, x.v]));
  const ecartes = []; // textes plus anciens remplacés dans le doute
  let remis = 0; const debut = Date.now();
  // Une frappe réelle (pas celle du script) après le rechargement : le champ est à la personne.
  document.addEventListener('input', (e) => { if (e.isTrusted) retape.add(e.target); }, true);
  const essayer = () => {
    const champs = champsDeLaPage();
    const cles = clesChamps(champs.map(decrire)); // même calcul qu'à la sauvegarde : tous les champs, dans l'ordre
    champs.forEach((e, i) => {
      const v = restantes.get(cles[i]);
      if (v === undefined || !champGardable(decrire(e))) return;
      const plan = planRemise(e.value, v, retape.has(e));
      if (plan.action === 'proposer') return; // reste dans « restantes » : proposé à la fin
      if (plan.action === 'remettre') {
        if (plan.ecarte) ecartes.push(plan.ecarte);
        e.value = v; e.dispatchEvent(new Event('input', { bubbles: true }));
      }
      restantes.delete(cles[i]); remis += 1;
    });
    if (restantes.size && Date.now() - debut < 20000) { setTimeout(essayer, 300); return; }
    oublierSaisies(ss);
    const nonRemis = [...restantes.values()];
    if (!nonRemis.length && !ecartes.length) { if (remis) avis(remis > 1 ? 'Ce que tu écrivais a été remis dans les champs.' : 'Ce que tu écrivais a été remis dans le champ.'); return; }
    montrerNonRemis(nonRemis, ecartes);
  };
  setTimeout(essayer, 300);
}

function montrerNonRemis(nonRemis, ecartes) {
  const bloc = (titre, textes) => textes.map((t, i) => `<div><p class="aide">${titre}</p><textarea readonly rows="5" data-sans-outils aria-label="${titre}">${echapper(t)}</textarea><button type="button" class="btn" data-sauve="${titre === 'Texte non remis' ? 'n' : 'e'}${i}">Copier</button> <span class="discret" role="status"></span></div>`).join('');
  ouvrirFenetre(`<h2>${TITRE_NON_REMIS}</h2><p>${TEXTE_NON_REMIS}</p>${bloc('Texte non remis', nonRemis)}${bloc('Ancien texte du champ', ecartes)}`);
  const f = document.querySelector('#fenetre');
  f.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-sauve]'); if (!b) return;
    const ta = b.parentElement.querySelector('textarea');
    b.nextElementSibling.textContent = (await copier(ta.value)) ? 'Copié.' : 'Copie impossible : sélectionne le texte.';
  });
}
