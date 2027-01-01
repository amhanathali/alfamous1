// Page « Idées de projets » (#/idees, ouverte à tous ; maquette docs/maquettes/idees-projets.html, validée le 31 déc. 2026).
// Une idée = une ligne ; elle s'ouvre dans une fenêtre (idees-fenetres.js). Calculs : idees-outils.js.
import { carteCompacte } from './carte-verset.js';
import { session } from './compte.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { bdiArabe } from './arabe-isole.js';
import { ampouleTitre } from './aides-outils.js';
import * as D from './donnees.js';
import { lireIdees, lireComptes } from './idees-donnees.js';
import { lireIdeesMembres } from './idees-membres-donnees.js';
import { rubriqueMembres, complementMembre, gesteMembre, formulaireMembre } from './idees-membres.js';
import { ideesDe, correspond, indications, REF_DANS_TEXTE, versetsDe } from './idees-outils.js';
import { fenetreIdee, fenetreFormulaire, fenetreVerset, fenetreInstaller } from './idees-fenetres.js';

// Ce que la page garde quand on la quitte et qu'on revient : rubriques ouvertes, recherche, filtres, place dans les listes.
const vue = { ouvertes: new Set(), cherche: '', filtres: {}, listes: {} };
let etat = null; // { fiche, horsLigne, comptes, miennes: Map idée → projet, longueurs, textes, membres: null | { liste } | { erreur } }
let page = null;

export async function routeIdees(contenu) {
  page = contenu;
  document.title = 'Idées de projets — Alfamous';
  brancher(contenu);
  contenu.innerHTML = `${titre()}<p class="message" role="status">Chargement des idées…</p>`;
  try {
    const [lu, sourates] = await Promise.all([lireIdees(), D.sourates()]);
    etat = { ...lu, comptes: {}, miennes: new Map(), membres: null, longueurs: Object.fromEntries(sourates.map((s) => [s.n, s.versets])), textes: new Map() };
    if (etat.fiche) await chargerVersets(refsOuverture(etat.fiche));
  } catch (e) {
    contenu.innerHTML = `${titre()}<p class="message erreur" role="alert">Je n’ai pas pu lire les idées : ${echapper(messageErreur(e))}</p><p><button type="button" class="btn principal" data-idees="reessayer">Réessayer</button></p>`;
    return true;
  }
  if (!contenu.isConnected) return true;
  dessiner();
  completer();
  lireMembres();
  return true;
}

// Les idées des membres : une lecture par visite, et après un geste qui les change.
async function lireMembres(ouvrir = false) {
  if (!etat) return;
  let lu;
  try { lu = { liste: await lireIdeesMembres() }; } catch (e) { lu = { erreur: messageErreur(e) }; }
  if (!etat) return;
  etat.membres = lu;
  if (ouvrir) vue.ouvertes.add('membres');
  dessinerRubriques();
}

// Les nombres et mes projets arrivent après : la page se lit sans les attendre.
async function completer() {
  const [comptes, miennes] = await Promise.all([lireComptes(), mesProjets()]);
  if (!etat) return;
  etat.comptes = comptes; etat.miennes = miennes;
  dessinerRubriques();
}
async function mesProjets() {
  if (!session.niveau) return new Map();
  try {
    const { listerProjets } = await import('./projets.js');
    return new Map((await listerProjets()).liste.filter((x) => x.projet.idee).map((x) => [x.projet.idee, x.id]));
  } catch { return new Map(); }
}

const refsOuverture = (f) => f.ouverture.map((o) => o.ref).filter(Boolean);
// Le texte arabe vient des données, sourate par sourate, à la demande.
export async function chargerVersets(refs) {
  const versets = refs.flatMap((r) => versetsDe(r, etat.longueurs));
  const manquantes = [...new Set(versets.map((v) => Number(v.split(':')[0])))].filter((s) => !etat.textes.has(s));
  await Promise.all(manquantes.map(async (s) => etat.textes.set(s, new Map((await D.texte(s)).versets.map((v) => [v.v, v])))));
  return versets.map((v) => { const [s, n] = v.split(':').map(Number); return { s, v: n, ar: etat.textes.get(s).get(n)?.ar }; });
}

// Texte de la fiche : échappé, **gras**, arabe isolé, références touchables.
export function riche(t) {
  const h = echapper(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(REF_DANS_TEXTE, (r) => (versetsDe(r, etat.longueurs).length ? `<button type="button" class="idees-ref" data-ref="${r}">${r}</button>` : r));
  return bdiArabe(h);
}

const titre = () => `<div class="titre"><h1>Idées de projets</h1>${ampouleTitre('Idées de projets', `<p>${bdiArabe(echapper(etat?.fiche?.intro || 'Des pistes pour commencer une recherche.'))}</p>`)}</div>`;

const boutonMienne = () => (session.niveau >= 1 ? '<button type="button" class="btn principal" data-idees="ajouter-mienne">Ajouter une idée</button>' : '');

function dessiner() {
  const f = etat.fiche; const auteur = session.niveau >= 3;
  if (!f) {
    page.innerHTML = `<section class="idees">${titre()}<p class="message">Aucune idée dans le fichier pour le moment.</p><p class="idees-auteur">${boutonMienne()} ${auteur ? '<button type="button" class="btn" data-idees="installer">Installer les idées</button>' : '<a class="btn" href="#/atelier">Ouvrir l’Atelier d’interprétation</a>'}</p>
      <div data-idees-rubriques></div></section>`;
    dessinerRubriques();
    return;
  }
  page.innerHTML = `<section class="idees">${titre()}
    ${etat.horsLigne ? '<div class="idees-bandeau" role="status"><span>Hors connexion : tu lis la copie gardée sur cet appareil.</span><button type="button" class="btn" data-idees="reessayer">Réessayer</button></div>' : ''}
    ${session.niveau >= 1 ? `<p class="idees-auteur">${boutonMienne()}${auteur ? ' <button type="button" class="btn" data-idees="ajouter">Ajouter au fichier</button> <button type="button" class="lien-bouton" data-idees="installer">Remplacer tout par un fichier</button>' : ''}</p>` : ''}
    <details class="idees-rubrique" data-rub="pourquoi"${vue.ouvertes.has('pourquoi') ? ' open' : ''}><summary><span>Pourquoi c’est possible</span></summary>
      <p>${riche(f.chapeau)}</p><div class="idees-ouverture">${f.ouverture.map(blocOuverture).join('')}</div></details>
    <div class="idees-cherche"><input type="search" name="idees-q" data-aide="non" aria-label="Filtrer les idées" placeholder="Filtrer les idées : mot, racine, verset" dir="auto" value="${echapper(vue.cherche)}"></div>
    <div data-idees-rubriques></div>
    <details class="idees-rubrique" data-rub="comment"${vue.ouvertes.has('comment') ? ' open' : ''}><summary><span>Comment t’y prendre</span></summary><ol>${f.comment.map((c) => `<li>${riche(c)}</li>`).join('')}</ol></details>
  </section>`;
  dessinerRubriques();
}

function blocOuverture(o) {
  if (!o.ref) return `<p class="idees-suite">${riche(o.suite || '')}</p>`;
  const [s, n] = o.ref.split('.').map(Number);
  return `<div class="idees-verset"><h3>${riche(o.titre || '')}</h3>${carteCompacte(s, n, etat.textes.get(s)?.get(n), { choisir: false })}<p>${riche(o.fr || '')}</p></div>`;
}

const ligne = (i) => {
  const ind = indications(etat.miennes.has(i.id), etat.comptes[i.id]);
  return `<button type="button" class="idees-ligne" data-idee="${i.id}"><span>${bdiArabe(echapper(i.titre))}${ind.length ? `<small>${ind.join(' · ')}</small>` : ''}</span>${i.douteux ? '<em class="idees-badge">à examiner</em>' : ''}</button>`;
};

function htmlRubriques() {
  const f = etat.fiche;
  const membres = rubriqueMembres(outils(), { cherche: vue.cherche, ouverte: vue.ouvertes.has('membres') });
  let total = membres.total;
  const html = (f?.rubriques || []).map((r) => {
    const toutes = ideesDe(f, r.n);
    let vues = toutes.filter((i) => correspond(i, vue.cherche));
    total += vues.length;
    if (vue.cherche && !vues.length) return '';
    const douteux = toutes.some((i) => i.douteux);
    const filtre = douteux ? vue.filtres[r.n] : '';
    if (filtre) vues = vues.filter((i) => i.douteux);
    const bouton = (v, t) => `<button type="button" class="btn" data-filtre="${r.n}:${v}" aria-pressed="${(filtre || '') === v}">${t}</button>`;
    const outils = `${douteux ? `<span class="idees-filtres">${bouton('', 'Tous')}${bouton('douteux', 'À examiner')}${filtre || vue.cherche ? `<span class="idees-nb">${vues.length} / ${toutes.length}</span>` : ''}</span>` : ''}${r.avant ? ampouleTitre(r.titre, riche(r.avant)) : ''}`;
    return `<details class="idees-rubrique" data-rub="${r.n}"${vue.cherche || vue.ouvertes.has(String(r.n)) ? ' open' : ''}><summary><span>${bdiArabe(echapper(r.titre))}</span><span class="idees-nb">${vues.length}</span></summary>
      ${outils ? `<div class="idees-outils">${outils}</div>` : ''}
      <div class="idees-liste" data-liste="${r.n}">${vues.map(ligne).join('') || '<p class="message">Aucune idée avec ce filtre.</p>'}</div>
      ${r.apres && !vue.cherche ? `<details class="idees-plus" data-rub="a${r.n}"${vue.ouvertes.has(`a${r.n}`) ? ' open' : ''}><summary>Pour aller plus loin</summary>${String(r.apres).split('\n').map((p) => `<p>${riche(p)}</p>`).join('')}</details>` : ''}</details>`;
  }).join('');
  return total || !vue.cherche ? html + membres.html : `<p class="message">Aucune idée pour « ${echapper(vue.cherche)} ». <button type="button" class="lien-bouton" data-idees="vider">Effacer la recherche</button></p>`;
}
function dessinerRubriques() {
  const zone = page?.querySelector('[data-idees-rubriques]'); if (!zone || !etat) return;
  zone.innerHTML = htmlRubriques();
  zone.querySelectorAll('[data-liste]').forEach((l) => { l.scrollTop = vue.listes[l.dataset.liste] || 0; });
}

// Après un geste de l'auteur : la fiche en mémoire est à jour.
async function relire() { Object.assign(etat || {}, await lireIdees()); if (etat.fiche) await chargerVersets(refsOuverture(etat.fiche)); dessiner(); }

// Ce que la fenêtre d'une idée reçoit : les idées du fichier et celles des membres s'y ouvrent de la même façon.
const outils = () => ({
  etat, riche, chargerVersets, relire, redessiner: completer, relireMembres: lireMembres,
  idee: (id) => etat.fiche?.idees[id] || etat.membres?.liste?.get(id),
  complement: complementMembre, geste: gesteMembre,
});

const branchees = new WeakSet();
function brancher(contenu) {
  if (branchees.has(contenu)) return;
  branchees.add(contenu);
  contenu.addEventListener('click', (e) => {
    const b = (s) => e.target.closest(s);
    let x;
    if ((x = b('[data-ref]'))) return fenetreVerset(outils(), x.dataset.ref);
    if ((x = b('[data-idee]'))) return fenetreIdee(outils(), x.dataset.idee);
    if ((x = b('[data-filtre]'))) { const [n, v] = x.dataset.filtre.split(':'); vue.filtres[n] = v; vue.listes[n] = 0; return dessinerRubriques(); }
    if (!(x = b('[data-idees]'))) return undefined;
    const quoi = x.dataset.idees;
    if (quoi === 'reessayer') return routeIdees(contenu);
    if (quoi === 'ajouter') return fenetreFormulaire(outils(), null);
    if (quoi === 'ajouter-mienne') return formulaireMembre(outils(), null);
    if (quoi === 'relire-membres') { etat.membres = null; dessinerRubriques(); return lireMembres(); }
    if (quoi === 'installer') return fenetreInstaller(outils());
    vue.cherche = ''; contenu.querySelector('[name="idees-q"]').value = ''; return dessinerRubriques();
  });
  contenu.addEventListener('input', (e) => { if (e.target.name === 'idees-q') { vue.cherche = e.target.value.trim(); dessinerRubriques(); } });
  contenu.addEventListener('toggle', (e) => {
    const r = e.target.dataset?.rub; if (!r || vue.cherche) return;
    if (e.target.open) vue.ouvertes.add(r); else vue.ouvertes.delete(r);
  }, true);
  contenu.addEventListener('scroll', (e) => { const l = e.target.dataset?.liste; if (l) vue.listes[l] = e.target.scrollTop; }, true);
  document.addEventListener('projet-change', () => { if (contenu.isConnected) completer(); });
}
