// Projets actifs et archivés (lot A, 29 déc. 2026) : 10 actifs au plus par membre ; les autres sont rangés dans « projetsArchives »,
// lus seulement à la demande, par pages de 20. Ce module ne fait que les fenêtres ; Firebase reste dans projets.js (api).
import { ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper } from './commentaires-format.js';
import { bdiArabe } from './arabe-isole.js';
import { ampouleTitre } from './aides-outils.js';
import { avis } from './avis.js';
import { LIMITES } from './projets-outils.js';
import { articleDe } from './projets-article-outils.js';
import { titreProjet } from './barre-projet-outils.js';

export const PHRASE_LIMITE = `Tu as déjà ${LIMITES.projets} projets actifs. Archive ou supprime un projet pour en commencer un autre.`;
const AIDE = '<p>Un projet archivé garde tout : recherches, versets, commentaires. Tu peux le lire, et le remettre en actif s\'il reste une place.</p>';
const nom = (p) => bdiArabe(echapper(titreProjet(p)));
const fenetre = () => document.getElementById('fenetre');

// Une ligne : le titre, puis ses deux boutons. « Supprimer » demande un second toucher : cela ne se défait pas.
const ligne = (api, { id, projet }, geste, motGeste) => `<li class="proj-rang" data-rang="${echapper(id)}"${articleDe(projet) ? ' data-article' : ''}><a class="proj-rang-nom" href="#/projet/${echapper(id)}">${nom(projet)}</a>
  <small class="discret">${echapper(api.phraseProjet(projet))}</small>
  <span class="proj-rang-actes"><button type="button" class="btn" data-geste="${geste}">${motGeste}</button><button type="button" class="btn" data-geste="supprimer">Supprimer</button></span></li>`;
function confirmer(bouton) {
  if (bouton.dataset.sur) return true;
  bouton.dataset.sur = '1'; bouton.textContent = bouton.closest('[data-article]') ? 'Confirmer (l’article reste)' : 'Confirmer la suppression'; bouton.classList.add('danger-plein');
  return false;
}

// Plus de place : la liste des actifs, « Archiver » et « Supprimer » sur place. Rend true dès qu'une place est libre, false si on ferme.
export function fenetreLimite(api) {
  return new Promise((fini) => {
    let decide = false;
    ouvrirFenetre(`<h2>10 projets actifs ${ampouleTitre('Projets actifs', AIDE)}</h2><p role="status">${PHRASE_LIMITE}</p>
      <ul class="proj-liste" data-limite></ul><p class="form-msg" role="alert" data-msg></p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button></div>`);
    const f = fenetre(); const zone = f.querySelector('[data-limite]'); const msg = f.querySelector('[data-msg]');
    const dessiner = async () => {
      zone.innerHTML = '<li class="aide" role="status">Je cherche tes projets…</li>';
      try {
        const { liste } = await api.listerProjets();
        if (liste.length < LIMITES.projets) { decide = true; fermerFenetre(); fini(true); return; }
        zone.innerHTML = liste.map((x) => ligne(api, x, 'archiver', 'Archiver')).join('');
      } catch { zone.innerHTML = '<li class="message erreur" role="alert">Je n\'ai pas pu lire tes projets. Vérifie ta connexion, puis réessaie.</li>'; }
    };
    zone.addEventListener('click', async (e) => {
      if (e.target.closest('a')) { fermerFenetre(); return; }
      const b = e.target.closest('[data-geste]'); if (!b) return;
      const id = b.closest('[data-rang]').dataset.rang;
      if (b.dataset.geste === 'supprimer' && !confirmer(b)) return;
      b.disabled = true; msg.textContent = '';
      if (await (b.dataset.geste === 'archiver' ? api.archiverProjet(id) : api.supprimerProjet(id))) dessiner(); else { b.disabled = false; msg.textContent = 'Rien n\'a changé. Vérifie ta connexion, puis réessaie.'; }
    });
    f.addEventListener('close', () => { if (!decide) fini(false); }, { once: true });
    dessiner();
  });
}

// « Projets archivés » : par pages de 20.
export function fenetreArchives(api) {
  ouvrirFenetre(`<h2>Projets archivés ${ampouleTitre('Projets archivés', AIDE)}</h2>
    <ul class="proj-liste" data-archives></ul><p class="aide" role="status" data-msg></p>
    <p><button type="button" class="btn" data-suite hidden>Afficher la suite</button></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Fermer</button></div>`);
  const f = fenetre(); const zone = f.querySelector('[data-archives]'); const msg = f.querySelector('[data-msg]'); const suite = f.querySelector('[data-suite]');
  let curseur = null;
  const charger = async () => {
    msg.textContent = 'Chargement…'; suite.hidden = true;
    try {
      const page = await api.listerArchives(curseur); curseur = page.curseur;
      zone.insertAdjacentHTML('beforeend', page.liste.map((x) => ligne(api, x, 'reactiver', 'Remettre en actif')).join(''));
      suite.hidden = !page.encore; msg.textContent = zone.children.length ? '' : 'Aucun projet archivé. Tu peux en archiver un depuis sa page.';
    } catch { msg.innerHTML = 'Je n\'ai pas pu lire tes projets archivés. <button type="button" class="lien-bouton" data-reessayer>Réessayer</button>'; }
  };
  f.querySelector('.proj-liste').addEventListener('click', async (e) => {
    if (e.target.closest('a')) { fermerFenetre(); return; }
    const b = e.target.closest('[data-geste]'); if (!b) return;
    const rang = b.closest('[data-rang]'); const id = rang.dataset.rang;
    if (b.dataset.geste === 'supprimer' && !confirmer(b)) return;
    b.disabled = true;
    const r = await (b.dataset.geste === 'reactiver' ? api.reactiverProjet(id) : api.supprimerArchive(id));
    if (r === true) { rang.remove(); if (b.dataset.geste === 'reactiver') avis('Projet remis en actif.'); if (!zone.children.length) msg.textContent = 'Aucun projet archivé.'; }
    else { b.disabled = false; msg.textContent = r === 'plein' ? PHRASE_LIMITE : 'Rien n\'a changé. Vérifie ta connexion, puis réessaie.'; }
  });
  msg.addEventListener('click', (e) => { if (e.target.closest('[data-reessayer]')) charger(); });
  suite.addEventListener('click', charger);
  charger();
}
