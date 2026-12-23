// Atelier de posts, format « Vidéo » (HeyGen), admin seulement. Maquette : docs/maquettes/atelier-video.html (23 déc. 2026).
// Règles de l'auteur : script corrigé et VALIDÉ avant toute génération ; coût (calculé par le serveur) confirmé avant chaque vidéo,
// avec compteur et plafond mensuel ; la vidéo est rangée en fiche privée de la Bibliothèque. Rien ne part sans le « Générer » + la
// confirmation. Le serveur (fonction atelierVideo) garde la clé, le compteur et le mode simulé (aucune dépense).
import { firebase } from './firebase.js';
import { ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { ampouleTitre } from './aides-outils.js';
import { dollars } from './atelier-auto-outils.js';
import { voiesHtml } from './atelier-source.js';
import {
  DUREES_VISEES, FORMATS_IMAGE, MOTS_MAX, coutVideo, mmss, scenesDepuisScript, totaux, problemesScript,
} from './atelier-video-outils.js';

export const ev = {
  info: null, catalogue: null, duree: 60, formatImage: 'vertical', avatarId: '', voiceId: '',
  scenes: [], scriptBrut: '', valide: false, videoId: '', suivi: null, erreurSuivi: '', minuterie: null,
};
let etat; let dessiner; let msg;
export function lierVideo(c) { ({ etat, dessiner, msg } = c); etat.dureeVisee = ev.duree; }

const appeler = async (donnees) => {
  const { fonctions, Fn } = await firebase();
  return (await Fn.httpsCallable(fonctions, 'atelierVideo', { timeout: 290000 })(donnees)).data;
};
const sec = (s) => mmss(Math.max(0, Math.round(s)));
const enMarche = (contenu) => contenu.querySelector('.atelier-posts');

// ---------- Réglages, compteur, catalogue (écran Format) ----------
export async function chargerInfo(contenu) {
  if (ev.info && ev.catalogue) return;
  try {
    ev.info = ev.info || await appeler({ mode: 'etat' });
    if (ev.info.actif && ev.info.ouvert) ev.catalogue = await appeler({ mode: 'catalogue' });
    ev.avatarId = ev.avatarId || ev.info.avatarId || ev.catalogue?.avatars?.[0]?.id || '';
    ev.voiceId = ev.voiceId || ev.info.voiceId || ev.catalogue?.voix?.[0]?.id || '';
  } catch (e) { ev.info = ev.info || { erreur: messageErreur(e) }; ev.catalogue = ev.catalogue || { avatars: [], voix: [], erreur: true }; }
  if (enMarche(contenu) && etat.ecran === 'format') dessiner(contenu);
}

const options = (liste, choisi) => liste.map(([v, n]) => `<option value="${echapper(v)}"${String(v) === String(choisi) ? ' selected' : ''}>${echapper(n)}</option>`).join('');

export function jaugeMois() {
  const i = ev.info; if (!i || i.erreur) return '';
  const pct = Math.min(100, Math.round(i.utilise / i.plafond * 100));
  return `<h3>Compteur du mois${ampouleTitre('Compteur du mois', `<p>Ce que les vidéos ont coûté ce mois-ci, face au plafond de ${dollars(i.plafond)}. Au plafond, l’option se ferme : le script et les images restent disponibles. Le prix par minute est celui de ton compte HeyGen, réglé dans l’application.</p>`)}</h3>
    <div class="atelier-jauge" role="img" aria-label="${dollars(i.utilise)} utilisés sur ${dollars(i.plafond)}"><i style="width:${pct}%"></i></div>
    <p class="aide">${dollars(i.utilise)} utilisés sur ${dollars(i.plafond)} · ${i.videos} vidéo${i.videos > 1 ? 's' : ''} ce mois-ci · il reste ${dollars(i.reste)}.</p>`;
}

export function optionsVideo() {
  const i = ev.info;
  if (!i) return '<p class="aide" role="status">Chargement des réglages…</p>';
  if (i.erreur) return `<p class="erreur" role="alert">${echapper(i.erreur)}</p><p class="aide">Les vidéos sont indisponibles pour l’instant. Le carrousel et l’image fonctionnent toujours.</p>`;
  if (!i.actif) return '<p class="aide">Les vidéos sont coupées pour le moment. Le carrousel et l’image restent disponibles.</p>';
  if (!i.ouvert) return '<p class="aide">Les vidéos sont réservées aux admins pour l’instant.</p>';
  const c = ev.catalogue || { avatars: [], voix: [] };
  const avatars = c.avatars.map((a) => [a.id, a.nom]); const voix = c.voix.map((v) => [v.id, v.nom]);
  return `${i.simule ? '<p class="atelier-bandeau"><b>Mode essai</b> : réponses simulées, aucune dépense, aucune vraie vidéo.</p>' : ''}
    <label>Durée visée pour le script<select name="duree" data-aide="atelier-video-duree" data-vchamp="duree">${options(DUREES_VISEES, ev.duree)}</select></label>
    <label>Format de l’image<select name="formatImage" data-aide="atelier-video-format" data-vchamp="formatImage">${options(FORMATS_IMAGE, ev.formatImage)}</select></label>
    <label>Avatar<select name="avatar" data-aide="atelier-video-avatar" data-vchamp="avatarId">${avatars.length ? options(avatars, ev.avatarId) : '<option value="">Aucun avatar trouvé</option>'}</select></label>
    <label>Voix<select name="voix" data-aide="atelier-video-voix" data-vchamp="voiceId">${voix.length ? options(voix, ev.voiceId) : '<option value="">Aucune voix trouvée</option>'}</select></label>
    ${!avatars.length || !voix.length ? '<p class="aide">Il faut un avatar et une voix dans ton compte HeyGen pour générer une vidéo.</p>' : ''}
    <p class="aide">Estimation d’après la durée visée : <b>environ ${dollars(coutVideo(ev.duree, i.tarifMinuteUsd))}</b>. Le montant exact se calcule sur ton script et se confirme avant l’envoi.</p>
    ${jaugeMois()}`;
}

// ---------- Script (écran 3) ----------
function carteScene(t, i) {
  return `<article class="atelier-page"><span class="aide">Scène ${i + 1} · <span data-v-dsc="${i}">${sec(totaux([t]).sec)}</span></span>
    <button type="button" class="btn" data-v-retirer="${i}" aria-label="Retirer la scène ${i + 1}" title="Retirer cette scène">×</button>
    <textarea data-aide="non" data-vscene="${i}" rows="3" aria-label="Texte de la scène ${i + 1}">${echapper(t)}</textarea></article>`;
}

function bilan() {
  const t = totaux(ev.scenes); const tarif = ev.info?.tarifMinuteUsd || 0; const pb = problemesScript(ev.scenes, ev.info?.motsMax || MOTS_MAX);
  return { t, html: `Durée estimée à voix normale : <b>${t.sec ? sec(t.sec) : '—'}</b> · ${t.mots} / ${(ev.info?.motsMax || MOTS_MAX).toLocaleString('fr-CA')} mots · la vidéo coûtera environ <b>${t.sec ? dollars(coutVideo(t.sec, tarif)) : '—'}</b>.`, pb };
}

export function ecranScriptVideo() {
  const b = bilan();
  return `<h2>Script${ampouleTitre('Le script de la vidéo', '<p>Le script est ce que l’avatar dira, scène par scène. Tu le corriges. <b>Rien n’est envoyé tant que tu n’as pas cliqué « Je valide ce script »</b>, puis « Générer la vidéo » et confirmé le coût. Si tu changes, ajoutes ou retires une scène après avoir validé, la validation est retirée. L’avatar ne lit pas l’arabe : écris la référence d’un verset en français.</p>')}</h2>
    ${ev.scenes.length ? '' : `${voiesHtml()}
      <label>Colle ici le script de Claude<textarea name="texte" data-aide="atelier-script" data-vscript rows="8">${echapper(ev.scriptBrut)}</textarea></label>
      <p><button type="button" class="btn principal" data-v-lire>Lire le script</button></p>`}
    <div class="atelier-pages">${ev.scenes.map(carteScene).join('')}</div>
    ${ev.scenes.length ? `<p><button type="button" class="btn" data-v-ajouter>＋ Ajouter une scène</button> <button type="button" class="btn" data-v-recommencer>Coller un autre script</button></p>
      <p class="aide" data-v-bilan>${b.html}</p><ul class="erreur" data-v-problemes>${b.pb.map((p) => `<li>${echapper(p)}</li>`).join('')}</ul>` : ''}
    <p><button type="button" class="btn" data-ecran="format">‹ Précédent</button>
      <button type="button" class="btn principal" data-v-valider${ev.scenes.length && !b.pb.length ? '' : ' disabled'}>${ev.valide ? '✓ Script validé' : 'Je valide ce script'}</button>
      <button type="button" class="btn principal" data-v-generer${ev.valide ? '' : ' disabled'}>Générer la vidéo…</button></p>`;
}

// Met à jour le bilan et les boutons sans redessiner (le curseur ne bouge pas pendant la frappe).
function majEnPlace(contenu) {
  const b = bilan();
  const z = contenu.querySelector('[data-v-bilan]'); if (z) z.innerHTML = b.html;
  const l = contenu.querySelector('[data-v-problemes]'); if (l) l.innerHTML = b.pb.map((p) => `<li>${echapper(p)}</li>`).join('');
  const v = contenu.querySelector('[data-v-valider]'); if (v) { v.disabled = !!b.pb.length || !ev.scenes.length; v.textContent = ev.valide ? '✓ Script validé' : 'Je valide ce script'; }
  const g = contenu.querySelector('[data-v-generer]'); if (g) g.disabled = !ev.valide;
  ev.scenes.forEach((t, i) => { const s = contenu.querySelector(`[data-v-dsc="${i}"]`); if (s) s.textContent = sec(totaux([t]).sec); });
}

// Script reçu (copié de claude.ai ou traité automatiquement) → scènes à corriger, jamais validées d'office.
export function appliquerScript(texte) {
  ev.scenes = scenesDepuisScript(texte); ev.scriptBrut = texte; ev.valide = false;
}

export function entreeVideo(c, contenu) {
  const d = c.dataset;
  if (d.vscene !== undefined) { ev.scenes[Number(d.vscene)] = c.value; ev.valide = false; majEnPlace(contenu); return true; }
  if (d.vscript !== undefined) { ev.scriptBrut = c.value; return true; }
  if (d.vchamp) {
    ev[d.vchamp] = d.vchamp === 'duree' ? Number(c.value) : c.value;
    if (d.vchamp === 'duree') { etat.dureeVisee = ev.duree; if (enMarche(contenu) && etat.ecran === 'format') dessiner(contenu); }
    return true;
  }
  return false;
}

// ---------- Génération : estimation et confirmation par le serveur, puis envoi ----------
function confirmer(est) {
  return new Promise((ok) => {
    const peut = est.autorise;
    ouvrirFenetre(`<h2>${peut ? 'Générer cette vidéo ?' : 'Impossible pour le moment'}</h2>
      <p>Ton script validé (${est.mots} mots, environ ${sec(est.sec)}) part chez HeyGen${est.simule ? ' — <b>en mode essai : rien n’est envoyé ni dépensé</b>' : ''}, avec l’avatar et la voix choisis.</p>
      <p><b>Coût : environ ${dollars(est.cout)}</b></p>
      ${peut ? `<p>Ce mois-ci : ${dollars(est.utilise)} utilisés sur ${dollars(est.plafond)}. Il restera ${dollars(Math.round((est.reste - est.cout) * 100) / 100)} après cette vidéo.</p>
        <p class="aide">C’est payant et non remboursable une fois la vidéo commencée. Rien n’est publié : la vidéo reste privée.</p>`
        : `<p>${echapper(est.raison)}</p>`}
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>${peut ? 'Annuler' : 'Fermer'}</button>${peut ? `<button type="button" class="btn principal" data-envoyer>Générer (${dollars(est.cout)})</button>` : ''}</div>`);
    const f = document.getElementById('fenetre');
    let choisi = false;
    f.querySelector('[data-envoyer]')?.addEventListener('click', () => { choisi = true; fermerFenetre(); });
    f.addEventListener('close', () => ok(choisi), { once: true });
  });
}

async function generer(contenu) {
  const pb = problemesScript(ev.scenes, ev.info?.motsMax || MOTS_MAX);
  if (!ev.valide || pb.length) { msg(contenu, 'Valide d’abord le script.'); return; }
  if (!ev.avatarId || !ev.voiceId) { msg(contenu, 'Choisis un avatar et une voix à l’étape 2.'); return; }
  const corps = { scenes: ev.scenes.filter((t) => t.trim()), format: ev.formatImage, avatarId: ev.avatarId, voiceId: ev.voiceId, titre: etat.titre };
  const bouton = contenu.querySelector('[data-v-generer]'); if (bouton) bouton.disabled = true;
  msg(contenu, 'Calcul du coût…');
  try {
    const est = await appeler({ mode: 'estimer', ...corps });
    msg(contenu, '');
    if (!(await confirmer(est)) ) { msg(contenu, est.autorise ? 'Rien n’a été envoyé.' : ''); if (bouton) bouton.disabled = false; return; }
    msg(contenu, 'Envoi…');
    const r = await appeler({ mode: 'lancer', ...corps, coutConfirme: est.cout });
    ev.videoId = r.id; ev.suivi = { statut: 'en_cours', pourcent: 15, simule: r.simule, cout: r.cout }; ev.erreurSuivi = ''; ev.info = null; ev.catalogue = null;
    etat.ecran = 'resultat'; dessiner(contenu); suivre(contenu);
  } catch (e) { msg(contenu, messageErreur(e)); if (bouton) bouton.disabled = false; }
}

// ---------- Résultat (écran 4) et suivi ----------
export function ecranResultatVideo() {
  const s = ev.suivi;
  const aide = ampouleTitre('Le résultat', '<p>La vidéo se prépare chez HeyGen (2 à 10 minutes). Tu peux fermer cette page : au retour, elle reprend où elle en est. À la fin, l’application copie la vidéo dans la Bibliothèque, en privé : tu n’as rien à ranger. « Arrêter d’attendre » ne rembourse pas : si HeyGen a commencé, le coût reste compté.</p>');
  if (!ev.videoId || !s) return `<h2>Résultat${aide}</h2><p class="aide">Rien n’est encore généré.</p><p><button type="button" class="btn" data-ecran="script">‹ Retour au script</button></p>`;
  const essai = s.simule ? ' <span class="aide">(essai simulé)</span>' : '';
  let corps;
  if (s.statut === 'prete') {
    corps = `<div class="atelier-vue-video"><p>✓ <b>La vidéo est prête</b>${essai}</p>${s.simule ? '<p class="aide">Essai : la fiche est créée sans fichier vidéo.</p>' : ''}
      <p class="aide">Copiée dans la Bibliothèque : fiche <b>privée</b> de type vidéo. Rien n’est publié. Coût : ${dollars(s.cout)}.</p>
      <p><a class="btn principal" href="#/biblio/${echapper(s.ficheId)}">Ouvrir la fiche</a></p></div>`;
  } else if (s.statut === 'echec') {
    corps = `<p class="erreur" role="alert">${echapper(s.erreur || 'La vidéo n’a pas pu être faite.')}</p><p class="aide">Rien n’est compté pour cette vidéo. Tu peux corriger le script et réessayer.</p>`;
  } else {
    corps = `<p><b>La vidéo se prépare…</b>${essai}</p>
      <div class="atelier-jauge" role="progressbar" aria-valuenow="${s.pourcent || 0}" aria-valuemin="0" aria-valuemax="100"><i style="width:${s.pourcent || 0}%"></i></div>
      <p class="aide" role="status">${s.pourcent >= 50 ? 'Préparation de la vidéo' : 'Envoyée à HeyGen'} · ${s.pourcent || 0} %${ev.erreurSuivi ? ` — ${echapper(ev.erreurSuivi)}` : ''}</p>
      <p>${ev.minuterie ? '<button type="button" class="btn" data-v-arreter>Arrêter d’attendre</button>' : '<button type="button" class="btn principal" data-v-reprendre>Reprendre l’attente</button>'}</p>
      ${ev.minuterie ? '' : '<p class="aide">Tu n’attends plus. La vidéo se retrouvera ici à ton retour, et le coût reste compté.</p>'}`;
  }
  return `<h2>Résultat${aide}</h2><div class="carte atelier-page">${corps}</div><p><button type="button" class="btn" data-ecran="script">‹ Corriger le script</button></p>`;
}

export function arreterSuivi() { clearInterval(ev.minuterie); ev.minuterie = null; }

export function suivre(contenu) {
  arreterSuivi();
  const tic = async () => {
    if (location.hash !== '#/atelier' || !ev.videoId) { arreterSuivi(); return; }
    try {
      const r = await appeler({ mode: 'suivre', id: ev.videoId });
      ev.suivi = { ...ev.suivi, ...r }; ev.erreurSuivi = r.erreur && r.statut === 'en_cours' ? r.erreur : '';
      if (r.statut === 'prete' || r.statut === 'echec') arreterSuivi();
    } catch (e) { ev.erreurSuivi = messageErreur(e); }
    if (enMarche(contenu) && etat.ecran === 'resultat' && etat.format === 'video') dessiner(contenu);
  };
  ev.minuterie = setInterval(tic, 6000);
  tic();
}

// À l'ouverture de l'Atelier : une vidéo en préparation est reprise là où elle en était.
export async function reprendreVideo(contenu) {
  if (ev.videoId || ev.minuterie) return;
  try {
    const i = await appeler({ mode: 'etat' });
    ev.info = i;
    if (!i.enCoursId) return;
    ev.videoId = i.enCoursId; ev.suivi = { statut: 'en_cours', pourcent: 15 };
    if (etat.ecran === 'texte' && !etat.texte.trim()) { etat.format = 'video'; etat.ecran = 'resultat'; if (enMarche(contenu)) dessiner(contenu); } // sinon : on ne dérange pas un travail en cours
    suivre(contenu);
  } catch { /* pas de vidéo à reprendre, ou service indisponible : l'écran Format le dira */ }
}

// ---------- Boutons de l'écran vidéo : renvoie true si le bouton est géré ici ----------
export async function actionVideo(contenu, d) {
  if ('vLire' in d) {
    const lu = scenesDepuisScript(ev.scriptBrut);
    if (!lu.length) { msg(contenu, 'Je ne trouve aucune scène dans ce texte.'); return true; }
    appliquerScript(ev.scriptBrut); dessiner(contenu); return true;
  }
  if ('vAjouter' in d) { ev.scenes.push(''); ev.valide = false; dessiner(contenu); contenu.querySelector(`[data-vscene="${ev.scenes.length - 1}"]`)?.focus(); return true; }
  if (d.vRetirer !== undefined) { ev.scenes.splice(Number(d.vRetirer), 1); ev.valide = false; dessiner(contenu); return true; }
  if ('vRecommencer' in d) { ev.scenes = []; ev.valide = false; dessiner(contenu); return true; }
  if ('vValider' in d) { if (problemesScript(ev.scenes, ev.info?.motsMax || MOTS_MAX).length) return true; ev.valide = true; majEnPlace(contenu); msg(contenu, 'Script validé. Rien n’est encore envoyé : le coût te sera demandé.'); return true; }
  if ('vGenerer' in d) { await generer(contenu); return true; }
  if ('vArreter' in d) { arreterSuivi(); dessiner(contenu); return true; }
  if ('vReprendre' in d) { suivre(contenu); dessiner(contenu); return true; }
  return false;
}

