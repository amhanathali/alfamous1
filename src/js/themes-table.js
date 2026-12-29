// Carte des thèmes, structure de « Chercher » (champ vide ; ex-vue Parcourir) : une table des matières à déplier. Grand thème → thème → passages → versets (un niveau « sourate »
// de plus pour un thème de plus de 20 passages). Deux gestes par ligne : la flèche déplie, le texte ouvre (un passage ou un verset ouvre
// la recherche principale ; un grand thème, un thème ou une sourate se déplient aussi par leur texte). Chaque niveau n'est dessiné qu'à
// son ouverture ; sous chaque passage, ses thèmes en puces (themes-puces.js) ; l'arabe d'un verset n'est lu qu'à son ouverture. Ce qui est déplié et la position sont gardés (retour, rechargement).
// Accordéon (29 déc. 2026) : déplier un grand thème ou un thème replie ses frères, et la ligne touchée reste à la même place à l'écran.
// Calculs : themes-table-outils.js ; ampoules : themes-ampoules.js (purs, testés).
import * as D from './donnees.js';
import { session } from './compte.js';
import { ampouleTitre } from './aides-outils.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { refPoint } from './croiser-outils.js';
import { trierReferences } from './selection-outils.js';
import { nomGrand } from './themes-outils.js';
import * as O from './themes-table-outils.js';
import * as A from './themes-ampoules.js';
import { listeVersets } from './themes-liste.js';
import { pluriel, nomPassage } from './themes-textes.js';
import { puces } from './themes-puces.js';

const CLE = 'themes-table';
const lire = () => { try { const j = JSON.parse(sessionStorage.getItem(CLE) || 'null'); return { ouverts: new Set(j?.ouverts || []), y: j?.y || 0 }; } catch { return { ouverts: new Set(), y: 0 }; } };
const etat = lire();
const garder = () => { try { sessionStorage.setItem(CLE, JSON.stringify({ ouverts: [...etat.ouverts], y: etat.y })); } catch { /* stockage plein ou refusé : la table marche sans */ } };
export const oublierTable = () => { etat.ouverts.clear(); etat.y = 0; garder(); }; // pour les essais

const AIDE = `<p>Une table des matières : un <b>grand thème</b> contient des <b>thèmes</b>, un thème des <b>passages</b>, un passage des <b>versets</b>. La flèche ▸ déplie (un grand thème ou un thème ouvert referme ses voisins) ; le nom d’un passage ou d’un verset ouvre la recherche principale. Dans un thème, « Tout envoyer à la recherche » ouvre tous ses versets d’un coup.</p>
  <p>Dans un thème, d’abord les passages où il est <b>principal</b>, puis ceux où il est <b>secondaire</b> (« Aussi dans »), puis les <b>versets seuls</b> (thèmes propres à un verset). Un thème de plus de ${O.SEUIL_SOURATES} passages se range aussi par sourate.</p>
  <p>Le découpage est proposé et corrigé par l’auteur ; il range les versets, il ne prouve pas le sens d’un mot. Ce qui est déplié et ta position sont gardés quand tu reviens.</p>`;
const lots = new Map(); let compteur = 0; // « Afficher la suite » : ce qui reste à montrer, par bouton

function noeud({ cle, texte, lien = null, libelle, ampoule = '', classe = '', puces: pu = '' }) {
  const id = `tm-${++compteur}`;
  const corps = lien ? `<a class="tm-texte" href="${lien}">${texte}</a>` : `<button type="button" class="tm-texte" data-tm-basculer>${texte}</button>`;
  return `<li class="tm-noeud ${classe}" data-cle="${echapper(cle)}" data-libelle="${echapper(libelle)}"><div class="tm-ligne">
    <button type="button" class="tm-fleche" data-tm-basculer aria-expanded="false" aria-controls="${id}" aria-label="Déplier ${echapper(libelle)}"><span aria-hidden="true">▸</span></button>${corps}${ampoule}</div>${pu ? `<div class="tm-puces">${pu}</div>` : ''}<div class="tm-contenu" id="${id}" hidden></div></li>`;
}
// Des lignes par lots de 50, avec « n affichés / total » et « Afficher la suite ».
function lot(items, rendre) {
  const id = `lot-${++compteur}`; lots.set(id, { items, n: 0, rendre }); const s = lots.get(id);
  const html = items.slice(0, O.PAS_PASSAGES).map(rendre).join(''); s.n = Math.min(items.length, O.PAS_PASSAGES);
  const plus = items.length > O.PAS_PASSAGES;
  return `<ul class="tm-liste" data-lot="${id}">${html}</ul>${plus ? `<p class="tm-suite discret" data-lot-pied="${id}"><span role="status">${s.n} affichés / ${items.length}</span> <button type="button" class="btn" data-tm-suite="${id}">Afficher la suite</button></p>` : ''}`;
}

const rangVerset = (code, ref) => noeud({ cle: `v:${code}/${ref}`, texte: `<b>${refPoint(ref)}</b>`, lien: `#/q/${encodeURIComponent(ref)}`, libelle: `le verset ${refPoint(ref)}` });
function rangPassage(c, code, p, principal) {
  // « 11.84-95 · 12 versets », puis les puces dessous (hors du lien : jamais de lien dans un lien). Dans la section « principal », le thème
  // du passage est celui de la section : on ne montre que les autres ; ailleurs, tous, le principal du passage en contour épais.
  const codes = principal ? p.themes.filter((t) => t !== code) : p.themes;
  return noeud({ cle: `p:${code}/${p.s}:${p.de}`, texte: `<b>${nomPassage(p)}</b> <span class="discret">· ${pluriel(O.nbVersets(p), 'verset')}</span>`,
    lien: O.adresseRecherche(O.requetePassage(p)), libelle: `le passage ${nomPassage(p)}`, ampoule: A.ampoulePassage(c, p), puces: puces(c, codes, { principal: principal ? null : p.themes[0] }) });
}
function envoi(refs, mot = 'Tout envoyer à la recherche') {
  const e = O.requeteEnvoi(refs);
  return e ? `<p><a class="btn tm-envoi" href="${O.adresseRecherche(e.q)}">${mot} · ${pluriel(e.n, 'verset')}</a></p>`
    : `<p class="aide">Trop de versets (${new Set(refs).size.toLocaleString('fr-CA')}) pour les envoyer d’un coup à la recherche : ouvre un passage ou une sourate, ou choisis dans la liste.</p><p><button type="button" class="btn" data-tm-liste>Voir la liste de tous les versets</button></p><div data-tm-liste-zone></div>`;
}
const sectionDe = (sec, S) => ({ pr: S.principaux, au: S.aussi, se: S.seuls })[sec];
const TITRES = { pr: 'Passages où ce thème est principal', au: 'Aussi dans', se: 'Versets seuls' };

function contenuTheme(c, code) {
  const S = O.sectionsTheme(c, code); const parS = O.parSourateThemes(c, code); let h = envoi([...(c.refsTheme.get(code) || [])]);
  for (const sec of ['pr', 'au', 'se']) {
    const l = sectionDe(sec, S); if (!l.length) continue;
    h += `<h4 class="tm-titre">${TITRES[sec]} <span class="discret">${sec === 'se' ? pluriel(l.length, 'verset') : pluriel(l.length, 'passage')}</span></h4>`;
    if (parS) h += `<ul class="tm-liste">${O.grouperParSourate(l, (x) => (sec === 'se' ? Number(x.split(':')[0]) : x.s)).map((g) => noeud({ cle: `s:${code}/${sec}/${g.s}`,
      texte: `<b>${g.s}</b> · ${echapper(A.nomSourate(g.s))} <span class="discret">${sec === 'se' ? pluriel(g.items.length, 'verset') : pluriel(g.items.length, 'passage')}</span>`, libelle: `la sourate ${g.s}`, ampoule: A.ampouleSourate(c, g.s) })).join('')}</ul>`;
    else h += lot(l, sec === 'se' ? (r) => rangVerset(code, r) : (p) => rangPassage(c, code, p, sec === 'pr'));
  }
  return h;
}
function contenuSourate(c, code, sec, s) {
  const S = O.sectionsTheme(c, code); const l = sectionDe(sec, S).filter((x) => (sec === 'se' ? Number(x.split(':')[0]) : x.s) === s);
  return envoi(sec === 'se' ? l : O.refsDePassages(l)) + lot(l, sec === 'se' ? (r) => rangVerset(code, r) : (p) => rangPassage(c, code, p, sec === 'pr'));
}
function contenuPassage(c, code, ref) {
  const [s, v] = ref.split(':').map(Number); const p = c.passageDe(s, v); if (!p) return '<p class="aide">Ce passage n’existe plus.</p>';
  const refs = O.refsDePassages([p]);
  return `${session.niveau >= 3 ? `<p><button type="button" class="lien-bouton" data-themes-corriger="${s}:${p.de}">Corriger</button></p>` : ''}${lot(refs, (r) => rangVerset(code, r))}`;
}
const contenuGrand = (c, g, codes) => `<ul class="tm-liste">${codes.map((k) => noeud({ cle: `t:${k}`, texte: `<b>${echapper(c.themes[k].nom)}</b> <span class="discret">${pluriel((c.parTheme.get(k) || []).length, 'passage')} · ${pluriel(c.refsTheme.get(k)?.size || 0, 'verset')}</span>`,
  libelle: `le thème ${c.themes[k].nom}`, ampoule: A.ampouleTheme(c, k) })).join('')}</ul>`;

// Ce qu'une ligne contient à son ouverture, d'après sa clé.
function construire(ctx, cle) {
  const { c } = ctx; const [genre, reste = ''] = [cle.slice(0, 1), cle.slice(2)];
  if (genre === 'g') return contenuGrand(c, reste, ctx.codes.filter((k) => c.themes[k].grand === reste && ctx.visibles.has(k)));
  if (genre === 't') return contenuTheme(c, reste);
  const [code, ...suite] = reste.split('/');
  if (genre === 's') return contenuSourate(c, code, suite[0], Number(suite[1]));
  if (genre === 'p') return contenuPassage(c, code, suite[0]);
  if (genre === 'v') return '<p class="aide" role="status">Je lis le verset…</p>';
  return '';
}
function chargerVerset(li) {
  const zone = li.querySelector(':scope > .tm-contenu'); const ref = li.dataset.cle.split('/')[1]; const [s, v] = ref.split(':').map(Number);
  zone.innerHTML = '<p class="aide" role="status">Je lis le verset…</p>';
  D.texte(s).then((t) => { const x = t.versets.find((y) => y.v === v); zone.innerHTML = `<p class="ar croiser-ar" lang="ar">${echapper(x?.ar || '')}</p>`; })
    .catch((e) => { zone.innerHTML = `<p class="message erreur" role="alert">Je n’ai pas pu lire ce verset : ${echapper(messageErreur(e))} <button type="button" class="btn" data-tm-reessayer>Réessayer</button></p>`; });
}

export function vueParcourir(ctx) {
  const { c, zone } = ctx; ctx.codes = Object.keys(c.themes);
  zone.innerHTML = `<div class="tm"><p class="aide">Touche la flèche pour déplier un grand thème, un thème, un passage : un grand thème ou un thème ouvert referme ses voisins. Écris un thème dans le champ pour voir ses passages. ${ampouleTitre('Les thèmes', AIDE)}</p>
    <div class="tm-barre"><button type="button" class="btn" data-tm-replier>Tout replier</button><p class="discret" data-tm-compte role="status"></p></div>
    <ul class="tm-liste tm-racine" data-tm-racine></ul></div>`;
  const tm = zone.querySelector('.tm'); // recréé à chaque appel : les écouteurs lui sont attachés, pas à la zone (qui reste), sinon ils s'additionnent
  const racine = zone.querySelector('[data-tm-racine]'); const compte = zone.querySelector('[data-tm-compte]');

  function regler(li, ouvert, noter = true) {
    const z = li.querySelector(':scope > .tm-contenu'); const f = li.querySelector(':scope > .tm-ligne .tm-fleche'); const cle = li.dataset.cle;
    if (ouvert && !z.dataset.fait) { z.innerHTML = construire(ctx, cle); z.dataset.fait = '1'; if (cle[0] === 'v') chargerVerset(li); }
    z.hidden = !ouvert; f.setAttribute('aria-expanded', String(ouvert)); f.firstElementChild.textContent = ouvert ? '▾' : '▸';
    f.setAttribute('aria-label', `${ouvert ? 'Replier' : 'Déplier'} ${li.dataset.libelle}`);
    if (noter) { if (ouvert) etat.ouverts.add(cle); else etat.ouverts.delete(cle); }
    if (ouvert) for (const n of z.querySelectorAll('.tm-noeud')) if (n.parentElement.closest('.tm-noeud') === li && etat.ouverts.has(n.dataset.cle)) regler(n, true);
  }
  function dessiner() {
    const codes = ctx.codes; ctx.visibles = new Set(codes);
    const grands = Object.keys(c.grands).sort().filter((g) => codes.some((k) => c.themes[k].grand === g));
    racine.innerHTML = grands.map((g) => noeud({ cle: `g:${g}`, texte: `<b>${echapper(nomGrand(c, g))}</b> <span class="discret">${pluriel(ctx.codes.filter((k) => c.themes[k].grand === g).length, 'thème')}</span>`,
      libelle: `le grand thème ${nomGrand(c, g)}`, classe: 'tm-grand', ampoule: A.ampouleGrand(c, g) })).join('') || '<li class="aide">La carte est vide.</li>';
    for (const li of racine.querySelectorAll(':scope > .tm-noeud')) if (etat.ouverts.has(li.dataset.cle)) regler(li, true, false);
    compte.textContent = `${codes.length} affichés / ${ctx.codes.length} thèmes`;
  }
  dessiner();

  tm.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tm-basculer]');
    if (b) {
      const li = b.closest('.tm-noeud'); const ouvrir = li.querySelector(':scope > .tm-contenu').hidden; const avant = li.getBoundingClientRect().top;
      if (ouvrir) {
        const ouverts = [...li.parentElement.querySelectorAll(':scope > .tm-noeud')].filter((f) => !f.querySelector(':scope > .tm-contenu').hidden);
        for (const k of O.freresAReplier(li.dataset.cle, ouverts.map((f) => f.dataset.cle))) regler(ouverts.find((f) => f.dataset.cle === k), false);
      }
      regler(li, ouvrir); garder();
      if (/^[gt]:/.test(li.dataset.cle)) window.scrollBy({ top: li.getBoundingClientRect().top - avant, behavior: 'instant' }); // la ligne touchée reste sous le doigt
      return;
    }
    if (e.target.closest('[data-tm-replier]')) { etat.ouverts.clear(); garder(); dessiner(); return; }
    const s = e.target.closest('[data-tm-suite]');
    if (s) { const x = lots.get(s.dataset.tmSuite); const ul = zone.querySelector(`[data-lot="${s.dataset.tmSuite}"]`); if (!x || !ul) return;
      const suite = x.items.slice(x.n, x.n + O.PAS_PASSAGES); ul.insertAdjacentHTML('beforeend', suite.map(x.rendre).join('')); x.n += suite.length;
      for (const n of ul.querySelectorAll(':scope > .tm-noeud')) if (etat.ouverts.has(n.dataset.cle)) regler(n, true);
      const pied = zone.querySelector(`[data-lot-pied="${s.dataset.tmSuite}"]`); pied.firstElementChild.textContent = `${x.n} affichés / ${x.items.length}`; if (x.n >= x.items.length) pied.hidden = true; return; }
    const r = e.target.closest('[data-tm-reessayer]'); if (r) { chargerVerset(r.closest('.tm-noeud')); return; }
    const l = e.target.closest('[data-tm-liste]');
    if (l) { const li = l.closest('.tm-noeud'); const code = li.dataset.cle.slice(2); const z = li.querySelector('[data-tm-liste-zone]'); l.hidden = true;
      listeVersets(z, trierReferences([...(c.refsTheme.get(code) || [])]), { origine: `themes:theme:${code}`, titre: c.themes[code].nom }); return; }
    if (e.target.closest('a.tm-texte, a.tm-envoi')) { etat.y = window.scrollY; garder(); }
  });

  let att = false; // la position est gardée tant que la table est à l'écran
  const suivre = () => { if (!tm.isConnected) { window.removeEventListener('scroll', suivre); return; } if (att) return; att = true; requestAnimationFrame(() => { att = false; etat.y = window.scrollY; garder(); }); };
  const y = etat.y; const aller = () => window.scrollTo(0, y);
  if (y > 0) { requestAnimationFrame(aller); setTimeout(aller, 300); }
  setTimeout(() => window.addEventListener('scroll', suivre, { passive: true }), 350);
}
