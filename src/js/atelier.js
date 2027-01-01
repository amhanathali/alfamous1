// Atelier d'interprétation (ouvert à tous les membres connectés : chacun enrichit les sens des mots et des versets), route #/atelier. Maquette : docs/maquettes/atelier-interpretation.html.
// Un seul écran. Les quatre étapes décrivent le parcours du membre : tu choisis, Alfamous rassemble (sans IA), ton IA étudie
// avec toi, tu publies. Ce lot : la saisie (texte collé, fichier, article, note, page web). Le repérage, la collecte et le
// prompt viennent aux lots suivants.
import { session } from './compte.js';
import { ampouleTitre } from './aides-outils.js';
import { htmlDepot } from './depot-fichier.js';
import { echapper } from './commentaires-format.js';
import { FORMATS_ATELIER, POIDS_MAX_ATELIER } from './atelier-fichier.js';
import { brancherFichier, majCompte } from './atelier-source.js';
import { sourcesHtml, brancherSources } from './atelier-sources.js';
import { LIMITES_ATELIER } from './atelier-outils.js';
import { dossierInitial, dossierHtml, brancherDossier } from './atelier-dossier.js';
import { consignesInitial, brancherConsignes } from './consignes.js';
import { retourInitial, retourHtml, brancherRetour } from './retour-ia.js';
import { cleBrouillon } from './brouillon-local.js';
import { bdiArabe } from './arabe-isole.js';
import { quitterProjet } from './projets.js';
import { reinitialiserChoix } from './atelier-dossier.js';
import { AIDE_PROJETS, listeHtml, chargerProjets, brancherProjetsPage } from './atelier-projets.js';
import { VUES, GENRES, CHAMPS_COURTS, vueDeLAdresse, changerGenre, genreValide } from './atelier-projets-outils.js';
import { titreProjet } from './barre-projet-outils.js';

const sourceVide = () => ({ type: 'texte', ref: '', liste: null, filtre: '', adresse: '', erreur: '' });
// genre : la puce de « Interpréter » ; garde : la saisie et la source des autres puces, jamais effacées.
const etat = { genre: '', garde: {}, texte: '', dossier: dossierInitial(), consignes: consignesInitial(), retour: retourInitial(), source: sourceVide() };
const CLE_GENRE = 'atelier:genre';
// La puce de la dernière fois ; un brouillon « Un texte » gardé sur l'appareil la désigne.
function genreDepart() {
  try {
    const g = localStorage.getItem(CLE_GENRE);
    if (genreValide(g)) return g;
    return localStorage.getItem(cleBrouillon('#/atelier', 'atelier-source')) ? 'texte' : 'racine';
  } catch { return 'racine'; }
}

const AIDE_PAGE = `<p>Tu choisis un texte ou des mots ; Alfamous rassemble les versets, le lexique et les articles liés, sans appeler d’IA ; tu copies le résultat dans ton IA ; puis tu publies ce que tu as trouvé.</p>
  <p>Rien n’est publié tout seul : tu relis et tu valides chaque texte.</p>`;

// Le projet qui avait fourni le texte vient d'être supprimé : un texte resté tel quel s'en va avec lui.
document.addEventListener('atelier-vider-texte', (e) => {
  const g = etat.garde.texte; if (g && g.texte === e.detail.texte) { g.texte = ''; g.source = sourceVide(); }
  if (etat.texte !== e.detail.texte) return;
  etat.texte = '';
  Object.assign(etat.source, { ref: '', depot: null, tacheProjet: '', racineProjet: '', phraseTache: '' });
  const champ = document.querySelector('.atelier-interp textarea[data-champ="texte"]');
  if (champ) { champ.value = ''; champ.dispatchEvent(new Event('input', { bubbles: true })); }
});

export async function routeAtelier(contenu) {
  if (!/^#\/atelier(\?|$)/.test(location.hash)) return false;
  document.title = `${vueDeLAdresse(location.hash) === 'projets' ? 'Mes projets' : 'Atelier d’interprétation'} — Alfamous`;
  if (!session.pret) { contenu.innerHTML = '<p class="message">Chargement…</p>'; return true; }
  const projets = vueDeLAdresse(location.hash) === 'projets';
  if (!session.utilisateur) {
    contenu.innerHTML = `<p class="message">${projets ? 'Connecte-toi pour retrouver tes projets : tes recherches, tes versets et ton dossier sur une même question.' : 'Connecte-toi pour utiliser l’Atelier d’interprétation : tu étudies un mot, une racine ou un verset avec ton IA, puis tu publies ce que tu as trouvé pour enrichir les sens d’Alfamous.'}<br>
      <button class="btn principal" data-compte="connexion">Se connecter</button>
      <button class="btn" data-compte="inscription">Créer un compte</button></p>`;
    return true;
  }
  if (session.niveau < 1) {
    contenu.innerHTML = `<p class="message">Vérifie ton courriel pour ${projets ? 'retrouver tes projets' : 'utiliser l’Atelier d’interprétation'}.
      <button type="button" class="lien-bouton" data-compte="verifier">Que faire ?</button></p>`;
    return true;
  }
  dessiner(contenu);
  return true;
}

// Les deux sous-onglets : la même page, deux adresses.
const ongletsAtelier = (vue) => `<div class="onglets atp-onglets" role="tablist">${VUES.map(([k, n, a]) => `<button type="button" role="tab" class="${vue === k ? 'actif' : ''}" aria-selected="${vue === k}" data-atelier-vue="${a}">${n}</button>`).join('')}</div>`;
function tete(vue) {
  const liste = () => ampouleTitre('Mes projets', AIDE_PROJETS);
  const atelier = () => ampouleTitre('Atelier d’interprétation', AIDE_PAGE);
  return `<div class="titre"><h1>Mes projets</h1>${(vue === 'projets' ? liste : atelier)()}</div>
    ${ongletsAtelier(vue)}`;
}

// « 1. Que veux-tu étudier ? » : les puces, puis le champ court, ou « Un texte » et ses sources.
function saisieHtml() {
  const s = etat.source; const projet = s.type === 'recherches' ? s.projet : null;
  const allume = projet?.genre || etat.genre;
  const court = !projet && CHAMPS_COURTS[etat.genre];
  return `<div class="filtres atelier-choix" role="radiogroup" aria-label="Que veux-tu étudier ?">${GENRES.map(([k, n]) => `<button type="button" role="radio" class="${allume === k ? 'actif' : ''}" aria-checked="${allume === k}" data-genre="${k}">${n}</button>`).join('')}</div>
    ${s.type === 'recherches' ? `<p class="atp-projet" data-projet-repris>${projet ? `Projet : <b dir="auto">${bdiArabe(echapper(titreProjet(projet)))}</b> ` : ''}<button type="button" class="lien-bouton" data-sans-projet>Quitter le projet</button></p>` : ''}
    ${court ? `<label>${court[0]} <small>(${court[1]})</small><input type="text" name="atelier-court" data-champ="texte" data-aide="non" dir="auto" autocomplete="off" maxlength="200" value="${echapper(etat.texte)}"></label>`
    : `${s.type === 'recherches' ? `<div data-zone-source></div>` : sourcesHtml(etat)}
      ${s.type === 'recherches' ? '' : htmlDepot({ nom: 'fichier', accept: FORMATS_ATELIER, titre: 'Dépose un fichier ici', aide: `Word (.docx), PDF, texte (.txt) ou Markdown (.md) · ${POIDS_MAX_ATELIER / 1048576} Mo au plus · son texte arrive dans le champ ci-dessous` })}
      <label>Le texte à étudier<textarea name="texte" data-aide="atelier-source" data-champ="texte" data-brouillon="oui" rows="10">${echapper(etat.texte)}</textarea></label>
      <p class="aide" data-compte-source aria-live="polite"></p>`}`;
}

function dessiner(contenu) {
  brancher(contenu);
  brancherProjetsPage(contenu);
  if (vueDeLAdresse(location.hash) === 'projets') {
    contenu.innerHTML = `<section class="atelier-interp">${tete('projets')}<div data-atp-zone>${listeHtml()}</div></section>`;
    chargerProjets(); // relue à chaque ouverture
    return;
  }
  if (!etat.genre) etat.genre = genreDepart();
  const params = new URLSearchParams(location.hash.split('?')[1] || '');
  // #/atelier?article=<id> : venu du bas d'un article, qui devient la source du texte.
  const article = params.get('article');
  // #/atelier?projet=<id> : venu de la page d'un projet ou de « Mes projets », qui devient la source du dossier.
  const projet = article ? null : params.get('projet');
  if (article || projet) changerGenre(etat, 'texte', sourceVide);
  if (article) Object.assign(etat.source, { type: 'article', ref: article, liste: null, filtre: '', erreur: '' });
  if (projet) Object.assign(etat.source, { type: 'recherches', ref: '', liste: null, filtre: '', erreur: '', projet: null });
  contenu.innerHTML = `<section class="atelier-interp">
    ${tete('interpreter')}
    <p class="atelier-devise">Tu choisis, Alfamous rassemble, ton IA étudie avec toi, tu publies.</p>
    <details class="atelier-comment"><summary>Comment ça marche</summary>
      <ol>
        <li><b>Tu choisis</b> : un mot, une racine, un verset, un article, ou ton propre texte.</li>
        <li><b>Alfamous rassemble</b> : les versets, les mots voisins, le lexique, les interprétations et les articles liés. Aucune IA n’est appelée, c’est gratuit.</li>
        <li><b>Tu copies le texte</b> et tu le colles dans ton IA (Claude, ChatGPT, Gemini ou une autre). Il contient déjà les consignes : l’IA étudie avec toi et cherche les versets qui contredisent ton idée.</li>
        <li><b>Tu publies le résultat</b> : au lexique, sur un verset, en article, en commentaire, dans une discussion ou ailleurs dans Alfamous. Colle d’abord la réponse de ton IA en bas de cette page : Alfamous vérifie les versets et l’arabe, puis te dit où la ranger. Tu peux aussi le coller toi-même ou, si ton IA sait utiliser un navigateur, laisse-la le faire : elle te demandera de te connecter à Alfamous, puis ton accord sur le texte exact. Ne lui donne jamais ton mot de passe. Tout est signé de ton nom.</li>
      </ol>
      <p><b>Ce que l’atelier ne fait pas</b> : il ne donne pas le sens à ta place et ne crée ni images, ni vidéos, ni publications pour les réseaux sociaux. Une IA peut se tromper : vérifie les versets.</p>
    </details>
    <div class="carte atelier-saisie">
      <h2>1. Que veux-tu étudier ?</h2>
      <div data-zone-saisie>${saisieHtml()}</div>
    </div>
    ${dossierHtml(etat)}
    ${retourHtml(etat)}
    <p class="message" data-msg role="status"></p>
  </section>`;
  brancherFichier(contenu);
  brancherSources(contenu, etat);
  brancherDossier(contenu, etat);
  brancherConsignes(contenu, etat);
  brancherRetour(contenu, etat);
  if (article) contenu.dispatchEvent(new CustomEvent('atelier:article', { detail: article }));
  else if (projet) contenu.dispatchEvent(new CustomEvent('atelier:projet', { detail: projet }));
}

const redessinerSaisie = (contenu) => {
  const z = contenu.querySelector('[data-zone-saisie]'); if (!z) return;
  z.innerHTML = saisieHtml(); brancherFichier(contenu);
};

// Frappe : l'état suit les champs (le texte reste si l'on revient sur la page). Clics : sous-onglets, puces, « Sans projet ».
let lie = null;
function brancher(contenu) {
  if (lie === contenu) return;
  lie = contenu;
  contenu.addEventListener('input', (e) => {
    const c = e.target; if (!c.closest?.('.atelier-interp') || !c.dataset.champ) return;
    etat[c.dataset.champ] = c.value;
    if (c.dataset.champ === 'texte') majCompte(contenu);
  });
  // Le projet vient d'être repris : son nom et sa puce s'affichent, sans redessiner le champ du texte.
  contenu.addEventListener('atelier:projet-repris', () => {
    const p = etat.source.projet; const z = contenu.querySelector('[data-projet-repris]'); if (!p || !z) return;
    z.innerHTML = `Projet : <b dir="auto">${bdiArabe(echapper(titreProjet(p)))}</b> <button type="button" class="lien-bouton" data-sans-projet>Quitter le projet</button>`;
    contenu.querySelectorAll('[data-genre]').forEach((b) => { const on = b.dataset.genre === p.genre; b.classList.toggle('actif', on); b.setAttribute('aria-checked', String(on)); });
  });
  contenu.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-atelier-vue], [data-genre], [data-sans-projet]'); if (!b || !b.closest('.atelier-interp')) return;
    if (b.dataset.atelierVue) { location.hash = b.dataset.atelierVue; return; }
    const repris = etat.source.type === 'recherches';
    if (repris) { // le texte du projet reste dans « Un texte »
      etat.source = sourceVide(); reinitialiserChoix(contenu, etat);
      if (location.hash.includes('?projet=')) history.replaceState(history.state, '', '#/atelier');
      if ('sansProjet' in b.dataset) quitterProjet();
    }
    const genre = b.dataset.genre;
    if (genre && changerGenre(etat, genre, sourceVide)) {
      try { localStorage.setItem(CLE_GENRE, genre); } catch { /* stockage plein ou absent */ }
      reinitialiserChoix(contenu, etat);
    } else if (!repris) return;
    redessinerSaisie(contenu);
    contenu.querySelector(`[data-genre="${etat.genre}"]`)?.focus();
  });
}
