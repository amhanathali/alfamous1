// Atelier de posts, étape 1 (écran « Texte ») : compteur de caractères, fichier déposé, et préparation du script
// (copie gratuite pour claude.ai, ou « Traiter automatiquement » payant sur le serveur). Sorti de atelier.js le 23 déc. 2026.
// atelier.js appelle lierSource() une fois pour donner l'état et les trois fonctions de l'écran.
import { session, ouvrirFenetre, fermerFenetre } from './compte.js';
import { messageErreur } from './commentaires-format.js';
import { cleBrouillon, effacerBrouillon } from './brouillon-local.js';
import { brancherDepot } from './depot-fichier.js';
import { LIMITES_ATELIER } from './atelier-outils.js';
import { ampouleTitre } from './aides-outils.js';
import { verifierFichier, verifierTexte, lireFichier } from './atelier-fichier.js';
import { etatService, lancerTraitement, lireInterpretations, demanderAccord } from './atelier-auto.js';
import { pagesDepuisScript, refsDuVerset, proposerFr } from './atelier-auto-outils.js';

let etat; let msg; let dessiner; let fabriquer; let libererImages; let appliquerScriptVideo;
export function lierSource(c) { ({ etat, msg, dessiner, fabriquer, libererImages, appliquerScriptVideo } = c); }

// ---------- Préparer le script : les deux voies (écran Texte, et écran Script de la vidéo) ----------
export const AIDE_VOIES = `<p><b>Gratuit</b> (ton abonnement Claude suffit) :</p>
  <ol><li>Clique « Copier la demande pour Claude » : la demande, avec ton texte, est copiée.</li>
    <li>Ouvre <a href="https://claude.ai" target="_blank" rel="noopener noreferrer">claude.ai</a> et colle la demande dans une conversation.</li>
    <li>Claude répond avec le script. Copie sa réponse en entier.</li>
    <li>Reviens ici, va à l’étape <b>3 · Script</b>, colle la réponse et clique « Lire le script ».</li></ol>
  <p>La demande tient compte du format choisi à l’étape 2 (carrousel de 7 pages, tant que tu n’as rien changé ; durée visée pour une vidéo).</p>
  <p><b>Automatique</b> (payant, à l’usage) : un clic fait tout, sans claude.ai. L’application te dit le coût avant d’envoyer ton texte. Un seul arrêt si ton texte cite un verset : tu relis et tu valides la traduction.</p>`;

export const voiesHtml = () => `
    <h3>Préparer le script${ampouleTitre('Deux façons de préparer le script', AIDE_VOIES)}</h3>
    <div class="atelier-voies">
      <div class="atelier-voie"><h4>Gratuit, avec ton abonnement Claude</h4>
        <p class="aide">Tu copies la demande, tu la colles dans claude.ai, puis tu rapportes la réponse à l’étape 3.</p>
        <button type="button" class="btn" data-copier-demande>Copier la demande pour Claude</button></div>
      <div class="atelier-voie"><h4>Automatique, payant</h4>
        <p class="aide">Un clic : l’application prépare le script (puis les pages d’un carrousel). Le coût est annoncé avant l’envoi.</p>
        <button type="button" class="btn" data-auto>Traiter automatiquement</button></div>
    </div>
    <p class="atelier-progression" data-progression role="status" hidden><span data-etape></span> <button type="button" class="btn" data-annuler-auto>Annuler</button></p>
    <p data-suite-gratuite class="aide" hidden></p>`;

// ---------- Texte source : compteur, fichier déposé ----------
export const LIM = LIMITES_ATELIER.source;
export function majCompte(contenu) {
  const z = contenu.querySelector('[data-compte-source]'); if (!z) return;
  const n = etat.texte.length;
  z.textContent = `${n.toLocaleString('fr-CA')} / ${LIM.toLocaleString('fr-CA')} caractères${n > LIM ? ' — trop long : raccourcis le texte pour continuer.' : ''}`;
  z.classList.toggle('erreur', n > LIM);
}

// Les brouillons locaux des champs sont effacés une fois le travail gardé ailleurs (brouillon enregistré ou fiche rangée).
export function oublierLocal() {
  try { ['atelier-source', 'atelier-script'].forEach((c) => effacerBrouillon(window.localStorage, cleBrouillon('#/atelier', c))); } catch { /* sans stockage local */ }
}

export function confirmerRemplacement(de = 'du fichier') {
  return new Promise((ok) => {
    ouvrirFenetre(`<h2>Remplacer ton texte ?</h2><p>Le champ contient déjà du texte : celui ${de} va le remplacer.</p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn principal" data-remplacer>Remplacer</button></div>`);
    const f = document.getElementById('fenetre');
    let choisi = false;
    f.querySelector('[data-remplacer]').addEventListener('click', () => { choisi = true; fermerFenetre(); });
    f.addEventListener('close', () => ok(choisi), { once: true });
  });
}

const signaler = (champ) => { champ.dispatchEvent(new Event('input', { bubbles: true })); };

async function traiterFichier(contenu, f, depot) {
  const rejeter = (t) => { depot.input.value = ''; depot.afficher(null); msg(contenu, t); };
  const probleme = verifierFichier(f); if (probleme) { rejeter(probleme); return; }
  msg(contenu, 'Lecture du fichier…');
  let lu;
  try { lu = await lireFichier(f, (p, t) => msg(contenu, `Lecture du PDF : page ${p} / ${t}…`)); }
  catch (e) { rejeter(`Je n’ai pas pu lire ce fichier : ${messageErreur(e)}`); return; }
  const v = verifierTexte(lu.texte, LIM); if (v.erreur) { rejeter(v.erreur); return; }
  const champ = contenu.querySelector('textarea[data-champ="texte"]');
  if (champ.value.trim() && champ.value.trim() !== v.texte && !(await confirmerRemplacement())) { rejeter('Ton texte est gardé : le fichier n’a pas été repris.'); return; }
  champ.value = v.texte; champ.dispatchEvent(new Event('editeur:base')); signaler(champ);
  const titre = contenu.querySelector('input[data-champ="titre"]');
  if (titre && !titre.value.trim() && lu.titre) { titre.value = lu.titre; signaler(titre); }
  depot.afficher(f);
  msg(contenu, `Texte repris de « ${f.name} » : ${v.texte.length.toLocaleString('fr-CA')} caractères. Tu peux le modifier.`);
}

export function brancherFichier(contenu) {
  majCompte(contenu);
  const zone = contenu.querySelector('[data-depot]'); if (!zone) return;
  const depot = brancherDepot(zone, (f) => { if (f) traiterFichier(contenu, f, depot); else { depot.afficher(null); msg(contenu, ''); } });
}

// ---------- Préparer le script : copie gratuite, ou traitement automatique (payant, serveur) ----------
export function suiteGratuite(contenu) {
  msg(contenu, 'Demande copiée.');
  const z = contenu.querySelector('[data-suite-gratuite]'); if (!z) return;
  z.hidden = false;
  z.innerHTML = 'Étape suivante : ouvre <a href="https://claude.ai" target="_blank" rel="noopener noreferrer">claude.ai</a>, colle la demande, puis rapporte la réponse de Claude à l’étape <b>3 · Script</b>.';
}

const COPIE_GRATUITE = 'Ton texte est gardé : tu peux utiliser « Copier la demande pour Claude » (gratuit).';
let enCours = null; // traitement automatique en attente : { annule }

function montrerEtape(contenu, texte) {
  const p = contenu.querySelector('[data-progression]'); if (!p) return;
  p.hidden = !texte; p.querySelector('[data-etape]').textContent = texte;
  const b = contenu.querySelector('[data-auto]'); if (b) b.disabled = !!enCours;
}

// L'interprétation de l'auteur pour chaque verset est reprise comme traduction proposée (jamais une traduction venue de l'IA).
async function proposerLesFrancais() {
  for (const p of etat.pages.filter((x) => x.t === 'verset')) {
    const refs = refsDuVerset(p);
    const r = refs.length ? proposerFr(await lireInterpretations(session.utilisateur.uid, refs)) : { fr: '' };
    if (r.fr) { p.fr = r.fr; p.depuisInterpretation = true; } else p.sansInterpretation = refs.length > 0;
  }
}

export async function auto(contenu) {
  if (enCours) return;
  if (!etat.texte.trim()) { msg(contenu, 'Écris ou dépose d’abord le texte du post.'); return; }
  msg(contenu, ''); montrerEtape(contenu, 'Vérification du service…');
  let info;
  try { info = await etatService(); } catch (e) { montrerEtape(contenu, ''); msg(contenu, `${messageErreur(e)} ${COPIE_GRATUITE}`); return; }
  montrerEtape(contenu, '');
  if (!info.actif) { msg(contenu, `Le traitement automatique est coupé pour le moment. ${COPIE_GRATUITE}`); return; }
  if (!info.ouvert) { msg(contenu, `Le traitement automatique est réservé aux admins pour l’instant. ${COPIE_GRATUITE}`); return; }
  if (!(await demanderAccord(info, etat.texte.length))) { msg(contenu, 'Rien n’a été envoyé.'); return; }
  const suivi = { annule: false }; enCours = suivi;
  montrerEtape(contenu, 'Préparation du script… (10 à 40 secondes)');
  try {
    const r = await lancerTraitement({ titre: etat.titre, texte: etat.texte, format: etat.format, nbPages: etat.nbPages, duree: etat.dureeVisee });
    if (suivi.annule) return;
    if (etat.format === 'video') { // vidéo : le script arrive en scènes à corriger ; rien n'est validé ni généré d'office
      appliquerScriptVideo(r.script);
      if (location.hash !== '#/atelier') return;
      enCours = null; etat.ecran = 'script'; dessiner(contenu);
      msg(contenu, 'Script prêt. Corrige-le, puis valide-le : aucune vidéo n’est générée sans ta validation et ta confirmation du coût.');
      return;
    }
    const { pages, problemes } = pagesDepuisScript(r.script, etat.sourates);
    etat.pages = pages; etat.scriptBrut = r.script; libererImages(); etat.rangee = null;
    await proposerLesFrancais();
    if (suivi.annule || location.hash !== '#/atelier') return;
    enCours = null; etat.ecran = 'script'; dessiner(contenu);
    const versets = pages.filter((p) => p.t === 'verset').length;
    if (problemes.length) msg(contenu, `Script reçu, à corriger avant de fabriquer : ${problemes.join(' ')}`);
    else if (versets) msg(contenu, `Script prêt. Un seul arrêt : relis la traduction de ${versets} verset${versets > 1 ? 's' : ''}, valide-${versets > 1 ? 'les' : 'la'}, puis fabrique les pages.`);
    else { msg(contenu, 'Script prêt. Fabrication des pages…'); await fabriquer(contenu); }
  } catch (e) {
    if (suivi.annule) return;
    enCours = null; montrerEtape(contenu, ''); msg(contenu, `${messageErreur(e)} ${COPIE_GRATUITE}`);
  } finally { if (enCours === suivi) enCours = null; }
}

export function annulerAuto(contenu) {
  if (!enCours) return;
  enCours.annule = true; enCours = null; montrerEtape(contenu, '');
  msg(contenu, `Annulé. ${COPIE_GRATUITE} Si le service avait déjà fini, le coût reste compté.`);
}

