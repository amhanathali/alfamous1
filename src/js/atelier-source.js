// Atelier d'interprétation, saisie du texte : compteur de caractères et fichier déposé (Word, PDF, texte, Markdown).
// Le texte lu arrive dans le champ « texte source », où l'on peut le modifier. Rien n'est envoyé nulle part.
import { ouvrirFenetre, fermerFenetre } from './compte.js';
import { messageErreur } from './commentaires-format.js';
import { cleBrouillon, effacerBrouillon } from './brouillon-local.js';
import { brancherDepot } from './depot-fichier.js';
import { LIMITES_ATELIER } from './atelier-outils.js';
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
