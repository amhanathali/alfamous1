// Carte des thèmes du Coran (#/themes, membres connectés) : quatre vues sur la carte (Chercher, Parcourir, Croiser, Comparer),
// chargée à la demande. Calculs : themes-outils.js (purs, testés) ; fiche Firestore : themes-donnees.js ; corrections de l'admin :
// themes-corriger.js (chargé seulement pour lui). Un thème range les versets : jamais une preuve du sens d'un mot.
import { session } from './compte.js';
import { ampouleTitre } from './aides-outils.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { resoudreRequete } from './recherche-refs.js';
import { trierReferences } from './selection-outils.js';
import * as T from './themes-outils.js';
import { lireCarte } from './themes-donnees.js';
import { listeVersets } from './themes-liste.js';
import { MENTION, AIDE_PAGE, AIDE_RECHERCHE, AIDE_FOIS, AIDE_CROISER, AIDE_COMPARER, phraseFois, texteRelu, pluriel, nomPassage, adresseVerset } from './themes-textes.js';

const VUES = { chercher: 'Chercher', parcourir: 'Parcourir', croiser: 'Croiser', comparer: 'Comparer' };
const EXEMPLES = ['11.89', '36', 'جرم', 'سلم'];
const ar = (t) => `<bdi class="ar" lang="ar">${echapper(t)}</bdi>`;
const aller = (adr) => { if (location.hash === adr) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = adr; };
const params = () => new URLSearchParams(location.hash.split('?')[1] || '');
const lien = (code, c) => `<a href="#/themes?theme=${code}">${echapper(c.themes[code]?.nom || code)}</a>`;
const grandDe = (code, c) => c.grands[c.themes[code]?.grand] || '';

export async function routeThemes(contenu) {
  if (!/^#\/themes(\?|$)/.test(location.hash)) return false;
  document.title = 'Carte des thèmes — Alfamous';
  if (!session.pret) { contenu.innerHTML = '<p class="message">Chargement…</p>'; return true; }
  if (!session.utilisateur) {
    contenu.innerHTML = `<p class="message">Connecte-toi pour ouvrir la carte des thèmes : elle range les versets par thème, pour t’aider à retrouver des passages voisins.<br>
      <button class="btn principal" data-compte="connexion">Se connecter</button> <button class="btn" data-compte="inscription">Créer un compte</button></p>`;
    return true;
  }
  if (session.niveau < 1) { contenu.innerHTML = '<p class="message">Vérifie ton courriel pour ouvrir la carte des thèmes. <button type="button" class="lien-bouton" data-compte="verifier">Que faire ?</button></p>'; return true; }
  contenu.innerHTML = '<p class="message" role="status">Je lis la carte…</p>';
  try { await lireCarte(); } catch (e) { erreurCarte(contenu, e); return true; }
  dessiner(contenu);
  return true;
}

function erreurCarte(contenu, e) {
  const absente = e?.code === 'carte-absente';
  contenu.innerHTML = `<section class="themes"><div class="titre"><h1>Carte des thèmes</h1></div>
    <p class="message erreur" role="alert">${absente ? 'La carte des thèmes n’est pas encore installée.' : `Je n’ai pas pu lire la carte : ${echapper(messageErreur(e))}`}</p>
    ${absente ? (session.niveau >= 3 ? '<p class="aide">Pour l’installer : <code>npm run installer:themes</code> (avec <code>-- --projet essai --ecrire</code> sur l’essai).</p>' : '<p class="aide">L’auteur doit d’abord l’installer.</p>') : '<p><button type="button" class="btn principal" data-themes-reessayer>Réessayer</button></p>'}</section>`;
  contenu.querySelector('[data-themes-reessayer]')?.addEventListener('click', () => routeThemes(contenu));
}

function vueCourante(p) { return p.get('theme') ? 'parcourir' : p.get('vue') in VUES ? p.get('vue') : p.get('croiser') != null ? 'croiser' : p.get('comparer') != null ? 'comparer' : p.get('q') != null ? 'chercher' : 'chercher'; }

async function dessiner(contenu) {
  const { carte: c, data, horsLigne } = await lireCarte(); const p = params(); const vue = vueCourante(p); const q = p.get('q') || '';
  contenu.innerHTML = `<section class="themes">
    <div class="titre"><h1>Carte des thèmes</h1>${ampouleTitre('Carte des thèmes', AIDE_PAGE)}</div>
    <p class="themes-mention">${MENTION}${horsLigne ? ' <span class="discret">(copie gardée sur cet appareil)</span>' : ''}</p>
    <form class="themes-recherche" data-themes-form role="search">
      <label for="themes-q">Un verset, une sourate, une racine ou un mot ${ampouleTitre('Chercher', AIDE_RECHERCHE)}</label>
      <div class="themes-champ"><input id="themes-q" name="q" type="search" value="${echapper(q)}" autocomplete="off" enterkeyhint="search" placeholder="11.89 · 36 · جرم">
        <button class="btn principal">Chercher</button></div>
      <p class="discret">Par exemple : ${EXEMPLES.map((x) => `<a href="#/themes?q=${encodeURIComponent(x)}"${/[؀-ۿ]/.test(x) ? ' lang="ar"' : ''}>${x}</a>`).join(' · ')}</p>
    </form>
    <div class="onglets" role="group" aria-label="Vues de la carte">${Object.entries(VUES).map(([k, n]) => `<button type="button" data-themes-vue="${k}" class="${k === vue ? 'actif' : ''}" ${k === vue ? 'aria-current="true"' : ''}>${n}</button>`).join('')}</div>
    <div data-themes-zone aria-live="polite"></div>
    <div data-themes-admin></div></section>`;
  const zone = contenu.querySelector('[data-themes-zone]');
  contenu.querySelector('[data-themes-form]').addEventListener('submit', (e) => { e.preventDefault(); const v = e.target.q.value.trim(); aller(v ? `#/themes?q=${encodeURIComponent(v)}` : '#/themes'); });
  contenu.querySelectorAll('[data-themes-vue]').forEach((b) => b.addEventListener('click', () => aller(b.dataset.themesVue === 'chercher' ? '#/themes' : `#/themes?vue=${b.dataset.themesVue}`)));
  const ctx = { c, data, zone, contenu, rafraichir: () => dessiner(contenu) };
  try {
    if (vue === 'chercher') await vueChercher(ctx, q);
    else if (vue === 'parcourir') vueParcourir(ctx, p.get('theme'));
    else if (vue === 'croiser') await vueCroiser(ctx, p);
    else await vueComparer(ctx, p);
  } catch (e) { zone.innerHTML = `<p class="message erreur" role="alert">${echapper(messageErreur(e))} <button type="button" class="btn" data-themes-reessayer>Réessayer</button></p>`; zone.querySelector('[data-themes-reessayer]').addEventListener('click', ctx.rafraichir); }
  if (session.niveau >= 3) import('./themes-corriger.js').then((m) => m.brancherAdmin(ctx)).catch(() => {});
}

// ---------- Chercher ----------
async function vueChercher(ctx, q) {
  const { c, zone } = ctx;
  if (!q) { zone.innerHTML = '<p class="aide">Écris un verset, une sourate, une racine ou un mot : tu verras ses thèmes, son passage et les passages voisins.</p>'; return; }
  zone.innerHTML = '<p class="aide" role="status">Je cherche…</p>';
  const r = await resoudreRequete(q);
  if (r.erreur) { zone.innerHTML = `<p class="message">${echapper(r.erreur)} Essaie un verset (11.89), une sourate (36), une racine ou un mot.</p>`; return; }
  if (r.genre === 'verset') return vueVerset(ctx, r.refs[0]);
  if (r.genre === 'sourate') return vueSourate(ctx, Number(r.refs[0].split(':')[0]));
  return vueRecherche(ctx, r);
}

const blocThemes = (c, codes) => codes.length ? codes.map((t) => `${lien(t, c)}`).join(' · ') : '<span class="discret">aucun</span>';

function vueVerset(ctx, ref) {
  const { c, zone } = ctx; const v = T.themeDuVerset(c, ref);
  if (!v) { zone.innerHTML = '<p class="message">Ce verset n’a pas de passage dans la carte.</p>'; return; }
  const p = v.passage; const voisin = (x, mot) => x ? `<a href="${adresseVerset(x.s, x.de)}">${mot} : ${nomPassage(x)}</a> <span class="discret">${echapper(c.themes[x.themes[0]]?.nom || '')}</span>` : `<span class="discret">${mot} : aucun</span>`;
  zone.innerHTML = `<div class="carte themes-carte" data-themes-verset="${v.ref}">
    <h2>Verset ${v.ref.replace(':', '.')}</h2>
    <p class="discret">Sourate ${p.s} : ${texteRelu(c.relu?.[p.s])}.</p>
    <p><b>Thème principal</b> : ${lien(v.principal, c)} <span class="discret">(${echapper(grandDe(v.principal, c))})</span></p>
    <p><b>Autres thèmes du passage</b> : ${blocThemes(c, v.autres)}</p>
    <p><b>Thèmes propres à ce verset</b> : ${blocThemes(c, v.propres)}</p>
    <h3 class="croiser-sous">Passage ${nomPassage(p)}</h3>
    <div data-themes-passage></div>
    <p>${voisin(v.avant, 'Passage d’avant')}<br>${voisin(v.apres, 'Passage d’après')}</p>
    <h3 class="croiser-sous">Même thème ailleurs</h3>
    ${v.ailleurs.length ? `<ul class="themes-ailleurs">${v.ailleurs.slice(0, 12).map((x) => `<li><a href="${adresseVerset(x.s, x.de)}">${nomPassage(x)}</a></li>`).join('')}</ul>
      <p class="discret">${pluriel(v.ailleurs.length, 'autre passage', 'autres passages')} avec « ${echapper(c.themes[v.principal]?.nom || '')} » en thème principal. <a href="#/themes?theme=${v.principal}">Voir tout le thème</a></p>` : '<p class="aide">Ce thème n’a pas d’autre passage.</p>'}
    <p data-themes-corriger-zone></p></div>`;
  const refs = []; for (let i = p.de; i <= p.a; i++) refs.push(`${p.s}:${i}`);
  listeVersets(zone.querySelector('[data-themes-passage]'), refs, { origine: `themes:passage:${p.s}:${p.de}`, titre: `Passage ${nomPassage(p)}` });
  ctx.verset = v;
}

function vueSourate(ctx, s) {
  const { c, zone } = ctx; const liste = c.parSourate.get(s);
  if (!liste) { zone.innerHTML = '<p class="message">Cette sourate n’est pas dans la carte.</p>'; return; }
  const themes = T.themesDeSourate(c, s); const total = liste[liste.length - 1].a;
  zone.innerHTML = `<div class="carte themes-carte" data-themes-sourate="${s}"><h2>Sourate ${s}</h2>
    <p class="discret">${pluriel(liste.length, 'passage')}, ${pluriel(total, 'verset')} : ${texteRelu(c.relu?.[s])}.</p>
    <h3 class="croiser-sous">Les thèmes de la sourate</h3>
    <p>${themes.map((x) => `${lien(x.code, c)} <span class="discret">(${pluriel(x.versets, 'verset')})</span>`).join(' · ')}</p>
    <h3 class="croiser-sous">Les passages</h3>
    <ol class="themes-bande croiser-cadre" tabindex="0" aria-label="Passages de la sourate ${s}">${liste.map((p) => `<li><a href="${adresseVerset(s, p.de)}">${nomPassage(p)}</a> ${p.themes.map((t) => echapper(c.themes[t]?.nom || t)).join(' · ')}${session.niveau >= 3 ? ` <button type="button" class="lien-bouton" data-themes-corriger="${s}:${p.de}">Corriger</button>` : ''}</li>`).join('')}</ol>
    <p data-themes-corriger-zone></p></div>`;
  const refs = Array.from({ length: total }, (_, i) => `${s}:${i + 1}`);
  zone.insertAdjacentHTML('beforeend', '<div data-themes-liste></div>');
  listeVersets(zone.querySelector('[data-themes-liste]'), refs, { origine: `themes:sourate:${s}`, recherche: { type: 'texte', q: String(s), titre: `Sourate ${s}` }, titre: `Sourate ${s}` });
  ctx.sourate = s;
}

// Une racine, un mot, une série de versets : les thèmes de la liste, avec la comparaison au hasard.
function vueRecherche(ctx, r) {
  const { c, zone } = ctx; const themes = T.themesDesRefs(c, r.refs); const n = r.refs.length;
  zone.innerHTML = `<div class="carte themes-carte"><h2>${echapper(r.titre)}</h2>
    <p>${pluriel(n, 'verset')}${themes.length ? `, rangés dans ${pluriel(themes.length, 'thème')}` : ''}. ${ampouleTitre('Comparaison au hasard', AIDE_FOIS)}</p>
    <div class="croiser-cadre" tabindex="0" aria-label="Thèmes de la recherche">${themes.map((x) => `<div class="croiser-v themes-ligne"><div class="croiser-v-tete"><b>${lien(x.code, c)}</b>
      <span>${pluriel(x.refs.length, 'verset')} sur ${n}</span> <span class="discret">${phraseFois(x.fois)}</span>
      <button type="button" class="btn" data-themes-voir="${x.code}">Voir ces versets</button></div></div>`).join('')}</div>
    <div data-themes-un></div></div><h3 class="croiser-sous">Tous les versets trouvés</h3><div data-themes-liste></div>`;
  zone.querySelectorAll('[data-themes-voir]').forEach((b) => b.addEventListener('click', () => {
    const x = themes.find((t) => t.code === b.dataset.themesVoir); const z = zone.querySelector('[data-themes-un]');
    z.innerHTML = `<h3 class="croiser-sous">${echapper(c.themes[x.code]?.nom || x.code)} : ${pluriel(x.refs.length, 'verset')}</h3><div data-themes-sous></div>`;
    listeVersets(z.querySelector('[data-themes-sous]'), trierReferences(x.refs), { origine: `themes:${r.q}:${x.code}`, titre: c.themes[x.code]?.nom || x.code });
    z.scrollIntoView({ block: 'nearest' });
  }));
  listeVersets(zone.querySelector('[data-themes-liste]'), r.refs, { origine: r.origine, recherche: r.recherche, titre: r.titre });
}

// ---------- Parcourir ----------
function vueParcourir(ctx, code) {
  const { c, zone } = ctx;
  if (code && !c.themes[code]) { zone.innerHTML = '<p class="message">Ce thème n’existe pas. <a href="#/themes?vue=parcourir">Voir tous les thèmes</a></p>'; return; }
  if (!code) {
    zone.innerHTML = `<p class="aide">Six grands thèmes ; touche un thème pour voir ses passages. ${ampouleTitre('Parcourir', '<p>Un thème rassemble des passages, rangés par sourate. Les nombres sont des passages et des versets de toute la carte.</p>')}</p>
      ${Object.keys(c.grands).sort().map((g) => `<div class="carte themes-carte"><h2>${echapper(c.grands[g])}</h2><ul class="themes-liste-themes">${Object.entries(c.themes).filter(([, t]) => t.grand === g).map(([k, t]) =>
        `<li><a href="#/themes?theme=${k}">${echapper(t.nom)}</a> <span class="discret">${pluriel((c.parTheme.get(k) || []).length, 'passage')} · ${pluriel(c.refsTheme.get(k)?.size || 0, 'verset')}</span></li>`).join('')}</ul></div>`).join('')}`;
    return;
  }
  const passages = c.parTheme.get(code) || []; const refs = trierReferences([...(c.refsTheme.get(code) || [])]);
  zone.innerHTML = `<div class="carte themes-carte"><h2>${echapper(c.themes[code].nom)}</h2><p class="discret">${echapper(grandDe(code, c))} · ${pluriel(passages.length, 'passage')} · ${pluriel(refs.length, 'verset')}</p>
    <label for="themes-filtre">Sourate <input id="themes-filtre" type="search" inputmode="numeric" placeholder="Filtrer par numéro de sourate" autocomplete="off"></label>
    <p class="discret" data-themes-compte role="status"></p>
    <ol class="croiser-cadre themes-bande" tabindex="0" aria-label="Passages du thème">${passages.map((p) => `<li data-s="${p.s}"><a href="${adresseVerset(p.s, p.de)}">${nomPassage(p)}</a> <span class="discret">${p.themes.filter((t) => t !== code).map((t) => echapper(c.themes[t]?.nom || t)).join(' · ')}</span></li>`).join('')}</ol>
    <h3 class="croiser-sous">Les versets du thème</h3><div data-themes-liste></div></div>`;
  const filtre = zone.querySelector('#themes-filtre'); const lignes = [...zone.querySelectorAll('.themes-bande li')]; const cpt = zone.querySelector('[data-themes-compte]');
  const maj = () => { const f = filtre.value.trim(); let n = 0; for (const li of lignes) { const ok = !f || li.dataset.s === f; li.hidden = !ok; if (ok) n++; } cpt.textContent = `${n} affichés / ${lignes.length} au total`; };
  filtre.addEventListener('input', maj); maj();
  listeVersets(zone.querySelector('[data-themes-liste]'), refs, { origine: `themes:theme:${code}`, titre: c.themes[code].nom });
}

// ---------- Croiser ----------
const options = (c, choisi) => `<option value="">—</option>${Object.keys(c.grands).sort().map((g) => `<optgroup label="${echapper(c.grands[g])}">${Object.entries(c.themes).filter(([, t]) => t.grand === g).map(([k, t]) => `<option value="${k}"${k === choisi ? ' selected' : ''}>${echapper(t.nom)}</option>`).join('')}</optgroup>`).join('')}`;
async function vueCroiser(ctx, p) {
  const { c, zone } = ctx; const [a = '', b = ''] = (p.get('croiser') || '').split(',').filter((x) => c.themes[x] || x === ''); const racine = p.get('racine') || '';
  zone.innerHTML = `<form class="carte themes-carte" data-themes-croiser><h2>Croiser ${ampouleTitre('Croiser', AIDE_CROISER)}</h2>
    <label>Premier thème<select name="a">${options(c, a)}</select></label>
    <label>Deuxième thème<select name="b">${options(c, b)}</select></label>
    <label>ou une racine, un mot<input name="racine" value="${echapper(racine)}" autocomplete="off" lang="ar" placeholder="جرم"></label>
    <button class="btn principal">Croiser</button><p class="form-msg" role="alert"></p><div data-themes-res></div></form>`;
  const f = zone.querySelector('form');
  f.addEventListener('submit', (e) => { e.preventDefault(); const l = [f.a.value, f.b.value].filter(Boolean); const r = f.racine.value.trim();
    if (l.length + (r ? 1 : 0) < 2) { f.querySelector('.form-msg').textContent = 'Choisis au moins deux critères : deux thèmes, ou un thème et une racine.'; return; }
    aller(`#/themes?croiser=${l.join(',')}${r ? `&racine=${encodeURIComponent(r)}` : ''}`); });
  const codes = [a, b].filter(Boolean); if (codes.length + (racine ? 1 : 0) < 2) return;
  const res = f.querySelector('[data-themes-res]'); res.innerHTML = '<p class="aide" role="status">Je croise…</p>';
  let r = null; if (racine) { r = await resoudreRequete(racine); if (r.erreur) { res.innerHTML = `<p class="message">${echapper(r.erreur)}</p>`; return; } }
  const trouves = T.croiserThemes(c, codes, r ? r.refs : null); const refs = trouves.flatMap((x) => x.refs);
  const criteres = [...codes.map((k) => ({ nom: c.themes[k].nom, adr: `#/themes?croiser=${codes.filter((x) => x !== k).join(',')}${racine ? `&racine=${encodeURIComponent(racine)}` : ''}` })), ...(racine ? [{ nom: racine, adr: `#/themes?croiser=${codes.join(',')}` }] : [])];
  if (!refs.length) { res.innerHTML = `<p class="message">Aucun verset ne réunit ces critères. Essaie d’en enlever un :</p><p>${criteres.map((x) => `<a class="btn" href="${x.adr}">Enlever « ${echapper(x.nom)} »</a>`).join(' ')}</p>`; return; }
  res.innerHTML = `<p><b>${pluriel(refs.length, 'verset')}</b> dans ${pluriel(trouves.length, 'passage')}.</p>
    <ul class="themes-ailleurs">${trouves.slice(0, 40).map((x) => `<li><a href="${adresseVerset(x.passage.s, x.passage.de)}">${nomPassage(x.passage)}</a> <span class="discret">${pluriel(x.refs.length, 'verset')}</span></li>`).join('')}</ul>${trouves.length > 40 ? `<p class="discret">40 passages affichés sur ${trouves.length} ; les versets sont dans la liste ci-dessous.</p>` : ''}
    <div data-themes-liste></div>`;
  listeVersets(res.querySelector('[data-themes-liste]'), refs, { origine: `themes:croiser:${codes.join('+')}:${racine}`, recherche: r?.recherche || null, titre: 'Versets croisés' });
}

// ---------- Comparer ----------
async function vueComparer(ctx, p) {
  const { c, zone } = ctx; const [a, b] = (p.get('comparer') || 'سلم,جرم').split(',').map((x) => x.trim());
  zone.innerHTML = `<form class="carte themes-carte" data-themes-comparer><h2>Comparer deux racines ${ampouleTitre('Comparer', AIDE_COMPARER)}</h2>
    <label>Première racine ou mot<input name="a" value="${echapper(a || '')}" autocomplete="off" lang="ar"></label>
    <label>Deuxième racine ou mot<input name="b" value="${echapper(b || '')}" autocomplete="off" lang="ar"></label>
    <button class="btn principal">Comparer</button><p class="form-msg" role="alert"></p><div data-themes-res></div></form>`;
  const f = zone.querySelector('form'); const res = f.querySelector('[data-themes-res]');
  f.addEventListener('submit', (e) => { e.preventDefault(); if (!f.a.value.trim() || !f.b.value.trim()) { f.querySelector('.form-msg').textContent = 'Écris deux racines ou deux mots.'; return; } aller(`#/themes?comparer=${encodeURIComponent(f.a.value.trim())},${encodeURIComponent(f.b.value.trim())}`); });
  if (!a || !b) return;
  res.innerHTML = '<p class="aide" role="status">Je compare…</p>';
  const [ra, rb] = await Promise.all([resoudreRequete(a), resoudreRequete(b)]);
  const err = ra.erreur ? `${a} : ${ra.erreur}` : rb.erreur ? `${b} : ${rb.erreur}` : '';
  if (err) { res.innerHTML = `<p class="message">${echapper(err)}</p>`; return; }
  const k = T.comparerListes(c, ra.refs, rb.refs);
  const ligne = (x, n) => `<div class="croiser-v themes-ligne"><div class="croiser-v-tete"><b>${lien(x.code, c)}</b> <span>${pluriel(x.refs.length, 'verset')} sur ${n}</span> <span class="discret">${phraseFois(x.fois)}</span></div></div>`;
  const colonne = (liste, n, t) => `<h3 class="croiser-sous">${t}</h3>${liste.length ? `<div class="croiser-cadre" tabindex="0" aria-label="${echapper(t)}">${liste.map((x) => ligne(x, n)).join('')}</div>` : '<p class="aide">Aucun.</p>'}`;
  res.innerHTML = `<p>${ar(a)} : ${pluriel(ra.refs.length, 'verset')} · ${ar(b)} : ${pluriel(rb.refs.length, 'verset')}. ${ampouleTitre('Comparaison au hasard', AIDE_FOIS)}</p>
    <h3 class="croiser-sous">Thèmes communs (${k.communs.length})</h3>${k.communs.length ? `<div class="croiser-cadre" tabindex="0" aria-label="Thèmes communs">${k.communs.map((x) => `<div class="croiser-v themes-ligne"><div class="croiser-v-tete"><b>${lien(x.code, c)}</b>
      <span>${ar(a)} : ${pluriel(x.a.refs.length, 'verset')} <span class="discret">${phraseFois(x.a.fois)}</span></span><span>${ar(b)} : ${pluriel(x.b.refs.length, 'verset')} <span class="discret">${phraseFois(x.b.fois)}</span></span></div></div>`).join('')}</div>` : '<p class="aide">Aucun thème en commun.</p>'}
    ${colonne(k.seulA, ra.refs.length, `Seulement avec ${ar(a)} (${k.seulA.length})`)}${colonne(k.seulB, rb.refs.length, `Seulement avec ${ar(b)} (${k.seulB.length})`)}`;
}
