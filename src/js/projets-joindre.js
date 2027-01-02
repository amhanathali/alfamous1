// « + Ajouter à mon projet » depuis une note, un article, une ressource ou une entrée du lexique (maquette
// docs/maquettes/ajouter-au-projet.html, choix validés le 1er janv. 2027). La page pose htmlJoindre(…) ; initJoindre dessine
// le bouton ou « ✓ Dans « nom » · Retirer » et le tient à jour. Le rattachement est celui de « Joindre un élément » (un lien,
// jamais une copie) ; les calculs sont dans projets-elements-outils.js.
import { session, surChangement, ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { bdiArabe } from './arabe-isole.js';
import { avis } from './avis.js';
import { projetCourant, entrerProjet, modifierProjet, listerProjets, projetsDeCetAppareil } from './projets.js';
import { monterNouveauProjet } from './projet-nouveau.js';
import { ELEMENTS_MAX, cleElement, joindreElement, retirerElement, cocherElement } from './projets-elements-outils.js';

const membre = () => !!session.utilisateur && session.niveau >= 1;
const nomDe = (p) => p?.titre || 'Sans titre';

export const htmlJoindre = (g, r, n, prive = false) =>
  `<span class="joindre" data-joindre="${g}" data-r="${echapper(r)}" data-n="${echapper(n || '')}"${prive ? ' data-prive' : ''}></span>`;

// Ce qui est désigné par l'emplacement ; une note en cours d'écriture prend le titre tapé.
function elementDe(zone) {
  const tape = zone.closest('form')?.querySelector('[name="titre"]')?.value.trim();
  return { g: zone.dataset.joindre, r: zone.dataset.r, n: tape || zone.dataset.n || 'Sans titre', prive: 'prive' in zone.dataset };
}

function dessiner() {
  document.querySelectorAll('[data-joindre]').forEach((zone) => {
    const c = projetCourant();
    const joint = c?.projet.elements?.[cleElement(zone.dataset.joindre, zone.dataset.r)]?.e;
    const html = !membre() ? ''
      : joint ? `<span class="sel-projet-ok">✓ Dans « ${bdiArabe(echapper(nomDe(c.projet)))} »</span> <button type="button" class="lien-bouton" data-joindre-retirer>Retirer</button>`
        : '<button type="button" class="btn" data-joindre-ajouter>+ Ajouter à mon projet</button>';
    if (zone.dataset.dernier !== html) { zone.dataset.dernier = html; zone.innerHTML = html; } // réécrire seulement si ça change : l'observateur
  });
}

async function retirer(id, x) {
  await modifierProjet(id, (p) => retirerElement(p, cleElement(x.g, x.r)));
}

async function ajouter(id, x) {
  if (projetCourant()?.id !== id && !(await entrerProjet(id, { muet: true }))) { avis('Je ne retrouve pas ce projet.'); return; }
  const c = projetCourant(); const r = joindreElement(c.projet, x);
  if (r.plein) { avis(`${ELEMENTS_MAX} éléments au plus par projet : retires-en un sur la page du projet.`); return; }
  await modifierProjet(id, () => r.projet);
  annoncer(id, x, nomDe(c.projet));
}

// L'avis d'un ajout, avec « Annuler » (et, pour une note privée, « Mettre dans le dossier »).
function annoncer(id, x, nom) {
  const horsDossier = x.g === 'note' && x.prive;
  const actions = [{ texte: 'Annuler', fn: () => { retirer(id, x); } }];
  if (horsDossier) actions.unshift({ texte: 'Mettre dans le dossier', fn: () => {
    modifierProjet(id, (p) => cocherElement(p, cleElement(x.g, x.r), true)).then(() => avis('La note est dans le dossier de ton IA.'));
  } });
  avis(`Ajouté à « ${nom} ».${horsDossier ? ' Note privée : hors du dossier de ton IA.' : ''}`, { duree: 12000, action: actions });
}

// Une note ou une ressource créée depuis « Aller vers » (?joindre=<projet>, 2 janv. 2027) rejoint ce projet à son
// enregistrement. Le projet en cours, s'il a changé entre-temps, ne bouge pas.
export async function joindreCreation(id, x) {
  let nom = ''; let plein = false;
  try {
    const ok = await modifierProjet(id, (p) => {
      const r = joindreElement(p, x); nom = nomDe(p); plein = !!r.plein;
      return plein ? p : r.projet;
    });
    if (!ok) avis('Je n’ai pas retrouvé le projet : l’élément n’y est pas. Ajoute-le depuis sa page.', { duree: 12000 });
    else if (plein) avis(`${ELEMENTS_MAX} éléments au plus par projet : retires-en un sur la page du projet.`);
    else annoncer(id, x, nom);
  } catch (e) { avis(messageErreur(e)); }
}

// Sans projet en cours : choisir un projet, ou en créer un avec le formulaire commun (projet-nouveau.js).
function choisirProjet(x) {
  ouvrirFenetre(`<h2>Ajouter à quel projet ?</h2><div data-joindre-projets><p class="aide" role="status">Je cherche tes projets…</p></div>
    <div data-joindre-nouveau></div>
    <div class="fenetre-bas" data-joindre-bas><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn principal" data-joindre-creer>+ Nouveau projet</button></div>`);
  const f = document.getElementById('fenetre');
  const zone = f.querySelector('[data-joindre-projets]');
  const suite = (id) => ajouter(id, x).catch((e) => avis(messageErreur(e)));
  const montrer = (liste) => {
    zone.innerHTML = liste.length
      ? `<ul class="proj-joindre">${liste.map(({ id, projet }) => `<li><button type="button" class="btn" data-joindre-vers="${echapper(id)}">${bdiArabe(echapper(nomDe(projet)))}</button></li>`).join('')}</ul>`
      : '<p class="aide">Tu n’as pas encore de projet.</p>';
  };
  zone.addEventListener('click', (e) => {
    const b = e.target.closest('[data-joindre-vers]'); if (!b) return;
    fermerFenetre(); suite(b.dataset.joindreVers);
  });
  f.querySelector('[data-joindre-creer]').addEventListener('click', () => {
    f.querySelector('[data-joindre-bas]').remove(); zone.remove();
    monterNouveauProjet(f.querySelector('[data-joindre-nouveau]'), {
      sortie: 'data-fermer', classeBas: 'fenetre-bas', quitter: fermerFenetre,
      cree: (id) => { fermerFenetre(); suite(id); }, apresDepart: suite,
    });
  });
  listerProjets().then(({ liste }) => { if (zone.isConnected) montrer(liste); }, () => { if (zone.isConnected) montrer(projetsDeCetAppareil()); });
}

export function initJoindre(contenu) {
  document.addEventListener('click', (e) => {
    const zone = e.target.closest('[data-joindre]'); if (!zone) return;
    if (e.target.closest('[data-joindre-ajouter]')) {
      const c = projetCourant(); const x = elementDe(zone);
      if (c) ajouter(c.id, x).catch((err) => avis(messageErreur(err))); else choisirProjet(x);
    } else if (e.target.closest('[data-joindre-retirer]')) {
      const c = projetCourant(); if (!c) return;
      retirer(c.id, elementDe(zone)).then(() => avis(`Retiré de « ${nomDe(c.projet)} ».`)).catch((err) => avis(messageErreur(err)));
    }
  });
  document.addEventListener('projet-change', dessiner);
  surChangement(dessiner);
  new MutationObserver(dessiner).observe(contenu, { childList: true, subtree: true });
}
