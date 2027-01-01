// Atelier d'interprétation, lot D : « Croiser les mots » sous un VERSET (fiche Tafsir, #/tafsir/68:35). On coche les mots décisifs du verset ;
// seuls les versets où ils se croisent sont gardés, le verset étudié toujours en tête, avec son contexte (deux versets avant et après).
// Calculs : croiser-verset-outils.js (pur, testé) ; choix des versets : selection.js ; dépôt pour l'IA : depot-croise.js.
import { carteCompacte } from './carte-verset.js';
import * as D from './donnees.js';
import { echapper } from './commentaires-format.js';
import { ampouleTitre } from './aides-outils.js';
import { caseChoisir, barreListe, statutVerset, reajusterListe } from './selection.js';
import { indexerTexte, caracteresVersets, tropLong, refPoint } from './croiser-outils.js';
import { refsDuPassage, surRetourDeSession, MAX_PASSAGE_CONTEXTE } from './themes-lecture.js';
import { croiserVerset, motsDecisifs, normaliserEtatVerset, phrasePaire, peutCroiser, MOTS_CONSEILLES, TRES_FREQUENT } from './croiser-verset-outils.js';

const CONSIGNES_APPROX = 6500; // consigne commune + « interpréter un verset » (≈ caractères)
const nb = (n) => n.toLocaleString('fr-CA');
const pluriel = (n, mot) => `${nb(n)} ${mot}${n > 1 ? 's' : ''}`;
let indexe = null;

const AIDE = `<p>Un verset a souvent plusieurs mots qui décident de son sens. Coche <b>deux ou trois</b> d'entre eux : seuls les versets où ils se trouvent ensemble sont gardés, pour comparer leurs emplois sans lire tout le Coran. Un mot rare (50 versets ou moins) apporte tous ses versets.</p>
  <p>Le verset que tu étudies est <b>toujours</b> dans le résultat, en premier. Les deux versets avant et les deux après sont joints au dossier, marqués « contexte », sans être comptés. Si la carte des thèmes est lisible, tu peux choisir à la place <b>le passage du verset</b>.</p>
  <p>Ensuite : « Voir les versets croisés », choisis-les, puis « Ajouter à un projet ». Sur la page du projet, « Préparer pour mon IA » le rassemble.</p>`;
const AIDE_PASSAGE = `<p>Un passage est une suite de versets de la même sourate qui parlent du même sujet, selon la carte des thèmes d'Alfamous. C'est un découpage proposé, à corriger : il aide à lire le verset dans son ensemble, il ne prouve rien.</p>
  <p>Choisis-le pour joindre au dossier tout le passage du verset (${MAX_PASSAGE_CONTEXTE} versets au plus, les plus proches du verset étudié) à la place des versets d'avant et d'après. Les versets joints sont marqués « contexte » et jamais comptés.</p>`;
const AIDE_RARE = '<p>Un mot qui n\'a que 50 versets ou moins : tous ses versets sont pris, même sans un autre mot décisif. Décoche si tu veux seulement les versets où deux mots se croisent.</p>';

const cle = (ref) => `croiserV:${ref}`;
const lire = (ref) => { try { return JSON.parse(sessionStorage.getItem(cle(ref)) || 'null'); } catch { return null; } };
const garder = (ref, e) => { try { sessionStorage.setItem(cle(ref), JSON.stringify(e)); } catch { /* navigation privée */ } };

export async function initCroiserVerset(zone, ref) {
  if (!zone) return;
  zone.innerHTML = '<p class="aide" role="status">Préparation du croisement…</p>';
  try { indexe ??= indexerTexte(await D.toutLeTexte()); } catch {
    zone.innerHTML = '<p class="message">Le texte du Coran n\'a pas pu être chargé. <button type="button" class="btn" data-crv-reessayer>Réessayer</button></p>';
    zone.querySelector('[data-crv-reessayer]').addEventListener('click', () => initCroiserVerset(zone, ref));
    return;
  }
  const idx = indexe; const origine = cle(ref);
  const possibles = motsDecisifs(idx, ref);
  if (!possibles.length) { zone.innerHTML = '<p class="aide">Ce verset n\'a pas de mot significatif à croiser.</p>'; return; }
  let etat = normaliserEtatVerset(lire(ref), possibles.map((m) => m.racine));
  const $ = (s) => zone.querySelector(s);
  const mot = (m) => `<bdi class="ar" lang="ar">${echapper(m)}</bdi>`; // bdi : les mots arabes ne se mêlent pas au français (ordre de lecture)

  zone.innerHTML = `<section class="croiser croiser-verset" aria-labelledby="crv-t">
    <h2 id="crv-t" class="croiser-titre">Croiser les mots du verset ${ampouleTitre('Croiser les mots du verset', AIDE)}</h2>
    <p class="aide">Pour interpréter ${refPoint(ref)} en le comparant aux autres emplois de ses mots : coche les mots décisifs (${MOTS_CONSEILLES} au plus sont conseillés).</p>
    <div data-crv-mots></div>
    <label class="croiser-rare"><input type="checkbox" name="rare-tous" data-crv-rare> Prendre tous les versets d'un mot rare ${ampouleTitre('Mot rare', AIDE_RARE)}</label>
    <fieldset class="croiser-contexte" data-crv-contexte hidden><legend>Contexte joint au dossier ${ampouleTitre('Le passage du verset', AIDE_PASSAGE)}</legend>
      <label><input type="radio" name="crv-contexte" value="voisins" checked> Les versets d'avant et d'après</label>
      <label><input type="radio" name="crv-contexte" value="passage"> Le passage du verset</label></fieldset>
    <div class="croiser-total" data-crv-total role="status"></div>
    <p><button type="button" class="btn principal" data-crv-voir>Voir les versets croisés</button></p>
    <div data-crv-res></div></section>`;

  let passageRefs = null; // les versets du passage, une fois la carte lue (null : carte illisible, l'option reste cachée)
  const calcul = () => croiserVerset(idx, ref, etat.mots, { rareTous: etat.rareTous, passage: etat.passage ? passageRefs : null });
  const sauver = () => garder(ref, etat);
  const refsDe = (c) => c.versets.map((x) => x.ref);

  function majMots() {
    $('[data-crv-mots]').innerHTML = possibles.map((m) => {
      const id = `crv-${[...m.racine].map((x) => x.codePointAt(0).toString(16)).join('')}`;
      return `<div class="croiser-mot"><label for="${id}"><input type="checkbox" id="${id}" name="${id}" data-crv-mot="${echapper(m.racine)}"${etat.mots.includes(m.racine) ? ' checked' : ''}>
        ${mot(m.racine)} <span class="discret">${pluriel(m.total, 'verset')}${m.rare ? ' · mot rare' : ''}${m.total > TRES_FREQUENT ? ' · mot très fréquent : il rapproche peu' : ''}</span></label></div>`;
    }).join('');
    $('[data-crv-rare]').checked = etat.rareTous;
  }
  function majTotal(c) {
    const chars = caracteresVersets(c.versets) + caracteresVersets(c.contexte);
    const total = chars + CONSIGNES_APPROX;
    const pret = peutCroiser(c, etat.mots);
    const frequents = possibles.filter((m) => etat.mots.includes(m.racine) && m.total > TRES_FREQUENT);
    $('[data-crv-total]').innerHTML = !etat.mots.length ? 'Coche deux mots pour croiser (ou un mot rare).'
      : !pret ? 'Coche un deuxième mot pour croiser (ou un mot rare, qui apporte tous ses versets).'
      : `<b>${nb(c.versets.length)}</b> verset${c.versets.length > 1 ? 's' : ''} (le verset étudié et ${pluriel(c.nbCroises, 'autre')} croisé${c.nbCroises > 1 ? 's' : ''}) et ${pluriel(c.contexte.length, 'verset')} de contexte (non compté${c.contexte.length > 1 ? 's' : ''}), ≈ ${nb(chars)} caractères.
        <span class="discret">Dossier complet avec les consignes : ≈ ${nb(total)} caractères.</span>
        <br>Versets qui réunissent chaque paire, en plus du verset étudié :<ul class="croiser-paires">${c.paires.map((p) => `<li>${phrasePaire({ ...p, a: `<bdi class="ar" lang="ar">${echapper(p.a)}</bdi>`, b: `<bdi class="ar" lang="ar">${echapper(p.b)}</bdi>` })}</li>`).join('')}</ul>
        ${frequents.length ? `<br><span class="croiser-alerte">${frequents.map((m) => mot(m.racine)).join(' ')} : mot très fréquent (plus de ${TRES_FREQUENT} versets), il rapproche peu : les versets rapprochés seulement par ce mot ne prouvent presque rien.</span>` : ''}
        ${etat.mots.length > MOTS_CONSEILLES ? `<br><span class="croiser-alerte">Plus de ${MOTS_CONSEILLES} mots : le dossier grossit vite.</span>` : ''}
        ${tropLong(total) ? '<br><span class="croiser-alerte">Dossier long : certaines IA coupent la fin. Retire un mot.</span>' : ''}`;
    $('[data-crv-voir]').disabled = !pret;
  }
  const carte = (x) => { const [s, v] = x.ref.split(':').map(Number); return carteCompacte(s, v, { v, ar: x.ar, page: idx.liste[idx.pos.get(x.ref)]?.page }); };
  const puce = (x) => {
    const s = statutVerset(x.ref);
    const t = s === 'manuel' ? ['main', 'à la main'] : s === 'auto' ? ['auto', 'automatique'] : s === 'ecarte' ? ['ecarte', 'écarté à la main'] : null;
    return `${x.etude ? '<span class="croiser-puce main">verset étudié</span>' : ''}${t ? `<span class="croiser-puce ${t[0]}">${t[1]}</span>` : ''}`;
  };
  function majResultats() {
    const z = $('[data-crv-res]'); if (!etat.resultats || !etat.mots.length) { z.innerHTML = ''; return; }
    const c = calcul(); const cadre = z.querySelector('.croiser-cadre'); const haut = cadre ? cadre.scrollTop : 0;
    z.innerHTML = `<h3 class="croiser-sous">Versets croisés</h3>
      <p class="aide">Verset ${refPoint(ref)} croisé avec ${etat.mots.map(mot).join(' + ')}.</p>
      ${barreListe(refsDe(c), origine, () => ({ type: 'verset', ref, titre: `Verset ${ref.replace(':', '.')}`, etat: normaliserEtatVerset(etat) }))}
      <p class="discret">${nb(c.versets.length)} affichés / ${nb(c.versets.length)} au total</p>
      <div class="croiser-cadre" tabindex="0" aria-label="Versets croisés">${c.versets.map((x, i) => `<div class="croiser-v" data-ref="${x.ref}">
        <div class="croiser-v-tete">${puce(x)}${x.via.length ? ` <span class="discret">avec ${x.via.map(mot).join(' ')}</span>` : ''}</div>
        ${carte(x)}
        ${i === 0 ? c.contexte.map((v) => `<div class="croiser-vois"><span class="discret">contexte, non compté : <a href="#/q/${encodeURIComponent(v.ref)}">${refPoint(v.ref)}</a></span><p class="ar croiser-ar" lang="ar">${echapper(v.ar)}</p></div>`).join('') : ''}</div>`).join('')}</div>`;
    const nc = z.querySelector('.croiser-cadre'); if (nc) nc.scrollTop = haut;
  }
  function maj() {
    const actif = document.activeElement; const m = actif && zone.contains(actif) ? actif.dataset.crvMot : null;
    majMots(); majTotal(calcul()); majResultats();
    if (m) zone.querySelector(`[data-crv-mot="${m}"]`)?.focus();
  }
  // Un mot change : les choix automatiques suivent la nouvelle liste, les choix à la main ne bougent pas.
  const recalculer = () => { sauver(); if (etat.mots.length) reajusterListe(origine, refsDe(calcul())); maj(); };

  zone.addEventListener('change', (e) => {
    const m = e.target.closest('[data-crv-mot]');
    if (m) { const r = m.dataset.crvMot; etat.mots = m.checked ? [...new Set([...etat.mots, r])] : etat.mots.filter((x) => x !== r); recalculer(); return; }
    if (e.target.matches('[data-crv-rare]')) { etat.rareTous = e.target.checked; recalculer(); }
    if (e.target.name === 'crv-contexte') { etat.passage = e.target.value === 'passage'; recalculer(); }
  });
  zone.addEventListener('click', (e) => {
    if (!e.target.closest('[data-crv-voir]')) return;
    etat.resultats = true; sauver(); maj(); $('[data-crv-res]').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  const surSelection = () => { if (!zone.isConnected) { document.removeEventListener('selection-changee', surSelection); return; } majResultats(); };
  document.addEventListener('selection-changee', surSelection);
  maj();
  // La carte arrive après le verset (et la session peut arriver après la page) : le choix du contexte apparaît quand elle est lue, sans retarder la page.
  const chargerPassage = () => refsDuPassage(ref).then((refs) => {
    if (!zone.isConnected) return;
    passageRefs = refs; const f = $('[data-crv-contexte]'); if (!f) return;
    f.hidden = !refs; if (refs) f.querySelector(`[value="${etat.passage ? 'passage' : 'voisins'}"]`).checked = true; maj();
  }).catch(() => {});
  chargerPassage(); surRetourDeSession(() => { if (!zone.isConnected) return false; chargerPassage(); return true; });
}
