// Atelier d'interprétation, saisie du texte : compteur de caractères et fichier déposé (Word, PDF, texte, Markdown).
// Le texte lu arrive dans le champ « texte source », où l'on peut le modifier. Rien n'est envoyé nulle part.
import { ouvrirFenetre, fermerFenetre } from './compte.js';
import { messageErreur } from './commentaires-format.js';
import { cleBrouillon, effacerBrouillon } from './brouillon-local.js';
import { brancherDepot } from './depot-fichier.js';
import { LIMITES_ATELIER, ajouterAuTexte } from './atelier-outils.js';
import { verifierFichier, verifierTexte, lireFichier } from './atelier-fichier.js';

const msg = (contenu, t) => { const m = contenu.querySelector('[data-msg]'); if (m) m.textContent = t; };

// ---------- Texte source : compteur, fichier déposé ----------
export const LIM = LIMITES_ATELIER.source;
export function majCompte(contenu) {
  const z = contenu.querySelector('[data-compte-source]'); if (!z) return;
  const n = (contenu.querySelector('textarea[data-champ="texte"]')?.value || '').length;
  z.textContent = `${n.toLocaleString('fr-CA')} / ${LIM.toLocaleString('fr-CA')} caractères${n > LIM ? ' — trop long : raccourcis le texte pour continuer.' : ''}`;
  z.classList.toggle('erreur', n > LIM);
}

// Les brouillons locaux des champs sont effacés une fois le travail gardé ailleurs (brouillon enregistré ou fiche rangée).
export function oublierLocal() {
  try { ['atelier-source', 'atelier-script'].forEach((c) => effacerBrouillon(window.localStorage, cleBrouillon('#/atelier', c))); } catch { /* sans stockage local */ }
}

// Le titre suit le document choisi, et le texte aussi : la fenêtre prévient de ce qui sera écrasé (le titre, le texte, ou les deux).
export function confirmerRemplacement(de = 'du fichier', { titre = true, texte = true } = {}) {
  const quoi = titre && texte ? 'Le titre et le texte' : texte ? 'Le texte' : 'Le titre';
  return new Promise((ok) => {
    ouvrirFenetre(`<h2>Remplacer ton ${titre && texte ? 'titre et ton texte' : texte ? 'texte' : 'titre'} ?</h2><p>${quoi} ${de} ${titre && texte ? 'vont' : 'va'} remplacer ce que tu as déjà écrit : ton ${titre && texte ? 'titre et ton texte actuels seront perdus' : texte ? 'texte actuel sera perdu' : 'titre actuel sera perdu'}.</p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn principal" data-remplacer>Remplacer</button></div>`);
    const f = document.getElementById('fenetre');
    let choisi = false;
    f.querySelector('[data-remplacer]').addEventListener('click', () => { choisi = true; fermerFenetre(); });
    f.addEventListener('close', () => ok(choisi), { once: true });
  });
}

// Le champ contient déjà du texte : ajouter à la suite (on réunit plusieurs documents) ou remplacer. Rend 'ajouter', 'remplacer' ou null.
function choisirAjoutOuRemplacement(de) {
  return new Promise((ok) => {
    ouvrirFenetre(`<h2>Il y a déjà du texte</h2><p>Que fais-tu du texte ${de} ?</p>
      <p class="aide"><b>Ajouter à la suite</b> garde ton texte et place celui-ci après, avec son titre en tête. <b>Remplacer</b> efface ton texte actuel et le titre prend celui du document.</p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn danger" data-choix="remplacer">Remplacer</button><button type="button" class="btn principal" data-choix="ajouter">Ajouter à la suite</button></div>`);
    const f = document.getElementById('fenetre');
    let choisi = null;
    f.querySelectorAll('[data-choix]').forEach((b) => b.addEventListener('click', () => { choisi = b.dataset.choix; fermerFenetre(); }));
    f.addEventListener('close', () => ok(choisi), { once: true });
  });
}

// Met le document choisi (fichier, article, note, page web) dans les champs.
//  - champ vide : le texte et le titre du document y entrent ;
//  - texte déjà présent : la personne choisit d'ajouter à la suite (le titre du document ouvre son texte, le titre du champ ne
//    bouge que s'il est vide) ou de remplacer (le titre suit alors le document, avec confirmation s'il y en avait un autre) ;
//  - texte absent mais autre titre déjà écrit : confirmation avant d'écraser le titre.
// Rend { ok: true, mode: 'ajout' | 'remplacement' | 'nouveau' } ou { ok: false, raison: 'annule' | 'trop-long' }.
export async function reprendreDocument(contenu, texte, titre, de) {
  const champ = contenu.querySelector('textarea[data-champ="texte"]');
  const champTitre = contenu.querySelector('input[data-champ="titre"]');
  if (!champ) return { ok: false, raison: 'annule' };
  const nouveauTitre = (titre || '').slice(0, LIMITES_ATELIER.titre);
  const actuel = champ.value.trim();
  let mode = 'nouveau';
  if (actuel && actuel !== texte.trim()) {
    mode = await choisirAjoutOuRemplacement(de);
    if (!mode) return { ok: false, raison: 'annule' };
  }
  if (mode === 'ajouter') {
    const fusion = ajouterAuTexte(actuel, texte, nouveauTitre);
    if (fusion.trop) return { ok: false, raison: 'trop-long' };
    champ.value = fusion.texte; champ.dispatchEvent(new Event('editeur:base')); signaler(champ);
    if (champTitre && !champTitre.value.trim() && nouveauTitre) { champTitre.value = nouveauTitre; signaler(champTitre); }
    return { ok: true, mode: 'ajout' };
  }
  const titreChange = !!nouveauTitre && !!champTitre?.value.trim() && champTitre.value.trim() !== nouveauTitre;
  if (mode === 'nouveau' && titreChange && !(await confirmerRemplacement(de, { titre: true, texte: false }))) return { ok: false, raison: 'annule' };
  champ.value = texte.slice(0, LIMITES_ATELIER.source); champ.dispatchEvent(new Event('editeur:base')); signaler(champ);
  if (champTitre && nouveauTitre) { champTitre.value = nouveauTitre; signaler(champTitre); }
  return { ok: true, mode: mode === 'remplacer' ? 'remplacement' : 'nouveau' };
}

// Phrase de compte rendu après la reprise (ou la raison du refus).
export function phraseReprise(r, n) {
  if (!r.ok) return r.raison === 'trop-long' ? `Ajouter ce texte dépasserait ${LIM.toLocaleString('fr-CA')} caractères : ton texte est gardé, rien n’a été ajouté. Raccourcis-le ou remplace.` : 'Ton texte et ton titre sont gardés : rien n’a été repris.';
  const k = Math.min(n, LIM).toLocaleString('fr-CA');
  return r.mode === 'ajout' ? `Ajouté à la suite : ${k} caractères, avec le titre du document en tête.` : `${k} caractères repris. Tu peux les modifier.`;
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
  const r = await reprendreDocument(contenu, v.texte, lu.titre, 'du fichier');
  if (!r.ok) { rejeter(phraseReprise(r, v.texte.length)); return; }
  depot.afficher(f);
  msg(contenu, r.mode === 'ajout' ? `« ${f.name} » ajouté à la suite : ${v.texte.length.toLocaleString('fr-CA')} caractères, avec son titre en tête.` : `Texte repris de « ${f.name} » : ${v.texte.length.toLocaleString('fr-CA')} caractères. Tu peux le modifier.`);
}

export function brancherFichier(contenu) {
  majCompte(contenu);
  const zone = contenu.querySelector('[data-depot]'); if (!zone) return;
  const depot = brancherDepot(zone, (f) => { if (f) traiterFichier(contenu, f, depot); else { depot.afficher(null); msg(contenu, ''); } });
}
