// Alfamous1 — interface de lecture et de recherche ; comptes et commentaires (phase 2) ;
// lexique, historique des recherches et copie de versets (phase 3) ; onglet Articles.
import * as D from './donnees.js';
import { initMotsDePasse } from './mot-de-passe.js';
import {
  analyserRequete, chercherMots, chercherLatin, chercherRacines, amisRacine, trierAmis,
  declinaisons, statistiquesRacines, repartitionParSourate,
} from './recherche.js';
import { NOMS_SOURATES, filtrerSourates } from './sourates.js';
import { initCompte, surChangement, session, fermerFenetre } from './compte.js';
import { analyserTerme } from './banque-voix-outils.js';
import { initNotes, routeNotes, menuNotes } from './notes.js';
import { initCommentaires } from './commentaires.js';
import { initInterpretations, boutonInterpretations, textesInterpretations } from './interpretations.js';
import { sourceDe } from './interpretations-outils.js';
import { firebase, avecDelai, lireDocs, reglageConnexion, CLE_REGLAGE, REGLAGE_DEFAUT } from './firebase.js';
import { avis } from './avis.js';
import { routeLexique, chercherDansLexique, initLexique, encadreLexique, clesLexique } from './lexique.js';
import { estMesDonnees } from './interpretations-outils.js';
import { reglerTraductions, mesTraductions } from './traductions.js';
import { routeSons, initSons } from './sons.js';
import { vueClavierParlant } from './clavier-parlant.js';
import { fenetreSerie } from './serie-voix.js';
import { initApprendre, routeApprendre } from './apprendre.js';
import { initSelectionVoix } from './selection-voix.js';
import { initThemesVersets } from './themes-lecture.js';
import { initHistorique, noterRecherche } from './historique.js';
import { initSelection, caseChoisir, barreListe } from './selection.js';
import { initProjets } from './projets.js';
import { initResultats } from './projets-resultat.js';
import { initBarreProjet } from './barre-projet.js';
import { routeMoi, estRouteMoi } from './moi.js';
import { initNotifications, routeNotifications } from './notifications.js';
import { initNavigation } from './navigation.js';
import { initRechercheRepliable } from './recherche-repliable.js';
import { initAutresRecherche } from './autres-recherche.js';
import { initMentions } from './mentions.js';
import { surlignerDans, effacerSurlignage, plierDigrammes } from './surligner.js';
import { estArabe } from './arabe.js';
import { initArticlesLiens } from './articles-liens.js';
import { initLecteur, boutonEcouter } from './lecteur.js';
import { initRecitation } from './recitation-source.js';
import { initRecitationCompte } from './recitation.js';
import { versetVoisin } from './lecteur-outils.js';
import { initChamps } from './champs.js';
import { initTailleEditeurs } from './taille-editeur.js';
import { initListes } from './listes.js';
import { initHorsLigne, estInstallee, coranGarde, garderLeCoran, surChangementHorsLigne } from './hors-ligne.js';
import { initInstallation, boutonInstaller } from './installation.js';
import { etatGarde, garderTextes, garderImages, initGardeCommunaute } from './garder-communaute.js';
import { initFileAttente } from './file-attente.js';
import { messageErreur } from './commentaires-format.js';
import { compteFiltre } from './aides.js';
import { resoudreSerie, texteRef } from './references.js';
import { analyserCroisee, garderDans } from './recherche-croisee-outils.js';
import { versetsDesReferences, versetsDePage } from './recherche-refs.js';
import { initClics, compter, compteurHtml, chargerPalmares } from './clics.js';
import { cleRecherche, cleIqra, PAGES_IQRA, versetsComptes, requeteDeCle, abreger, libelleCompteur } from './clics-outils.js';
import { ampouleTitre } from './aides-outils.js';
import { initPageResultats, piedVerset, ongletsHtml, teteOnglet, brancherOnglets, AIDE_RESULTAT } from './resultats.js';
import { boutonPartager } from './partage.js';
import { initCroiser } from './croiser.js';
import { initConnexionBloquee } from './connexion-bloquee.js';
import { initPartage, boutonPartagerApp } from './partage.js';
import { initSite } from './site.js';
import { initAccueil, vueAccueil as vueAccueilGuide, placerRecherche } from './accueil.js';
import { titreService, adresseDiscussions, permis } from './services.js';
import { initRangees, rangeesHtml, noterTrouvailles, oublierTrouvailles } from './rangees.js';
import { chercherDansTextes, reunirTraductions, fusionnerTextes, modeValide, MODES, boutonsAutresModes } from './recherche-textes.js';
import { motAMotHtml } from './mot-a-mot.js';
import { moduleDePerime, HTML_NOUVELLE_VERSION } from './module-perime-outils.js';
import { initMotsAudio, mentionMots } from './mots-audio.js';
import { idInterpretation, MES_TRADUCTIONS } from './interpretations-outils.js';

const $ = (sel, racine = document) => racine.querySelector(sel);
const contenu = $('#contenu');
const fiche = $('#fiche-mot');
const PAR_PAGE = 50;

const echapper = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lienRequete = (q) => `#/q/${encodeURIComponent(q)}`;
const nomSourate = (s) => NOMS_SOURATES[s - 1] || ['', ''];
const pluriel = (n, mot) => `${n.toLocaleString('fr-CA')} ${mot}${n > 1 ? 's' : ''}`;

const preferences = {
  lire(cle, defaut) { try { return localStorage.getItem(cle) ?? defaut; } catch { return defaut; } },
  ecrire(cle, valeur) { try { localStorage.setItem(cle, valeur); } catch { /* navigation privée */ } },
};

// Traduction de la copie des versets (selection.js) : la dernière ouverte dans une rangée « Traductions » (rangees.js),
// gardée sur l'appareil ; { valeur, categorie: 'tanzil', id, nom, carte: Map « s:v » → texte }. Plus de menu « No Comment »
// (lot J, étape 2) : on lit les interprétations et les traductions sous chaque verset.
let traductionActive = null;
let nbVersets = []; // nombre de versets par sourate (index = numéro de sourate)

// Verset voisin (précédent : sens = -1, suivant : sens = 1), en passant d'une sourate à l'autre.
const voisin = (s, v, sens) => versetVoisin(nbVersets, s, v, sens);
// Changement de page demandé par la lecture audio (la page suit la sourate) : pas noté dans l'historique.
let sansHistorique = false;
const ICONE_HAUT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';
const ICONE_BAS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
const options = () => ({
  motEntier: $('#mot-entier').checked,
  contigus: $('#contigus').checked,
});
// Où chercher (21 déc. 2026, structure des pages) : le champ cherche dans le Coran ; si rien n'est trouvé, dans les
// interprétations (membres et Tanzil), sans clic. Le lexique se cherche par son bouton « Chercher aussi dans… » ou dans sa page.
// Le choix d'un bouton ne vaut que pour la recherche ouverte : une nouvelle saisie repart du Coran.
let modeForce = null; // { q, mode }
const requeteOuverte = () => { const m = location.hash.match(/^#\/q\/([^?]*)/); return m ? decodeURIComponent(m[1]).trim() : ''; };
const modeRecherche = () => (modeForce && modeForce.q === requeteOuverte() ? modeForce.mode : 'coran');
function majBascule() {
  // Le lexique se cherche comme dans sa page : « entiers » et « qui se suivent » n'y servent pas, donc grisés.
  for (const id of ['mot-entier', 'contigus']) $(`#${id}`).disabled = modeRecherche() === 'lexique';
}
// Translittération : une section pliable sous chaque verset (ouverte d'office, fermée ou ouverte localement) ; plus de
// bouton « Aa » ni de réglage global (chantier affichage des versets, 16 déc. 2026).

// Ce qu'un projet garde d'une liste de versets de cette page : la recherche (#/q/…), sinon la page elle-même.
const rechercheDeLaPage = () => {
  const m = /^#\/q\/(.+)$/.exec(location.hash || '');
  if (m) { let q = m[1]; try { q = decodeURIComponent(m[1]); } catch { /* adresse abîmée : telle quelle */ } return { type: 'texte', q: q.slice(0, 200), titre: q.slice(0, 200) }; }
  return { type: 'liste', titre: (contenu.querySelector('.titre')?.textContent || document.title || 'Liste de versets').trim().slice(0, 200) };
};

// ---------- Liste de versets ----------
// items : [{ s, v, positions?, positionsTrad?, nbInterpretations?, latin? }]
async function afficherVersets(items, { titre, resume, avant = '', surligner = true, cible = null, vide = 'Aucun verset ne correspond.', motAMot = false, repartition, choisirDans = null }) {
  const zone = cible || contenu;
  const barre = barreListe(items.map((it) => `${it.s}:${it.v}`), undefined, rechercheDeLaPage); // « Tout choisir » et « Ajouter à un projet » (selection.js, projets.js)
  // Résultats d'une recherche (repartition fournie) : ligne de ce qui est cherché, puis onglets.
  const enOnglets = repartition !== undefined && items.length > 0;
  if (!cible) zone.innerHTML = `<div class="titre${repartition === undefined ? '' : ' titre-res'}">${titre}<span class="resume">${resume || ''}${repartition === undefined ? '' : ` ${ampouleTitre('Résultats de la recherche', AIDE_RESULTAT)}`}</span></div>${avant}`;
  if (enOnglets) {
    zone.insertAdjacentHTML('beforeend', `${ongletsHtml([{ id: 'versets', nom: 'Versets' }, { id: 'repartition', nom: 'Répartition', cache: !repartition }, { id: 'choisir', nom: 'Choisir…' }])}
      <div class="onglet" id="o-versets"><div class="liste"></div></div><div class="onglet" id="o-repartition" hidden>${repartition}</div><div class="onglet" id="o-choisir" hidden>${barre}</div>`);
    brancherOnglets(zone);
  } else {
    if (choisirDans) choisirDans.innerHTML = barre;
    zone.insertAdjacentHTML('beforeend', `${choisirDans ? '' : barre}<div class="liste"></div>`);
  }
  const liste = [...zone.querySelectorAll('.liste')].pop();
  if (!items.length) { liste.innerHTML = `<p class="message">${vide}</p>`; import('./themes-rappel.js').then((m) => m.rappelCarte(liste, decodeURIComponent((location.hash.match(/^#\/q\/(.*)$/) || [])[1] || ''))).catch(() => {}); return; }
  let affiches = 0;
  const suite = async () => {
    const lot = items.slice(affiches, affiches + PAR_PAGE);
    affiches += lot.length;
    const sourates = [...new Set(lot.map((x) => x.s))];
    const [textes, motsS] = await Promise.all([
      Promise.all(sourates.map(D.texte)),
      Promise.all(sourates.map((s) => D.motsSiPossible(s))),
    ]);
    const parS = new Map(sourates.map((s, i) => [s, { t: textes[i], m: motsS[i] }]));
    liste.insertAdjacentHTML('beforeend', lot.map((it) => {
      const { t, m } = parS.get(it.s);
      const x = t.versets.find((y) => y.v === it.v);
      return x ? carteVerset(it.s, x, m?.versets[it.v], surligner ? it : null, false, { motAMot }) : '';
    }).join(''));
    zone.querySelector('.plus')?.remove();
    if (affiches < items.length) {
      liste.insertAdjacentHTML('afterend', `<button class="plus">Afficher ${Math.min(PAR_PAGE, items.length - affiches)} versets de plus (${items.length - affiches} restants)</button>`);
      zone.querySelector('.plus').onclick = suite;
    }
  };
  await suite();
}

function surlignerMots(texte, positions, attributs = () => '') {
  const set = new Set(positions || []);
  return texte.split(/\s+/).map((w, i) => `<span class="mot${set.has(i) ? ' surligne' : ''}"${attributs(i)}>${echapper(w)}</span>`).join(' ');
}

function boutonsVoisins(s, v) {
  const avant = voisin(s, v, -1); const apres = voisin(s, v, 1);
  const bouton = (cible, sens, icone, libelle) => (cible
    ? `<button type="button" class="voisin" data-voisin="${sens}" title="Afficher le verset ${libelle} (${cible.join(':')})" aria-label="Afficher le verset ${libelle} ${cible.join(':')}">${sens < 0 ? icone : ''}<span>${cible.join(':')}</span>${sens > 0 ? icone : ''}</button>`
    : '');
  return `<div class="voisins">${bouton(avant, -1, ICONE_HAUT, 'précédent')}${bouton(apres, 1, ICONE_BAS, 'suivant')}</div>`;
}

// resultat (recherche dans le Coran) : { positions } en arabe ou en lettres latines (les mots de la translittération
// sont alignés sur ceux du texte arabe ; latin : { latin: true }). Sous le texte, la translittération (d'office ; « Aa »
// la masque pour tous les versets, sauf celle qui contient le mot cherché), puis les rangées Interprétations et
// Traductions (rangees.js). motAMot : page d'un verset, avec l'aide mot à mot (mot-a-mot.js).
function carteVerset(s, x, motsVerset, resultat, contexte = false, { motAMot = false } = {}) {
  const nbMots = x.ar.split(/\s+/).length;
  const cliquable = motsVerset && motsVerset.length === nbMots;
  const pos = resultat?.positions?.length ? resultat.positions : null;
  const ar = surlignerMots(x.ar, pos, (i) => (cliquable ? ` tabindex="0" data-ref="${s}:${x.v}:${i}"` : ''));
  const trTrouve = !!(resultat?.latin && pos);
  const cle = `${s}:${x.v}`;
  const mam = motAMot ? motAMotHtml(s, x.v, motsVerset, nbMots) : '';
  return `<article class="verset${contexte ? ' contexte' : ''}" data-cle="${cle}">
    <div class="verset-entete"><a class="ref" href="${lienRequete(cle)}">${cle}</a><span>${echapper(nomSourate(s)[1])} · page ${x.page ?? '?'}</span>${compteurHtml(`verset:${cle}`)}</div>
    <p class="ar" lang="ar">${ar}</p>
    <p class="verset-theme" data-verset-theme="${cle}" hidden></p>
    <details class="sec sec-tr" data-sec="tr"><summary class="sec-titre">Translittération</summary>
      <p class="tr">${trTrouve ? surlignerMots(x.tr, pos) : echapper(x.tr)}</p></details>
    ${mam}
    ${rangeesHtml(cle)}
    ${piedVerset({
      cle, mots: !!mam, ecouter: boutonEcouter(s, x.v), lienMam: `#/apprendre/4?v=${cle}&lire=mots`, ecrire: boutonInterpretations(cle),
      voisins: nbVersets.length ? boutonsVoisins(s, x.v) : '', choisir: caseChoisir(cle),
      partager: boutonPartager({ titre: `Coran ${cle}`, cible: lienRequete(cle), classe: 'partager-verset' }),
    })}
  </article>`;
}

// Afficher le verset précédent ou suivant juste au-dessus ou au-dessous de la carte.
contenu.addEventListener('click', async (e) => {
  const bouton = e.target.closest('[data-voisin]');
  if (!bouton) return;
  const carte = bouton.closest('.verset');
  const [s, v] = carte.dataset.cle.split(':').map(Number);
  const sens = Number(bouton.dataset.voisin);
  const cible = voisin(s, v, sens);
  if (!cible) return;
  const cle = cible.join(':');
  const adjacente = sens < 0 ? carte.previousElementSibling : carte.nextElementSibling;
  if (adjacente?.dataset?.cle === cle) { adjacente.classList.remove('eclair'); void adjacente.offsetWidth; adjacente.classList.add('eclair'); return; }
  bouton.disabled = true;
  try {
    const [t, m] = await Promise.all([D.texte(cible[0]), D.motsSiPossible(cible[0])]);
    const x = t.versets.find((y) => y.v === cible[1]);
    carte.insertAdjacentHTML(sens < 0 ? 'beforebegin' : 'afterend', carteVerset(cible[0], x, m?.versets[cible[1]], null, true));
    const nouvelle = sens < 0 ? carte.previousElementSibling : carte.nextElementSibling;
    nouvelle.classList.add('eclair');
    if (sens < 0) nouvelle.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  } finally { bouton.disabled = false; }
});

// ---------- Fiche d'un mot (au clic) ----------
async function ouvrirFiche(ref) {
  const [s, v, i] = ref.split(':').map(Number);
  const [m, t] = await Promise.all([D.mots(s), D.texte(s)]);
  const w = m.versets[v]?.[i];
  if (!w) return;
  const [tr, racineMot, ar, sens] = w;
  const racine = t.versets.find((x) => x.v === v)?.racines[i] || racineMot;
  // 🔊 / 🎙 sur le mot et sur chacune de ses syllabes (selection-voix.js : data-terme-act).
  const membre = !!session.utilisateur && session.niveau >= 1;
  const boutons = (terme, motRef = '') => `<button type="button" class="voix-jouer" data-terme-act="ecouter" ${motRef ? `data-mot-ref="${motRef}" ` : ''}data-terme="${echapper(terme)}" data-langue="ar" aria-label="Écouter ${echapper(terme)}">🔊</button>${membre ? `<button type="button" class="voix-jouer" data-terme-act="enregistrer" data-terme="${echapper(terme)}" aria-label="Enregistrer ${echapper(terme)}">🎙</button>` : ''}`;
  const syl = analyserTerme(ar).syllabes;
  fiche.innerHTML = `<button class="fermer" aria-label="Fermer">×</button>
    <p class="fiche-mot-tete"><span class="ar" lang="ar">${echapper(ar)}</span> ${boutons(ar, ref)}</p>
    ${mentionMots()}
    <dl>
      <dt>Lecture</dt><dd><em>${echapper(tr)}</em></dd>
      <dt>Racine</dt><dd><a href="${lienRequete(`r:${racine}`)}" lang="ar" class="ar lien-racine">${echapper(racine)}</a></dd>
      <dt>Sens</dt><dd>${echapper(sens) || '—'}</dd>
      ${syl.length > 1 ? `<dt>Syllabes</dt><dd class="fiche-syllabes">${syl.map((x) => `<span class="syl-puce"><span class="ar" lang="ar">${echapper(x)}</span>${boutons(x)}</span>`).join('')}</dd>` : ''}
      <dt>Position</dt><dd>${s}:${v}, mot ${i + 1}</dd>
    </dl>
    <p class="lex-fiche" hidden></p>
    <p class="fiche-actions"><a href="${lienRequete(`m:${ar}`)}?v=${s}:${v}">Chercher ce mot</a> <span class="discret">(la liste s'ouvre sur ce verset)</span>
      · <a href="#/apprendre/4?v=${s}:${v}&lire=mots">🎓 Lire ce verset mot à mot</a></p>`;
  fiche.hidden = false;
  compter(`verset:${s}:${v}`); // journal des clics : cliquer un mot du verset, c'est consulter le verset
  encadreLexique($('.lex-fiche', fiche), racine, { court: true });
  $('.fermer', fiche).onclick = () => { fiche.hidden = true; };
}
// Simple clic sur un mot : sa fiche, après un court délai ; un double-clic l'annule (il sélectionne le mot et ouvre le
// menu des termes, selection-voix.js).
let ficheEnAttente = null;
contenu.addEventListener('click', (e) => {
  const el = e.target.closest('.mot[data-ref]');
  if (!el) return;
  clearTimeout(ficheEnAttente);
  if (e.detail >= 2) return;
  ficheEnAttente = setTimeout(() => ouvrirFiche(el.dataset.ref), 260);
});
document.addEventListener('fiche-mot', (e) => { if (e.detail?.ref) ouvrirFiche(e.detail.ref); });
contenu.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const el = e.target.closest('.mot[data-ref]'); if (el) ouvrirFiche(el.dataset.ref); } });
fiche.addEventListener('click', (e) => { if (e.target.closest('a')) fiche.hidden = true; });
// Les boutons 🔊 / 🎙 de la fiche ne la ferment pas (ils sont gérés par selection-voix.js).
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fiche.hidden = true; });

// ---------- Vues simples ----------
// « Les mots en chiffres » (#/stats) : « Les plus consultés » et les statistiques des racines. C'était l'accueil jusqu'au
// lot J (14 déc. 2026) ; l'accueil (#/) guide désormais par tuiles (accueil.js).
async function vueStats() {
  contenu.innerHTML = `<div class="titre"><h1>${titreService('#/stats')}</h1>${ampouleTitre('Les mots en chiffres', '<p>Ce qu\'on lit le plus sur Alfamous, puis les racines du Coran : combien de fois chacune revient, et dans combien de versets. Tout est calculé à partir des données.</p>')}</div>
    <div class="accueil-exemples">${['2:255', '19', 'p 50', 'رحم', 'رحمن رحيم', 'r:كتب', 'sabr'].map((q) => `<a class="btn" href="${lienRequete(q)}" dir="auto">${echapper(q)}</a>`).join('')}
      <a class="btn" href="#/sourates">Les 114 sourates</a></div>
    <section class="panneau palmares" id="palmares" hidden></section>
    <section id="stats-racines"><p class="message">Calcul des statistiques…</p></section>`;
  afficherPalmares($('#palmares', contenu));
  await afficherStats($('#stats-racines', contenu));
}

// Recherche par sourate (#/sourates).
async function vueSourates() {
  const liste = await D.sourates();
  // Les explications et exemples de saisie sont dans l'onglet Aide (#/aide) : cette page montre les sourates,
  // avec un champ pour les filtrer (numéro, nom en lettres latines ou en arabe).
  contenu.innerHTML = `<div class="titre"><h1>${titreService('#/sourates')}</h1></div><div class="filtre-sourates-ligne">
      <input class="filtre-sourates" type="search" dir="auto" autocomplete="off" spellcheck="false" data-aide="filtre-sourates"
        placeholder="Chercher une sourate…" aria-label="Chercher une sourate (numéro ou nom)">
    </div>
    <div class="grille-sourates">${liste.map((x) => `<a href="${lienRequete(String(x.n))}" data-n="${x.n}">
      <span class="n">${x.n}</span><span>${echapper(nomSourate(x.n)[1])}</span><span class="ar" lang="ar">${echapper(nomSourate(x.n)[0])}</span></a>`).join('')}</div>
    <p class="message" data-aucune-sourate hidden>Aucune sourate ne correspond.</p>`;
  const champ = $('.filtre-sourates', contenu);
  const liens = [...contenu.querySelectorAll('.grille-sourates [data-n]')];
  compteFiltre(champ, liste.length, liste.length);
  // Filtrer sans redessiner : le champ garde le focus (et le clavier arabe reste ouvert).
  champ.addEventListener('input', () => {
    const gardees = new Set(filtrerSourates(champ.value));
    for (const a of liens) a.hidden = !gardees.has(Number(a.dataset.n));
    // Surlignage : début du numéro, nom arabe, ou nom latin (ṯ ḏ ḫ š ġ lus aussi th dh kh sh gh).
    const q = champ.value.trim();
    effacerSurlignage($('.grille-sourates', contenu));
    for (const a of liens.filter((x) => !x.hidden && q)) {
      if (/^\d+$/.test(q)) surlignerDans(a.querySelector('.n'), String(Number(q)), { debut: true });
      else if (estArabe(q)) surlignerDans(a.querySelector('.ar'), q.replace(/\s+/g, ''));
      else {
        const nom = a.querySelector('span:nth-child(2)');
        if (!surlignerDans(nom, q)) surlignerDans(nom, q, { plier: plierDigrammes });
      }
    }
    compteFiltre(champ, gardees.size, liste.length);
    $('[data-aucune-sourate]', contenu).hidden = gardees.size > 0;
  });
  // Entrée : ouvre la première sourate affichée.
  champ.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const premiere = liens.find((a) => !a.hidden);
    if (premiere && champ.value.trim()) location.hash = premiere.getAttribute('href');
  });
}

async function vueSourate(s, de = 1, a = null) {
  const liste = await D.sourates();
  const info = liste.find((x) => x.n === s);
  if (!info) return message(`La sourate ${s} n'existe pas (1 à 114).`);
  const fin = Math.min(a ?? info.versets, info.versets);
  if (de < 1 || de > info.versets) return message(`La sourate ${s} compte ${info.versets} versets.`);
  // Journal des clics : un verset demandé par sa référence (plage de 10 au plus) est « consulté ».
  if (a != null) versetsComptes(s, de, fin).forEach(compter);
  const items = [];
  for (let v = de; v <= fin; v++) items.push({ s, v });
  const [ar, lat] = nomSourate(s);
  const plage = de === 1 && fin === info.versets ? `${info.versets} versets · pages ${info.pageDebut}–${info.pageFin}` : `versets ${de}${fin > de ? `–${fin}` : ''} sur ${info.versets}`;
  const basmala = info.basmala && de === 1 ? '<p class="basmala ar" lang="ar">بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ</p>' : '';
  // Page d'un verset (lot J, étape 2) : fil d'Ariane, verset précédent et suivant, aide mot à mot.
  if (a != null && fin === de) {
    const av = voisin(s, de, -1); const ap = voisin(s, de, 1);
    const ariane = `<nav class="ariane" aria-label="Fil d'Ariane"><a href="#/">Accueil</a> › <a href="${lienRequete(String(s))}">Sourate ${s} — ${echapper(lat)}</a> › verset ${de}
      <span class="ariane-voisins">${av ? `<a href="${lienRequete(av.join(':'))}">‹ ${av.join(':')}</a>` : ''}${av && ap ? ' · ' : ''}${ap ? `<a href="${lienRequete(ap.join(':'))}">${ap.join(':')} ›</a>` : ''}</span></nav>`;
    await afficherVersets(items, { titre: `<h1>${s}:${de} <span class="ar" lang="ar">${echapper(ar)}</span></h1>`, resume: '', avant: ariane, surligner: false, motAMot: true });
    return;
  }
  await afficherVersets(items, { titre: `<h1>${s}. ${echapper(lat)} <span class="ar" lang="ar">${echapper(ar)}</span></h1>`, resume: plage, avant: basmala, surligner: false });
  contenu.insertAdjacentHTML('beforeend', `<nav class="nav">${s > 1 ? `<a href="${lienRequete(String(s - 1))}">← ${s - 1}. ${echapper(nomSourate(s - 1)[1])}</a>` : '<span></span>'}
    ${s < 114 ? `<a href="${lienRequete(String(s + 1))}">${s + 1}. ${echapper(nomSourate(s + 1)[1])} →</a>` : ''}</nav>`);
}

// Série de versets donnés par leurs références (« 2.87 5.46 1.2-5 »), dans l'ordre saisi, sans doublon. Ce qui n'existe pas est nommé.
async function vueSerie(refs) {
  const { versets, manquants } = resoudreSerie(refs, await D.sourates());
  const noms = manquants.map((x) => `<b>${echapper(x)}</b>`).join(', ');
  const liste = refs.map(texteRef).join(' ');
  if (!versets.length) return message(`Ces versets n'existent pas : ${manquants.join(', ')}.`);
  refs.forEach((r) => versetsComptes(r.s, r.de, r.a).forEach(compter));
  const avant = manquants.length ? `<p class="bandeau-repli" role="status">Je ne trouve pas ${noms}. Les autres versets sont affichés.</p>` : '';
  await afficherVersets(versets, { titre: '<h1>Série de versets</h1>', resume: `${pluriel(versets.length, 'verset')} · ${echapper(liste.length > 70 ? `${liste.slice(0, 70).replace(/ \S*$/, '')} …` : liste)}`, avant, surligner: false });
}

async function vuePage(p) {
  if (p < 1 || p > 604) return message('Les pages vont de 1 à 604.');
  const items = await versetsDePage(p);
  await afficherVersets(items, { titre: `<h1>Page ${p}</h1>`, resume: pluriel(items.length, 'verset'), surligner: false });
  contenu.insertAdjacentHTML('beforeend', `<nav class="nav">${p > 1 ? `<a href="${lienRequete(`p ${p - 1}`)}">← page ${p - 1}</a>` : '<span></span>'}${p < 604 ? `<a href="${lienRequete(`p ${p + 1}`)}">page ${p + 1} →</a>` : ''}</nav>`);
}

function modeTexte() {
  const o = options();
  return [o.motEntier ? 'mot entier' : 'partie de mot', o.contigus ? 'contigus' : null].filter(Boolean).join(' · ');
}

// Si « Mots contigus » ne donne rien, on indique combien de versets contiennent tous les termes.
// Mots qui se suivent sans résultat : on propose de décocher, puis les autres modes (16 déc. 2026).
function aideContigus(nbSansContigus, actuel) {
  const autres = `Essaie de chercher dans ${boutonsAutresModes(actuel)}.`;
  if (!nbSansContigus) return `Aucun verset ne correspond. ${autres}`;
  return `Aucun verset où ces termes <b>se suivent</b>. ${pluriel(nbSansContigus, 'verset')} les contien${nbSansContigus > 1 ? 'nent' : 't'} tous à des places différentes :
    <button class="lien-bouton" data-sans-contigus>décocher « qui se suivent »</button>. ${autres}`;
}
contenu.addEventListener('click', (e) => {
  if (!e.target.closest('[data-sans-contigus]')) return;
  $('#contigus').checked = false;
  $('#contigus').dispatchEvent(new Event('change'));
});

function blocRepartition(resultats) {
  const rep = repartitionParSourate(resultats);
  if (!rep.length) return '';
  const max = Math.max(...rep.map((x) => x.n));
  const parS = new Map(rep.map((x) => [x.s, x.n]));
  return `<section class="panneau"><h2>Répartition par sourate — ${pluriel(rep.length, 'sourate')}</h2>
    <div class="repartition">${Array.from({ length: 114 }, (_, i) => { const n = parS.get(i + 1) || 0; return `<a href="${lienRequete(String(i + 1))}" title="Sourate ${i + 1} : ${n}" style="height:${n ? Math.max(4, (n / max) * 100) : 0}%"></a>`; }).join('')}</div>
    <div class="repartition-legende"><span>1</span><span>57</span><span>114</span></div></section>`;
}

const AIDE_REPARTITION = '<p>Une barre par sourate, de la 1re à la 114e : plus elle est haute, plus la sourate compte de versets trouvés. Touche une barre pour ouvrir la sourate.</p>';
const repartitionOnglet = (resultats) => { const b = blocRepartition(resultats); return b ? `${teteOnglet('Répartition', AIDE_REPARTITION)}${b}` : ''; };

// ---------- Recherche de mots ----------
// Deux espaces (15 déc. 2026) : 📖 le texte arabe et sa translittération ; 💬 les interprétations des membres et mes
// traductions choisies (3 au plus), réunies. Un seul espace à la fois.
async function vueMots(termes, langue, rs = null) {
  const mode = modeRecherche();
  if (mode !== 'coran') return vueMotsTextes(termes, false, rs);
  oublierTrouvailles();
  message('Recherche dans les 6 236 versets…');
  const o = options();
  const texte = await D.toutLeTexte();
  let resultats;
  let sans = 0;
  if (langue === 'ar') {
    resultats = garderDans(chercherMots(texte, termes, langue, { motEntier: o.motEntier, contigus: o.contigus }), rs?.refs);
    if (o.contigus && !resultats.length) sans = garderDans(chercherMots(texte, termes, langue, { motEntier: o.motEntier }), rs?.refs).length;
  } else {
    resultats = garderDans(chercherLatin(texte, termes, { motEntier: o.motEntier, contigus: o.contigus }), rs?.refs).map((r) => ({ ...r, latin: true }));
    if (o.contigus && !resultats.length) sans = garderDans(chercherLatin(texte, termes, { motEntier: o.motEntier }), rs?.refs).length;
  }
  // Rien dans le Coran : on cherche dans les interprétations, avec un bandeau qui le dit.
  if (!resultats.length) return vueMotsTextes(termes, true, rs);
  const ou = langue === 'ar' ? 'texte arabe' : 'translittération';
  const occ = resultats.reduce((t, r) => t + r.positions.length, 0);
  const cleR = resultats.length && !rs ? cleRecherche({ type: 'mots', termes, langue }) : null; // un croisement n'est pas compté comme la recherche seule
  if (cleR) compter(cleR);
  await afficherVersets(resultats, {
    titre: `<h1>${titreTermes(termes, langue)}${dansRefs(rs)}</h1>`,
    resume: `${pluriel(occ, 'mot')} surligné${occ > 1 ? 's' : ''} dans ${pluriel(resultats.length, 'verset')} · ${ou} · ${modeTexte()}${cleR ? ` ${compteurHtml(cleR)}` : ''}`,
    repartition: repartitionOnglet(resultats),
    vide: rs ? videCroise(rs) : o.contigus ? aideContigus(sans, 'coran') : aideAutresModes('coran'),
  });
}
// Recherche croisée (lot 2 bis) : « جرم dans la sourate 36 » ; rien trouvé : le dire et proposer la recherche dans tout le Coran.
const dansRefs = (rs) => (rs ? ` <span class="plus-terme">dans ${echapper(rs.libelle)}</span>` : '');
const videCroise = (rs) => `Aucun verset ne contient <b>${echapper(rs.reste)}</b> dans ${echapper(rs.libelle)}. <a href="${lienRequete(rs.reste)}">Chercher ${echapper(rs.reste)} dans tout le Coran</a>.`;
const titreTermes = (termes, langue) => termes.map((t) => (langue === 'ar' ? `<span class="ar" lang="ar">${echapper(t)}</span>` : `« ${echapper(t)} »`)).join(' <span class="plus-terme">+</span> ');
// Quand rien ne se trouve dans le mode choisi : un bouton par autre mode (Coran, interprétations, lexique).
const aideAutresModes = (actuel) => `Aucun verset ne correspond. Essaie de chercher dans ${boutonsAutresModes(actuel)}.`;

// « Les interprétations » : celles des membres d'Alfamous + mes traductions Tanzil choisies (3 au plus), réunies.
async function vueMotsTextes(termes, repli = false, rs = null) {
  message('Recherche dans les interprétations et mes traductions…');
  const o = options();
  const mes = mesTraductions();
  const [tous, cartes] = await Promise.all([
    textesInterpretations(),
    Promise.all(mes.map(async (t) => ({ id: t.id, carte: await D.traduction(t.id).catch(() => null) }))),
  ]);
  const membres = new Map([...tous].map(([cle, l]) => [cle, l.map((x) => ({ id: idInterpretation(cle, x.uid), texte: x.texte }))]));
  const textes = fusionnerTextes(membres, reunirTraductions(cartes, 'trad'));
  const ou = `interprétations des membres${mes.length ? ` et interprétations Tanzil (${mes.map((t) => echapper(t.nom)).join(', ')})` : ''}`;
  const sansTrad = mes.length ? '' : ` <a href="${MES_TRADUCTIONS}" data-choisir-traductions>Choisir</a> pour y chercher aussi.`;
  const resultats = garderDans(chercherDansTextes(textes, termes, { motEntier: o.motEntier, contigus: o.contigus }), rs?.refs);
  const sans = o.contigus && !resultats.length ? garderDans(chercherDansTextes(textes, termes, { motEntier: o.motEntier }), rs?.refs).length : 0;
  noterTrouvailles(resultats, termes);
  const langue = estArabe(termes.join(' ')) ? 'ar' : 'latin';
  await afficherVersets(resultats, {
    titre: `<h1>${titreTermes(termes, langue)}${dansRefs(rs)}</h1>`,
    resume: `${pluriel(resultats.length, 'verset')} · ${MODES.interpretations.ico} ${ou} · ${modeTexte()}${sansTrad}`,
    avant: repli ? `<p class="bandeau-repli" role="status">Rien dans le Coran pour « <b>${echapper(termes.join(' '))}</b> ». Voici les interprétations (membres et Tanzil) qui contiennent ce texte. Chercher aussi dans ${boutonsAutresModes('interpretations', ['coran'])}.</p>` : '',
    surligner: false,
    repartition: repartitionOnglet(resultats),
    vide: rs ? videCroise(rs) : o.contigus ? aideContigus(sans, 'interpretations') : `Aucun verset ne correspond non plus dans les interprétations.${sansTrad}${repli ? '' : ` Chercher dans ${boutonsAutresModes('interpretations')}.`}`,
  });
}
contenu.addEventListener('click', (e) => {
  const b = e.target.closest('[data-mode-aller]');
  if (b) choisirMode(b.dataset.modeAller);
});
function choisirMode(m) {
  modeForce = { q: requeteOuverte(), mode: modeValide(m) };
  majBascule();
  if (/^#\/q\//.test(location.hash)) router();
}

// ---------- Recherche de racines ----------
async function vueRacines(termes, rs = null) {
  const index = await D.racines();
  const inconnues = termes.filter((r) => !index[r]);
  if (inconnues.length) {
    return message(`${inconnues.map((r) => `« <span lang="ar">${echapper(r)}</span> »`).join(', ')} : racine inconnue.
      <a href="${lienRequete(`m:${termes.join(' ')}`)}">Chercher comme mot</a>`);
  }
  if (termes.length === 1 && !rs) return vueRacine(termes[0]); // la page d'une racine (statistiques, amis) n'est pas un croisement
  message('Recherche des versets…');
  const { contigus } = options();
  const resultats = garderDans(chercherRacines(await D.toutLeTexte(), termes, { contigus }), rs?.refs);
  const sans = contigus && !resultats.length ? garderDans(chercherRacines(await D.toutLeTexte(), termes), rs?.refs).length : 0;
  const cleR = resultats.length && !rs ? cleRecherche({ type: 'racines', termes }) : null;
  if (cleR) compter(cleR);
  await afficherVersets(resultats, {
    vide: rs ? videCroise(rs) : contigus ? aideContigus(sans, 'coran') : undefined,
    titre: `<h1 lang="ar" class="ar">${termes.map((r) => `<a class="lien-racine-titre" href="${lienRequete(`r:${r}`)}">${echapper(r)}</a>`).join(' <span class="plus-terme">+</span> ')}${dansRefs(rs)}</h1>`,
    resume: `racines · ${pluriel(resultats.length, 'verset')} contenant toutes ces racines${contigus ? ' (contiguës)' : ''} · <a href="${lienRequete(`m:${termes.join(' ')}`)}">chercher comme mots</a>${cleR ? ` ${compteurHtml(cleR)}` : ''}`,
    repartition: repartitionOnglet(resultats),
  });
}

function tableauAmis(liste, critere, limite) {
  const lignes = trierAmis(liste, critere).slice(0, limite);
  const th = (c, l, t) => `<th><button data-tri="${c}" class="${critere === c ? 'actif' : ''}" title="${t}">${l}</button></th>`;
  return `<div class="tableau-cadre"><table class="tableau"><thead><tr>${th('racine', 'Racine', 'Ordre alphabétique')}${th('n', 'N', 'Nombre de paires')}${th('versets', 'Versets', 'Versets communs')}${th('moyenne', 'Dist. moy.', 'Distance moyenne en mots')}<th>Dist. min</th>${th('lien', 'Lien', 'N / distance moyenne')}</tr></thead>
    <tbody>${lignes.map((a) => `<tr><td><a class="ar" lang="ar" href="${lienRequete(`r:${a.racine}`)}">${echapper(a.racine)}</a></td><td>${a.n}</td><td>${a.versets}</td><td>${a.moyenne.toFixed(2)}</td><td>${a.min}</td><td>${a.lien.toFixed(1)}</td></tr>`).join('')}</tbody></table></div>
    ${liste.length > limite ? `<button class="plus" data-tout>Afficher les ${liste.length} racines</button>` : ''}`;
}

async function vueRacine(R) {
  message('Calcul des statistiques de la racine…');
  const texte = await D.toutLeTexte();
  const resultats = chercherRacines(texte, [R]);
  const total = resultats.reduce((t, x) => t + x.positions.length, 0);
  const amis = amisRacine(texte, R).liste;
  const contigus = amisRacine(texte, R, { distanceMax: 1 }).liste;
  const dec = declinaisons(texte, R);
  const nbS = new Set(resultats.map((x) => x.s)).size;
  const cleR = cleRecherche({ type: 'racines', termes: [R] });
  compter(cleR);

  contenu.innerHTML = `<div class="titre titre-res"><h1 class="ar racine-titre" lang="ar">${echapper(R)}</h1>
      <span class="resume">racine · ${pluriel(total, 'occurrence')} · ${pluriel(resultats.length, 'verset')} · ${pluriel(nbS, 'sourate')}
      · <a href="${lienRequete(`m:${R}`)}">chercher comme mot</a> ${compteurHtml(cleR)} ${ampouleTitre('Résultats de la recherche', AIDE_RESULTAT)}</span></div>
    <p class="encadre-lex" hidden></p>
    ${ongletsHtml([{ id: 'versets', nom: 'Versets' }, { id: 'amis', nom: 'Amis', nb: amis.length }, { id: 'contigus', nom: 'Contigus', nb: contigus.length },
      { id: 'formes', nom: 'Déclinaisons', nb: dec.formes.length }, { id: 'repartition', nom: 'Répartition' }, { id: 'themes', nom: 'Thèmes', cache: true }, { id: 'choisir', nom: 'Choisir…' }])}
    <div class="onglet" id="o-versets"></div>
    <div class="onglet" id="o-amis" hidden>${teteOnglet('Amis', `<p>Racines présentes dans les mêmes versets. N = nombre de paires (occurrence de ${echapper(R)}, mot ami) ; lien = N / distance moyenne. Touche un en-tête pour trier.</p>`)}<div class="t"></div><div class="croiser-zone"></div></div>
    <div class="onglet" id="o-contigus" hidden>${teteOnglet('Contigus', '<p>Racines des mots immédiatement voisins (distance 1).</p>')}<div class="t"></div></div>
    <div class="onglet" id="o-formes" hidden></div>
    <div class="onglet" id="o-repartition" hidden>${repartitionOnglet(resultats)}</div>
    <div class="onglet" id="o-themes" hidden></div>
    <div class="onglet" id="o-choisir" hidden></div>`;

  encadreLexique($('.encadre-lex', contenu), R);
  brancherOnglets(contenu);
  // Tableaux d'amis triables
  const brancher = (id, liste) => {
    const zone = $(`#${id} .t`);
    let critere = 'lien'; let limite = 40;
    const dessiner = () => {
      zone.innerHTML = tableauAmis(liste, critere, limite);
      zone.querySelectorAll('[data-tri]').forEach((b) => b.addEventListener('click', () => { critere = b.dataset.tri; dessiner(); }));
      zone.querySelector('[data-tout]')?.addEventListener('click', () => { limite = Infinity; dessiner(); });
    };
    dessiner();
  };
  brancher('o-amis', amis);
  initCroiser($('#o-amis .croiser-zone'), R); // panneau « Croiser les mots » sous les amis (croiser.js)
  brancher('o-contigus', contigus);
  // Déclinaisons
  $('#o-formes').innerHTML = `${teteOnglet('Déclinaisons', '<p>Formes du texte portant la racine, par fréquence.</p>')}
    <div class="tableau-cadre"><table class="tableau"><thead><tr><th>Forme</th><th>Lecture</th><th>Occurrences</th><th>Premier verset</th></tr></thead>
    <tbody>${dec.formes.map((f) => `<tr><td><a class="ar" lang="ar" href="${lienRequete(`m:${f.forme}`)}">${echapper(f.forme)}</a></td><td><em>${echapper(f.tr)}</em></td><td>${f.n}</td><td><a href="${lienRequete(f.premier)}">${f.premier}</a></td></tr>`).join('')}</tbody></table></div>`;
  // Thèmes de la racine (carte des thèmes, lot 2) : chargés après la fiche ; l'onglet reste caché si la carte n'est pas lisible
  import('./themes-lecture.js').then((m) => m.afficherThemesRacine(contenu, R, resultats.map((x) => `${x.s}:${x.v}`))).catch(() => {});
  // Versets
  await afficherVersets(resultats, { cible: $('#o-versets'), choisirDans: $('#o-choisir') });
}

// ---------- Statistiques de toutes les racines ----------
let statsRacines = null; // gardées pendant la visite
async function afficherStats(zone) {
  statsRacines ??= statistiquesRacines(await D.toutLeTexte());
  if (!zone.isConnected) return;
  const { total, racines } = statsRacines;
  const lettres = [...new Set(racines.map((r) => r.racine[0]))].sort((a, b) => a.localeCompare(b, 'ar'));
  zone.innerHTML = `<div class="titre"><h1>Statistiques des racines</h1><span class="resume">${pluriel(racines.length, 'racine')} · ${pluriel(total, 'mot')}</span></div>
    <div class="lettres" lang="ar"><button data-l="" class="actif">tout</button>${lettres.map((l) => `<button data-l="${l}">${l}</button>`).join('')}</div>
    <div class="tableau-cadre"><table class="tableau"><thead><tr><th>#</th><th>Racine</th><th>Occurrences</th><th>Part</th></tr></thead><tbody id="stats-corps"></tbody></table></div>`;
  const dessiner = (l) => {
    $('#stats-corps').innerHTML = racines.map((r, i) => ({ ...r, rang: i + 1 })).filter((r) => !l || r.racine[0] === l)
      .map((r) => `<tr><td>${r.rang}</td><td><a class="ar" lang="ar" href="${lienRequete(`r:${r.racine}`)}">${echapper(r.racine)}</a></td><td>${r.n}</td><td>${(r.part * 100).toFixed(2)} %</td></tr>`).join('');
  };
  zone.querySelectorAll('[data-l]').forEach((b) => b.addEventListener('click', () => {
    zone.querySelectorAll('[data-l]').forEach((x) => x.classList.toggle('actif', x === b));
    dessiner(b.dataset.l);
    $('.tableau-cadre', zone).scrollTop = 0;
  }));
  dessiner('');
}

// Palmarès « Les plus consultés » (journal des clics) : une rubrique à la fois, choisie par une pastille (11 déc. 2026) ;
// toutes les pages de la Biblio y sont, même vides. Caché s'il est indisponible.
let rubriquePalmares = 'versets'; // gardée pendant la visite ; '' : liste repliée
async function afficherPalmares(zone) {
  let p;
  try { p = await chargerPalmares(); } catch (e) { console.warn('Palmarès indisponible :', e?.message || e); return; }
  if (!zone.isConnected) return;
  const lignes = (liste, lien) => (liste || []).map((x) => {
    const { href, texte } = lien(x);
    return { n: x.n, html: `<li><a href="${href}" dir="auto">${echapper(texte)}</a> <span class="clics" title="${libelleCompteur(x.cle, x.n)}">${abreger(x.n)}</span></li>` };
  });
  const titrees = (liste, route) => lignes(liste, (x) => ({ href: `#/${route}/${encodeURIComponent(x.adresse)}`, texte: x.titre }));
  const biblio = (type) => titrees((p?.biblio || []).filter((x) => x.type === type), 'biblio');
  const rubriques = [
    ['versets', 'Versets', lignes(p?.versets, (x) => ({ href: lienRequete(x.cle.slice(7)), texte: x.cle.slice(7) })), true],
    ['recherches', 'Recherches', lignes(p?.recherches, (x) => ({ href: lienRequete(requeteDeCle(x.cle)), texte: requeteDeCle(x.cle) })), true],
    ['lexique', 'Lexique', lignes(p?.lexique, (x) => ({ href: `#/lexique/${encodeURIComponent(x.cle.slice(8))}`, texte: x.cle.slice(8) })), true],
    ['forum', 'Discussions', titrees(p?.fils, 'discussion')],
    ['temoignages', 'Témoignages', titrees(p?.temoignages, 'temoignage')],
    ['articles', 'Articles', [...titrees(p?.articles, 'article'), ...biblio('article')].sort((a, b) => b.n - a.n).slice(0, 10)],
    ['livres', 'Livres', biblio('livre')], ['audio', 'Audio', biblio('audio')], ['video', 'Vidéo', biblio('video')], ['sites', 'Sites', biblio('site')],
    ['iqra', 'Iqraʾ', lignes((p?.iqra || []).filter((x) => PAGES_IQRA[x.cle.slice(5)]), (x) => { const g = PAGES_IQRA[x.cle.slice(5)]; return { href: g.href, texte: g.nom }; })],
  ];
  const dessiner = () => {
    const r = rubriques.find(([k]) => k === rubriquePalmares);
    zone.innerHTML = `<div class="palmares-titre"><h2>Les plus consultés</h2>${ampouleTitre('Les plus consultés', 'Une personne compte une fois par visite du site ; visiteurs compris. Touchez une rubrique pour l\'ouvrir, encore une fois pour la replier.')}</div>
      <div class="filtres">${rubriques.map(([k, nom]) => `<button type="button" data-palmares="${k}" class="${k === rubriquePalmares ? 'actif' : ''}" aria-expanded="${k === rubriquePalmares}">${nom}</button>`).join('')}</div>
      ${!r ? '' : r[2].length ? `<ol class="${r[3] ? 'courts' : ''}">${r[2].map((x) => x.html).join('')}</ol>` : '<p class="aide palmares-vide">Rien pour l\'instant.</p>'}`;
    zone.hidden = false;
  };
  zone.addEventListener('click', (e) => {
    const b = e.target.closest('[data-palmares]');
    if (!b) return;
    const k = b.dataset.palmares;
    rubriquePalmares = k === rubriquePalmares ? '' : k;
    dessiner();
    zone.querySelector(`[data-palmares="${k}"]`).focus({ preventScroll: true }); // la rubrique redessinée garde le focus
  });
  dessiner();
}

// ---------- Aide (#/aide) ----------
// Aide (#/aide) : textes dans aide-textes.js (une rubrique par entrée du menu, dans son ordre ; tutoiement, 11 déc. 2026).
// Méthode de Tafsir (#/tafsir/methode) : méthode, « Je veux… » et FAQ, textes validés par l'auteur le 11 déc. 2026.
// Les liens de sommaire (data-aide-vers) font défiler sans changer d'adresse.
function lierSommaire() {
  contenu.querySelectorAll('[data-aide-vers]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    const cible = a.dataset.aideVers === 'haut' ? contenu.querySelector('.aide-sommaire') : contenu.querySelector(`#aide-${a.dataset.aideVers}`);
    const rubrique = cible?.closest('details');
    if (rubrique) rubrique.open = true; // une rubrique fermée s'ouvre quand on la choisit
    cible?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }));
}
// FAQ (#/aide/faq, 13 déc. 2026) : l'ancienne page Méthode de Tafsir (#/tafsir/methode, qui y mène toujours).
async function vueMethode(actuelle = () => true) {
  const { methodeHtml } = await import('./aide-textes.js');
  if (!actuelle()) return;
  document.title = 'FAQ — Aide — Alfamous';
  contenu.innerHTML = `<div class="titre"><h1>${titreService('#/aide/faq')}</h1><span class="resume">foire aux questions</span></div>${methodeHtml()}`;
  lierSommaire();
}

// « Enregistrer ma voix » (#/voix), page du bandeau d'iqraʾ : la fenêtre d'enregistrement s'ouvre d'elle-même pour un
// membre (une fois par visite de la page) ; un visiteur est invité à se connecter.
function vueVoix() {
  document.title = 'Enregistrer ma voix — iqraʾ — Alfamous';
  const membre = session.utilisateur && session.niveau >= 1;
  contenu.innerHTML = `<div class="titre"><h1>${titreService('#/voix', 'Enregistrer ma voix')}</h1>${ampouleTitre('Enregistrer ma voix', `Votre voix rejoint la banque des <a href="#/sons">sons</a> : les 196 syllabes, les mots du Coran, ou ce que vous voulez (mode Libre). Chaque enregistrement dure 10 secondes au plus, il est public et signé de votre nom.`)}</div>
    ${membre
    ? '<p><button type="button" class="btn principal" data-sons="serie">🎙 Ouvrir l\'enregistreur</button></p>'
    : session.utilisateur
      ? '<p class="aide">Vérifiez votre courriel pour enregistrer votre voix. <button type="button" class="lien-bouton" data-compte="verifier">Que faire ?</button></p>'
      : `<p class="aide">Pour enregistrer votre voix, connectez-vous avec un compte au courriel vérifié.</p>
        <p><button type="button" class="btn principal" data-compte="connexion">Se connecter</button>
        <button type="button" class="btn" data-compte="inscription">Créer un compte</button></p>`}`;
  if (membre) fenetreSerie({ apres: null }).catch((e) => console.error('Enregistreur :', e));
}

async function vueAide(actuelle = () => true) {
  const [{ rubriquesAide, carteMenuHtml }, { COURRIEL_CONTACT }] = await Promise.all([import('./aide-textes.js'), import('./contact.js')]);
  if (!actuelle()) return;
  const rubriques = rubriquesAide({ courriel: COURRIEL_CONTACT });
  // Une commande : son nom, ce qu'elle fait, le détail replié, puis la page (ou le cadenas et « Se connecter »).
  const [action, libelle] = session.utilisateur ? ['verifier', 'Vérifier mon courriel'] : ['connexion', 'Se connecter'];
  const commande = (r, c) => {
    const ouvert = permis(c, session.niveau);
    const lien = ouvert ? (c.adr === '#/aide' ? '' : `<a href="${c.adr}" data-service="${c.adr}">Ouvrir la page</a>`)
      : c.role === 'membre' ? `<button type="button" class="lien-bouton" data-compte="${action}">${libelle}</button>` : '';
    return `<article class="aide-entree" id="aide-${c.ancre}"><h3><span aria-hidden="true">${c.ico}</span> ${c.titre}${ouvert ? '' : ' <span role="img" aria-label="réservé">🔒</span>'}</h3>
      <p>${c.desc}.</p>${c.details.length ? `<details class="aide-detail"><summary>En détail</summary>${c.details.map(([t, html]) => `${c.details.length > 1 ? `<h4>${t}</h4>` : ''}${html}`).join('')}</details>` : ''}
      ${lien ? `<p class="aide-ouvrir" data-rubrique="${r.id}">${lien}</p>` : ''}</article>`;
  };
  contenu.innerHTML = `<div class="titre"><h1>${titreService('#/aide')}</h1><span class="resume">les rubriques du menu · <a href="#/aide/faq">FAQ (méthode et questions fréquentes)</a> · <a href="#/apropos">À propos d'Alfamous</a></span></div>
    <nav class="filtres aide-sommaire" aria-label="Sommaire de l'aide">${rubriques.map((r) => `<a class="filtre" href="#/aide" data-aide-vers="${r.id}"><span aria-hidden="true">${r.icone}</span> ${r.titre}</a>`).join('')}</nav>
    <details class="carte-cadre"><summary><h2 class="carte-titre">Carte du menu</h2></summary>${carteMenuHtml()}</details>
    <div class="aide-page">${rubriques.map((r, i) => `<details class="aide-rubrique" id="aide-${r.id}"${i ? '' : ' open'}>
      <summary><h2><span aria-hidden="true">${r.icone}</span> ${r.titre}</h2></summary>
      ${r.commandes.map((c) => commande(r, c)).join('')}
      ${r.renvois.length ? `<p class="aide-renvois">Expliqué plus haut : ${r.renvois.map((c) => `<a href="#/aide" data-aide-vers="${c.ancre}">${c.titre}</a>`).join(' · ')}</p>` : ''}
      <p class="aide-haut"><a href="#/aide" data-aide-vers="haut">↑ Sommaire</a></p></details>`).join('')}</div>`;
  lierSommaire();
}

// ---------- À propos (#/apropos) ----------
// Mission du projet ; mot maître : chokr (شكر), antonyme de kofr (كفر). Texte rédigé avec Claude Auteur (projet
// claude.ai de l'auteur, 2 déc. 2026) d'après les définitions et l'article « Kofr VS Chokr » de l'auteur. Versets
// vérifiés dans donnees/texte (identiques) ; les 7 versets qui réunissent les deux racines viennent de racines.json.
// Traductions : traduction de travail (شكر = manifester, كفر = voiler), à valider par l'auteur.
const VERSETS_CHOKR_KOFR = ['2:152', '5:89', '14:7', '27:40', '31:12', '39:7', '76:3'];
function vueAPropos() {
  const verset = (ref, ar, fr) => `<figure class="apropos-verset"><blockquote lang="ar" dir="rtl">${ar}</blockquote>
      <figcaption>« ${fr} » (<a href="${lienRequete(ref)}">${ref}</a>)</figcaption></figure>`;
  contenu.innerHTML = `<div class="titre"><h1>${titreService('#/apropos', 'À propos d\'Alfamous')}</h1><span class="resume">l'atelier du codex</span></div>
    <div class="aide-page apropos">
      <p class="apropos-mot"><bdi lang="ar">شُكْر</bdi> <span class="discret">chokr</span> ≠ <bdi lang="ar">كُفْر</bdi> <span class="discret">kofr</span></p>
      <h2>Le mot maître : chokr et kofr</h2>
      <p>Dans le Coran, chokr (<a href="#/lexique/%D8%B4%D9%83%D8%B1" lang="ar">شكر</a>) a un contraire constant : kofr
        (<a href="#/lexique/%D9%83%D9%81%D8%B1" lang="ar">كفر</a>). <b>Sept versets</b> réunissent les deux racines
        (${VERSETS_CHOKR_KOFR.map((r) => `<a href="${lienRequete(r)}">${r}</a>`).join(', ')}). Si le kofr consiste à <b>voiler la vérité</b>,
        le chokr n'est pas d'abord un « merci » : c'est <b>rendre visible le bien reçu, répandre la vérité, diffuser la science</b>.
        Le texte pose lui-même l'alternative :</p>
      ${verset('2:152', 'فَٱذْكُرُونِىٓ أَذْكُرْكُمْ وَٱشْكُرُوا۟ لِى وَلَا تَكْفُرُونِ', 'Souvenez-vous de Moi, Je Me souviendrai de vous ; manifestez pour Moi (<i>waškurū lī</i>) et ne voilez pas (<i>walā takfurūni</i>).')}
      ${verset('14:7', 'وَإِذْ تَأَذَّنَ رَبُّكُمْ لَئِن شَكَرْتُمْ لَأَزِيدَنَّكُمْ وَلَئِن كَفَرْتُمْ إِنَّ عَذَابِى لَشَدِيدٌ', 'Et lorsque votre Seigneur annonça : si vous manifestez (<i>šakartum</i>), Je vous donnerai davantage ; si vous voilez (<i>kafartum</i>), Mon châtiment est rude.')}
      ${verset('76:3', 'إِنَّا هَدَيْنَٰهُ ٱلسَّبِيلَ إِمَّا شَاكِرًا وَإِمَّا كَفُورًا', 'Nous lui avons montré le chemin : qu\'il soit manifestant (<i>šākiran</i>) ou voilant (<i>kafūran</i>).')}
      <p>Le choix est donc simple : montrer ce que l'on a reçu, ou le couvrir.</p>
      <h2>La mission d'Alfamous</h2>
      <p>Alfamous est un <b>atelier de chokr</b>. Il met le texte du Coran à la portée de chacun, pour qu'on le lise par lui-même :
        recherche par verset, par mot et par racine, mot à mot, racines voisines, sons du Coran de la lettre au texte. Le sens d'un mot
        se cherche dans ses occurrences, pas dans ce qu'on en a dit. Ce qu'on y trouve ne reste pas caché : lexique et commentaires
        signés, articles, forum, Biblio de ressources gratuites, témoignages. Le code lui-même est ouvert (licence GPL v3) : rien n'est
        voilé, pas même l'outil.</p>
      <h2>Comment y prendre part</h2>
      <h3>Chercher</h3>
      <ul><li>lancer une recherche par verset, mot ou racine ;</li>
        <li>suivre un mot dans toutes ses occurrences et dans ses racines voisines.</li></ul>
      <h3>Comprendre</h3>
      <ul><li>lire le mot à mot, écouter le texte, apprendre les sons de la lettre au verset ;</li>
        <li>comparer, douter, vérifier avant de conclure.</li></ul>
      <h3>Partager</h3>
      <ul><li>proposer au <a href="#/lexique">lexique</a> votre interprétation d'un mot, en la signant ;</li>
        <li>commenter un verset ou un <a href="#/articles">article</a> ;</li>
        <li>enregistrer votre voix dans la banque des <a href="#/sons">sons</a> ;</li>
        <li>témoigner de ce que cette lecture a changé pour vous (<a href="#/temoignages">Témoignages</a>).</li></ul>
      <p><b>Chaque recherche partagée est un acte de chokr : la vérité reçue, rendue visible.</b></p>
      <p class="apropos-partager">${boutonPartagerApp({ classe: 'btn principal' })}</p>
      <h2>Installer et lire sans réseau</h2>
      <p>Alfamous s'installe comme une application, avec son icône sur l'écran d'accueil d'un téléphone, d'une tablette ou
        d'un ordinateur. Le <b>Coran</b> (texte, mot à mot, racines, recherche) et <b>iqraʾ</b> marchent alors <b>sans connexion</b> :
        pratique pour les enfants, en voyage ou là où le réseau manque.</p>
      <div id="hors-ligne" class="hors-ligne-zone"></div>
      <div id="mesure-vitesse" class="mesure-vitesse"></div>
      <ul><li><b>iPhone, iPad</b> (Safari, Chrome) : bouton Partager, puis « Sur l'écran d'accueil ».</li>
        <li><b>Android, ordinateur</b> (Chrome, Edge) : bouton « Installer » ci-dessus, ou menu du navigateur, « Installer l'application ».</li>
        <li>Sans réseau, les articles, témoignages, notes, fils du forum et commentaires <b>déjà lus</b> (ou gardés ci-dessus) restent
          lisibles. Vos <b>notes</b> et <b>commentaires</b> écrits sans réseau partent seuls au retour de la connexion (compteur ⏳ en
          haut) ; un témoignage ou un message reste gardé sur l'appareil, à envoyer une fois connecté. Les récitateurs d'EveryAyah, un lien
          personnel et les voix des membres demandent le réseau ; votre récitation réglée sur l'appareil (Tafsir › Mes données › Ma récitation)
          marche sans réseau ; la voix de synthèse dépend de l'appareil.</li></ul>
      <h2>Sources et remerciements</h2>
      <p>Alfamous rend visible le travail d'autres que lui : le voici, avec gratitude.</p>
      <ul class="apropos-sources">
        <li><b>Texte du Coran</b> : graphie uthmanie du <a href="https://tanzil.net/">projet Tanzil</a> (Tanzil Quran Text, licence
          Creative Commons Attribution 3.0), reproduite sans modification.</li>
        <li><b>Interprétations Tanzil</b> (niveau 1, non vérifiées) : textes publiés par
          <a href="https://tanzil.net/trans/">tanzil.net</a>, chacun sous les conditions de son auteur (usage non commercial).</li>
        <li><b>Récitations</b> : diffusées verset par verset par <a href="https://everyayah.com/">EveryAyah</a>, lues sur place et sans modification,
          pour un usage gratuit et non commercial. Alfamous n'en héberge aucune copie. Chaque récitation reste la propriété de son
          récitateur et de son éditeur. Chaque membre peut aussi indiquer la sienne (Tafsir › Mes données).</li>
        <li><b>Audio des mots</b> : <a href="https://quran.foundation/">Quran Foundation</a>, avec son autorisation écrite ; un mot à la
          fois ou un verset mot à mot, pour les membres connectés. Alfamous n'en héberge aucune copie.</li>
        <li><b>Mot à mot et racines</b> : classeur Lexique-Coran de l'auteur d'Alfamous ; translittération calculée par Alfamous.</li>
        <li><b>Polices</b> : Amiri (Khaled Hosny), Noto Sans Tifinagh (Google) et Source Sans 3 (Adobe), sous licence SIL Open Font
          License, servies par Google Fonts.</li>
        <li><b>Voix des membres</b> (banque de voix des <a href="#/sons">sons</a>) : <span id="apropos-voix" class="discret">…</span></li>
        <li><b>Les membres</b> : interprétations du <a href="#/lexique">lexique</a>, commentaires, <a href="#/articles">articles</a>,
          <a href="#/discussions">discussions</a> et <a href="#/temoignages">témoignages</a>, chacun signé de son auteur.</li>
      </ul>
      <p class="discret">Code ouvert (licence GPL v3) : <a href="https://github.com/amhanathali/alfamous1">source</a> ·
        <a href="#/aide">Aide</a> · <a href="#/contact">Contact</a></p>
    </div>`;
  sommaireAPropos();
  remercierVoix();
  zoneHorsLigne();
  zoneMesure();
}

// À propos › « Mesurer la vitesse » (lenteur de l'application installée sur iPhone, 8 déc. 2026). La mesure parcourt
// plusieurs pages puis revient ici : le dernier résultat est gardé pour la visite (sessionStorage) et réaffiché.
const CLE_MESURE = 'alfamous-mesure-vitesse';
// Réglage de connexion (diagnostic iPhone du chantier D) : trois choix, puis « Appliquer et recharger ».
function formReglage() {
  const r = reglageConnexion();
  const choix = (nom, options) => `<select name="${nom}">${options.map(([v, t]) => `<option value="${v}"${r[nom] === v ? ' selected' : ''}>${t}${REGLAGE_DEFAUT[nom] === v ? ' (par défaut)' : ''}</option>`).join('')}</select>`;
  const modifie = Object.keys(REGLAGE_DEFAUT).some((k) => r[k] !== REGLAGE_DEFAUT[k]);
  return `<form class="reglage-connexion" data-reglage>
    <p><b>Réglage de connexion</b>${modifie ? ' <span class="etat brouillon">modifié</span>' : ''} ${ampouleTitre('Réglage de connexion', `Pour trouver pourquoi Firestore ne répond pas dans l'application installée sur iPhone. Changez un seul choix, touchez « Appliquer et recharger », puis relancez la mesure : la ligne « Connexion » du résultat dit si la lecture répond. Copie locale : ce qui a été lu reste lisible sans réseau (« aucune » : plus de lecture hors connexion tant que ce choix reste). Canal : connexion continue, ou interrogations successives (plus lent, mais passe partout). Session : où votre connexion au compte est gardée. Le réglage ne vaut que pour cet appareil ; « Par défaut » revient au fonctionnement habituel.`)}</p>
    <label>Copie locale ${choix('cache', [['onglets', 'partagée entre onglets'], ['un', 'un seul onglet'], ['aucune', 'aucune']])}</label>
    <label>Canal ${choix('canal', [['continu', 'continu'], ['interrogation', 'interrogations successives']])}</label>
    <label>Session ${choix('session', [['indexeddb', 'IndexedDB'], ['local', 'stockage local']])}</label>
    <p><button type="button" class="btn" data-appliquer>Appliquer et recharger</button>${modifie ? ' <button type="button" class="lien-bouton" data-defaut>Par défaut</button>' : ''} <span class="discret" data-reglage-msg role="status"></span></p>
  </form>`;
}
function zoneMesure() {
  const zone = contenu.querySelector('#mesure-vitesse');
  if (!zone) return;
  let dernier = '';
  try { dernier = sessionStorage.getItem(CLE_MESURE) || ''; } catch { /* rien */ }
  zone.innerHTML = `<p><button type="button" class="btn" data-mesurer><span aria-hidden="true">⏱</span> Mesurer la vitesse</button>
    ${ampouleTitre('Mesurer la vitesse', `Ouvre huit pages deux fois (Coran, recherche, Lexique, Versets, Articles, iqraʾ) et chronomètre chacune (environ 30 s). Lancez la mesure dans l'application installée, puis dans le navigateur, et envoyez les deux résultats (bouton Copier).`)}</p>
    ${dernier ? `<pre class="mesure-resultat">${echapper(dernier)}</pre><p><button type="button" class="btn" data-mesure-copier>Copier le résultat</button> <span class="discret" data-mesure-msg role="status"></span></p>` : ''}
    ${formReglage()}`;
  zone.querySelector('[data-mesurer]').addEventListener('click', async (e) => {
    e.currentTarget.disabled = true;
    const { mesurerVitesse } = await import('./mesure-vitesse.js');
    const etat = document.createElement('div');
    etat.className = 'bandeau-app mesure-en-cours';
    etat.setAttribute('role', 'status');
    document.body.append(etat);
    try {
      const rapport = await mesurerVitesse((t) => { etat.textContent = `⏱ Mesure en cours : ${t}`; });
      try { sessionStorage.setItem(CLE_MESURE, rapport); } catch { /* rien */ }
    } finally { etat.remove(); }
    // Retour à l'À propos, qui réaffiche le résultat gardé.
    location.hash = '#/apropos';
    for (let i = 0; i < 100 && !contenu.querySelector('.mesure-resultat'); i++) await new Promise((r) => setTimeout(r, 30));
    contenu.querySelector('#mesure-vitesse')?.scrollIntoView({ block: 'center' });
  });
  // Réglage de connexion : gardé sur l'appareil, appliqué au rechargement (Firebase ne se règle qu'au démarrage).
  // Boutons simples (pas d'envoi de formulaire : sur l'iPhone, le choix n'était pas enregistré) ; le réglage enregistré
  // est relu et affiché avant le rechargement.
  const form = zone.querySelector('[data-reglage]');
  form?.addEventListener('submit', (e) => e.preventDefault());
  const appliquer = (defaut) => {
    const val = (nom) => form.querySelector(`select[name="${nom}"]`).value;
    const r = defaut ? { ...REGLAGE_DEFAUT } : { cache: val('cache'), canal: val('canal'), session: val('session') };
    const msg = form.querySelector('[data-reglage-msg]');
    try {
      if (Object.keys(REGLAGE_DEFAUT).every((k) => r[k] === REGLAGE_DEFAUT[k])) localStorage.removeItem(CLE_REGLAGE);
      else localStorage.setItem(CLE_REGLAGE, JSON.stringify(r));
    } catch (err) { msg.textContent = `Réglage non enregistré : ${err.message}`; return; }
    const lu = reglageConnexion();
    msg.textContent = `Enregistré : copie ${lu.cache} · canal ${lu.canal} · session ${lu.session}. Rechargement…`;
    try { sessionStorage.removeItem(CLE_MESURE); } catch { /* rien */ }
    setTimeout(() => location.reload(), 800);
  };
  form?.querySelector('[data-appliquer]')?.addEventListener('click', () => appliquer(false));
  form?.querySelector('[data-defaut]')?.addEventListener('click', () => appliquer(true));
  zone.querySelector('[data-mesure-copier]')?.addEventListener('click', async () => {
    const msg = zone.querySelector('[data-mesure-msg]');
    try { await navigator.clipboard.writeText(dernier); msg.textContent = 'Copié.'; } catch { msg.textContent = 'Copie impossible : sélectionnez le texte ci-dessus.'; }
  });
}

// Sommaire en tête de l'À propos, comme pour l'Aide (demande de l'auteur, 3 déc. 2026). Il est tiré de la page : chaque
// <h2> ouvre une rubrique (section numérotée) ; ses <h3> et, pour les sources, le nom en gras de chaque ligne
// deviennent les sous-rubriques. Les liens font défiler la page sans changer d'adresse (#/apropos reste l'adresse).
const ICONES_APROPOS = { 'Le mot maître : chokr et kofr': '🔑', "La mission d'Alfamous": '🎯', 'Comment y prendre part': '🤝', 'Installer et lire sans réseau': '📲', 'Sources et remerciements': '🙏' };
function sommaireAPropos() {
  const page = contenu.querySelector('.apropos');
  if (!page) return;
  const rubriques = [];
  let section = null;
  for (const el of [...page.children]) {
    if (el.tagName === 'H2') {
      const titre = el.textContent.trim();
      section = document.createElement('section');
      section.className = 'aide-rubrique';
      section.id = `apropos-${rubriques.length}`;
      el.before(section);
      const icone = ICONES_APROPOS[titre] || '•';
      el.insertAdjacentHTML('afterbegin', `<span aria-hidden="true">${icone}</span> `);
      rubriques.push({ id: section.id, titre, icone, sous: [] });
    }
    if (!section || el.classList.contains('discret')) continue; // la ligne « Code ouvert » reste en pied de page
    section.append(el);
    const r = rubriques[rubriques.length - 1];
    const cibles = el.tagName === 'H3' ? [[el, el.textContent]] : el.matches('.apropos-sources') ? [...el.children].map((li) => [li, li.querySelector('b')?.textContent]) : [];
    for (const [c, t] of cibles) if (t) { c.id = `${r.id}-${r.sous.length}`; r.sous.push([c.id, t.trim()]); }
  }
  page.querySelectorAll('.aide-rubrique').forEach((s) => s.insertAdjacentHTML('beforeend', '<p class="aide-haut"><a href="#/apropos" data-apropos-vers="haut">↑ Sommaire</a></p>'));
  page.insertAdjacentHTML('beforebegin', `<nav class="aide-sommaire" aria-label="Sommaire de la page À propos">${rubriques.map((r) => `<div>
    <a href="#/apropos" data-apropos-vers="${r.id}"><span aria-hidden="true">${r.icone}</span> ${echapper(r.titre)}</a>
    <span class="aide-sous">${r.sous.map(([id, t]) => `<a href="#/apropos" data-apropos-vers="${id}">${echapper(t)}</a>`).join(' · ')}</span></div>`).join('')}</nav>`);
  // Le mot maître (chokr ≠ kofr) reste en tête, au-dessus du sommaire
  const mot = page.querySelector('.apropos-mot');
  if (mot) contenu.querySelector('.aide-sommaire').before(mot);
  contenu.querySelectorAll('[data-apropos-vers]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    const v = a.dataset.aproposVers;
    const cible = contenu.querySelector(v === 'haut' ? '.aide-sommaire' : `#${v}`);
    if (!cible) return;
    cible.scrollIntoView({ block: 'start', behavior: 'smooth' });
    // Une zone remplie après coup (Garder le Coran, mesure…) peut allonger la page pendant le défilement : à la fin,
    // la rubrique est recalée (sans animation) si elle n'est plus à sa place.
    const haut = cible.getBoundingClientRect().top + scrollY;
    const recaler = () => { if (Math.abs(cible.getBoundingClientRect().top + scrollY - haut) > 8) cible.scrollIntoView({ block: 'start' }); };
    if ('onscrollend' in window) window.addEventListener('scrollend', recaler, { once: true }); else setTimeout(recaler, 1200);
  }));
}

// À propos › Installer et lire sans réseau : bouton « Installer » (selon l'appareil) et « Garder le Coran ».
let desabonnerHorsLigne = null;
async function zoneHorsLigne() {
  const zone = contenu.querySelector('#hors-ligne');
  if (!zone) return;
  desabonnerHorsLigne?.();
  let progres = '';
  const dessiner = async () => {
    if (!zone.isConnected) { desabonnerHorsLigne?.(); return; }
    const garde = await coranGarde();
    const installee = estInstallee();
    zone.innerHTML = `<p>${installee ? '<span aria-hidden="true">✅</span> Application installée.' : boutonInstaller()}</p>
      <p>${garde ? '<span aria-hidden="true">✅</span> Le Coran est gardé sur cet appareil : il se lit sans réseau.'
        : progres ? `<span aria-hidden="true">⏳</span> Téléchargement du Coran : ${progres}`
          : `<button type="button" class="btn" data-garder><span aria-hidden="true">📥</span> Garder le Coran sur cet appareil</button>
             <span class="discret">environ 9 Mo${installee ? ', fait d’office dans l’application installée' : ''}</span>`}</p>
      <p data-communaute>${zoneCommunaute()}</p>`;
    lierCommunaute(zone.querySelector('[data-communaute]'));
    zone.querySelector('[data-garder]')?.addEventListener('click', async () => {
      progres = '0 %';
      dessiner();
      try {
        await garderLeCoran((f, t) => { progres = `${Math.round((f / t) * 100)} %`; const p = zone.querySelector('p:last-child'); if (p && !p.querySelector('button')) p.innerHTML = `<span aria-hidden="true">⏳</span> Téléchargement du Coran : ${progres}`; });
      } catch (e) { progres = ''; zone.insertAdjacentHTML('beforeend', `<p class="message erreur">${echapper(e.message)}</p>`); return; }
      progres = '';
      dessiner();
    });
  };
  desabonnerHorsLigne = surChangementHorsLigne(dessiner);
  await dessiner();
}

// À propos › « Garder les articles et témoignages » (robustesse, 7 déc. 2026) : textes d'abord (quelques Mo), puis les
// images sur demande, leur nombre annoncé ; poids gardé affiché ; mis à jour seul au retour du réseau.
const mo = (o) => `${(o / 1048576).toLocaleString('fr', { maximumFractionDigits: 1 })} Mo`;
function zoneCommunaute(progres = '') {
  if (progres) return `<span aria-hidden="true">⏳</span> ${echapper(progres)}`;
  const e = etatGarde();
  if (!e) {
    return `<button type="button" class="btn" data-garder-communaute><span aria-hidden="true">📥</span> Garder les articles et témoignages</button>
      <span class="discret">textes seulement (quelques Mo) ; les images vous seront proposées ensuite</span>`;
  }
  const images = e.avecImages
    ? ` ; images : ${e.imagesGardees} gardée${e.imagesGardees > 1 ? 's' : ''} (${mo(e.octets || 0)})${e.imagesRefusees ? `, ${e.imagesRefusees} visible${e.imagesRefusees > 1 ? 's' : ''} en ligne seulement (le site d'origine refuse la copie)` : ''}`
    : '';
  return `<span aria-hidden="true">✅</span> Articles (${e.articles}) et témoignages (${e.temoignages}) gardés sur cet appareil, mis à jour le ${new Date(e.le).toLocaleDateString('fr')}${images}.
    ${!e.avecImages && e.images ? `<button type="button" class="btn" data-garder-images>Garder aussi les ${e.images} images</button>` : ''}
    <button type="button" class="lien-bouton" data-garder-communaute>Mettre à jour</button>`;
}
function lierCommunaute(p) {
  const dire = (t) => { p.innerHTML = zoneCommunaute(t); };
  const erreur = (err) => { p.innerHTML = zoneCommunaute(); p.insertAdjacentHTML('beforeend', ` <span class="message erreur">${echapper(messageErreur(err))}</span>`); lierCommunaute(p); };
  p.querySelector('[data-garder-communaute]')?.addEventListener('click', async () => {
    dire('Articles et témoignages : téléchargement…');
    try {
      const avant = etatGarde();
      const { images } = await garderTextes();
      if (avant?.avecImages) await garderImages(images, (f, t) => dire(`Images : ${f} / ${t}`));
    } catch (err) { erreur(err); return; }
    dire(); lierCommunaute(p);
  });
  p.querySelector('[data-garder-images]')?.addEventListener('click', async () => {
    const e = etatGarde();
    try { await garderImages(e?.urls || [], (f, t) => dire(`Images : ${f} / ${t}`)); } catch (err) { erreur(err); return; }
    dire(); lierCommunaute(p);
  });
}

// Remerciements nominatifs : les membres qui ont prêté leur voix, avec leur nombre d'enregistrements.
async function remercierVoix() {
  const zone = contenu.querySelector('#apropos-voix');
  if (!zone) return;
  try {
    const { toutesLesVoix } = await import('./banque-voix.js');
    const { contributeursVoix } = await import('./banque-voix-outils.js');
    const liste = contributeursVoix(await toutesLesVoix());
    zone.innerHTML = liste.length
      ? `merci à ${liste.map((c) => `${echapper(c.nom)} <span class="discret">(${c.n})</span>`).join(', ')}.`
      : 'aucune voix encore : la vôtre peut être la première.';
    zone.classList.remove('discret');
  } catch { zone.textContent = 'liste indisponible pour le moment.'; }
}

function message(html) { contenu.innerHTML = `<p class="message">${html}</p>`; }

// ---------- Routage (#/q/…, #/stats) ----------
// « lecture » : accueil, recherches (#/q/…) et statistiques ; « autre » : onglets qui ont leur propre filtre.
function vueDuLien(h) { return /^#\/(sourates$|apprendre(\/|$|\?)|notes|note\/|forum|fil\/|discussions|discussion\/|membres|atelier($|\?)|idees($|\?)|themes($|\?)|projet\/|moi$|notifications$|propositions$|articles?(\/|$|\?)|temoignages?(\/|$)|biblio(\/|$|\?)|contact(\/|$|\?)|lexique(\/|$)|tafsir(\/|$)|sons(\/|$)|clavier$|voix$|profil\/|aide$|apropos$)/.test(h) ? 'autre' : 'lecture'; }
// Garde de navigation (8 déc. 2026, retour de l'auteur, chantier D) : une page lente (ex. un article) qui finit de
// charger après un changement d'onglet écrivait encore dans #contenu, par-dessus la page demandée, puis son erreur
// (« Service injoignable ») et son retour en haut. Chaque onglet reçoit désormais sa propre zone (.vue-page) : quand on
// change d'onglet, l'ancienne zone est retirée de la page et ce qu'une requête en retard y écrit ne se voit plus ;
// l'erreur et le défilement d'une navigation dépassée sont ignorés. Les requêtes Firestore en cours ne s'annulent pas
// (le SDK ne le permet pas), mais leur résultat ne s'affiche plus.
let navigation = 0;
function nouvellePage() {
  const page = document.createElement('div');
  page.className = 'vue-page';
  page.innerHTML = '<p class="message chargement">Chargement…</p>';
  contenu.replaceChildren(page);
  return page;
}
// Pages chargées à la demande (démarrage plus léger, lot H de l'audit, 21 déc. 2026) : leur code n'est lu qu'à la
// première visite ; il reste gardé sur l'appareil pour la lecture hors connexion (sw.js).
const estRouteProfil = (hash) => /^#\/profil\//.test(hash);
let membresPret = false;
async function chargerMembres() {
  const m = await import('./membres.js');
  if (!membresPret) { m.initMembres(contenu); membresPret = true; }
  return m;
}
async function chargerTafsir() {
  const m = await import('./tafsir.js');
  m.definirRenduVerset(carteDuVerset);
  return m;
}
// Une page différée : l'emplacement d'abord (« Chargement… »), le code ensuite ; rien si l'on a changé de page entre-temps.
async function pageDifferee(charger, rendre, actuelle) {
  const page = nouvellePage();
  const m = await charger();
  if (actuelle()) await rendre(m, page);
}

async function router() {
  const ancienne = adresseDiscussions(location.hash);
  if (ancienne) { history.replaceState(history.state, '', ancienne); }
  const nav = ++navigation;
  const actuelle = () => nav === navigation;
  fiche.hidden = true;
  // Champ principal et réglages visibles seulement dans Lecture (même calcul que dans index.html).
  document.documentElement.dataset.vue = vueDuLien(location.hash);
  placerRecherche(false); // la recherche retourne dans l'en-tête ; l'accueil la reprend (accueil.js)
  menuNotes();
  // Mes Notes et Discussions (#/notes, #/note/…, #/discussions, #/discussion/… ; anciennes #/forum, #/fil/… renvoyées)
  if (/^#\/(notes|note\/|forum|fil\/|discussions|discussion\/)/.test(location.hash)) {
    $('#requete').value = ''; majChamp();
    try { await routeNotes(nouvellePage()); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  // 👤 Mon compte (#/moi) : nom, statut, Mon compte, Qui suis-je, Membres (admin), Se déconnecter (moi.js)
  if (estRouteMoi(location.hash)) {
    $('#requete').value = ''; majChamp();
    routeMoi(contenu); window.scrollTo(0, 0);
    return;
  }
  // Notifications (#/notifications, bandeau du 👤 ; notifications.js, 8 déc. 2026)
  if (location.hash === '#/notifications') {
    $('#requete').value = ''; majChamp();
    try { await routeNotifications(nouvellePage()); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  // Membres (#/membres, admins seulement)
  if (location.hash === '#/membres') {
    $('#requete').value = ''; majChamp();
    try { await pageDifferee(chargerMembres, (m, page) => m.routeMembres(page), actuelle); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  // Atelier d'interprétation (#/atelier, membres connectés)
  if (/^#\/atelier(\?|$)/.test(location.hash)) {
    $('#requete').value = ''; majChamp();
    try { await pageDifferee(() => import('./atelier.js'), (m, page) => m.routeAtelier(page), actuelle); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  // Carte des thèmes du Coran (#/themes, membres connectés)
  if (/^#\/themes(\?|$)/.test(location.hash)) {
    $('#requete').value = ''; majChamp();
    try { await pageDifferee(() => import('./themes.js'), (m, page) => m.routeThemes(page), actuelle); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  // Idées de projets (#/idees, ouvert à tous)
  if (/^#\/idees(\?|$)/.test(location.hash)) {
    $('#requete').value = ''; majChamp();
    try { await pageDifferee(() => import('./idees.js'), (m, page) => m.routeIdees(page), actuelle); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  // Page d'un projet de recherche (#/projet/<id>, membres connectés)
  if (/^#\/projet\//.test(location.hash)) {
    $('#requete').value = ''; majChamp();
    try { await pageDifferee(() => import('./projet-page.js'), (m, page) => m.routeProjet(page), actuelle); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  // Mes propositions de modification d'articles (#/propositions, lot 5b)
  if (location.hash === '#/propositions') {
    $('#requete').value = ''; majChamp();
    try { await pageDifferee(() => import('./propositions.js'), (m, page) => m.routePropositions(page), actuelle); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  // Articles (#/articles, #/article/<adresse>, #/articles/nouveau, #/article/<id>/modifier)
  if (/^#\/articles?(\/|$|\?)/.test(location.hash)) {
    $('#requete').value = ''; majChamp();
    try { await pageDifferee(() => import('./articles.js'), (m, page) => m.routeArticles(page), actuelle); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  // Témoignages (#/temoignages, #/temoignage/<id>, #/temoignages/nouveau, #/temoignage/<id>/modifier)
  if (/^#\/temoignages?(\/|$)/.test(location.hash)) {
    $('#requete').value = ''; majChamp();
    try { await pageDifferee(() => import('./temoignages.js'), (m, page) => m.routeTemoignages(page), actuelle); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  // Biblio (#/biblio, #/biblio/<id>, #/biblio/proposer, #/biblio/valider, #/biblio/<id>/modifier)
  if (/^#\/biblio(\/|$|\?)/.test(location.hash)) {
    $('#requete').value = ''; majChamp();
    try { await pageDifferee(() => import('./biblio.js'), (m, page) => m.routeBiblio(page), actuelle); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  // Contact (#/contact, #/contact/nouveau, #/contact/message/<id>, #/contact/modifier/<id>)
  if (/^#\/contact(\/|$|\?)/.test(location.hash)) {
    $('#requete').value = ''; majChamp();
    try { await pageDifferee(() => import('./contact.js'), (m, page) => m.routeContact(page), actuelle); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  // Profil public « Qui suis-je » (#/profil/<uid>), ouvert par une mention « @Nom » ou une signature
  if (estRouteProfil(location.hash)) {
    $('#requete').value = ''; majChamp();
    try { await pageDifferee(() => import('./profil.js'), (m, page) => m.routeProfil(page), actuelle); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  compter(cleIqra(location.hash)); // pages d'Iqraʾ : une visite par session et par page
  // Apprendre (#/apprendre, #/apprendre/<n>) : onglet pour un large public, enfants compris
  if (/^#\/apprendre(\/|$|\?)/.test(location.hash)) {
    $('#requete').value = ''; majChamp();
    try { await routeApprendre(nouvellePage()); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  // Clavier parlant et « Enregistrer ma voix » : pages du bandeau d'iqraʾ (4 déc. 2026).
  if (location.hash === '#/clavier') {
    $('#requete').value = ''; majChamp();
    try { await vueClavierParlant(nouvellePage()); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  if (location.hash === '#/voix') { $('#requete').value = ''; majChamp(); vueVoix(); window.scrollTo(0, 0); return; }
  // Sons (#/sons, #/sons/<son>)
  if (/^#\/sons(\/|$)/.test(location.hash)) {
    $('#requete').value = ''; majChamp();
    try { await routeSons(nouvellePage()); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  // Lexique (#/lexique, #/lexique/<clé>)
  if (/^#\/lexique(\/|$)/.test(location.hash)) {
    $('#requete').value = ''; majChamp();
    try { await routeLexique(nouvellePage()); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  // Ancienne adresse de la Méthode (liens partagés, favoris) : la FAQ de l'Aide.
  if (location.hash === '#/tafsir/methode') { location.replace('#/aide/faq'); return; }
  if (location.hash === '#/aide/faq') {
    $('#requete').value = ''; majChamp(); vueMethode(actuelle).catch((e) => { if (actuelle()) erreur(e); }); window.scrollTo(0, 0);
    return;
  }
  // Mes données (#/tafsir/donnees) : export et import des interprétations (versets et lexique).
  if (estMesDonnees(location.hash)) {
    $('#requete').value = ''; majChamp();
    pageDifferee(async () => { await chargerTafsir(); return import('./mes-donnees.js'); }, (m, page) => m.vueDonnees(page), actuelle).catch((e) => { if (actuelle()) erreur(e); }); window.scrollTo(0, 0);
    return;
  }
  // Tafsir (#/tafsir) : liste des versets interprétés ; fiche du verset (#/tafsir/2:255).
  if (/^#\/tafsir(\/|$)/.test(location.hash)) {
    $('#requete').value = ''; majChamp();
    try { await pageDifferee(chargerTafsir, (m, page) => m.routeTafsir(page), actuelle); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  if (location.hash === '#/sourates') {
    $('#requete').value = ''; majChamp(); document.title = 'Sourates — Alfamous';
    try { await vueSourates(); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  if (location.hash === '#/apropos') { $('#requete').value = ''; majChamp(); document.title = 'À propos — Alfamous'; vueAPropos(); window.scrollTo(0, 0); return; }
  if (location.hash === '#/aide') { $('#requete').value = ''; majChamp(); document.title = 'Aide — Alfamous'; vueAide(actuelle).catch((e) => { if (actuelle()) erreur(e); }); window.scrollTo(0, 0); return; }
  if (location.hash === '#/stats') { $('#requete').value = ''; majChamp(); document.title = 'Les mots en chiffres — Alfamous'; return vueStats().catch((e) => { if (actuelle()) erreur(e); }); }
  // « ?v=2:255 » : verset cible (clic sur un mot d'exemple) : la liste des résultats défile jusqu'à lui.
  const m = location.hash.match(/^#\/q\/([^?]*)(?:\?v=(\d{1,3}:\d{1,3}))?$/);
  const q = m ? decodeURIComponent(m[1]).trim() : '';
  const versetCible = m?.[2] ?? null;
  $('#requete').value = q;
  majChamp();
  majBascule();
  try {
    if (!q) { document.title = "Alfamous — l'atelier du codex"; return vueAccueilGuide(contenu); }
    document.title = `${q} — Alfamous`;
    if (sansHistorique) sansHistorique = false; else noterRecherche(q);
    // « Mots entiers » ou « Les interprétations » : un mot arabe qui est aussi une racine est cherché comme mot (« m: »).
    const racines = new Set(Object.keys(await D.racines()));
    const sens = { motsSeulement: options().motEntier || modeRecherche() !== 'coran' };
    // Plusieurs termes : les références (verset, plage, série, sourate, page) forment un ensemble, croisé avec les mots ou racines (lot 2 bis).
    const croisee = analyserCroisee(q, racines, sens);
    if (croisee) return await vueCroisee(croisee);
    const r = analyserRequete(q, racines, sens);
    if (r.type === 'versets') return await vueSourate(r.sourate, r.de, r.a);
    if (r.type === 'sourate') return await vueSourate(r.sourate);
    if (r.type === 'serie') return await vueSerie(r.refs);
    if (r.type === 'page') return await vuePage(r.page);
    // « Le lexique » : mots ou racines, cherchés comme dans la page Lexique (« r: » et « m: » n'y ont pas de sens).
    if (modeRecherche() === 'lexique' && r.termes) return await chercherDansLexique(nouvellePage(), r.termes.join(' '));
    if (r.type === 'racines') return await vueRacines(r.termes);
    if (r.type === 'mots') return await vueMots(r.termes, r.langue);
  } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) { window.scrollTo(0, 0); if (versetCible) allerAuVerset(versetCible); } }
}

async function vueCroisee(c) {
  const d = await versetsDesReferences(c.references);
  if (d.erreur) return message(`<span class="erreur">${echapper(d.erreur)}</span>`); // jamais une référence ignorée en silence
  const rs = { refs: d.refs, libelle: d.libelle, reste: c.reste };
  const r = c.analyse;
  if (modeRecherche() === 'lexique') return chercherDansLexique(nouvellePage(), r.termes.join(' '));
  return r.type === 'racines' ? vueRacines(r.termes, rs) : vueMots(r.termes, r.langue, rs);
}

// Fait défiler les résultats jusqu'au verset cible (en chargeant les versets suivants s'il le faut) et l'encadre.
// Charge les lots de versets jusqu'au verset cible : chaque clic sur « Afficher plus » attend que son lot soit affiché
// (le bouton est alors remplacé), sans quoi un même lot partirait deux fois. S'arrête si le lecteur change de page.
async function allerAuVerset(ref) {
  const adresse = location.hash;
  const fin = Date.now() + 120000;
  while (Date.now() < fin && location.hash === adresse) {
    const carte = contenu.querySelector(`.verset[data-cle="${ref}"]`);
    if (carte) {
      carte.classList.add('cible');
      carte.scrollIntoView({ block: 'center' });
      setTimeout(() => carte.classList.remove('cible'), 4000);
      return;
    }
    const plus = contenu.querySelector('.plus');
    if (!plus) return;
    plus.click();
    while (plus.isConnected && Date.now() < fin) await new Promise((r) => setTimeout(r, 40));
  }
}
function erreur(e) {
  console.error(e);
  // Ancienne version restée ouverte pendant une mise en ligne : on le dit simplement, avec « Recharger » (la saisie des champs à brouillon est gardée).
  if (moduleDePerime(e)) { message(HTML_NOUVELLE_VERSION); contenu.querySelector('[data-recharger]')?.addEventListener('click', () => location.reload()); return; }
  message(`<span class="erreur">Erreur : ${echapper(e.message)}</span>`);
}

// Croix pour effacer le champ de recherche ; « requete-changee » prévient le bouton ▶ Écouter du champ (lecteur.js),
// y compris quand le routeur remplit ou vide le champ. Déclaration de fonction : appelable par le routeur avant cette ligne.
function majChamp() {
  const c = $('#requete');
  $('#effacer').hidden = !c.value;
  // « Lancer la recherche » n'apparaît que s'il y a une saisie (comme « Réciter » dans lecteur.js).
  $('#formulaire .bouton-chercher').hidden = !c.value.trim();
  c.dispatchEvent(new Event('requete-changee'));
}
const champ = $('#requete');
const majCroix = majChamp;
champ.addEventListener('input', majCroix);
$('#effacer').addEventListener('click', () => { champ.value = ''; majCroix(); champ.focus(); });
champ.addEventListener('keydown', (e) => { if (e.key === 'Escape' && champ.value) { e.stopPropagation(); champ.value = ''; majCroix(); } });

$('#formulaire').addEventListener('submit', (e) => {
  e.preventDefault();
  modeForce = null; // une nouvelle saisie repart du Coran
  const cible = lienRequete($('#requete').value.trim());
  if (location.hash === cible) router(); else location.hash = cible;
});
for (const [id, cle] of [['mot-entier', 'motEntier'], ['contigus', 'contigus']]) {
  $(`#${id}`).checked = preferences.lire(cle, '0') === '1';
  $(`#${id}`).addEventListener('change', (e) => { preferences.ecrire(cle, e.target.checked ? '1' : '0'); router(); });
}
// Thème clair ou sombre (nuit) : choisi ici, gardé dans localStorage « theme » ; lu avant l'affichage (index.html).
$('#theme').addEventListener('click', () => {
  const sombre = document.documentElement.dataset.theme
    ? document.documentElement.dataset.theme === 'sombre'
    : matchMedia('(prefers-color-scheme: dark)').matches;
  const nouveau = sombre ? 'clair' : 'sombre';
  document.documentElement.dataset.theme = nouveau;
  preferences.ecrire('theme', nouveau);
});

// Traductions de tanzil.net déployées (Mes traductions, rangées sous les versets). Plus de menu « No Comment » (lot J,
// étape 2, 14 déc. 2026) : la dernière traduction lue dans une rangée sert à la copie des versets (selection.js).
let tanzilDispo = [];
async function appliquerSource() {
  const id = preferences.lire('traduction', '');
  const t = mesTraductions().find((x) => x.id === id);
  traductionActive = t ? { valeur: id, categorie: 'tanzil', id: t.id, nom: t.nom, carte: await D.traduction(t.id).catch(() => new Map()) } : null;
}
async function initTraductions() {
  let parDefaut = [];
  try {
    const [{ traductions, parDefaut: defaut }, deployees] = await Promise.all([D.langues(), D.traductionsDisponibles()]);
    tanzilDispo = traductions.filter((x) => x.actif && deployees.includes(x.id));
    parDefaut = defaut;
  } catch { tanzilDispo = []; }
  const ancien = preferences.lire('traduction', '');
  reglerTraductions(tanzilDispo, parDefaut, sourceDe(ancien)?.categorie === 'tanzil' ? ancien : '');
  await appliquerSource();
}
document.addEventListener('traduction-lue', async (e) => { preferences.ecrire('traduction', e.detail.id); await appliquerSource(); });
// Mes traductions changées : si la traduction de la copie n'y est plus, la copie n'en a plus.
document.addEventListener('traductions-choisies', appliquerSource);

// Changement de page : la fenêtre ouverte (#fenetre) se ferme d'abord, comme les aides et le clavier (audit, lot B,
// 13 déc. 2026 : la fenêtre d'une page restait par-dessus les suivantes après ← ou le geste retour). Seulement sur un
// vrai changement d'adresse : les appels directs au routeur (connexion, interprétation choisie) ne la ferment pas.
// Une fenêtre ouverte par la nouvelle page s'ouvre après, dans le routeur.
window.addEventListener('hashchange', () => {
  if (document.querySelector('#fenetre')?.open) fermerFenetre();
  router();
});
// Fiche du verset (page Tafsir) : la même carte que dans Lecture.
async function carteDuVerset(s, v) {
  const [t, m] = await Promise.all([D.texte(s), D.motsSiPossible(s)]);
  const x = t.versets.find((y) => y.v === v);
  return x ? carteVerset(s, x, m?.versets[v], null) : '';
}
initNavigation();
initConnexionBloquee(); // saisies remises après un rechargement, rappel du réglage « sans copie locale »
initRechercheRepliable();
initAutresRecherche();
initHorsLigne();
initInstallation();
initPartage();
initMotsDePasse();
initGardeCommunaute(); // articles et témoignages gardés : mis à jour au retour du réseau (robustesse, 7 déc. 2026)
initFileAttente(); // Notes et commentaires écrits sans réseau : compteur ⏳, envoi au retour, refus gardés
initCommentaires();
initInterpretations(contenu);
initChamps();
initTailleEditeurs();
initListes();
initClics(contenu);
initNotes(contenu);
initLexique();
initThemesVersets(contenu); // carte des thèmes : « Thème : … » sous un verset seul (lot 2)
initSons();
initApprendre();
initSelectionVoix();
initMentions();
initSite();
initAccueil();
initRangees(contenu);
initPageResultats(contenu);
majBascule();
initHistorique({ lexique: clesLexique, racines: async () => Object.keys(await D.racines()) });
initSelection({ traduction: () => traductionActive });
initProjets(); // projets de recherche : la sélection suit le projet en cours (projets.js)
initResultats(); // une publication devient le résultat du projet en cours
initBarreProjet(); // la barre du bas : projet, aperçu des versets choisis, loupe (barre-projet.js)
initArticlesLiens(contenu);
initCompte();
initNotifications();
initRecitation();
initRecitationCompte();
initMotsAudio();
initLecteur({ contenu, naviguer: (hash) => { if (location.hash === hash) return; sansHistorique = true; location.hash = hash; } })
  .catch((e) => console.error('Lecteur audio :', e));
// Connexion ou déconnexion : menu à jour ; Mes Notes et forum redessinés.
surChangement(() => {
  menuNotes();
  // Accueil (#/) : salutation et tuiles du compte (lot J).
  if (/^(#\/?)?$/.test(location.hash) || /^#\/(notes|note\/|forum|fil\/|discussions|discussion\/|lexique(\/|$)|sons\/|membres$|atelier($|\?)|idees($|\?)|themes($|\?)|projet\/|moi$|propositions$|articles?(\/|$|\?)|temoignages?(\/|$)|biblio(\/|$|\?)|contact(\/|$|\?)|profil\/|voix$)/.test(location.hash)) router();
  // Messages non lus de Contact (pastille de l'onglet) ; la page Contact les compte elle-même.
  if (!/^#\/contact(\/|$|\?)/.test(location.hash)) import('./contact.js').then((m) => m.compterNonLus()).catch((e) => console.warn('Messages non lus :', e));
});
Promise.all([
  initTraductions(),
  D.sourates().then((l) => { nbVersets = [0, ...l.map((x) => x.versets)]; }).catch(() => {}),
]).finally(router);
