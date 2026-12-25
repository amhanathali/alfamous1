// Atelier d'interprétation, saisie du texte : compteur de caractères et fichier déposé (Word, PDF, texte, Markdown).
// Le texte lu arrive dans le champ « texte source », où l'on peut le modifier. Rien n'est envoyé nulle part.
import { ouvrirFenetre, fermerFenetre } from './compte.js';
import { messageErreur } from './commentaires-format.js';
import { cleBrouillon, effacerBrouillon } from './brouillon-local.js';
import { brancherDepot } from './depot-fichier.js';
import { LIMITES_ATELIER, ajouterAuTexte, avecTitre } from './atelier-outils.js';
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

// Le champ contient déjà du texte : ajouter à la suite (on réunit plusieurs documents) ou remplacer. Rend 'ajouter', 'remplacer' ou null.
function choisirAjoutOuRemplacement(de, remplacerD = false) {
  return new Promise((ok) => {
    ouvrirFenetre(`<h2>Il y a déjà du texte</h2><p>Que fais-tu du texte ${de} ?</p>
      <p class="aide"><b>Ajouter à la suite</b> garde ton texte et place celui-ci après, avec son titre en tête. <b>Remplacer</b> efface ton texte actuel.</p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button>${remplacerD ? '<button type="button" class="btn" data-choix="ajouter">Ajouter à la suite</button><button type="button" class="btn principal" data-choix="remplacer">Remplacer</button>' : '<button type="button" class="btn danger" data-choix="remplacer">Remplacer</button><button type="button" class="btn principal" data-choix="ajouter">Ajouter à la suite</button>'}</div>`);
    const f = document.getElementById('fenetre');
    let choisi = null;
    f.querySelectorAll('[data-choix]').forEach((b) => b.addEventListener('click', () => { choisi = b.dataset.choix; fermerFenetre(); }));
    f.addEventListener('close', () => ok(choisi), { once: true });
  });
}

// Met le document choisi (fichier, article, note, page web) dans le champ « texte » ; son titre ouvre son texte.
//  - champ vide : le document y entre ;
//  - texte déjà présent : la personne choisit d'ajouter à la suite ou de remplacer.
// Rend { ok: true, mode: 'ajout' | 'remplacement' | 'nouveau' } ou { ok: false, raison: 'annule' | 'trop-long' }.
export async function reprendreDocument(contenu, texte, titre, de, { remplacerD = false } = {}) { // remplacerD : « Remplacer » est le bouton principal (une recherche remplace l'étude d'avant, elle ne s'y mélange pas)
  const champ = contenu.querySelector('textarea[data-champ="texte"]');
  if (!champ) return { ok: false, raison: 'annule' };
  const nouveau = avecTitre(texte, titre);
  const actuel = champ.value.trim();
  let mode = 'nouveau';
  if (actuel && actuel !== nouveau && actuel !== texte.trim()) {
    mode = await choisirAjoutOuRemplacement(de, remplacerD);
    if (!mode) return { ok: false, raison: 'annule' };
  }
  let valeur = nouveau.slice(0, LIMITES_ATELIER.source);
  if (mode === 'ajouter') {
    const fusion = ajouterAuTexte(actuel, texte, titre);
    if (fusion.trop) return { ok: false, raison: 'trop-long' };
    valeur = fusion.texte;
  }
  champ.value = valeur; champ.dispatchEvent(new Event('editeur:base')); signaler(champ);
  return { ok: true, mode: mode === 'ajouter' ? 'ajout' : mode === 'remplacer' ? 'remplacement' : 'nouveau' };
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
