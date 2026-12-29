// Carte des thèmes : « Chercher » à plusieurs critères (ex-Croiser) et la comparaison de deux mots du champ (bouton balance). Un envoi ne remplace jamais le champ
// (sur iPhone, un champ remplacé pendant que le clavier est ouvert ne répond plus à la touche d'effacement) : seule la zone du
// résultat change, puis elle est amenée sous les yeux et annoncée. Calculs : themes-outils.js (purs).
import { ampouleTitre } from './aides-outils.js';
import { echapper } from './commentaires-format.js';
import { resoudreRequete } from './recherche-refs.js';
import { resoudreTexte } from './themes-resoudre.js';
import * as T from './themes-outils.js';
import { construireResultat } from './themes-resultat-outils.js';
import { afficherResultat } from './themes-resultat.js';
import { ampouleTheme } from './themes-ampoules.js';
import { AIDE_FOIS, AIDE_COMPARER, RENVOI_BOUTONS, phraseFois, pluriel } from './themes-textes.js';
import { termesAComparer } from './themes-comparer-outils.js';
import { rappelPrincipale } from './themes-rappel.js';

const ar = (t) => `<bdi class="ar" lang="ar">${echapper(t)}</bdi>`;
const lien = (code, c) => `<a href="#/themes?theme=${code}">${echapper(c.themes[code]?.nom || code)}</a>`;

// Chercher avec deux critères ou plus (28 déc. 2026) : les versets qui réunissent tous les thèmes et grands thèmes choisis, et le verset,
// la sourate, la racine ou le mot écrit dans le champ. Seule la zone du résultat change ; les critères sont les étiquettes du champ.
export async function vueCriteres(ctx, ok = () => true) {
  const { c, zone } = ctx; const { codes, grands, texte: q } = ctx.recherche;
  // Chaque critère peut être enlevé d'un toucher (comme son × dans le champ).
  const enlever = () => [...(ctx.criteres || []).map((x, i) => ({ nom: x.texte, id: i })), ...(ctx.texteSaisi ? [{ nom: ctx.texteSaisi, id: 'texte' }] : [])]
    .map((x) => `<button type="button" class="btn" data-themes-enlever="${x.id}">Enlever « ${echapper(x.nom)} »</button>`).join(' ');
  zone.innerHTML = '<p class="aide" role="status">Je croise…</p>';
  let rr = null;
  if (q) {
    rr = await resoudreTexte(q); if (!ok()) return;
    if (rr.erreur) { zone.innerHTML = `<p class="message" role="status">${echapper(rr.erreur)} La carte ne peut pas croiser ceci : enlève un critère. ${RENVOI_BOUTONS}</p><p>${enlever()}</p>${rappelPrincipale(q)}`; return; }
  }
  const m = construireResultat(c, { codes, grands, refs: rr ? rr.refs : null });
  if (!m.nbVersets) { zone.innerHTML = `<p class="message" role="status">Aucun verset ne réunit ces critères. Essaie d’en enlever un :</p><p>${enlever()}</p><p class="aide">${RENVOI_BOUTONS}</p>`; return; }
  afficherResultat(ctx, m, { origine: `themes:croiser:${codes.join('+')}:${grands.join('+')}:${q}`, recherche: rr?.recherche || null, titre: rr ? rr.titre || q : '' });
}

// Comparer (29 déc. 2026) : les deux mots ou racines du champ (« سلم صلاة »). Un autre nombre de termes, ou une étiquette de thème : un message.
export async function vueComparer(ctx, ok = () => true) {
  const { c, zone } = ctx; const { termes, message } = termesAComparer(ctx.recherche);
  if (message) { zone.innerHTML = `<p class="message" role="status">${message}</p>`; return; }
  const [x, y] = termes; zone.innerHTML = '<p class="aide" role="status">Je compare…</p>';
  const [ra, rb] = await Promise.all([resoudreRequete(x), resoudreRequete(y)]); if (!ok()) return;
  const err = ra.erreur ? `${x} : ${ra.erreur}` : rb.erreur ? `${y} : ${rb.erreur}` : '';
  if (err) { zone.innerHTML = `<p class="message" role="status">${echapper(err)} ${RENVOI_BOUTONS}</p>`; return; }
  const k = T.comparerListes(c, ra.refs, rb.refs);
  const ligne = (z, nb) => `<div class="croiser-v themes-ligne"><div class="croiser-v-tete"><b>${lien(z.code, c)}</b>${ampouleTheme(c, z.code)} <span>${pluriel(z.refs.length, 'verset')} sur ${nb}</span> <span class="discret">${phraseFois(z.fois)}</span></div></div>`;
  const colonne = (liste, nb, t) => `<h3 class="croiser-sous">${t}</h3>${liste.length ? `<div class="croiser-cadre" tabindex="0" aria-label="${echapper(t)}">${liste.map((z) => ligne(z, nb)).join('')}</div>` : '<p class="aide">Aucun.</p>'}`;
  zone.innerHTML = `<div class="carte themes-carte" data-themes-comparer><h2>${ar(x)} et ${ar(y)} ${ampouleTitre('Comparer', AIDE_COMPARER)}</h2>
    <p role="status">${ar(x)} : ${pluriel(ra.refs.length, 'verset')} · ${ar(y)} : ${pluriel(rb.refs.length, 'verset')}. ${ampouleTitre('Comparaison au hasard', AIDE_FOIS)}</p>
    <h3 class="croiser-sous">Thèmes communs (${k.communs.length})</h3>${k.communs.length ? `<div class="croiser-cadre" tabindex="0" aria-label="Thèmes communs">${k.communs.map((z) => `<div class="croiser-v themes-ligne"><div class="croiser-v-tete"><b>${lien(z.code, c)}</b>${ampouleTheme(c, z.code)}
      <span>${ar(x)} : ${pluriel(z.a.refs.length, 'verset')} <span class="discret">${phraseFois(z.a.fois)}</span></span><span>${ar(y)} : ${pluriel(z.b.refs.length, 'verset')} <span class="discret">${phraseFois(z.b.fois)}</span></span></div></div>`).join('')}</div>` : '<p class="aide">Aucun thème en commun.</p>'}
    ${colonne(k.seulA, ra.refs.length, `Seulement avec ${ar(x)} (${k.seulA.length})`)}${colonne(k.seulB, rb.refs.length, `Seulement avec ${ar(y)} (${k.seulB.length})`)}</div>`;
}
