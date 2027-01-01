// Atelier d'interprétation : les fenêtres des projets de recherche (27 déc. 2026, « un projet part d'une recherche »).
//   - « Nouveau projet » (Atelier) : un seul champ, « Recherche de départ », avec les recherches récentes en suggestions.
//   - « Ajouter à un projet » (sous les résultats) : « Nouveau projet « titre » », puis les projets déjà là.
//   - « Dans N projets » : la liste des projets qui contiennent déjà la recherche.
//   - La fiche d'un projet qui part de la même recherche.
// L'état (copie locale, envoi à Firebase) reste dans projets.js, qui passe ici ses fonctions (api) : pas de dépendance circulaire.
import { ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper } from './commentaires-format.js';
import { bdiArabe } from './arabe-isole.js';
import { ampouleTitre } from './aides-outils.js';
import { toutesLesRecherches } from './historique.js';
import { resoudreRequete, racinesConnues, racinesDejaLues } from './recherche-refs.js';
import {
  genreDeRequete, titreDeRequete, empreinteDeRequete, empreinteDeRecherche, tacheAffichee, sourateTropLongue, motProjets, projetsDeDepart,
  questionDeRecherche, titreDeDepart,
} from './projets-depart-outils.js';
import { chiffres, versetsMax } from './projets-outils.js';
import { choixTypeHtml, AIDE_TYPES } from './projets-types.js';
import { titreProjet } from './barre-projet-outils.js';
import { titreEcran } from './references.js';

export const AIDE_NOUVEAU = '<p>Ici, le projet part d\'une recherche : un verset (68:35), plusieurs versets, un mot, une racine ou une sourate (36). Choisis-la parmi tes recherches récentes.</p>'
  + '<p>Si elle n\'y est pas, ouvre la recherche principale : au-dessus des résultats, touche « Ajouter à un projet ». Alfamous donne le titre et propose ce que ton IA fera ; tu pourras changer les deux.</p>'
  + '<p>Sans recherche, crée le projet avec un simple titre : « + Nouveau projet », dans la barre du bas.</p>';
export const AIDE_AJOUTER = '<p>Crée un projet à partir de cette recherche, ou ajoute-la à un projet que tu as déjà. Ses versets sont choisis ; décoche ensuite ceux qui ne servent pas.</p>'
  + '<p>Une recherche peut rester libre, ou aller dans plusieurs projets : chacun garde ses propres choix de versets.</p>';

const nbVersets = (n) => `${n.toLocaleString('fr-CA')} verset${n > 1 ? 's' : ''}`;
const date = (t) => (t ? new Date(t).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' }) : '—');

// La fiche d'un projet : de quoi décider « Ouvrir » ou « En créer un autre ».
export function ficheHtml({ id, projet }, activite, connues) {
  const c = chiffres(projet); const t = tacheAffichee(projet, connues);
  return `<div class="proj-fiche" data-proj-fiche="${echapper(id)}"><h3>${bdiArabe(echapper(titreProjet(projet)))}</h3>
    <ul>
      <li>${c.recherches} recherche${c.recherches > 1 ? 's' : ''}</li>
      <li>${nbVersets(c.gardes)} gardé${c.gardes > 1 ? 's' : ''}${c.ecartes ? `, ${c.ecartes} écarté${c.ecartes > 1 ? 's' : ''}` : ''}</li>
      <li>${c.articlesEcartes ? `${c.articlesEcartes} article${c.articlesEcartes > 1 ? 's' : ''} écarté${c.articlesEcartes > 1 ? 's' : ''}` : 'aucun article écarté'}</li>
      <li>Ton IA fera : ${echapper(t.libelle)}</li>
      <li>Dernière activité : ${echapper(date(activite(projet)))}</li>
    </ul></div>`;
}

// ---------- Avant de créer : une sourate trop longue ----------
function prevenirSourate(info, genre, suite) {
  if (genre !== 'sourate' || !sourateTropLongue(info.refs.length)) { suite(); return; }
  ouvrirFenetre(`<h2>Une sourate longue</h2>
    <p>Cette sourate a <b>${info.refs.length}</b> versets. Un dossier en tient environ <b>${versetsMax()}</b> au plus. Tu peux créer le projet : tous les versets seront choisis, et tu écarteras ceux qui ne servent pas.</p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn principal" data-proj-quand-meme>Créer le projet</button></div>`);
  document.getElementById('fenetre').querySelector('[data-proj-quand-meme]').addEventListener('click', () => { fermerFenetre(); suite(); });
}

// ---------- Un projet existe déjà avec cette recherche ----------
// existants : les projets qui partent de la même recherche. Un seul : sa fiche ; plusieurs : leur liste, puis la fiche de celui qu'on touche.
function ficheOuListe(api, existants, { creer, ouvrir }) {
  const fiche = (x) => {
    ouvrirFenetre(`<h2>Ce projet existe déjà</h2><p>Il part de la même recherche.</p>${ficheHtml(x, api.activite, api.connues())}
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn" data-proj-autre>En créer un autre</button>
        <button type="button" class="btn principal" data-proj-ouvrir>Ouvrir le projet</button></div>`);
    const f = document.getElementById('fenetre');
    f.querySelector('[data-proj-autre]').addEventListener('click', () => { fermerFenetre(); creer(); });
    f.querySelector('[data-proj-ouvrir]').addEventListener('click', () => { fermerFenetre(); ouvrir(x.id); });
  };
  if (existants.length === 1) { fiche(existants[0]); return; }
  ouvrirFenetre(`<h2>${existants.length} projets partent de cette recherche</h2><p class="aide">Touche un projet pour voir sa fiche.</p>
    <ul class="proj-liste">${existants.map((x) => `<li><button type="button" class="btn" data-proj-voir="${echapper(x.id)}">${bdiArabe(echapper(titreProjet(x.projet)))}</button> <small class="discret">${echapper(api.phraseProjet(x.projet))}</small></li>`).join('')}</ul>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn" data-proj-autre>En créer un autre</button></div>`);
  const f = document.getElementById('fenetre');
  f.querySelector('[data-proj-autre]').addEventListener('click', () => { fermerFenetre(); creer(); });
  f.addEventListener('click', (e) => { const b = e.target.closest('[data-proj-voir]'); if (b) fiche(existants.find((x) => x.id === b.dataset.projVoir)); });
}

// ---------- « Nouveau projet » depuis l'Atelier ----------
export async function fenetreNouveauProjet(api, apres) {
  const connues = await racinesConnues().catch(() => null);
  const recentes = []; const vues = new Set();
  for (const q of toutesLesRecherches()) {
    const g = genreDeRequete(q, connues); if (g.genre === 'vide') continue;
    const e = empreinteDeRequete(q, connues); if (vues.has(e)) continue;
    vues.add(e); recentes.push({ q, titre: titreDeRequete(q, connues), empreinte: e });
  }
  ouvrirFenetre(`<h2>Nouveau projet ${ampouleTitre('Nouveau projet', AIDE_NOUVEAU)}</h2>
    <form data-proj-depart class="proj-nouveau">
      <label>Recherche de départ<input type="search" name="q" data-aide="non" maxlength="200" autocomplete="off" dir="auto" placeholder="${recentes.length ? 'Choisis ou tape pour filtrer' : 'Aucune recherche récente'}"></label>
      <ul class="proj-liste proj-suggestions" data-proj-suggestions aria-live="polite"></ul>
      <p class="form-msg" role="status" data-proj-msg></p>
      <p><a href="#/idees" data-fermer>Pas d’idée ? Voir des idées de projets</a></p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn" data-proj-ouvrir-recherche hidden>Ouvrir la recherche</button></div>
    </form>`);
  const f = document.getElementById('fenetre'); const form = f.querySelector('[data-proj-depart]');
  const liste = f.querySelector('[data-proj-suggestions]'); const msg = f.querySelector('[data-proj-msg]'); const ouvrirR = f.querySelector('[data-proj-ouvrir-recherche]');
  let jeton = 0;

  const dessiner = () => {
    const mon = ++jeton; const s = form.q.value.trim().toLowerCase();
    const vus = recentes.filter((x) => !s || x.q.toLowerCase().includes(s) || x.titre.toLowerCase().includes(s)).slice(0, 12);
    liste.innerHTML = vus.map((x, i) => {
      const dans = api.projetsContenant(x.empreinte).length;
      return `<li><button type="button" class="btn" data-proj-sugg="${i}"><span>${bdiArabe(echapper(x.titre))}</span> <small class="discret" data-proj-nb></small></button>${dans ? ` <small class="discret">${echapper(motProjets(dans))}</small>` : ''}</li>`;
    }).join('');
    ouvrirR.hidden = vus.length > 0;
    msg.textContent = vus.length ? '' : (recentes.length ? 'Aucune recherche récente ne correspond.' : 'Tu n\'as pas encore de recherche récente.');
    liste._vus = vus;
    // Le nombre de versets, ligne par ligne : calculé sans ouvrir la page des résultats.
    vus.forEach(async (x, i) => {
      const r = await resoudreRequete(x.q).catch(() => null); if (mon !== jeton || !r) return;
      const nb = liste.querySelectorAll('[data-proj-nb]')[i]; if (nb) nb.textContent = r.erreur ? '' : `· ${nbVersets(r.refs.length)}`;
    });
  };
  form.q.addEventListener('input', dessiner);
  form.addEventListener('submit', (e) => { e.preventDefault(); liste.querySelector('[data-proj-sugg]')?.click(); });
  ouvrirR.addEventListener('click', () => {
    const texte = form.q.value.trim(); fermerFenetre();
    if (texte) location.hash = `#/q/${encodeURIComponent(texte)}`; else document.getElementById('requete')?.focus();
  });
  liste.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-proj-sugg]'); if (!b) return;
    const x = liste._vus[Number(b.dataset.projSugg)]; if (!x) return;
    b.disabled = true; msg.textContent = 'Recherche des versets…';
    const r = await resoudreRequete(x.q).catch((err) => ({ erreur: String(err?.message || err) }));
    b.disabled = false;
    if (r.erreur) { msg.textContent = r.erreur; return; }
    msg.textContent = '';
    const info = { refs: r.refs, origine: r.origine, recherche: () => r.recherche };
    const creer = () => prevenirSourate(info, r.genre, async () => {
      const id = await api.creerProjet({ titre: r.titre, question: r.question });
      if (!id) return;
      fermerFenetre(); if (await api.ajouterOuDemander(id, info) !== false) await apres?.(id);
    });
    const existants = projetsDeDepart(await api.tousLesProjets(), r.empreinte, racinesDejaLues());
    if (existants.length) { fermerFenetre(); ficheOuListe(api, existants, { creer, ouvrir: async (id) => { await apres?.(id); } }); return; }
    creer();
  });
  dessiner();
  form.q.focus();
}

// ---------- « Ajouter à un projet » depuis les résultats ----------
export async function fenetreAjouter(api, info, d) {
  const connues = racinesDejaLues() || await racinesConnues().catch(() => null);
  const titre = titreDeDepart(d, connues, d.cle); const question = questionDeRecherche(d, connues, info.refs.length === 1 ? info.refs[0] : '');
  const emp = empreinteDeRecherche(d, connues);
  ouvrirFenetre(`<h2>Ajouter à un projet ${ampouleTitre('Ajouter à un projet', AIDE_AJOUTER)}</h2>
    <p class="aide">${bdiArabe(echapper(titre))} · ${nbVersets(info.refs.length)}</p>
    <p><button type="button" class="btn principal" data-proj-nouveau>Nouveau projet « ${bdiArabe(echapper(titreEcran(titre.length > 60 ? `${titre.slice(0, 59)}…` : titre)))} »</button></p>
    <div data-proj-liste aria-live="polite"><p class="aide">Chargement de tes projets…</p></div>`);
  const f = document.getElementById('fenetre'); const zone = f.querySelector('[data-proj-liste]');
  const creer = () => prevenirSourate(info, genreDeRequete(d.q || '', connues).genre, async () => {
    const id = await api.creerProjet({ titre, question }); if (!id) return;
    fermerFenetre(); await api.ajouterOuDemander(id, info);
  });
  f.querySelector('[data-proj-nouveau]').addEventListener('click', async () => {
    const existants = projetsDeDepart(await api.tousLesProjets(), emp, connues);
    if (existants.length) { fermerFenetre(); ficheOuListe(api, existants, { creer, ouvrir: (id) => { location.hash = `#/projet/${id}`; } }); return; }
    creer();
  });
  const charger = async () => {
    zone.innerHTML = '<p class="aide">Chargement de tes projets…</p>';
    try {
      const { liste, horsLigne } = await api.listerProjets(); const cour = api.courantId();
      zone.innerHTML = liste.length
        ? `<h3 class="proj-sous-titre">Ou ajouter à un projet que tu as déjà</h3><ul class="proj-liste">${liste.map(({ id, projet }) => `<li><button type="button" class="btn" data-proj-id="${echapper(id)}"${cour === id ? ' aria-current="true"' : ''}>
            ${projet.recherches.some((r) => empreinteDeRecherche(r, connues) === emp) ? '✓ ' : ''}${bdiArabe(echapper(titreProjet(projet)))}</button> <small class="discret">${echapper(api.phraseProjet(projet))}${cour === id ? ' · en cours' : ''}</small></li>`).join('')}</ul>
          ${horsLigne ? '<p class="aide">Pas de connexion : voici les projets gardés sur cet appareil.</p>' : ''}`
        : '<p class="aide">Tu n\'as pas encore de projet.</p>';
      if (cour) zone.insertAdjacentHTML('beforeend', '<p><button type="button" class="lien-bouton" data-proj-sans-projet>Quitter le projet</button></p>');
    } catch {
      zone.innerHTML = '<p class="message erreur" role="alert">Je n\'ai pas pu lire tes projets. <button type="button" class="lien-bouton" data-proj-reessayer>Réessayer</button></p>';
    }
  };
  zone.addEventListener('click', async (e) => {
    if (e.target.closest('[data-proj-reessayer]')) { charger(); return; }
    if (e.target.closest('[data-proj-sans-projet]')) { api.quitterProjet(); fermerFenetre(); return; }
    const b = e.target.closest('[data-proj-id]'); if (!b) return;
    fermerFenetre(); await api.ajouterOuDemander(b.dataset.projId, info);
  });
  charger();
}

// ---------- « Ajouter à un projet » depuis l'aperçu : les versets choisis, sans recherche ----------
export function fenetreAjouterVersets(api, nb, ajouter) {
  ouvrirFenetre(`<h2>Ajouter à un projet ${ampouleTitre('Ajouter à un projet', '<p>Les versets choisis entrent dans un nouveau projet, ou dans un projet que tu as déjà. Un projet les garde sur tous tes appareils.</p>')}</h2>
    <p class="aide">${nbVersets(nb)}</p>
    <form data-proj-versets><label>Titre du nouveau projet<input name="titre" maxlength="120" autocomplete="off" dir="auto"></label>
      <div class="proj-types-bloc">${choixTypeHtml('exploration', { article: session.niveau >= 1 })}${ampouleTitre('Types de projet', AIDE_TYPES)}</div>
      <p class="form-msg" role="alert" data-proj-msg></p><p><button type="submit" class="btn principal">Créer le projet</button></p></form>
    <div data-proj-liste aria-live="polite"></div>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button></div>`);
  const f = document.getElementById('fenetre'); const form = f.querySelector('[data-proj-versets]'); const zone = f.querySelector('[data-proj-liste]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const titre = form.titre.value.replace(/\s+/g, ' ').trim(); const msg = form.querySelector('[data-proj-msg]');
    if (!titre) { msg.textContent = 'Écris un titre pour ton projet.'; form.titre.focus(); return; }
    form.querySelector('[type=submit]').disabled = true;
    const type = form.querySelector('[name=type]:checked')?.value;
    const id = await api.creerProjet({ titre, type }); if (!id) { form.querySelector('[type=submit]').disabled = false; return; }
    fermerFenetre(); await ajouter(id);
  });
  const charger = async () => {
    zone.innerHTML = '<p class="aide" role="status">Chargement de tes projets…</p>';
    try {
      const { liste, horsLigne } = await api.listerProjets();
      zone.innerHTML = liste.length
        ? `<h3 class="proj-sous-titre">Ou ajouter à un projet que tu as déjà</h3><ul class="proj-liste">${liste.map(({ id, projet }) => `<li><button type="button" class="btn" data-proj-id="${echapper(id)}">${bdiArabe(echapper(titreProjet(projet)))}</button> <small class="discret">${echapper(api.phraseProjet(projet))}</small></li>`).join('')}</ul>${horsLigne ? '<p class="aide">Pas de connexion : voici les projets gardés sur cet appareil.</p>' : ''}`
        : '<p class="aide">Tu n\'as pas encore de projet.</p>';
    } catch { zone.innerHTML = '<p class="message erreur" role="alert">Je n\'ai pas pu lire tes projets. <button type="button" class="lien-bouton" data-proj-reessayer>Réessayer</button></p>'; }
  };
  zone.addEventListener('click', async (e) => {
    if (e.target.closest('[data-proj-reessayer]')) { charger(); return; }
    const b = e.target.closest('[data-proj-id]'); if (!b) return;
    fermerFenetre(); await ajouter(b.dataset.projId);
  });
  charger();
  form.titre.focus();
}

// ---------- « Dans N projets » ----------
export function fenetreDans(projets, phraseProjet) {
  ouvrirFenetre(`<h2>${echapper(motProjets(projets.length))}</h2><p class="aide">Chaque projet garde ses propres choix de versets.</p>
    <ul class="proj-liste">${projets.map(({ id, projet }) => `<li><a class="btn" href="#/projet/${echapper(id)}">${bdiArabe(echapper(titreProjet(projet)))}</a> <small class="discret">${echapper(phraseProjet(projet))}</small></li>`).join('')}</ul>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Fermer</button></div>`);
  document.getElementById('fenetre').addEventListener('click', (e) => { if (e.target.closest('a')) fermerFenetre(); });
}

