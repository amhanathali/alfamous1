// Tafsir › Mes données › Mes traductions (11 déc. 2026, demande de l'auteur) : trois traductions de tanzil.net au plus,
// celles du groupe Tanzil du menu de l'en-tête. Choix gardé dans le navigateur, comme celui de ce menu ; ouvert aux visiteurs.
// Les fichiers proposés sont déployés avec le site (donnees/traductions) : le navigateur n'interroge jamais tanzil.net.
import { echapper } from './commentaires-format.js';
import { TRADUCTIONS_MAX, choixTanzil } from './interpretations-outils.js';

const CLE = 'alfamous1.traductionsTanzil';
let dispo = [];
let parDefaut = [];
let choisies = []; // sans stockage (navigation privée), le choix vaut au moins jusqu'à la fermeture

const lire = () => { try { return JSON.parse(localStorage.getItem(CLE)); } catch { return null; } };
const enregistrer = () => { try { localStorage.setItem(CLE, JSON.stringify(choisies)); } catch { /* navigation privée */ } };

// Appelé au démarrage (app.js) ; active = traduction déjà choisie dans l'en-tête, gardée au premier passage.
export function reglerTraductions(liste, defaut, active) {
  dispo = liste; parDefaut = defaut ?? [];
  choisies = choixTanzil(lire(), dispo.map((t) => t.id), parDefaut, active);
  if (active && choisies.includes(active) && !lire()) enregistrer();
}
export const mesTraductions = () => choisies.map((id) => dispo.find((t) => t.id === id)).filter(Boolean);

export const AIDE_TRADUCTIONS = `Choisis ${TRADUCTIONS_MAX} interprétations Tanzil au plus : elles apparaissent sous chaque verset, en gris, pour comparer avec
  les interprétations des membres, et on peut y chercher : le champ de recherche les parcourt quand rien ne se trouve dans le Coran. On peut aussi les lire une à une dans la page Les interprétations (menu « Auteur »). Elles viennent de <a href="https://tanzil.net/trans/" target="_blank" rel="noopener">tanzil.net</a>,
  pour un usage non commercial, et ne sont pas vérifiées. Ce choix vaut sur cet appareil. Pour une autre interprétation de Tanzil,
  demande-la à l'auteur (?&nbsp;›&nbsp;Contact).`;

export function corpsTraductions() {
  if (!dispo.length) return '<p class="aide">Aucune interprétation Tanzil disponible pour l\'instant.</p>';
  const plein = choisies.length >= TRADUCTIONS_MAX;
  return `<p class="aide" role="status"><b>${choisies.length} sur ${TRADUCTIONS_MAX}</b>${plein ? ' : décoches-en une pour en choisir une autre.' : ''}</p>
    <div class="trad-choix">${dispo.map((t) => {
    const coche = choisies.includes(t.id);
    return `<label><input type="checkbox" data-trad-choix="${echapper(t.id)}"${coche ? ' checked' : plein ? ' disabled' : ''}>
      <span><bdi>${echapper(t.nom)}</bdi> <small>${echapper(t.nomLangue ?? t.langue)}</small></span></label>`;
  }).join('')}</div>
    <p class="aide">Source : <a href="https://tanzil.net/trans/" target="_blank" rel="noopener">tanzil.net/trans</a> · <a href="#/biblio/traductions-tanzil">fiche dans Biblio</a></p>`;
}

document.addEventListener('change', (e) => {
  const c = e.target.closest?.('[data-trad-choix]');
  if (!c) return;
  const id = c.dataset.tradChoix;
  choisies = c.checked ? [...choisies, id].slice(0, TRADUCTIONS_MAX) : choisies.filter((x) => x !== id);
  enregistrer();
  const zone = c.closest('[data-traductions]');
  zone.innerHTML = corpsTraductions();
  zone.querySelector(`[data-trad-choix="${CSS.escape(id)}"]`)?.focus();
  document.dispatchEvent(new Event('traductions-choisies'));
});
