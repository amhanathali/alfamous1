// Carte des thèmes : une liste de versets avec l'arabe, la barre commune (choisir, copier, garder dans un projet : selection.js),
// un cadre qui défile, le compteur « affichés / total » et « Afficher la suite » (rien n'est chargé d'un coup).
import * as D from './donnees.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { caseChoisir, barreListe } from './selection.js';
import { refPoint } from './croiser-outils.js';

const PAS = 40;
const nb = (n) => n.toLocaleString('fr-CA');

// recherche : de quoi refaire la recherche dans un projet (objet) ; sans elle, « Ajouter à un projet » n'est pas proposé.
export function listeVersets(zone, refs, { origine, recherche = null, titre = 'Versets' }) {
  if (!refs.length) { zone.innerHTML = '<p class="aide">Aucun verset.</p>'; return; }
  zone.innerHTML = `${barreListe(refs, origine, recherche)}
    <p class="discret" data-liste-compte role="status"></p>
    <div class="croiser-cadre" tabindex="0" aria-label="${echapper(titre)}" data-liste-cadre></div>
    <p class="message erreur" data-liste-erreur role="alert" hidden></p>
    <p><button type="button" class="btn" data-liste-plus hidden>Afficher la suite</button></p>`;
  const cadre = zone.querySelector('[data-liste-cadre]'); const compte = zone.querySelector('[data-liste-compte]');
  const plus = zone.querySelector('[data-liste-plus]'); const erreur = zone.querySelector('[data-liste-erreur]');
  let n = 0; let occupe = false;
  async function suite() {
    if (occupe || n >= refs.length) return;
    occupe = true; plus.disabled = true; erreur.hidden = true;
    const lot = refs.slice(n, n + PAS);
    try {
      const textes = Object.fromEntries(await Promise.all([...new Set(lot.map((r) => r.split(':')[0]))].map(async (s) => [s, await D.texte(Number(s))])));
      cadre.insertAdjacentHTML('beforeend', lot.map((r) => {
        const [s, v] = r.split(':'); const x = textes[s].versets.find((y) => y.v === Number(v));
        return `<article class="croiser-v" data-ref="${r}"><div class="croiser-v-tete">${caseChoisir(r)} <a class="ref" href="#/q/${encodeURIComponent(r)}">${refPoint(r)}</a></div>
          <p class="ar croiser-ar" lang="ar">${echapper(x?.ar || '')}</p></article>`;
      }).join(''));
      n += lot.length;
    } catch (e) { erreur.textContent = `Je n’ai pas pu lire ces versets : ${messageErreur(e)} Touche « Afficher la suite » pour réessayer.`; erreur.hidden = false; }
    occupe = false; plus.disabled = false;
    compte.textContent = `${nb(n)} affichés / ${nb(refs.length)} au total`;
    plus.hidden = n >= refs.length;
  }
  plus.addEventListener('click', suite);
  suite();
}
