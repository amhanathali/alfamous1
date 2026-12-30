// Carte des thèmes : le champ unique (Chercher + Croiser), jumeau du champ de recherche principal (28 déc. 2026).
// Chaque thème (ou grand thème) choisi devient une étiquette retirable d'un toucher ; un mot, une racine, un verset ou une sourate
// s'écrit. Un nom complet de thème tapé, accents ignorés, devient une étiquette à l'envoi ; un toucher sur une étiquette de thème
// à un seul mot, l'arabe mis à part (Ibrāhīm, Nūḥ…), en fait un mot (sans l'arabe), et inversement. La liste sous le champ est le composant commun (liste-champ.js).
// Le champ n'est jamais remplacé pendant que le clavier est ouvert (iPhone) : seules les étiquettes et la zone du résultat changent.
import { echapper } from './commentaires-format.js';
import { htmlNom, texteNom, sansArabe } from './themes-noms.js';
import { AIDES, ampouleTitre } from './aides-outils.js';
import { creerListeChamp } from './liste-champ.js';
import { suggererCles } from './suggestions-outils.js';
import { nomsDeLaCarte, composesDeLaCarte, decouperSaisie, trouverNom } from './themes-index.js';
import { nomGrand } from './themes-outils.js';
import { AIDE_RECHERCHE, AIDE_VUES } from './themes-textes.js';
import { CLASSE_PUCE } from './themes-puces.js';
import * as D from './donnees.js';
import { groupeRecentes, retirerRecherches, retirerToutes } from './historique.js';

const LIBELLE = { theme: 'thème', grand: 'grand thème', texte: 'mot' };
const unMot = (t) => !/\s/.test(sansArabe(t));

// Jumeau du champ principal (index.html) : même carte (.recherche-ciel > .recherche), mêmes styles (app.css), loupe à gauche, × et → dans le champ,
// ampoule et clavier en ronds (aides.js et clavier.js les posent comme sur #requete), menu « loupe … » sous le trait du bas. Seules différences :
// pas de « Réciter », de « Mes réglages » ni de cases « entiers » et « qui se suivent » ; les étiquettes de thèmes sont dans la carte, au-dessus du champ.
AIDES['carte-recherche'] = { titre: 'Chercher dans la carte', html: AIDE_RECHERCHE }; // l'ampoule du champ (aides.js)
const SVG_CARTE = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/></svg>';
const SVG_BALANCE = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 4v16M7 20h10M5 7h14"/><path d="M5 7l-3 7h6zM19 7l-3 7h6z"/></svg>';
export const htmlChamp = (texte) => `<div class="recherche-ciel recherche-ciel-jumeau"><form class="recherche recherche-jumelle" data-themes-form role="search">
  <ul class="themes-criteres" data-themes-criteres aria-label="Critères choisis"></ul>
  <div class="champ">
    <svg class="icone-loupe" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 20 20"/></svg>
    <input id="themes-q" class="requete-jumeau" name="q" type="text" dir="auto" spellcheck="false" value="${echapper(texte)}" autocomplete="off" enterkeyhint="search" data-aide="carte-recherche"
      placeholder="Verset, sourate, thème, mot ou racine…" aria-label="Chercher dans la carte des thèmes">
    <div id="themes-liste" class="historique" hidden></div>
    <button type="button" class="effacer" data-themes-effacer title="Effacer" aria-label="Effacer la recherche" hidden>×</button>
    <button type="submit" class="bouton-chercher" aria-label="Lancer la recherche" title="Lancer la recherche" hidden>
      <span class="sr-seul">Lancer la recherche</span>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12h13"/><path d="M13 6l6 6-6 6"/></svg>
    </button>
  </div>
  <div class="rangee-bas"><span class="vues-zone">${ampouleTitre('La carte et la balance', AIDE_VUES)}
    <button type="button" class="bouton-vue" data-themes-vue="carte" title="Afficher la carte des thèmes" aria-label="Afficher la carte des thèmes" aria-pressed="false">${SVG_CARTE}</button>
    <button type="button" class="bouton-vue" data-themes-vue="comparer" title="Comparer deux racines ou deux mots" aria-label="Comparer deux racines ou deux mots" aria-pressed="false">${SVG_BALANCE}</button></span></div>
</form></div>`;

// Branche le champ. criteres : étiquettes de départ ; lancer({ criteres, texte, envoi }) : le résultat (themes.js).
// Rend { lire(), poser(criteres, texte) }.
export function brancherChamp(form, c, { criteres: depart = [], lancer }) {
  let criteres = depart.map((x) => ({ ...x }));
  const champ = form.q; const ul = form.querySelector('[data-themes-criteres]');
  const effacer = form.querySelector('[data-themes-effacer]'); const fleche = form.querySelector('.bouton-chercher');
  // × quand le champ a du texte ; → quand il y a quelque chose à chercher (texte ou étiquette), comme dans le champ principal.
  const majBoutons = () => { effacer.hidden = !champ.value; fleche.hidden = !champ.value.trim() && !criteres.length; };
  const noms = nomsDeLaCarte(c);
  const nomDe = (x) => (x.genre === 'grand' ? nomGrand(c, x.code) : c.themes[x.code]?.nom) || x.texte;

  const dessiner = () => {
    ul.hidden = !criteres.length; majBoutons();
    ul.innerHTML = criteres.map((x, i) => {
      const bascule = (x.genre === 'theme' && unMot(x.texte)) || (x.genre === 'texte' && x.code);
      const nom = `<span class="themes-critere-genre">${LIBELLE[x.genre]}</span> ${htmlNom(x.texte)}`;
      return `<li class="themes-critere${CLASSE_PUCE[x.genre] ? ` ${CLASSE_PUCE[x.genre]}` : ''}">${bascule
        ? `<button type="button" class="themes-critere-nom" data-critere-bascule="${i}" title="${x.genre === 'theme' ? 'Toucher pour chercher ce mot dans le texte plutôt que ce thème' : 'Toucher pour chercher ce thème plutôt que ce mot'}">${nom}</button>`
        : `<span class="themes-critere-nom">${nom}</span>`}<button type="button" class="themes-critere-x" data-critere-retirer="${i}" aria-label="Retirer le critère « ${texteNom(echapper(x.texte))} »" title="Retirer">×</button></li>`;
    }).join('');
  };
  champ.addEventListener('input', majBoutons);
  effacer.addEventListener('click', () => { champ.value = ''; champ.dispatchEvent(new Event('input', { bubbles: true })); champ.focus(); });
  const relancer = () => lancer({ criteres: [...criteres], texte: champ.value.trim(), envoi: false });
  ul.addEventListener('click', (e) => {
    const r = e.target.closest('[data-critere-retirer]'); const b = e.target.closest('[data-critere-bascule]');
    if (r) { criteres.splice(Number(r.dataset.critereRetirer), 1); dessiner(); relancer(); return; }
    if (b) {
      const x = criteres[Number(b.dataset.critereBascule)];
      // L'étiquette garde son code : on peut revenir au thème. Le mot cherché est le nom sans l'arabe.
      x.genre = x.genre === 'theme' ? 'texte' : 'theme';
      x.texte = x.genre === 'texte' ? sansArabe(nomDe(x)) : nomDe(x);
      dessiner(); relancer();
    }
  });

  // Les noms de thèmes complets de la saisie deviennent des étiquettes (à l'envoi) ; le reste reste dans le champ.
  const convertir = () => {
    const { criteres: nouveaux, reste } = decouperSaisie(c, champ.value);
    for (const x of nouveaux) if (!criteres.some((y) => y.code === x.code && y.genre !== 'texte')) criteres.push(x);
    if (nouveaux.length) { champ.value = reste; dessiner(); }
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault(); convertir(); document.activeElement?.blur?.(); // le clavier se ferme avant l'envoi
    lancer({ criteres: [...criteres], texte: champ.value.trim(), envoi: true });
  });

  // Liste sous le champ : clés du lexique, racines du Coran, thèmes et grands thèmes ; pas de recherches récentes ici.
  let racines = null; let racinesSet = null;
  const lireRacines = async () => racines || (racines = Object.keys(await D.racines()));
  let cles = null;
  const lireCles = async () => { if (!cles) { try { cles = await (await import('./lexique.js')).clesLexique(); } catch { cles = []; } } return cles; };
  const fournir = async ({ brute, curseur }) => {
    const [r, k] = await Promise.all([lireRacines().catch(() => []), lireCles()]);
    const connues = (racinesSet ||= new Set(r));
    // Recherches récentes du champ principal, mêmes règles (une recherche lancée ici n'y entre pas, pour l'instant).
    const recentes = groupeRecentes(brute, curseur, connues);
    const sug = curseur != null && brute.trim() ? suggererCles(k, brute, curseur, { racines: r, themes: noms.themes, grands: noms.grands, racinesConnues: connues }) : null;
    if (!sug) return recentes.lignes.length ? { effacer: true, groupes: [recentes] } : null;
    const ligne = (texte, note, extra = {}) => ({ texte, note, debut: sug.debut, fin: sug.fin, ...extra });
    return { effacer: !!recentes.lignes.length, groupes: [
      recentes,
      { titre: 'Thèmes de la carte', genre: 'theme', classe: CLASSE_PUCE.theme, lignes: sug.themes.map((t) => ligne(sansArabe(t), 'thème', { html: htmlNom(t) })) },
      { titre: 'Grands thèmes', genre: 'grand', classe: CLASSE_PUCE.grand, lignes: sug.grands.map((t) => ligne(sansArabe(t), 'grand thème', { html: htmlNom(t) })) },
      { titre: 'Lexique', genre: 'lexique', lignes: sug.cles.map((t) => ligne(t, 'lexique')) },
      { titre: 'Racines du Coran', genre: 'racine', lignes: sug.racines.map((t) => ligne(t, 'racine du Coran')) },
    ] };
  };
  // Un thème choisi devient une étiquette : son terme est ôté de la saisie, le reste est gardé.
  const surChoix = (l) => {
    if (l.genre !== 'theme' && l.genre !== 'grand') return false;
    const x = trouverNom(c, l.texte); if (!x) return false;
    if (!criteres.some((y) => y.code === x.code && y.genre === x.genre)) criteres.push({ genre: x.genre, code: x.code, texte: x.cle });
    const v = champ.value;
    const sans = l.debut == null ? v : (v.slice(0, l.debut) + v.slice(l.fin)).replace(/\s{2,}/g, ' ').replace(/^[\s+]+|[\s+]+$/g, '');
    champ.value = sans;
    dessiner();
    return true;
  };
  creerListeChamp({ champ, zone: form.querySelector('#themes-liste'), fournir, surChoix, surRetirer: (q) => retirerRecherches([q]), surEffacer: retirerToutes,
    composes: async () => [...await lireCles(), ...composesDeLaCarte(noms)] });

  dessiner();
  return {
    lire: () => ({ criteres: [...criteres], texte: champ.value.trim() }),
    // Un thème choisi dans « Rechercher par thèmes » : une étiquette de plus (jamais deux fois la même), puis la recherche.
    ajouter(code) {
      const t = c.themes[code]; if (!t) return;
      if (!criteres.some((y) => y.code === code && y.genre === 'theme')) criteres.push({ genre: 'theme', code, texte: t.nom });
      dessiner(); lancer({ criteres: [...criteres], texte: champ.value.trim(), envoi: true });
    },
    poser(nouveaux, texte) { criteres = nouveaux.map((x) => ({ ...x })); champ.value = texte; dessiner(); },
  };
}
