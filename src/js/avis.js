// Avis discret en bas de l'écran (robustesse, 7 déc. 2026) : un échec qui n'a pas d'autre place pour s'afficher (son
// muet, voix injoignable, envoi en attente…) le dit ici au lieu de rester silencieux. Un seul avis à la fois ; il se
// ferme seul (duree, ms) ou par ×. role="status" : lu par les lecteurs d'écran sans voler le focus.
let boite = null;
import { isolerArabe } from './arabe-isole.js';
let minuterie = null;
const dejaDits = new Set();

// compte : bouton facultatif { texte, action } qui ouvre une fenêtre de compte (data-compte de compte.js : « recitation »,
// « inscription »…), puis ferme l'avis.
// action : bouton facultatif { texte, fn } (ex. « Réessayer »), ou une liste : appelle fn, puis ferme l'avis.
export function avis(message, { duree = 8000, cle = null, compte = null, action: act = null } = {}) {
  if (typeof document === 'undefined' || !message) return;
  // cle : avis donné une seule fois par visite (ex. « pas de voix arabe sur cet appareil »).
  if (cle) { if (dejaDits.has(cle)) return; dejaDits.add(cle); }
  if (!boite) {
    boite = document.createElement('div');
    boite.className = 'avis';
    boite.setAttribute('role', 'status');
    boite.innerHTML = '<span class="avis-texte"></span><span class="avis-action"></span><button type="button" class="avis-fermer" aria-label="Fermer">×</button>';
    boite.querySelector('.avis-fermer').addEventListener('click', fermerAvis);
    boite.querySelector('.avis-action').addEventListener('click', (e) => { if (e.target.closest('button')) fermerAvis(); });
    document.body.append(boite);
  }
  boite.querySelector('.avis-texte').textContent = isolerArabe(message); // l'arabe d'un titre ne bouscule pas les chiffres autour
  const action = boite.querySelector('.avis-action');
  action.innerHTML = '';
  if (compte) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'lien-bouton'; b.dataset.compte = compte.action; b.textContent = compte.texte;
    action.append(b);
  }
  for (const a of [].concat(act || [])) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'lien-bouton'; b.textContent = a.texte;
    b.addEventListener('click', () => { try { a.fn(); } catch { /* l'action dit elle-même ce qui échoue */ } });
    action.append(b);
  }
  boite.hidden = false;
  clearTimeout(minuterie);
  if (duree) minuterie = setTimeout(fermerAvis, duree);
}

export function fermerAvis() {
  clearTimeout(minuterie);
  if (boite) boite.hidden = true;
}

// Message d'une fenêtre ou d'un formulaire (zone .form-msg) ; si la zone n'existe plus (fenêtre fermée, remplacée par
// une autre, page quittée pendant l'attente du serveur), le message part en avis au lieu d'être perdu dans une erreur
// JS (audit, lot A, 13 déc. 2026). conteneur : élément qui contient la zone (#fenetre, formulaire, dialog), ou null.
export function direDans(conteneur, message) {
  const zone = conteneur?.isConnected ? conteneur.querySelector('.form-msg') : null;
  if (zone) zone.textContent = message;
  else if (message) avis(message);
}
