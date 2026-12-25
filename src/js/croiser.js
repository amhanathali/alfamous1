// Panneau « Croiser les mots » d'une racine (Atelier d'interprétation, croiser les mots, lot C ; maquette
// docs/maquettes/croiser-les-mots.html). Sous « Amis » : on choisit quelques mots qui accompagnent la racine, et seuls les
// versets où ils se croisent sont gardés. Les calculs sont dans croiser-outils.js ; l'état des choix dans selection.js.
// Hypothèses : pour l'instant seulement les tiennes, gardées le temps de la session (partage entre membres : lot G).
import * as D from './donnees.js';
import { echapper } from './commentaires-format.js';
import { ampouleTitre } from './aides-outils.js';
import { caseChoisir, barreListe, statutVerset, reajusterListe } from './selection.js';
import {
  indexerTexte, versetsDe, candidats, chiffresMot, croiserRacine, verifierAjout, normaliserEtat,
  caracteresVersets, tropLong, refPoint, MARQUES, VOISINS_MAX,
} from './croiser-outils.js';

const CONSIGNES_APPROX = 7200; // consigne commune + « étudier par croisement » (≈ caractères)
const nb = (n) => n.toLocaleString('fr-CA');
const pluriel = (n, mot) => `${nb(n)} ${mot}${n > 1 ? 's' : ''}`;
let indexe = null; // index du texte, gardé pour la visite

const AIDE = `<p>Une racine a parfois des centaines de versets. Ici, tu choisis quelques mots qui l'accompagnent (par exemple <span class="ar">أمن</span> ou <span class="ar">كفر</span> avec <span class="ar">سلم</span>) : seuls les versets où la racine et ces mots se trouvent ensemble sont gardés. Puis tu les choisis (« Tout choisir ») et tu les envoies à ton IA.</p>
<p>« Hypothèse » : proche, opposé ou à voir. C'est ton point de départ, jamais un fait : ton IA devra la tester. Un sens tiré d'une partie des versets reste provisoire.</p>`;
const AIDE_VOISINS = '<p>0 : le verset où se trouvent les deux mots. De 1 à 5 : on cherche aussi le mot dans les versets d\'avant et d\'après, dans la même sourate. Le verset voisin est joint au dossier, marqué « voisin, pour le contexte » ; il n\'est pas compté parmi les emplois de la racine. Plus tu en prends, plus le dossier grossit.</p>';
const AIDE_HYP = '<p>Proche : les deux mots vont dans le même sens. Opposé : l\'un contredit l\'autre. À voir : tu ne sais pas encore. Touche une seconde fois pour retirer ton choix.</p>';

const lire = (R) => { try { return JSON.parse(sessionStorage.getItem(`croiser:${R}`) || 'null'); } catch { return null; } };
const garder = (R, e) => { try { sessionStorage.setItem(`croiser:${R}`, JSON.stringify(e)); } catch { /* navigation privée */ } };
const refsDe = (liste) => liste.map((x) => x.ref);

export async function initCroiser(zone, R) {
  if (!zone) return;
  zone.innerHTML = '<p class="aide" role="status">Préparation du croisement…</p>';
  try { indexe ??= indexerTexte(await D.toutLeTexte()); } catch {
    zone.innerHTML = '<p class="message">Le texte du Coran n\'a pas pu être chargé. <button type="button" class="btn" data-cr-reessayer>Réessayer</button></p>';
    zone.querySelector('[data-cr-reessayer]').addEventListener('click', () => initCroiser(zone, R));
    return;
  }
  const idx = indexe; const origine = `croiser:${R}`;
  let etat = normaliserEtat(lire(R), R);
  const cand = { frequents: candidats(idx, R, { tri: 'frequents' }), lies: candidats(idx, R, { tri: 'lies' }) };
  const totalR = versetsDe(idx, R).length;
  const chiffres = (m) => {
    const c = cand.frequents.liste.concat(cand.lies.liste).find((x) => x.racine === m);
    return c || chiffresMot(idx, R, m) || { racine: m, communs: 0, total: 0, lift: 0 };
  };

  zone.innerHTML = `<section class="croiser" aria-labelledby="croiser-t">
    <h2 id="croiser-t" class="croiser-titre">Croiser les mots ${ampouleTitre('Croiser les mots', AIDE)}</h2>
    <p class="aide">Pour étudier <span class="ar" lang="ar">${echapper(R)}</span> sans ses ${pluriel(totalR, 'verset')} : choisis quelques mots qui l'accompagnent. Seuls les versets où ils se croisent sont gardés.</p>
    <div data-cr-choisis></div>
    <h3 class="croiser-sous">Mots proposés</h3>
    <div class="croiser-onglets" role="tablist" aria-label="Deux façons de proposer des mots">
      <button type="button" role="tab" data-cr-tri="frequents">Les plus fréquents</button>
      <button type="button" role="tab" data-cr-tri="lies">Les plus liés</button></div>
    <p class="aide" data-cr-tri-aide></p>
    <div class="croiser-liste" data-cr-liste></div>
    <form class="croiser-ajout" data-cr-ajout novalidate>
      <label for="croiser-champ">Ajouter un mot à la main</label>
      <div class="croiser-ajout-ligne"><input id="croiser-champ" name="mot" class="croiser-champ ar" dir="rtl" lang="ar" autocomplete="off" placeholder="جرم" aria-describedby="croiser-msg"><button type="submit" class="btn">Ajouter</button></div>
      <p class="form-msg" id="croiser-msg" data-cr-msg role="status"></p></form>
    <div class="croiser-voisins"><label for="croiser-voisins">Aussi dans les versets voisins : <b data-cr-voisins-n></b> ${ampouleTitre('Versets voisins', AIDE_VOISINS)}</label>
      <input type="range" id="croiser-voisins" name="voisins" min="0" max="${VOISINS_MAX}" step="1"></div>
    <div class="croiser-total" data-cr-total role="status"></div>
    <p><button type="button" class="btn principal" data-cr-voir>Voir les versets croisés</button></p>
    <div data-cr-res></div></section>`;
  const $ = (s) => zone.querySelector(s);

  const motsChoisis = () => etat.mots;
  const calcul = () => croiserRacine(idx, R, motsChoisis(), { voisins: etat.voisins });
  const sauver = () => garder(R, etat);

  // Liste des versets montrés : les croisés, plus ceux que tu as choisis à la main hors du croisement.
  function elements(c) {
    const m = new Map(c.versets.map((x) => [x.ref, { ...x, hors: false }]));
    for (const i of versetsDe(idx, R)) {
      const v = idx.liste[i];
      if (!m.has(v.ref) && statutVerset(v.ref) === 'manuel') m.set(v.ref, { ref: v.ref, ar: v.ar, via: [], voisins: [], hors: true });
    }
    return [...m.values()].sort((a, b) => idx.pos.get(a.ref) - idx.pos.get(b.ref));
  }

  // ----- Parties de l'écran -----
  const ligneMot = (m, { marque = false } = {}) => {
    const c = chiffres(m); const coche = etat.mots.includes(m); const id = `${marque ? 'crc' : 'cr'}-${[...m].map((x) => x.codePointAt(0).toString(16)).join('')}`;
    const seg = marque ? `<div class="croiser-hyp" role="group" aria-label="Ton hypothèse pour ${echapper(m)}">${MARQUES.map((o) => `<button type="button" data-cr-marque="${echapper(m)}" data-val="${o}" aria-pressed="${etat.marques[m] === o}">${o}</button>`).join('')}</div>` : '';
    return `<div class="croiser-mot"><label for="${id}"><input type="checkbox" id="${id}" name="${id}" data-cr-mot="${echapper(m)}"${coche ? ' checked' : ''}>
      <span class="ar" lang="ar">${echapper(m)}</span> <span class="discret">${c.communs} en commun · ${nb(c.total)} au total${etat.tri === 'lies' && c.lift ? ` · ×${c.lift.toFixed(1)}` : ''}</span></label>${seg}</div>`;
  };
  function majMots() {
    $('[data-cr-choisis]').innerHTML = etat.mots.length
      ? `<h3 class="croiser-sous">Tes mots croisés (${etat.mots.length}) ${ampouleTitre('Ton hypothèse', AIDE_HYP)}</h3>${etat.mots.map((m) => ligneMot(m, { marque: true })).join('')}`
      : '<p class="aide">Aucun mot choisi pour le moment : coche-en un ci-dessous.</p>';
    zone.querySelectorAll('[data-cr-tri]').forEach((b) => { const on = b.dataset.crTri === etat.tri; b.classList.toggle('actif', on); b.setAttribute('aria-selected', String(on)); });
    $('[data-cr-tri-aide]').textContent = etat.tri === 'frequents'
      ? 'Les mots qui reviennent le plus souvent dans les mêmes versets. Beaucoup sont partout (الله, قول) : utiles pour situer, peu pour distinguer.'
      : `Les mots qui vont plus souvent avec ${R} que dans le reste du Coran (au moins 4 versets en commun). Les noms propres y sont aussi.`;
    const propose = cand[etat.tri].liste.map((x) => x.racine);
    const extras = etat.extra.filter((m) => !propose.includes(m));
    $('[data-cr-liste]').innerHTML = propose.map((m) => ligneMot(m)).join('') + (extras.length ? `<h3 class="croiser-sous">Ajoutés à la main</h3>${extras.map((m) => ligneMot(m)).join('')}` : '')
      || '<p class="aide">Aucun mot proposé avec ce tri.</p>';
    const r = $('#croiser-voisins'); r.value = String(etat.voisins);
    $('[data-cr-voisins-n]').textContent = etat.voisins;
  }
  function majTotal(c) {
    const chars = caracteresVersets(c.versets) + caracteresVersets(c.versets.flatMap((x) => x.voisins));
    const total = chars + CONSIGNES_APPROX;
    $('[data-cr-total]').innerHTML = etat.mots.length
      ? `<b>${nb(c.versets.length)}</b> versets sur ${nb(c.total)} (≈ ${nb(chars)} caractères)${c.nbVoisins ? `, plus ${nb(c.nbVoisins)} verset${c.nbVoisins > 1 ? 's' : ''} voisin${c.nbVoisins > 1 ? 's' : ''} joint${c.nbVoisins > 1 ? 's' : ''} pour le contexte (non compté${c.nbVoisins > 1 ? 's' : ''})` : ''}.
        <span class="discret">Dossier complet avec les consignes : ≈ ${nb(total)} caractères.</span>
        ${tropLong(total) ? `<br><span class="croiser-alerte">Dossier long : certaines IA coupent la fin. ${etat.voisins ? 'Réduis les versets voisins, ou retire' : 'Retire'} un mot.</span>` : ''}`
      : 'Choisis au moins un mot pour voir combien de versets restent.';
    $('[data-cr-voir]').disabled = !etat.mots.length;
  }
  const puce = (x) => {
    const s = statutVerset(x.ref);
    const t = s === 'manuel' ? ['main', 'à la main'] : s === 'auto' ? ['auto', 'automatique'] : s === 'ecarte' ? ['ecarte', 'écarté à la main'] : null;
    return `${t ? `<span class="croiser-puce ${t[0]}">${t[1]}</span>` : ''}${x.hors ? '<span class="croiser-puce avert">hors du croisement</span>' : ''}`;
  };
  function majResultats() {
    const z = $('[data-cr-res]'); if (!etat.resultats) { z.innerHTML = ''; return; }
    const c = calcul(); const liste = elements(c); const cadre = z.querySelector('.croiser-cadre'); const haut = cadre ? cadre.scrollTop : 0;
    z.innerHTML = `<h3 class="croiser-sous">Versets croisés</h3>
      <p class="aide">Racine <span class="ar" lang="ar">${echapper(R)}</span> croisée avec ${etat.mots.map((m) => `<span class="ar" lang="ar">${echapper(m)}</span>`).join(' ') || '…'}${etat.voisins ? ` · versets voisins ±${etat.voisins}` : ''}.</p>
      ${barreListe(refsDe(liste), origine)}
      <p class="discret" data-cr-compte>${nb(liste.length)} affichés / ${nb(liste.length)} au total</p>
      <div class="croiser-cadre" tabindex="0" aria-label="Versets croisés">${liste.map((x) => `<article class="croiser-v" data-ref="${x.ref}">
        <div class="croiser-v-tete">${caseChoisir(x.ref)} <a class="ref" href="#/q/${encodeURIComponent(x.ref)}">${refPoint(x.ref)}</a> ${puce(x)}${x.via.length ? ` <span class="discret">via ${x.via.map((m) => `<span class="ar" lang="ar">${echapper(m)}</span>`).join(' ')}</span>` : ''}</div>
        <p class="ar croiser-ar" lang="ar">${echapper(x.ar)}</p>
        ${x.voisins.map((v) => `<div class="croiser-vois"><span class="discret">voisin, pour le contexte : <a href="#/q/${encodeURIComponent(v.ref)}">${refPoint(v.ref)}</a> (contient <span class="ar" lang="ar">${echapper(v.mot)}</span>) · non compté</span><p class="ar croiser-ar" lang="ar">${echapper(v.ar)}</p></div>`).join('')}</article>`).join('')
        || '<p class="message">Aucun verset : choisis au moins un mot, ou ajoute des versets voisins.</p>'}</div>`;
    const nc = z.querySelector('.croiser-cadre'); if (nc) nc.scrollTop = haut;
  }
  function maj() {
    const actif = document.activeElement; const cle = actif && zone.contains(actif) ? (actif.dataset.crMot ? ['crMot', actif.dataset.crMot] : actif.dataset.crMarque ? ['crMarque', actif.dataset.crMarque, actif.dataset.val] : null) : null;
    majMots(); const c = calcul(); majTotal(c); majResultats();
    if (cle) zone.querySelector(cle[0] === 'crMot' ? `[data-cr-mot="${cle[1]}"]` : `[data-cr-marque="${cle[1]}"][data-val="${cle[2]}"]`)?.focus();
  }
  // Un mot ou un voisin change : les choix automatiques suivent la nouvelle liste, les choix à la main ne bougent pas.
  function recalculer() { sauver(); reajusterListe(origine, refsDe(calcul().versets)); maj(); }

  zone.addEventListener('change', (e) => {
    const c = e.target.closest('[data-cr-mot]'); if (!c) return;
    const m = c.dataset.crMot;
    if (c.checked) { if (!etat.mots.includes(m)) etat.mots.push(m); } else { etat.mots = etat.mots.filter((x) => x !== m); delete etat.marques[m]; }
    recalculer();
  });
  zone.addEventListener('input', (e) => { if (e.target.id === 'croiser-voisins') { etat.voisins = Number(e.target.value); recalculer(); } });
  zone.addEventListener('click', (e) => {
    const t = e.target.closest('[data-cr-tri]'); if (t) { etat.tri = t.dataset.crTri; sauver(); maj(); return; }
    const h = e.target.closest('[data-cr-marque]');
    if (h) { const m = h.dataset.crMarque; if (etat.marques[m] === h.dataset.val) delete etat.marques[m]; else etat.marques[m] = h.dataset.val; sauver(); maj(); return; }
    if (e.target.closest('[data-cr-voir]')) { etat.resultats = true; sauver(); maj(); $('[data-cr-res]').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  });
  $('[data-cr-ajout]').addEventListener('submit', (e) => {
    e.preventDefault();
    const champ = e.target.elements.mot; const msg = $('[data-cr-msg]');
    const v = verifierAjout(idx, R, champ.value);
    if (!v.ok) { msg.textContent = v.raison; msg.setAttribute('role', 'alert'); champ.focus(); return; }
    msg.setAttribute('role', 'status');
    if (!cand.frequents.liste.concat(cand.lies.liste).some((x) => x.racine === v.mot) && !etat.extra.includes(v.mot)) etat.extra.push(v.mot);
    const deja = etat.mots.includes(v.mot);
    if (!deja) etat.mots.push(v.mot);
    msg.textContent = `${deja ? `« ${v.mot} » est déjà dans tes mots.` : `« ${v.mot} » ajouté.`}${v.note ? ` ${v.note}` : ''}`;
    champ.value = ''; recalculer();
  });
  // L'état des choix change ailleurs (barre du bas, case d'un verset) : les pastilles suivent.
  const surSelection = () => { if (!zone.isConnected) { document.removeEventListener('selection-changee', surSelection); return; } majResultats(); };
  document.addEventListener('selection-changee', surSelection);
  maj();
}
