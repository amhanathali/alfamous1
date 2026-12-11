// Bouton « Partager » (11 déc. 2026) : articles, témoignages, fils du forum, fiches de la Biblio, entrées du lexique,
// versets, la page ouverte (pied de page) et l'application elle-même (À propos). Seulement pour ce qui est public.
// Sur téléphone (et partout où le navigateur l'offre) : la feuille de partage de l'appareil (navigator.share).
// Sinon : une fenêtre avec le lien à copier et les services courants (WhatsApp, Facebook, X, Telegram, courriel).
import { ouvrirFenetre } from './compte.js';
import { adresseComplete, liensPartage, PARTAGE_APP } from './partage-outils.js';
import { avis } from './avis.js';

const echapper = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ICONE = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/></svg>';

// cible : chemin public (« /articles/slug/ ») ou adresse interne (« #/temoignage/id ») ; vide = l'application.
// classe : « btn » (bouton à texte) ou « lien-bouton » ; compact : icône seule (le nom reste dans title et aria-label).
export function boutonPartager({ titre = '', texte = '', cible = '', libelle = 'Partager', compact = false, classe = 'btn' } = {}) {
  return `<button type="button" class="${classe} btn-partager${compact ? ' compact' : ''}" data-partager="${echapper(cible)}" data-partager-titre="${echapper(titre)}" data-partager-texte="${echapper(texte)}" title="${echapper(libelle)}"${compact ? ` aria-label="${echapper(libelle)}"` : ''}>${ICONE}${compact ? '' : `<span>${echapper(libelle)}</span>`}</button>`;
}

export const boutonPartagerApp = (opts = {}) => boutonPartager({ ...PARTAGE_APP, libelle: 'Partager Alfamous', ...opts });

// « @page » (pied de page) : la page ouverte, avec le titre de l'onglet ; l'accueil (#/) : l'application.
async function partager(b) {
  const page = b.dataset.partager === '@page';
  const accueil = page && /^(#\/?)?$/.test(location.hash);
  const cible = page ? (accueil ? '' : location.hash) : b.dataset.partager;
  const url = adresseComplete(location.origin, cible);
  const titre = page && !accueil ? document.title : (b.dataset.partagerTitre || PARTAGE_APP.titre);
  const texte = page ? (accueil ? PARTAGE_APP.texte : '') : (b.dataset.partagerTexte || '');
  if (navigator.share) {
    try { await navigator.share({ title: titre, text: texte, url }); return; } catch (e) {
      if (e?.name === 'AbortError') return; // l'utilisateur a refermé la feuille de partage
    }
  }
  fenetrePartage({ titre, url });
}

function fenetrePartage({ titre, url }) {
  ouvrirFenetre(`<h2>Partager</h2>
    <p class="aide">${echapper(titre)}</p>
    <div class="partage-lien"><input type="text" readonly value="${echapper(url)}" aria-label="Lien à partager"><button type="button" class="btn principal" data-partage-copier>Copier le lien</button></div>
    <div class="partage-services">${liensPartage({ titre, url }).map((l) => `<a class="btn" href="${echapper(l.href)}" target="_blank" rel="noopener noreferrer" data-service="${l.id}">${l.nom}</a>`).join('')}</div>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Fermer</button></div>`);
  const f = document.querySelector('#fenetre');
  const champ = f.querySelector('.partage-lien input');
  champ.addEventListener('focus', () => champ.select());
  f.querySelector('[data-partage-copier]').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(url); avis('Lien copié.'); } catch { champ.focus(); champ.select(); avis('Copie refusée par le navigateur : le lien est sélectionné, fais Ctrl+C.'); }
  });
}

let pret = false;
export function initPartage() {
  if (pret) return;
  pret = true;
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-partager]');
    if (!b) return;
    e.preventDefault();
    partager(b).catch((err) => console.error('Partage :', err));
  });
}
