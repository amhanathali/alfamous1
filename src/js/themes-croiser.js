// Carte des thèmes : les vues « Croiser » et « Comparer » (formulaires). Un envoi ne remplace jamais le formulaire ni ses champs
// (sur iPhone, un champ remplacé pendant que le clavier est ouvert ne répond plus à la touche d'effacement) : seule la zone du
// résultat change, puis elle est amenée sous les yeux et annoncée. Calculs : themes-outils.js (purs).
import { ampouleTitre } from './aides-outils.js';
import { echapper } from './commentaires-format.js';
import { resoudreRequete } from './recherche-refs.js';
import * as T from './themes-outils.js';
import { listeVersets } from './themes-liste.js';
import { ampouleTheme } from './themes-ampoules.js';
import { AIDE_FOIS, AIDE_CROISER, AIDE_COMPARER, phraseFois, pluriel, nomPassage, adresseVerset } from './themes-textes.js';
import { pousserAdresse, amener, champEffacable, brancherEffacer, genreDeReference, LIBELLE_VOIR } from './themes-nav.js';

const ar = (t) => `<bdi class="ar" lang="ar">${echapper(t)}</bdi>`;
const lien = (code, c) => `<a href="#/themes?theme=${code}">${echapper(c.themes[code]?.nom || code)}</a>`;
const options = (c, choisi) => `<option value="">—</option>${Object.keys(c.grands).sort().map((g) => `<optgroup label="${echapper(T.nomGrand(c, g))}">${Object.entries(c.themes).filter(([, t]) => t.grand === g).map(([k, t]) => `<option value="${k}"${k === choisi ? ' selected' : ''}>${echapper(t.nom)}</option>`).join('')}</optgroup>`).join('')}`;

export async function vueCroiser(ctx, p) {
  const { c, zone } = ctx; const [a = '', b = ''] = (p.get('croiser') || '').split(',').filter((x) => c.themes[x] || x === ''); const racine = p.get('racine') || '';
  zone.innerHTML = `<form class="carte themes-carte" data-themes-croiser novalidate><h2>Croiser ${ampouleTitre('Croiser', AIDE_CROISER)}</h2>
    <label for="cr-a">Premier thème</label><select id="cr-a" name="a">${options(c, a)}</select>
    <label for="cr-b">Deuxième thème</label><select id="cr-b" name="b">${options(c, b)}</select>
    ${champEffacable({ id: 'cr-racine', nom: 'racine', libelle: 'et une racine ou un mot (facultatif)', valeur: racine, arabe: true, placeholder: 'جرم' })}
    <p class="discret">Les critères s’ajoutent : deux thèmes, ou un thème et une racine (ou un mot).</p>
    <div class="themes-outils"><button class="btn principal">Croiser</button><button type="button" class="btn" data-tout-effacer>Tout effacer</button></div>
    <p class="form-msg" role="alert"></p></form><div data-themes-res></div>`;
  const f = zone.querySelector('form'); const res = zone.querySelector('[data-themes-res]'); const msg = f.querySelector('.form-msg'); let seq = 0;
  brancherEffacer(f);
  async function lancer(envoi) {
    const codes = [f.a.value, f.b.value].filter(Boolean); const r = f.racine.value.trim(); const n = ++seq; msg.textContent = '';
    const genre = r && genreDeReference(r);
    if (genre) { // un verset, une plage ou une sourate : on ne croise pas, on propose la carte
      res.innerHTML = `<p class="message" role="status">« ${echapper(r)} » désigne ${genre === 'sourate' ? 'une sourate' : genre === 'verset' ? 'un verset' : 'des versets'} : on ne le croise pas avec des thèmes. <a class="btn" href="#/themes?q=${encodeURIComponent(r)}">${LIBELLE_VOIR[genre]}</a></p>`;
      if (envoi) amener(res); return;
    }
    if (codes.length + (r ? 1 : 0) < 2) { if (envoi) msg.textContent = 'Choisis au moins deux critères : deux thèmes, ou un thème et une racine.'; else res.innerHTML = ''; return; }
    if (envoi) pousserAdresse(`#/themes?croiser=${codes.join(',')}${r ? `&racine=${encodeURIComponent(r)}` : ''}`);
    res.innerHTML = '<p class="aide" role="status">Je croise…</p>';
    let rr = null; if (r) { rr = await resoudreRequete(r); if (n !== seq) return; if (rr.erreur) { res.innerHTML = `<p class="message" role="status">${echapper(rr.erreur)}</p>`; if (envoi) amener(res); return; } }
    if (n !== seq) return;
    const trouves = T.croiserThemes(c, codes, rr ? rr.refs : null); const refs = trouves.flatMap((x) => x.refs);
    const criteres = [...codes.map((k) => ({ nom: c.themes[k].nom, adr: `#/themes?croiser=${codes.filter((x) => x !== k).join(',')}${r ? `&racine=${encodeURIComponent(r)}` : ''}` })), ...(r ? [{ nom: r, adr: `#/themes?croiser=${codes.join(',')}` }] : [])];
    if (!refs.length) res.innerHTML = `<p class="message" role="status">Aucun verset ne réunit ces critères. Essaie d’en enlever un :</p><p>${criteres.map((x) => `<a class="btn" href="${x.adr}">Enlever « ${echapper(x.nom)} »</a>`).join(' ')}</p>`;
    else {
      res.innerHTML = `<p role="status"><b>${pluriel(refs.length, 'verset')}</b> dans ${pluriel(trouves.length, 'passage')}.</p>
        <ul class="themes-ailleurs">${trouves.slice(0, 40).map((x) => `<li><a href="${adresseVerset(x.passage.s, x.passage.de)}">${nomPassage(x.passage)}</a> <span class="discret">${pluriel(x.refs.length, 'verset')}</span></li>`).join('')}</ul>${trouves.length > 40 ? `<p class="discret">40 passages affichés sur ${trouves.length} ; les versets sont dans la liste ci-dessous.</p>` : ''}
        <div data-themes-liste></div>`;
      listeVersets(res.querySelector('[data-themes-liste]'), refs, { origine: `themes:croiser:${codes.join('+')}:${r}`, recherche: rr?.recherche || null, titre: 'Versets croisés' });
    }
    if (envoi) amener(res);
  }
  f.addEventListener('submit', (e) => { e.preventDefault(); document.activeElement?.blur?.(); lancer(true); }); // le clavier se ferme avant l'envoi
  f.querySelector('[data-tout-effacer]').addEventListener('click', () => { seq++; f.reset(); f.a.value = ''; f.b.value = ''; f.racine.value = ''; msg.textContent = ''; res.innerHTML = ''; pousserAdresse('#/themes?vue=croiser'); });
  if (a || b || racine) await lancer(false);
}

export async function vueComparer(ctx, p) {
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
    const [ra, rb] = await Promise.all([resoudreRequete(x), resoudreRequete(y)]); if (n !== seq) return;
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
