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

const etat = { texte: '', dossier: dossierInitial(), consignes: consignesInitial(), retour: retourInitial(), source: { type: 'texte', ref: '', liste: null, filtre: '', adresse: '', erreur: '' } };

const AIDE_PAGE = `<p>Tu choisis un texte ou des mots ; Alfamous rassemble les versets, le lexique et les articles liés, sans appeler d’IA ; tu copies le résultat dans ton IA ; puis tu publies ce que tu as trouvé.</p>
  <p>Rien n’est publié tout seul : tu relis et tu valides chaque texte.</p>`;

// Le projet qui avait fourni le texte vient d'être supprimé : un texte resté tel quel s'en va avec lui.
document.addEventListener('atelier-vider-texte', (e) => {
  if (etat.texte !== e.detail.texte) return;
  etat.texte = '';
  Object.assign(etat.source, { ref: '', depot: null, tacheProjet: '', racineProjet: '', phraseTache: '' });
  const champ = document.querySelector('.atelier-interp textarea[data-champ="texte"]');
  if (champ) { champ.value = ''; champ.dispatchEvent(new Event('input', { bubbles: true })); }
});

export async function routeAtelier(contenu) {
  if (!/^#\/atelier(\?|$)/.test(location.hash)) return false;
  document.title = 'Atelier d’interprétation — Alfamous';
  if (!session.pret) { contenu.innerHTML = '<p class="message">Chargement…</p>'; return true; }
  if (!session.utilisateur) {
    contenu.innerHTML = `<p class="message">Connecte-toi pour utiliser l’Atelier d’interprétation : tu étudies un mot, une racine ou un verset avec ton IA, puis tu publies ce que tu as trouvé pour enrichir les sens d’Alfamous.<br>
      <button class="btn principal" data-compte="connexion">Se connecter</button>
      <button class="btn" data-compte="inscription">Créer un compte</button></p>`;
    return true;
  }
  if (session.niveau < 1) {
    contenu.innerHTML = `<p class="message">Vérifie ton courriel pour utiliser l’Atelier d’interprétation.
      <button type="button" class="lien-bouton" data-compte="verifier">Que faire ?</button></p>`;
    return true;
  }
  dessiner(contenu);
  return true;
}

function dessiner(contenu) {
  // #/atelier?article=<id> : venu du bas d'un article, qui devient la source du texte.
  const article = new URLSearchParams(location.hash.split('?')[1] || '').get('article');
  if (article) Object.assign(etat.source, { type: 'article', ref: article, liste: null, filtre: '', erreur: '' });
  // #/atelier?projet=<id> : venu de la page d'un projet, qui devient la source du dossier.
  const projet = new URLSearchParams(location.hash.split('?')[1] || '').get('projet');
  if (projet && !article) Object.assign(etat.source, { type: 'recherches', ref: '', liste: null, filtre: '', erreur: '' });
  contenu.innerHTML = `<section class="atelier-interp">
    <div class="titre"><h1>Atelier d’interprétation</h1>${ampouleTitre('Atelier d’interprétation', AIDE_PAGE)}</div>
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
      <h2>Que veux-tu étudier ?</h2>
      ${sourcesHtml(etat)}
      ${htmlDepot({ nom: 'fichier', accept: FORMATS_ATELIER, titre: 'Dépose un fichier ici', aide: `Word (.docx), PDF, texte (.txt) ou Markdown (.md) · ${POIDS_MAX_ATELIER / 1048576} Mo au plus · son texte arrive dans le champ ci-dessous` })}
      <label>Le texte à étudier<textarea name="texte" data-aide="atelier-source" data-champ="texte" data-brouillon="oui" rows="10">${echapper(etat.texte)}</textarea></label>
      <p class="aide" data-compte-source aria-live="polite"></p>
      <p class="aide">Ensuite : repère ce que contient ton texte, choisis ce que doit faire ton IA, rassemble le dossier et copie le tout dans ton IA.</p>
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
  brancher(contenu);
  if (article) contenu.dispatchEvent(new CustomEvent('atelier:article', { detail: article }));
  else if (projet) contenu.dispatchEvent(new CustomEvent('atelier:projet', { detail: projet }));
  else if (etat.source.type === 'recherches') contenu.dispatchEvent(new CustomEvent('atelier:recherches')); // la liste est relue à chaque ouverture
}

// Frappe : l'état suit les champs (le texte reste si l'on revient sur la page).
let lie = null;
function brancher(contenu) {
  if (lie === contenu) return;
  lie = contenu;
  contenu.addEventListener('input', (e) => {
    const c = e.target; if (!c.closest?.('.atelier-interp') || !c.dataset.champ) return;
    etat[c.dataset.champ] = c.value;
    if (c.dataset.champ === 'texte') majCompte(contenu);
  });
}
