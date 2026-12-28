// Carte des thèmes : le champ unique (Chercher + Croiser), jumeau du champ de recherche principal (28 déc. 2026).
// Chaque thème (ou grand thème) choisi devient une étiquette retirable d'un toucher ; un mot, une racine, un verset ou une sourate
// s'écrit. Un nom complet de thème tapé, accents ignorés, devient une étiquette à l'envoi ; un toucher sur une étiquette de thème
// à un seul mot (Ibrāhīm, Nūḥ…) en fait un mot, et inversement. La liste sous le champ est le composant commun (liste-champ.js).
// Le champ n'est jamais remplacé pendant que le clavier est ouvert (iPhone) : seules les étiquettes et la zone du résultat changent.
import { echapper } from './commentaires-format.js';
import { ampouleTitre } from './aides-outils.js';
import { creerListeChamp } from './liste-champ.js';
import { suggererCles } from './suggestions-outils.js';
import { nomsDeLaCarte, decouperSaisie, trouverNom } from './themes-index.js';
import { AIDE_RECHERCHE } from './themes-textes.js';
import * as D from './donnees.js';
import { groupeRecentes, retirerRecherches, retirerToutes } from './historique.js';

const EXEMPLES = ['11.89', '36', 'جرم', 'سلم'];
const LIBELLE = { theme: 'thème', grand: 'grand thème', texte: 'mot' };
const unMot = (t) => !/\s/.test(String(t || '').trim());

export const htmlChamp = (texte) => `<form class="themes-recherche" data-themes-form role="search">
  <label for="themes-q">Un verset, une sourate, un thème, une racine ou un mot ${ampouleTitre('Chercher', AIDE_RECHERCHE)}</label>
  <ul class="themes-criteres" data-themes-criteres aria-label="Critères choisis"></ul>
  <div class="themes-saisie"><div class="themes-champ"><input id="themes-q" name="q" type="search" value="${echapper(texte)}" autocomplete="off" enterkeyhint="search" placeholder="11.89 · 36 · جرم · un thème">
    <button class="btn principal">Chercher</button>
    <button type="button" class="btn themes-loupe" data-loupe-carte aria-haspopup="true" aria-expanded="false" title="Autres recherches" aria-label="Autres recherches"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" width="18" height="18"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5 20 20" fill="none" stroke="currentColor" stroke-width="2"/></svg><span aria-hidden="true">…</span></button></div>
    <div id="themes-liste" class="historique" hidden></div></div>
  <p class="discret">Par exemple : ${EXEMPLES.map((x) => `<a href="#/themes?q=${encodeURIComponent(x)}"${/[؀-ۿ]/.test(x) ? ' lang="ar"' : ''}>${x}</a>`).join(' · ')}</p>
</form>`;

// Branche le champ. criteres : étiquettes de départ ; lancer({ criteres, texte, envoi }) : le résultat (themes.js).
// Rend { lire(), poser(criteres, texte) }.
export function brancherChamp(form, c, { criteres: depart = [], lancer }) {
  let criteres = depart.map((x) => ({ ...x }));
  const champ = form.q; const ul = form.querySelector('[data-themes-criteres]');
  const noms = nomsDeLaCarte(c);

  const dessiner = () => {
    ul.hidden = !criteres.length;
    ul.innerHTML = criteres.map((x, i) => {
      const bascule = (x.genre === 'theme' && unMot(x.texte)) || (x.genre === 'texte' && x.code);
      const nom = `<span class="themes-critere-genre">${LIBELLE[x.genre]}</span> ${echapper(x.texte)}`;
      return `<li class="themes-critere">${bascule
        ? `<button type="button" class="themes-critere-nom" data-critere-bascule="${i}" title="${x.genre === 'theme' ? 'Toucher pour chercher ce mot dans le texte plutôt que ce thème' : 'Toucher pour chercher ce thème plutôt que ce mot'}">${nom}</button>`
        : `<span class="themes-critere-nom">${nom}</span>`}<button type="button" class="themes-critere-x" data-critere-retirer="${i}" aria-label="Retirer le critère « ${echapper(x.texte)} »" title="Retirer">×</button></li>`;
    }).join('');
  };
  const relancer = () => lancer({ criteres: [...criteres], texte: champ.value.trim(), envoi: false });
  ul.addEventListener('click', (e) => {
    const r = e.target.closest('[data-critere-retirer]'); const b = e.target.closest('[data-critere-bascule]');
    if (r) { criteres.splice(Number(r.dataset.critereRetirer), 1); dessiner(); relancer(); return; }
    if (b) {
      const x = criteres[Number(b.dataset.critereBascule)];
      x.genre = x.genre === 'theme' ? 'texte' : 'theme'; // l'étiquette garde son code : on peut revenir au thème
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
    const sug = curseur != null && brute.trim() ? suggererCles(k, brute, curseur, { racines: r, themes: noms.themes, grands: noms.grands, apresReference: ['themes', 'grands'], racinesConnues: connues }) : null;
    if (!sug) return recentes.lignes.length ? { effacer: true, groupes: [recentes] } : null;
    const ligne = (texte, note, extra = {}) => ({ texte, note, debut: sug.debut, fin: sug.fin, ...extra });
    return { effacer: !!recentes.lignes.length, groupes: [
      recentes,
      { titre: 'Thèmes de la carte', genre: 'theme', lignes: sug.themes.map((t) => ligne(t, 'thème', { arabe: false })) },
      { titre: 'Grands thèmes', genre: 'grand', lignes: sug.grands.map((t) => ligne(t, 'grand thème', { arabe: false })) },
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
  creerListeChamp({ champ, zone: form.querySelector('#themes-liste'), fournir, surChoix, surRetirer: (q) => retirerRecherches([q]), surEffacer: retirerToutes });

  dessiner();
  return {
    lire: () => ({ criteres: [...criteres], texte: champ.value.trim() }),
    poser(nouveaux, texte) { criteres = nouveaux.map((x) => ({ ...x })); champ.value = texte; dessiner(); },
  };
}
