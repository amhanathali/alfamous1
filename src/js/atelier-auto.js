// Atelier de posts, « Traiter automatiquement » : appels au serveur et fenêtre d'accord (admin seulement pour l'instant).
// Le serveur (fonction traiterTexte) garde la clé, le compteur et le plafond du mois ; ici, rien de secret.
import { firebase, lireDoc } from './firebase.js';
import { ouvrirFenetre, fermerFenetre } from './compte.js';
import { coutEstime, dollars } from './atelier-auto-outils.js';

const appeler = async (donnees) => {
  const { fonctions, Fn } = await firebase();
  return (await Fn.httpsCallable(fonctions, 'traiterTexte', { timeout: 125000 })(donnees)).data;
};

// { actif, ouvert, utilise, plafond, restants, modele, prixEntree, prixSortie } : pour dire le coût avant d'envoyer quoi que ce soit.
export const etatService = () => appeler({ mode: 'etat' });

// { script, usage, cout, modele } ; lève une erreur au message lisible (plafond atteint, service occupé…).
export const lancerTraitement = ({ titre, texte, format, nbPages, duree }) => appeler({ mode: 'traiter', titre, texte, format, nbPages, duree });

// Interprétation de l'auteur pour chaque verset (interpretations/{s}-{v}_{uid}) : ['texte', '', …]. Absente ou masquée → ''.
export async function lireInterpretations(uid, refs) {
  const { db, F } = await firebase();
  return Promise.all(refs.map(async ({ s, v }) => {
    try { const d = await lireDoc(F.doc(db, `interpretations/${s}-${v}_${uid}`)); return d.exists() && !d.data().masque ? String(d.data().texte || '') : ''; } catch { return ''; }
  }));
}

// Fenêtre d'accord : dit ce qui part, ce que ça coûte, ce qui n'est pas fait. true si l'auteur accepte.
export function demanderAccord(info, nCaracteres) {
  const cout = coutEstime(nCaracteres, info.prixEntree, info.prixSortie);
  return new Promise((ok) => {
    ouvrirFenetre(`<h2>Traiter automatiquement ?</h2>
      <p>Ton texte (${nCaracteres.toLocaleString('fr-CA')} caractères) est envoyé à l’IA de Claude (Anthropic) pour préparer le script du post.</p>
      <p><b>C’est payant : environ ${dollars(cout)}</b> pour ce texte. Ce mois-ci : ${dollars(info.utilise)} utilisés sur ${dollars(info.plafond)}.</p>
      <p class="aide">Rien n’est publié. Les versets gardent l’arabe des données du site, et leur traduction reste la tienne, à valider. Pour ne rien payer : « Copier la demande pour Claude ».</p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn principal" data-envoyer>Traiter automatiquement</button></div>`);
    const f = document.getElementById('fenetre');
    let choisi = false;
    f.querySelector('[data-envoyer]').addEventListener('click', () => { choisi = true; fermerFenetre(); });
    f.addEventListener('close', () => ok(choisi), { once: true });
  });
}
