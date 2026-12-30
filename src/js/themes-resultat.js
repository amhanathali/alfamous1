// Carte des thèmes : le résultat d'un thème, d'un grand thème ou d'un croisement, en liste simple (lot 2 ter, 28 déc. 2026).
// En tête : le grand thème, le thème, le total et « Ouvrir les n versets dans la recherche ». Puis les passages dans l'ordre du Coran,
// sous leur sourate (une seule fois chacune) ; toucher une ligne montre ses versets en arabe, toucher la référence d'un verset ouvre la
// recherche principale. Un seul composant pour un thème, un grand thème et un croisement. Calculs : themes-resultat-outils.js.
import * as D from './donnees.js';
import { session } from './compte.js';
import { ampouleTitre } from './aides-outils.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { htmlNom } from './themes-noms.js';
import { barreListe, caseChoisir } from './selection.js';
import { refPoint } from './croiser-outils.js';
import { adresseRecherche } from './themes-table-outils.js';
import { ampoulePassage, ampouleSourate, nomSourate } from './themes-ampoules.js';
import { AIDE_RESULTAT, pluriel } from './themes-textes.js';
import { puces } from './themes-puces.js';
import { PAS_LIGNES, phraseTotal, envoiResultat, themesContenant } from './themes-resultat-outils.js';

// Les versets d'une ligne, en arabe, sous elle. Un passage d'un seul verset montre son verset d'emblée.
async function montrerVersets(zone, refs) {
  zone.innerHTML = '<p class="aide" role="status">Je lis les versets…</p>';
  try {
    const textes = Object.fromEntries(await Promise.all([...new Set(refs.map((r) => r.split(':')[0]))].map(async (s) => [s, await D.texte(Number(s))])));
    zone.innerHTML = refs.map((r) => { const [s, v] = r.split(':'); const x = textes[s].versets.find((y) => y.v === Number(v));
      return `<article class="croiser-v" data-ref="${r}"><div class="croiser-v-tete">${caseChoisir(r)} <a class="ref" href="${adresseRecherche(r)}">${refPoint(r)}</a></div><p class="ar croiser-ar" lang="ar">${echapper(x?.ar || '')}</p></article>`; }).join('');
  } catch (e) { zone.innerHTML = `<p class="message erreur" role="alert">Je n’ai pas pu lire ces versets : ${echapper(messageErreur(e))} <button type="button" class="btn" data-tr-reessayer>Réessayer</button></p>`; zone.querySelector('[data-tr-reessayer]').addEventListener('click', () => montrerVersets(zone, refs)); }
}

function htmlLigne(c, l, i, grandsCherches) {
  const un = l.refs.length === 1; const p = l.passage;
  // « 11.84-95 · 12 versets », puis les thèmes du passage en puces dessous (hors du bouton ou du lien de la ligne). Un grand thème cherché : chaque
  // ligne nomme le thème de son passage ; sinon, les autres thèmes seulement (jamais celui qu'on cherche). Le principal du passage : contour épais.
  const voulus = [...(grandsCherches ? l.nommes : []), ...l.autres]; // l.autres compte aussi les thèmes propres à un verset du passage
  const codes = [...p.themes.filter((k) => voulus.includes(k)), ...voulus.filter((k) => !p.themes.includes(k))];
  const total = `<span class="discret">· ${pluriel(l.refs.length, 'verset')}</span>`;
  const tete = un ? `<a class="ref" href="${adresseRecherche(l.refs[0])}"><b>${refPoint(l.refs[0])}</b></a>`
    : `<button type="button" class="tr-bascule" data-tr-bascule="${i}" aria-expanded="false"><span class="tr-fleche" aria-hidden="true">▸</span> <b>${l.nom}</b></button>`;
  return `<li class="tr-ligne" data-tr-ligne="${i}"><div class="tr-tete">${tete}<span class="tr-detail">${total}</span>${ampoulePassage(c, p)}${session.niveau >= 3 ? ` <button type="button" class="lien-bouton" data-themes-corriger="${p.s}:${p.de}">Corriger</button>` : ''}</div>
    ${codes.length ? `<div class="tr-puces">${puces(c, codes, { principal: p.themes[0] })}</div>` : ''}
    <div class="tr-versets" data-tr-versets="${i}" ${un ? '' : 'hidden'}></div></li>`;
}

// ctx : { c, zone } ; m : le modèle de construireResultat ; options : origine, recherche (pour un projet), titre (de la recherche).
export function afficherResultat(ctx, m, { origine, recherche = null, titre = '' }) {
  const { c, zone } = ctx; const grandsCherches = m.nomsGrands.length > 0; const e = envoiResultat(m);
  const brut = [...m.nomsThemes, ...m.nomsGrands, ...(titre ? [titre] : [])].join(' + '); const nom = htmlNom(brut);
  const rech = recherche || (e ? { type: 'texte', q: e.q, titre: brut } : null);
  zone.innerHTML = `<div class="carte themes-carte themes-resultat" data-themes-resultat>
    ${m.nomsThemes.length && m.codesGrands.length ? `<div class="tr-grand">${puces(c, [], { grands: m.codesGrands })}</div>` : ''}
    <h2>${nom}</h2>
    <p role="status"><b>${phraseTotal(m)}</b> ${ampouleTitre('Liste des passages', AIDE_RESULTAT)}</p>
    ${e ? `<p><a class="btn tr-envoi" href="${adresseRecherche(e.q)}">Ouvrir les ${e.n.toLocaleString('fr-CA')} versets dans la recherche</a></p>`
      : `<p class="aide">Trop de versets (${m.nbVersets.toLocaleString('fr-CA')}) pour les envoyer d’un coup à la recherche : ouvre un passage ou choisis dans la liste.</p>`}
    ${barreListe(m.refs, origine, rech)}
    <div class="croiser-cadre tr-cadre" tabindex="0" aria-label="Passages de la recherche" data-tr-cadre></div>
    <p class="tm-suite discret" data-tr-pied hidden><span role="status" data-tr-compte></span> <button type="button" class="btn" data-tr-suite>Afficher la suite</button></p></div>`;
  const cadre = zone.querySelector('[data-tr-cadre]'); const pied = zone.querySelector('[data-tr-pied]'); let n = 0; let derniere = null; let ul = null;
  function suite() {
    for (const l of m.lignes.slice(n, n + PAS_LIGNES)) {
      if (l.s !== derniere) { derniere = l.s; cadre.insertAdjacentHTML('beforeend', `<h3 class="croiser-sous tr-sourate">Sourate ${l.s} · ${echapper(nomSourate(l.s))} ${ampouleSourate(c, l.s)}</h3><ul class="tr-liste"></ul>`); ul = cadre.lastElementChild; }
      const i = n++; ul.insertAdjacentHTML('beforeend', htmlLigne(c, l, i, grandsCherches));
      if (l.refs.length === 1) montrerVersets(ul.lastElementChild.querySelector('[data-tr-versets]'), l.refs);
    }
    pied.hidden = n >= m.lignes.length; zone.querySelector('[data-tr-compte]').textContent = `${n} affichés / ${m.lignes.length} passages`;
  }
  suite();
  zone.querySelector('[data-tr-suite]').addEventListener('click', suite);
  cadre.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-tr-bascule]'); if (!b) return;
    const i = Number(b.dataset.trBascule); const z = cadre.querySelector(`[data-tr-versets="${i}"]`); const ouvre = z.hidden;
    z.hidden = !ouvre; b.setAttribute('aria-expanded', String(ouvre)); b.firstElementChild.textContent = ouvre ? '▾' : '▸';
    if (ouvre && !z.dataset.fait) { z.dataset.fait = '1'; montrerVersets(z, m.lignes[i].refs); }
  });
}

// Au-dessus d'un résultat : les thèmes dont le nom ou la description contient ce que tu as écrit (« jour »). '' s'il n'y en a aucun.
export function blocContenant(c, texte) {
  const codes = themesContenant(c, texte); if (!codes.length) return '';
  const max = 12;
  return `<div class="carte themes-carte tr-contenant" data-themes-contenant><p><b>${pluriel(codes.length, 'thème contient', 'thèmes contiennent')} « ${echapper(texte)} »</b> ${ampouleTitre('Thèmes qui contiennent ton texte', '<p>Tu as écrit une partie de nom, pas un nom de thème choisi. Voici les thèmes dont le nom ou la description la contient : touche-en un pour voir ses passages. Dessous, le résultat de ton texte pris comme mot ou racine.</p>')}</p>
    ${puces(c, codes.slice(0, max))}${codes.length > max ? `<p class="discret">Et ${pluriel(codes.length - max, 'autre')}. Écris un peu plus du nom pour les resserrer.</p>` : ''}</div>`;
}
