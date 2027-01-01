// Panneau « Croiser les mots » d'une racine (Atelier d'interprétation, croiser les mots, lot C ; maquette
// docs/maquettes/croiser-les-mots.html). Sous « Amis » : on choisit quelques mots qui accompagnent la racine, et seuls les
// versets où ils se croisent sont gardés. Les calculs sont dans croiser-outils.js ; l'état des choix dans selection.js.
// Hypothèses : les tiennes, et celles des autres membres (lecture réservée aux membres, signées ; lot G, hypotheses.js).
import { carteCompacte } from './carte-verset.js';
import * as D from './donnees.js';
import { echapper } from './commentaires-format.js';
import { ampouleTitre } from './aides-outils.js';
import { caseChoisir, barreListe, statutVerset, reajusterListe, toutChoisirDe } from './selection.js';
import { indexerFormes } from './mots-racines.js';
import { session, surChangement } from './compte.js';
import { avis } from './avis.js';
import { lireHypotheses, ecrireHypothese, peutPartager } from './hypotheses.js';
import { avisDeLaPaire } from './hypotheses-outils.js';
import {
  indexerTexte, versetsDe, candidats, chiffresMot, croiserRacine, lireSaisie, racineCourte, normaliserEtat,
  caracteresVersets, tropLong, refPoint, MARQUES, VOISINS_MAX,
} from './croiser-outils.js';

const CONSIGNES_APPROX = 7200; // consigne commune + « étudier par croisement » (≈ caractères)
const nb = (n) => n.toLocaleString('fr-CA');
const pluriel = (n, mot) => `${nb(n)} ${mot}${n > 1 ? 's' : ''}`;
let indexe = null; // index du texte, gardé pour la visite
let formes = null; // index des formes de mots (saisie d'un mot au lieu d'une racine)
let relireHypotheses = null; // lecture des hypothèses du panneau ouvert, relancée quand la session change (connexion après l'ouverture)
surChangement(() => relireHypotheses?.());

const AIDE = `<p>Une racine a parfois des centaines de versets. Ici, tu choisis quelques mots qui l'accompagnent (par exemple <span class="ar">أمن</span> ou <span class="ar">كفر</span> avec <span class="ar">سلم</span>) : seuls les versets où la racine et ces mots se trouvent ensemble sont gardés. Puis tu les choisis (« Tout choisir ») et tu les envoies à ton IA.</p>
<p>« Hypothèse » : proche, opposé ou à voir. C'est ton point de départ, jamais un fait : ton IA devra la tester. Un sens tiré d'une partie des versets reste provisoire.</p>`;
const AIDE_VOISINS = '<p>0 : le verset où se trouvent les deux mots. De 1 à 5 : on cherche aussi le mot dans les versets d\'avant et d\'après, dans la même sourate. Le verset voisin est joint au dossier, marqué « voisin, pour le contexte » ; il n\'est pas compté parmi les emplois de la racine. Plus tu en prends, plus le dossier grossit.</p>';
const AIDE_HYP = '<p>Proche : les deux mots vont dans le même sens. Opposé : l\'un contredit l\'autre. À voir : tu ne sais pas encore. Touche une seconde fois pour retirer ton choix.</p><p>Ton choix est une <b>hypothèse</b> : les autres membres la voient, signée de ton nom. Eux de même : leur avis s\'affiche sous le mot, mais rien n\'est coché à ta place ; « Reprendre » adopte le dernier avis.</p>';
const DIT = 'croiser:hyp-visible';

const lire = (R) => { try { return JSON.parse(sessionStorage.getItem(`croiser:${R}`) || 'null'); } catch { return null; } };
const garder = (R, e) => { try { sessionStorage.setItem(`croiser:${R}`, JSON.stringify(e)); } catch { /* navigation privée */ } };
const refsDe = (liste) => liste.map((x) => x.ref);

export async function initCroiser(zone, R) {
  if (!zone) return;
  zone.innerHTML = '<p class="aide" role="status">Préparation du croisement…</p>';
  try { const texte = await D.toutLeTexte(); indexe ??= indexerTexte(texte); formes ??= indexerFormes(texte); } catch {
    zone.innerHTML = '<p class="message">Le texte du Coran n\'a pas pu être chargé. <button type="button" class="btn" data-cr-reessayer>Réessayer</button></p>';
    zone.querySelector('[data-cr-reessayer]').addEventListener('click', () => initCroiser(zone, R));
    return;
  }
  const idx = indexe; const origine = `croiser:${R}`;
  // Bouton en haut de l'onglet Amis : descend au panneau (le panneau est sous un long tableau).
  const onglet = zone.parentElement;
  if (onglet && !onglet.querySelector('[data-cr-aller]')) {
    onglet.insertAdjacentHTML('afterbegin', '<p class="croiser-aller"><button type="button" class="btn" data-cr-aller>Croiser les mots ↓</button></p>');
    onglet.querySelector('[data-cr-aller]').addEventListener('click', () => { zone.scrollIntoView({ behavior: 'smooth', block: 'start' }); zone.querySelector('#croiser-t')?.focus?.(); });
  }
  let etat = normaliserEtat(lire(R), R);
  let partage = []; // hypothèses lues des membres (toutes celles qui touchent R)
  let lectureOk = false; let lectureErreur = ''; // la lecture des hypothèses a-t-elle répondu ? (sinon on ne sait pas ce qui existe)
  const attente = new Map(); // mot → marque (ou '' pour un retrait) pas encore partagée : l'écriture part dès que la connexion revient
  const cand = { frequents: candidats(idx, R, { tri: 'frequents' }), lies: candidats(idx, R, { tri: 'lies' }) };
  const totalR = versetsDe(idx, R).length;
  const chiffres = (m) => {
    const c = cand.frequents.liste.concat(cand.lies.liste).find((x) => x.racine === m);
    return c || chiffresMot(idx, R, m) || { racine: m, communs: 0, total: 0, lift: 0 };
  };

  zone.innerHTML = `<section class="croiser" aria-labelledby="croiser-t">
    <h2 id="croiser-t" class="croiser-titre">Croiser les mots ${ampouleTitre('Croiser les mots', AIDE)}</h2>
    <p class="aide">Pour étudier <span class="ar" lang="ar">${echapper(R)}</span> sans devoir lire ses ${pluriel(totalR, 'verset')} : choisis quelques mots qui l'accompagnent. Seuls les versets où ils se croisent sont gardés.</p>
    ${racineCourte(idx, R) ? `<p class="croiser-courte"><b>Cette racine n'a que ${pluriel(totalR, 'verset')} : tu peux tous les prendre.</b> Le croisement reste possible, ci-dessous. <button type="button" class="btn" data-cr-tous>Prendre les ${pluriel(totalR, 'verset')}</button></p>` : ''}
    <div data-cr-choisis></div>
    <h3 class="croiser-sous">Mots proposés</h3>
    <div class="croiser-onglets" role="tablist" aria-label="Deux façons de proposer des mots">
      <button type="button" role="tab" data-cr-tri="frequents">Les plus fréquents</button>
      <button type="button" role="tab" data-cr-tri="lies">Les plus liés</button></div>
    <p class="aide" data-cr-tri-aide></p>
    <div class="croiser-liste" data-cr-liste></div>
    <form class="croiser-ajout" data-cr-ajout novalidate>
      <label for="croiser-champ">Ajouter un ou plusieurs mots à la main</label>
      <div class="croiser-ajout-ligne"><input id="croiser-champ" name="mot" class="croiser-champ ar" dir="rtl" lang="ar" autocomplete="off" placeholder="جرم ظلم" aria-describedby="croiser-msg"><button type="submit" class="btn">Ajouter</button></div>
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
    const av = marque && peutPartager() ? avisDeLaPaire(partage, R, m, session.utilisateur.uid) : null;
    const autres = av?.autres ? `<p class="croiser-avis" data-cr-avis="${echapper(m)}"><span>${echapper(av.phrase || `Autres membres : ${av.autres.texte} · dernier : ${av.autres.dernier.marque}, ${av.autres.dernier.nom}`)}</span>${av.reprise ? `<button type="button" class="btn" data-cr-reprendre="${echapper(m)}" data-val="${echapper(av.reprise)}" title="Adopter le dernier avis comme ton hypothèse">Reprendre « ${echapper(av.reprise)} »</button>` : ''}</p>` : '';
    const enAtt = marque && attente.has(m) ? `<p class="croiser-avis" role="status"><span>Pas encore partagée : elle partira dès que la connexion revient.</span> <button type="button" class="btn" data-cr-reessayer="${echapper(m)}">Réessayer</button></p>` : '';
    const seg = marque ? `<div class="croiser-hyp" role="group" aria-label="Ton hypothèse pour ${echapper(m)}">${MARQUES.map((o) => `<button type="button" data-cr-marque="${echapper(m)}" data-val="${o}" aria-pressed="${etat.marques[m] === o}">${o}</button>`).join('')}</div>${enAtt}${autres}` : '';
    return `<div class="croiser-mot"><label for="${id}"><input type="checkbox" id="${id}" name="${id}" data-cr-mot="${echapper(m)}"${coche ? ' checked' : ''}>
      <span class="ar" lang="ar">${echapper(m)}</span> <span class="discret">${c.communs} en commun · ${nb(c.total)} au total${etat.tri === 'lies' && c.lift ? ` · ×${c.lift.toFixed(1)}` : ''}</span></label>${seg}</div>`;
  };
  function majMots() {
    $('[data-cr-choisis]').innerHTML = etat.mots.length
      ? `<h3 class="croiser-sous">Tes mots croisés (${etat.mots.length}) ${ampouleTitre('Ton hypothèse', AIDE_HYP)}</h3>${lectureErreur ? `<p class="croiser-alerte" role="alert">${echapper(lectureErreur)} <button type="button" class="btn" data-cr-relire>Réessayer</button></p>` : ''}${etat.mots.map((m) => ligneMot(m, { marque: true })).join('')}`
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
  const carte = (x) => { const [s, v] = x.ref.split(':').map(Number); return carteCompacte(s, v, { v, ar: x.ar, page: idx.liste[idx.pos.get(x.ref)]?.page }); };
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
      ${barreListe(refsDe(liste), origine, () => ({ type: 'racine', racine: R, titre: `Racine ${R}`, etat: normaliserEtat(etat, R) }))}
      <p class="discret" data-cr-compte>${nb(liste.length)} affichés / ${nb(liste.length)} au total</p>
      <div class="croiser-cadre" tabindex="0" aria-label="Versets croisés">${liste.map((x) => `<div class="croiser-v" data-ref="${x.ref}">
        <div class="croiser-v-tete">${puce(x)}${x.via.length ? ` <span class="discret">via ${x.via.map((m) => `<span class="ar" lang="ar">${echapper(m)}</span>`).join(' ')}</span>` : ''}</div>
        ${carte(x)}
        ${x.voisins.map((v) => `<div class="croiser-vois"><span class="discret">voisin, pour le contexte : <a href="#/q/${encodeURIComponent(v.ref)}">${refPoint(v.ref)}</a> (contient <span class="ar" lang="ar">${echapper(v.mot)}</span>) · non compté</span><p class="ar croiser-ar" lang="ar">${echapper(v.ar)}</p></div>`).join('')}</div>`).join('')
        || '<p class="message">Aucun verset : choisis au moins un mot, ou ajoute des versets voisins.</p>'}</div>`;
    const nc = z.querySelector('.croiser-cadre'); if (nc) nc.scrollTop = haut;
  }
  function maj() {
    // La liste ne saute pas quand « Tes mots croisés » apparaît ou grandit au-dessus : on compense le décalage (lot G, correction 7).
    const liste = $('[data-cr-liste]'); const avant = liste ? liste.getBoundingClientRect().top : null;
    maj1();
    if (liste && avant !== null) { const d = liste.getBoundingClientRect().top - avant; if (Math.abs(d) > 1) window.scrollBy(0, d); }
  }
  function maj1() {
    const actif = document.activeElement; const cle = actif && zone.contains(actif) ? (actif.dataset.crMot ? ['crMot', actif.dataset.crMot] : actif.dataset.crMarque ? ['crMarque', actif.dataset.crMarque, actif.dataset.val] : null) : null;
    majMots(); const c = calcul(); majTotal(c); majResultats();
    // Le champ de la liste (pas sa copie dans « Tes mots croisés »), sans que la page défile pour lui.
    if (cle) zone.querySelector(cle[0] === 'crMot' ? `[data-cr-liste] [data-cr-mot="${cle[1]}"]` : `[data-cr-marque="${cle[1]}"][data-val="${cle[2]}"]`)?.focus({ preventScroll: true });
  }
  // Ma marque sur la paire (R, m) : gardée ici, puis partagée avec les membres (signée). Un échec est dit, le choix reste, et
  // « Pas encore partagée » propose de réessayer. L'écriture n'est pas perdue : Firestore la renvoie seul au retour du réseau.
  async function partager(m, marque) {
    const uid = session.utilisateur.uid;
    const connu = lectureOk && !attente.has(m); // sinon on ne sait pas si le document existe : hypotheses.js le demande au serveur
    const deja = avisDeLaPaire(partage, R, m, uid).moi !== '';
    if (!marque && connu && !deja) { attente.delete(m); return; } // rien n'a jamais été partagé : rien à retirer (correction 6)
    await ecrireHypothese(R, m, marque, connu ? deja : null);
    attente.delete(m);
    const rest = partage.filter((d) => !(d.uid === uid && d.racines.includes(R) && d.racines.includes(m)));
    partage = marque ? [...rest, { uid, auteurNom: session.nom, racines: [R, m], marque, creeLe: new Date(), modifieLe: new Date() }] : rest;
  }
  async function choisirMarque(m, marque) {
    if (marque) etat.marques[m] = marque; else delete etat.marques[m];
    sauver(); maj();
    if (!peutPartager()) return;
    try {
      await partager(m, marque); maj();
      let vu = false; try { vu = sessionStorage.getItem(DIT) === '1'; sessionStorage.setItem(DIT, '1'); } catch { /* navigation privée */ }
      if (marque && !vu) avis('Ton hypothèse est visible des autres membres, signée de ton nom. Touche le même choix pour la retirer.');
    } catch (er) {
      attente.set(m, marque); maj();
      avis(er?.code === 'limite' ? er.message : 'Ton choix est gardé ici, pas encore partagé : il partira dès que la connexion revient.');
    }
  }
  async function reessayer(m) {
    try { await partager(m, attente.get(m) ?? etat.marques[m] ?? ''); maj(); avis('Hypothèse partagée.'); }
    catch (er) { avis(er?.code === 'limite' ? er.message : 'Toujours pas partagée : elle partira dès que la connexion revient.'); }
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
    if (h) { choisirMarque(h.dataset.crMarque, etat.marques[h.dataset.crMarque] === h.dataset.val ? '' : h.dataset.val); return; }
    const rs = e.target.closest('[data-cr-reessayer]'); if (rs) { reessayer(rs.dataset.crReessayer); return; }
    if (e.target.closest('[data-cr-relire]')) { chargerHypotheses(); return; }
    const rp = e.target.closest('[data-cr-reprendre]'); if (rp) { choisirMarque(rp.dataset.crReprendre, rp.dataset.val); return; }
    if (e.target.closest('[data-cr-voir]')) { etat.resultats = true; sauver(); maj(); $('[data-cr-res]').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  });
  // Ajoute une racine déjà vérifiée ; renvoie la phrase à dire.
  function ajouter(mot, note = '') {
    if (!cand.frequents.liste.concat(cand.lies.liste).some((x) => x.racine === mot) && !etat.extra.includes(mot)) etat.extra.push(mot);
    const deja = etat.mots.includes(mot);
    if (!deja) etat.mots.push(mot);
    return `${deja ? `« ${mot} » est déjà dans tes mots.` : `« ${mot} » ajouté.`}${note ? ` ${note}` : ''}`;
  }
  const mot = (m) => `<span class="ar" lang="ar">${echapper(m)}</span>`;
  $('[data-cr-ajout]').addEventListener('submit', (e) => {
    e.preventDefault();
    const champ = e.target.elements.mot; const msg = $('[data-cr-msg]');
    const lus = lireSaisie(idx, formes, R, champ.value); const parties = []; let refus = false; let ajoute = false;
    for (const x of lus) {
      if (x.type === 'racine') { parties.push(echapper(ajouter(x.mot, x.note))); ajoute = true; }
      else if (x.type === 'mot') parties.push(`« ${mot(x.saisie)} » est un mot, pas une racine. Sa racine : ${x.propositions.map((r) => `<button type="button" class="btn" data-cr-prop="${echapper(r)}">Ajouter ${mot(r)}</button>`).join(' ')}`);
      else { parties.push(echapper(x.raison)); refus = true; }
    }
    msg.setAttribute('role', refus ? 'alert' : 'status');
    msg.innerHTML = parties.join('<br>');
    if (refus && !ajoute) champ.focus(); else champ.value = '';
    if (ajoute) recalculer();
  });
  // Un mot saisi à la place d'une racine : on a proposé sa racine, la personne la prend.
  $('[data-cr-msg]').addEventListener('click', (e) => {
    const b = e.target.closest('[data-cr-prop]'); if (!b) return;
    const r = lireSaisie(idx, formes, R, b.dataset.crProp)[0];
    const msg = $('[data-cr-msg]');
    if (r.type !== 'racine') { msg.textContent = r.raison || ''; return; }
    msg.textContent = ajouter(r.mot, r.note); $('#croiser-champ').value = ''; recalculer();
  });
  zone.querySelector('[data-cr-tous]')?.addEventListener('click', () => toutChoisirDe(versetsDe(idx, R).map((i) => idx.liste[i].ref), `racine:${R}`));
  // L'état des choix change ailleurs (barre du bas, case d'un verset) : les pastilles suivent.
  const surSelection = () => { if (!zone.isConnected) { document.removeEventListener('selection-changee', surSelection); return; } majResultats(); };
  document.addEventListener('selection-changee', surSelection);
  maj();
  // Hypothèses des membres : lues après l'affichage (le panneau ne les attend pas) ; mes choix déjà partagés reviennent ici.
  function chargerHypotheses() {
    if (!peutPartager()) { if (partage.length || lectureOk) { partage = []; lectureOk = false; lectureErreur = ''; maj(); } return; }
    lireHypotheses(R).then(({ liste, erreur }) => {
      if (!zone.isConnected) return;
      lectureOk = !erreur; lectureErreur = erreur;
      if (!erreur) {
        partage = liste;
        for (const d of liste) if (d.uid === session.utilisateur.uid) { const autre = d.racines.find((x) => x !== R); if (autre && !etat.marques[autre]) etat.marques[autre] = d.marque; }
      }
      maj();
    });
  }
  relireHypotheses = () => { if (zone.isConnected) chargerHypotheses(); };
  chargerHypotheses();
}
