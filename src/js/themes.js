// Carte des thèmes du Coran (#/themes, ouverte à tous en lecture) : deux vues sur la carte (Chercher, qui croise aussi et montre la structure quand le champ est vide ; Comparer),
// chargée à la demande. Calculs : themes-outils.js (purs, testés) ; fiche Firestore : themes-donnees.js ; corrections de l'admin :
// themes-corriger.js (chargé seulement pour lui). Un thème range les versets : jamais une preuve du sens d'un mot.
import { session } from './compte.js';
import { ampouleTitre } from './aides-outils.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { resoudreTexte } from './themes-resoudre.js';
import { creerOrdre } from './themes-ordre.js';
import { trierReferences } from './selection-outils.js';
import { pousserAdresse, amener } from './themes-nav.js';
import { vueParcourir } from './themes-table.js';
import { blocContenant } from './themes-resultat.js';
import { vueCriteres, vueComparer } from './themes-croiser.js';
import { htmlChamp, brancherChamp } from './themes-champ.js';
import { lireCriteres, adresseCriteres, effectifs } from './themes-index.js';
import { enregistrerCarte, departCarte } from './autres-recherche.js';
import { rappelPrincipale } from './themes-rappel.js';
import { ampouleTheme, ampoulePassage, ampouleSourate } from './themes-ampoules.js';
import * as T from './themes-outils.js';
import { lireCarte } from './themes-donnees.js';
import { listeVersets } from './themes-liste.js';
import { MENTION, AIDE_PAGE, AIDE_RECHERCHE, AIDE_FOIS, phraseFois, texteRelu, pluriel, nomPassage, adresseVerset } from './themes-textes.js';

const VUES = { chercher: 'Chercher', comparer: 'Comparer' }; // Parcourir est réuni à Chercher (lot 2 ter) : champ vide = la structure
const ar = (t) => `<bdi class="ar" lang="ar">${echapper(t)}</bdi>`;
const params = () => new URLSearchParams(location.hash.split('?')[1] || '');
const lien = (code, c) => `<a href="#/themes?theme=${code}">${echapper(c.themes[code]?.nom || code)}</a>`;
const grandDe = (code, c) => T.nomGrand(c, c.themes[code]?.grand);

export async function routeThemes(contenu) {
  if (!/^#\/themes(\?|$)/.test(location.hash)) return false;
  document.title = 'Carte des thèmes — Alfamous';
  if (!session.pret) { contenu.innerHTML = '<p class="message">Chargement…</p>'; return true; }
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

function vueCourante(p) { return p.get('vue') in VUES ? p.get('vue') : p.get('comparer') != null ? 'comparer' : 'chercher'; } // ?vue=parcourir, ?vue=croiser et ?theme= (anciennes adresses) : Chercher

async function dessiner(contenu) {
  const { carte: c, data, horsLigne } = await lireCarte(); const p = params(); const vue = vueCourante(p); let depart = lireCriteres(p, c);
  // Retour depuis la recherche principale : les critères et la saisie d'avant le passage reviennent (même sans envoi).
  const garde = departCarte(); if (garde && !depart.criteres.length && !depart.texte) depart = { criteres: garde.criteres || [], texte: garde.texte || '' };
  // Ancienne adresse ?theme=code : le thème devient une étiquette, donc la liste simple.
  const themeAdr = p.get('theme'); if (themeAdr && c.themes[themeAdr]) depart = { criteres: [{ genre: 'theme', code: themeAdr, texte: c.themes[themeAdr].nom }], texte: '' };
  contenu.innerHTML = `<section class="themes">
    <div class="titre"><h1>Carte des thèmes</h1>${ampouleTitre('Carte des thèmes', AIDE_PAGE)}</div>
    <p class="themes-mention">${MENTION}${horsLigne ? ' <span class="discret">(copie gardée sur cet appareil)</span>' : ''}</p>
    ${htmlChamp(depart.texte)}
    <div class="onglets" role="group" aria-label="Vues de la carte">${Object.entries(VUES).map(([k, n]) => `<button type="button" data-themes-vue="${k}" class="${k === vue ? 'actif' : ''}" ${k === vue ? 'aria-current="true"' : ''}>${n}</button>`).join('')}</div>
    <div data-themes-zone aria-live="polite"></div>
    <div data-themes-admin></div></section>`;
  const zone = contenu.querySelector('[data-themes-zone]'); const form = contenu.querySelector('[data-themes-form]');
  const ctx = { c, data, zone, contenu, rafraichir: () => dessiner(contenu), recherche: effectifs(depart.criteres, depart.texte) };
  // Une vue (ou un envoi) ne remplace que la zone du résultat : le formulaire, ses champs et le clavier ne bougent pas.
  const ordre = creerOrdre(); // une réponse lente n'écrase jamais la suivante (themes-ordre.js)
  async function montrer(v, pp) {
    const ok = ordre.demarrer();
    contenu.querySelectorAll('[data-themes-vue]').forEach((b) => { const on = b.dataset.themesVue === v; b.classList.toggle('actif', on); if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    ctx.verset = null; ctx.sourate = null;
    try {
      if (v === 'chercher') await vueChercher(ctx, ok);
      else await vueComparer(ctx, pp, ok);
    } catch (e) { if (!ok()) return; zone.innerHTML = `<p class="message erreur" role="alert">${echapper(messageErreur(e))} <button type="button" class="btn" data-themes-reessayer>Réessayer</button></p>`; zone.querySelector('[data-themes-reessayer]').addEventListener('click', ctx.rafraichir); }
    if (ok() && session.niveau >= 3) import('./themes-corriger.js').then((m) => m.brancherAdmin(ctx)).catch(() => {});
  }
  // Un envoi, ou une étiquette retirée : l'adresse est mise à jour (Retour rend les critères), seule la zone du résultat change.
  const champ = brancherChamp(form, c, { criteres: depart.criteres, lancer: ({ criteres, texte, envoi }) => {
    ctx.recherche = effectifs(criteres, texte); ctx.criteres = criteres; ctx.texteSaisi = texte;
    const adr = adresseCriteres(criteres, texte); pousserAdresse(adr);
    return montrer('chercher', new URLSearchParams(adr.split('?')[1] || '')).then(() => { if (envoi) amener(zone); });
  } });
  ctx.criteres = depart.criteres; ctx.texteSaisi = depart.texte;
  // « Enlever … » d'un message sans résultat : même geste que le × de l'étiquette (ou vider le champ).
  ctx.enlever = (qui) => { const { criteres } = champ.lire(); if (qui === 'texte') champ.poser(criteres, ''); else champ.poser(criteres.filter((_, i) => i !== Number(qui)), champ.lire().texte); const r = champ.lire(); ctx.recherche = effectifs(r.criteres, r.texte); ctx.criteres = r.criteres; ctx.texteSaisi = r.texte; pousserAdresse(adresseCriteres(r.criteres, r.texte)); return montrer('chercher', new URLSearchParams()); };
  zone.addEventListener('click', (e) => { const b = e.target.closest('[data-themes-enlever]'); if (b) ctx.enlever(b.dataset.themesEnlever); });
  // Menu « loupe … » du champ : lit la saisie, passe à la recherche principale (les thèmes ne passent pas : elle ne les connaît pas).
  enregistrerCarte({ bouton: form.querySelector('[data-loupe-carte]'), lire: () => champ.lire() });
  contenu.querySelectorAll('[data-themes-vue]').forEach((b) => b.addEventListener('click', () => { const r = champ.lire(); if (b.dataset.themesVue === 'chercher') { ctx.recherche = effectifs(r.criteres, r.texte); ctx.criteres = r.criteres; ctx.texteSaisi = r.texte; } const adr = b.dataset.themesVue === 'chercher' ? adresseCriteres(r.criteres, r.texte) : `#/themes?vue=${b.dataset.themesVue}`; pousserAdresse(adr); montrer(b.dataset.themesVue, new URLSearchParams(adr.split('?')[1] || '')); }));
  await montrer(vue, p);
}

// ---------- Chercher (et croiser) ----------
// Champ vide : la structure à déplier (ex-Parcourir). Un critère : le résultat de Chercher (verset, sourate, racine, mot). Un thème ou un grand
// thème, seul ou croisé : la liste simple des passages qui conviennent (themes-resultat.js).
async function vueChercher(ctx, ok) {
  const { c, zone } = ctx; const { codes, grands, texte: q } = ctx.recherche;
  if (!codes.length && !grands.length && !q) return vueParcourir(ctx);
  if (codes.length || grands.length) return vueCriteres(ctx, ok);
  zone.innerHTML = '<p class="aide" role="status">Je cherche…</p>';
  const r = await resoudreTexte(q);
  if (!ok()) return;
  const contenant = blocContenant(c, q); // une partie de nom (« jour ») : les thèmes qui la contiennent, au-dessus du résultat
  // Une partie de nom (« jour ») qui propose des thèmes : pas de message d'échec, on invite à choisir un thème.
  if (r.erreur && contenant) { zone.innerHTML = `${contenant}<p class="aide" role="status">Choisis un thème ci-dessus pour voir ses passages.</p>`; return; }
  if (r.erreur) { zone.innerHTML = `<p class="message" role="status">${echapper(r.erreur)} Essaie un verset (11.89), une sourate (36), une racine ou un mot.</p>${rappelPrincipale(q)}`; return; }
  if (r.genre === 'verset') vueVerset(ctx, r.refs[0]);
  else if (r.genre === 'sourate') vueSourate(ctx, Number(r.refs[0].split(':')[0]));
  else vueRecherche(ctx, r);
  if (contenant) zone.insertAdjacentHTML('afterbegin', contenant);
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
    <h3 class="croiser-sous">Passage ${nomPassage(p)} ${ampoulePassage(c, p)}</h3>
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
  zone.innerHTML = `<div class="carte themes-carte" data-themes-sourate="${s}"><h2>Sourate ${s} ${ampouleSourate(c, s)}</h2>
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
    <div class="croiser-cadre" tabindex="0" aria-label="Thèmes de la recherche">${themes.map((x) => `<div class="croiser-v themes-ligne"><div class="croiser-v-tete"><b>${lien(x.code, c)}</b>${ampouleTheme(c, x.code)}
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
