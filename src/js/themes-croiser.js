// Carte des thèmes : « Chercher » à plusieurs critères (ex-Croiser) et la vue « Comparer » (formulaire). Un envoi ne remplace jamais le formulaire ni ses champs
// (sur iPhone, un champ remplacé pendant que le clavier est ouvert ne répond plus à la touche d'effacement) : seule la zone du
// résultat change, puis elle est amenée sous les yeux et annoncée. Calculs : themes-outils.js (purs).
import { ampouleTitre } from './aides-outils.js';
import { echapper } from './commentaires-format.js';
import { resoudreRequete } from './recherche-refs.js';
import { resoudreTexte } from './themes-resoudre.js';
import * as T from './themes-outils.js';
import { listeVersets } from './themes-liste.js';
import { ampouleTheme } from './themes-ampoules.js';
import { AIDE_FOIS, AIDE_COMPARER, phraseFois, pluriel, nomPassage, adresseVerset } from './themes-textes.js';
import { pousserAdresse, amener, champEffacable, brancherEffacer } from './themes-nav.js';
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
    if (rr.erreur) { zone.innerHTML = `<p class="message" role="status">${echapper(rr.erreur)} La carte ne peut pas croiser ceci : enlève un critère.</p><p>${enlever()}</p>${rappelPrincipale(q)}`; return; }
  }
  const trouves = T.croiserThemes(c, codes, rr ? rr.refs : null, grands); const refs = trouves.flatMap((x) => x.refs);
  if (!refs.length) { zone.innerHTML = `<p class="message" role="status">Aucun verset ne réunit ces critères. Essaie d’en enlever un :</p><p>${enlever()}</p>`; return; }
  zone.innerHTML = `<p role="status"><b>${pluriel(refs.length, 'verset')}</b> dans ${pluriel(trouves.length, 'passage')}.</p>
    <ul class="themes-ailleurs">${trouves.slice(0, 40).map((x) => `<li><a href="${adresseVerset(x.passage.s, x.passage.de)}">${nomPassage(x.passage)}</a> <span class="discret">${pluriel(x.refs.length, 'verset')}</span></li>`).join('')}</ul>${trouves.length > 40 ? `<p class="discret">Les 40 premiers passages sur ${trouves.length}.</p>` : ''}
    <div data-themes-liste></div>`;
  listeVersets(zone.querySelector('[data-themes-liste]'), refs, { origine: `themes:croiser:${codes.join('+')}:${grands.join('+')}:${q}`, recherche: rr?.recherche || null, titre: 'Versets croisés' });
}

export async function vueComparer(ctx, p, ok = () => true) {
  const { c, zone } = ctx; const [a, b] = (p.get('comparer') || 'سلم,جرم').split(',').map((x) => x.trim());
  zone.innerHTML = `<form class="carte themes-carte" data-themes-comparer novalidate><h2>Comparer deux racines ${ampouleTitre('Comparer', AIDE_COMPARER)}</h2>
    ${champEffacable({ id: 'cp-a', nom: 'a', libelle: 'Première racine ou mot', valeur: a || '', arabe: true })}
    ${champEffacable({ id: 'cp-b', nom: 'b', libelle: 'Deuxième racine ou mot', valeur: b || '', arabe: true })}
    <div class="themes-outils"><button class="btn principal">Comparer</button><button type="button" class="btn" data-tout-effacer>Tout effacer</button></div>
    <p class="form-msg" role="alert"></p></form><div data-themes-res></div>`;
  const f = zone.querySelector('form'); const res = zone.querySelector('[data-themes-res]'); const msg = f.querySelector('.form-msg'); let seq = 0;
  brancherEffacer(f);
  async function lancer(envoi) {
    const x = f.a.value.trim(); const y = f.b.value.trim(); const n = ++seq; msg.textContent = '';
    if (!x || !y) { if (envoi) msg.textContent = 'Écris deux racines ou deux mots.'; else res.innerHTML = ''; return; }
    if (envoi) pousserAdresse(`#/themes?comparer=${encodeURIComponent(x)},${encodeURIComponent(y)}`);
    res.innerHTML = '<p class="aide" role="status">Je compare…</p>';
    const [ra, rb] = await Promise.all([resoudreRequete(x), resoudreRequete(y)]); if (n !== seq || !ok()) return;
    const err = ra.erreur ? `${x} : ${ra.erreur}` : rb.erreur ? `${y} : ${rb.erreur}` : '';
    if (err) { res.innerHTML = `<p class="message" role="status">${echapper(err)}</p>`; if (envoi) amener(res); return; }
    const k = T.comparerListes(c, ra.refs, rb.refs);
    const ligne = (z, nb) => `<div class="croiser-v themes-ligne"><div class="croiser-v-tete"><b>${lien(z.code, c)}</b>${ampouleTheme(c, z.code)} <span>${pluriel(z.refs.length, 'verset')} sur ${nb}</span> <span class="discret">${phraseFois(z.fois)}</span></div></div>`;
    const colonne = (liste, nb, t) => `<h3 class="croiser-sous">${t}</h3>${liste.length ? `<div class="croiser-cadre" tabindex="0" aria-label="${echapper(t)}">${liste.map((z) => ligne(z, nb)).join('')}</div>` : '<p class="aide">Aucun.</p>'}`;
    res.innerHTML = `<p role="status">${ar(x)} : ${pluriel(ra.refs.length, 'verset')} · ${ar(y)} : ${pluriel(rb.refs.length, 'verset')}. ${ampouleTitre('Comparaison au hasard', AIDE_FOIS)}</p>
      <h3 class="croiser-sous">Thèmes communs (${k.communs.length})</h3>${k.communs.length ? `<div class="croiser-cadre" tabindex="0" aria-label="Thèmes communs">${k.communs.map((z) => `<div class="croiser-v themes-ligne"><div class="croiser-v-tete"><b>${lien(z.code, c)}</b>${ampouleTheme(c, z.code)}
        <span>${ar(x)} : ${pluriel(z.a.refs.length, 'verset')} <span class="discret">${phraseFois(z.a.fois)}</span></span><span>${ar(y)} : ${pluriel(z.b.refs.length, 'verset')} <span class="discret">${phraseFois(z.b.fois)}</span></span></div></div>`).join('')}</div>` : '<p class="aide">Aucun thème en commun.</p>'}
      ${colonne(k.seulA, ra.refs.length, `Seulement avec ${ar(x)} (${k.seulA.length})`)}${colonne(k.seulB, rb.refs.length, `Seulement avec ${ar(y)} (${k.seulB.length})`)}`;
    if (envoi) amener(res);
  }
  f.addEventListener('submit', (e) => { e.preventDefault(); document.activeElement?.blur?.(); lancer(true); });
  f.querySelector('[data-tout-effacer]').addEventListener('click', () => { seq++; f.a.value = ''; f.b.value = ''; msg.textContent = ''; res.innerHTML = ''; pousserAdresse('#/themes?vue=comparer'); });
  if (a && b) await lancer(false);
}
