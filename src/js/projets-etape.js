// Lot C « vues et parcours » : le bouton de l'étape suivante, les confirmations d'archivage et de suppression,
// et le rattachement après coup d'une interprétation déjà publiée à un projet Mot ou Verset.
import { firebase, lireDelai } from './firebase.js';
import { session, ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { bdiArabe } from './arabe-isole.js';
import { avis } from './avis.js';
import { ampouleTitre } from './aides-outils.js';
import { chiffres } from './projets-outils.js';
import { devientResultat } from './projets-resultat-outils.js';
import { projetCourant, lierResultat, archiverProjet, supprimerProjet } from './projets.js';
import { articleDe } from './projets-article-outils.js';
import { ARTICLE_GARDE } from './projets-article.js';
import { racinesDejaLues } from './recherche-refs.js';

const BOUTONS = {
  recherche: '[data-etape-recherche]', interpreter: '[data-proj-interpreter]', dossier: '[data-proj-dossier]',
  voir: '[data-proj-resultat] [data-resultat] a.btn', article: '[data-proj-article-carte] a.btn', livre: '[data-proj-livre]', deposer: '[data-proj-deposer]',
};
// Rejouable : les cartes « Résultat » et « Article » se remplissent après le premier dessin.
export function mettreEnAvant(contenu, etape) { contenu.querySelector(BOUTONS[etape])?.classList.add('principal'); }

const nom = (p) => bdiArabe(echapper(p.titre || 'Sans titre'));
const nombre = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;

export function demanderArchive(id, p) {
  ouvrirFenetre(`<h2>Archiver ce projet ?</h2><p>« ${nom(p)} » : rien n'est perdu, tu le retrouves dans « Projets archivés ».</p>
    <p class="form-msg" role="status"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn principal" data-archiver>Archiver</button></div>`);
  const f = document.getElementById('fenetre'); const b = f.querySelector('[data-archiver]');
  b.addEventListener('click', async () => {
    b.disabled = true; f.querySelector('.form-msg').textContent = 'Archivage…';
    if (await archiverProjet(id)) fermerFenetre();
    else { b.disabled = false; f.querySelector('.form-msg').textContent = 'Le projet n\'est pas archivé. Vérifie ta connexion, puis réessaie.'; }
  });
}

// Supprimer le projet : confirmation, puis « Mes projets ». Ce qui se perd est dit ; les articles et les versets du Coran ne sont pas touchés.
export function demanderSuppression(id, p) {
  const c = chiffres(p);
  ouvrirFenetre(`<h2>Supprimer ce projet ?</h2>
    <p>« ${nom(p)} » sera supprimé de tous tes appareils : ${nombre(c.recherches, 'recherche', 'recherches')}, ${nombre(c.gardes, 'verset gardé', 'versets gardés')}${c.ecartes ? ` et ${nombre(c.ecartes, 'verset écarté', 'versets écartés')}` : ''}. Cela ne se défait pas.</p>
    ${articleDe(p) ? `<p><b>${ARTICLE_GARDE}</b></p>` : p.resultat ? '<p><b>Son résultat n’est pas supprimé.</b></p>' : ''}
    <p class="form-msg" role="status"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn principal danger-plein" data-suppression>Supprimer le projet</button></div>`);
  const f = document.getElementById('fenetre'); const b = f.querySelector('[data-suppression]');
  b.addEventListener('click', async () => {
    b.disabled = true; f.querySelector('.form-msg').textContent = 'Suppression…';
    if (await supprimerProjet(id)) { fermerFenetre(); avis(`Projet « ${p.titre || 'Sans titre'} » supprimé.`); location.hash = '#/atelier?projets'; }
    else { b.disabled = false; f.querySelector('.form-msg').textContent = 'Le projet n\'est pas supprimé.'; }
  });
}

// ---------- Rattacher une interprétation déjà publiée ----------
const AIDE_RATTACHER = '<p>Tu as publié une interprétation sans être dans ce projet ? Choisis-la : elle devient son résultat. Seules celles du même mot (projet Mot) ou du même verset (projet Verset) sont montrées.</p>';
const date = (t) => t?.toDate?.().toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' }) || '';

// Les publications du membre qui pourraient être le résultat de ce projet (même règle qu'à la publication).
async function publications(type, projet) {
  const { db, F } = await firebase();
  const mien = F.where('auteurUid', '==', session.utilisateur.uid);
  const q = type === 'verset' ? F.query(F.collection(db, 'interpretations'), mien, F.limit(200))
    : F.query(F.collection(db, 'commentaires'), F.where('type', '==', 'lexique'), mien, F.limit(200));
  const genre = type === 'verset' ? 'interpretation' : 'lexique';
  const { resultat, ...libre } = projet; // l'ancien résultat, s'il reste noté, a disparu : la page ne propose ce geste que dans ce cas
  return (await lireDelai(F.getDocs(q), 8000)).docs.map((d) => ({ id: d.id, genre, ...d.data() }))
    .filter((x) => devientResultat(libre, x, racinesDejaLues()))
    .sort((a, b) => (b.creeLe?.toMillis?.() || 0) - (a.creeLe?.toMillis?.() || 0));
}

export function fenetreRattacher(type) {
  const cour = projetCourant(); if (!cour) return;
  ouvrirFenetre(`<h2>Rattacher une interprétation ${ampouleTitre('Rattacher', AIDE_RATTACHER)}</h2>
    <div data-rattacher aria-live="polite"></div>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button></div>`);
  const zone = document.querySelector('#fenetre [data-rattacher]'); let trouvees = [];
  const charger = async () => {
    zone.innerHTML = '<p class="aide" role="status">Je cherche tes interprétations…</p>';
    try { trouvees = await publications(type, cour.projet); } catch (e) {
      zone.innerHTML = `<p class="message erreur" role="alert">Je n’ai pas pu les lire : ${echapper(messageErreur(e))} <button type="button" class="lien-bouton" data-rattacher-reessayer>Réessayer</button></p>`; return;
    }
    zone.innerHTML = trouvees.length
      ? `<ul class="proj-liste">${trouvees.map((x, i) => `<li><button type="button" class="btn" data-rattacher-choix="${i}">${bdiArabe(echapper(type === 'verset' ? x.cle.replace(':', '.') : x.cle))}</button> <small class="discret">${echapper(date(x.creeLe))}</small></li>`).join('')}</ul>`
      : `<p class="aide">Aucune interprétation publiée pour ${type === 'verset' ? 'le verset' : 'le mot'} de ce projet. Publie-en une depuis « Interpréter » : elle s’y rattachera seule.</p>`;
  };
  zone.addEventListener('click', (e) => {
    if (e.target.closest('[data-rattacher-reessayer]')) { charger(); return; }
    const b = e.target.closest('[data-rattacher-choix]'); if (!b) return;
    if (projetCourant()?.id !== cour.id) { fermerFenetre(); avis('Tu as changé de projet : rien n\'a été rattaché.'); return; }
    const x = trouvees[Number(b.dataset.rattacherChoix)];
    fermerFenetre(); lierResultat({ genre: x.genre, id: x.id }, type); avis('Rattachée : c\'est le résultat de ce projet.');
  });
  charger();
}
