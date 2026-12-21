// Dictée dans les champs d'écriture (20 déc. 2026 ; maquette docs/maquettes/ecrire-telephone.html) : le bouton « 🎤 Dicter »
// de la barre de l'éditeur commun (editeur.js) écrit ce que la personne dit, phrase par phrase, au bout du texte déjà écrit.
// Même composant que Mes notes : dicterParMorceaux (dictee.js) et le choix de langue parlée retenu sur l'appareil.
// Reconnaissance vocale du navigateur : rien n'est envoyé à Alfamous (sur iPhone, Safari passe par Apple).
import { dicterParMorceaux, dicteePossible } from './dictee.js';
import { lierLangueParlee } from './langues-choix.js';
import { ajouterDicte } from './dictee-outils.js';

// boite : le bloc .ed-simple créé par equiperSimple ; dire(texte) : message bref de la barre.
export function brancherDictee(champ, boite, dire) {
  const groupe = boite.querySelector('.ed-dictee');
  if (!groupe || !dicteePossible()) return;
  groupe.hidden = false;
  const bouton = groupe.querySelector('[data-ed="dicter"]');
  const libelle = bouton.querySelector('[data-libelle]');
  const choix = groupe.querySelector('.ed-langue');
  const etat = boite.querySelector('.ed-dictee-etat');
  const parle = lierLangueParlee(choix);
  let dictee = null; let message = ''; // dernier message d'erreur : il reste affiché une fois la dictée finie
  const arreter = () => { dictee?.arreter(); };
  const ecrire = (texte, apres) => { // met le texte dans le champ comme une insertion (↶ la retire, compteurs et brouillons suivent)
    champ.value = texte;
    champ.dispatchEvent(new Event('input', { bubbles: true }));
    if (apres) champ.setSelectionRange(texte.length, texte.length);
  };
  const fin = () => {
    dictee = null; bouton.classList.remove('ecoute'); bouton.setAttribute('aria-pressed', 'false'); libelle.textContent = 'Dicter';
    choix.disabled = false; etat.classList.remove('ecoute');
    etat.hidden = !message; etat.textContent = message; message = '';
  };
  const demarrer = () => {
    message = ''; etat.hidden = false; etat.classList.remove('ecoute'); etat.textContent = '';
    dictee = dicterParMorceaux(parle.lire, {
      final: (t) => {
        if (!champ.isConnected) { arreter(); return; }
        const r = ajouterDicte(champ.value, t, champ.maxLength);
        if (!r) { if (champ.maxLength > 0) dire('Texte trop long pour ce champ.'); return; }
        ecrire(r.texte, true);
        if (r.tronque) { dire('Texte trop long pour ce champ : dictée arrêtée.'); arreter(); }
      },
      provisoire: (t) => { etat.textContent = t ? `… ${t}` : '● Je vous écoute…'; etat.classList.toggle('ecoute', !t); },
      fin,
      erreur: (txt) => { if (txt) message = txt; },
    });
    if (!dictee) { etat.textContent = 'La dictée n\'existe pas dans cette langue.'; return; }
    bouton.classList.add('ecoute'); bouton.setAttribute('aria-pressed', 'true'); libelle.textContent = 'Arrêter';
    choix.disabled = true;
    etat.classList.add('ecoute'); etat.textContent = '● Je vous écoute…';
    // Quitter la page ou envoyer le formulaire coupe la dictée.
    window.addEventListener('hashchange', arreter, { once: true });
    champ.form?.addEventListener('submit', arreter, { once: true });
  };
  bouton.addEventListener('click', () => { if (dictee) arreter(); else demarrer(); });
}
