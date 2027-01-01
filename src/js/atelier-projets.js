// Page « Mes projets » (31 déc. 2026, maquette validée) : la liste compacte des projets, ses filtres par type, la recherche et
// « + Nouveau ». Calculs purs : atelier-projets-outils.js. Les projets eux-mêmes : projets.js.
import { session, ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { bdiArabe } from './arabe-isole.js';
import { ampouleTitre } from './aides-outils.js';
import { avis } from './avis.js';
import { listerProjets, creerProjet, entrerProjet, phraseProjet, nouveauProjetFenetre } from './projets.js';
import { choixTypeHtml, typeDe, AIDE_TYPES, LIBELLES_TYPE } from './projets-types.js';
import { verifierTitre } from './barre-projet-outils.js';
import { racinesDejaLues } from './recherche-refs.js';
import { filtresParType, projetsVus, adresseTitre, adressePage } from './atelier-projets-outils.js';

export const AIDE_PROJETS = '<p>Un <b>projet</b> réunit tes recherches sur une même question. Il est gardé pour toi seul.</p>'
  + '<p>Touche un titre : un projet <b>Mot</b> ou <b>Verset</b> s’ouvre dans « Interpréter » ; les autres ouvrent leur page. La recherche de départ du projet propose aussi la tâche de ton IA. La flèche ↗ ouvre toujours la page du projet, pour revoir ses recherches et écarter des versets.</p>'
  + '<p>Tu as 10 projets actifs au plus. Les projets archivés sont dans la barre du bas, sous le projet en cours. <a href="#/idees">Voir des idées de projets</a></p>';

const memo = { liste: null, erreur: '', horsLigne: false, filtre: 'tous', recherche: '' };

const lignesHtml = () => {
  const vus = projetsVus(memo.liste, memo.filtre, memo.recherche, racinesDejaLues());
  if (!memo.liste.length) return '<li class="atp-vide">Tu n’as pas encore de projet : touche « + Nouveau », ou <a href="#/idees">pars d’une idée</a>.</li>';
  if (!vus.length) return '<li class="atp-vide">Aucun projet ici. Change de filtre, ou touche « + Nouveau ».</li>';
  return vus.map(({ id, projet }) => `<li class="atp-ligne">
    <a class="atp-corps" href="${echapper(adresseTitre(id, typeDe(projet, racinesDejaLues())))}"><b dir="auto">${bdiArabe(echapper(projet.titre || 'Sans titre'))}</b><small>${echapper(phraseProjet(projet))}</small></a>
    <a class="btn atp-page" href="${echapper(adressePage(id))}" aria-label="Ouvrir la page du projet" title="Ouvrir la page du projet">↗</a></li>`).join('');
};

export const listeHtml = () => {
  if (memo.erreur && !memo.liste) return `<p class="message erreur" role="alert">${echapper(memo.erreur)} <button type="button" class="lien-bouton" data-atp-reessayer>Réessayer</button></p>`;
  if (!memo.liste) return '<p class="aide" role="status">Chargement…</p>';
  return `<div class="filtres atp-filtres" role="group" aria-label="Type de projet">${filtresParType(memo.liste, racinesDejaLues()).map(([k, n, c]) => `<button type="button" class="${memo.filtre === k ? 'actif' : ''}" aria-pressed="${memo.filtre === k}" data-atp-filtre="${k}">${n} ${c}</button>`).join('')}</div>
    <div class="atp-barre"><input type="search" data-atp-recherche data-aide="non" aria-label="Chercher un projet" placeholder="Chercher un projet" value="${echapper(memo.recherche)}"><button type="button" class="btn principal" data-atp-nouveau>+ Nouveau</button></div>
    ${memo.horsLigne ? '<p class="aide">Pas de connexion : voici les projets gardés sur cet appareil.</p>' : ''}
    <ul class="atp-liste">${lignesHtml()}</ul>`;
};

// « + Nouveau » : un titre et un type (celui du filtre est proposé). La recherche de départ reste offerte.
function fenetreNouveau(apres) {
  ouvrirFenetre(`<h2>Nouveau projet</h2>
    <form data-atp-form><label>Titre<input name="titre" maxlength="120" autocomplete="off" dir="auto" data-aide="non"></label>
      <div class="proj-types-bloc">${choixTypeHtml(LIBELLES_TYPE[memo.filtre] ? memo.filtre : 'exploration', { article: session.niveau >= 1 })}${ampouleTitre('Types de projet', AIDE_TYPES)}</div>
      <p class="form-msg" role="alert" data-atp-msg></p>
      <p><button type="button" class="lien-bouton" data-atp-depart>Partir d’une recherche récente</button></p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="submit" class="btn principal">Créer</button></div></form>`);
  const form = document.getElementById('fenetre').querySelector('[data-atp-form]');
  form.querySelector('[data-atp-depart]').addEventListener('click', () => { fermerFenetre(); nouveauProjetFenetre(async () => { await apres(); }); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = verifierTitre(form.titre.value); const msg = form.querySelector('[data-atp-msg]');
    if (r.erreur) { msg.textContent = r.erreur; form.titre.focus(); return; }
    const bouton = form.querySelector('[type="submit"]'); bouton.disabled = true; msg.textContent = '';
    try {
      const id = await creerProjet({ titre: r.titre, type: form.querySelector('[name=type]:checked')?.value });
      if (!id) { bouton.disabled = false; return; } // la limite est déjà dite
      fermerFenetre(); memo.filtre = 'tous'; memo.recherche = ''; await entrerProjet(id, { muet: true }); avis(`Projet « ${r.titre} » créé : tu travailles dedans.`); await apres();
    } catch (err) { bouton.disabled = false; msg.textContent = `Je n’ai pas pu créer le projet : ${messageErreur(err)}`; }
  });
  form.titre.focus();
}

let compte = null;
const zone = () => document.querySelector('[data-atp-zone]');
// Une relecture pendant qu'on cherche ne fait pas perdre le curseur.
const dessiner = () => {
  const z = zone(); if (!z) return;
  const saisie = z.contains(document.activeElement) && document.activeElement.matches('[data-atp-recherche]');
  z.innerHTML = listeHtml();
  if (saisie) { const c = z.querySelector('[data-atp-recherche]'); c?.focus(); c?.setSelectionRange(c.value.length, c.value.length); }
};
// Relue à chaque ouverture et à chaque changement de projet (création, archive, suppression).
export async function chargerProjets() {
  const uid = session.utilisateur?.uid || null;
  if (uid !== compte) { compte = uid; Object.assign(memo, { liste: null, filtre: 'tous', recherche: '' }); }
  memo.erreur = '';
  try { const r = await listerProjets(); memo.liste = r.liste; memo.horsLigne = r.horsLigne; } catch (e) { memo.erreur = `Je n’ai pas pu lire tes projets : ${messageErreur(e)}`; }
  dessiner();
}

let lie = null;
let ecoute = false;
export function brancherProjetsPage(contenu) {
  if (lie === contenu) return;
  lie = contenu;
  contenu.addEventListener('click', (e) => {
    const b = e.target.closest('[data-atp-filtre], [data-atp-nouveau], [data-atp-reessayer]'); if (!b) return;
    if ('atpFiltre' in b.dataset) { memo.filtre = b.dataset.atpFiltre; dessiner(); zone()?.querySelector(`[data-atp-filtre="${memo.filtre}"]`)?.focus(); }
    else if ('atpNouveau' in b.dataset) fenetreNouveau(chargerProjets);
    else { memo.liste = null; memo.erreur = ''; dessiner(); chargerProjets(); }
  });
  contenu.addEventListener('input', (e) => {
    if (!e.target.matches?.('[data-atp-recherche]')) return;
    memo.recherche = e.target.value;
    const ul = contenu.querySelector('.atp-liste'); if (ul) ul.innerHTML = lignesHtml();
  });
  // projet-change suit aussi la lecture de la liste : on ne relit que si les projets affichés ont changé.
  if (ecoute) return;
  ecoute = true;
  let attente = null;
  document.addEventListener('projet-change', () => { if (!zone()) return; clearTimeout(attente); attente = setTimeout(chargerProjets, 300); });
}
