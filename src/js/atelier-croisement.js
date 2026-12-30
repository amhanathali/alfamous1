// Atelier : les gestes du dossier qui touchent au croisement et au lexique (consignes 5.8). Sortis d'atelier-dossier.js
// (400 lignes au plus) ; les calculs sont dans atelier-croisement-outils.js (purs, testés).
import { ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { lexiqueDe } from './dossier-briques.js';
import { indexDuTexte } from './depot-croise.js';
import { motsDecisifs } from './croiser-verset-outils.js';
import { lienCroisement, signatureCroisement, PHRASE_SANS_CROISEMENT, PHRASE_RIEN_A_CROISER } from './atelier-croisement-outils.js';

// La tâche demande un croisement et le dossier n'en a pas : le dire avant la copie, sans l'imposer.
export function avertirSansCroisement(etat, manque, bouton) {
  const lien = lienCroisement(manque, etat);
  ouvrirFenetre(`<h2>Aucun verset croisé</h2><p>${(lien ? PHRASE_SANS_CROISEMENT : PHRASE_RIEN_A_CROISER)[manque]}</p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn${lien ? '' : ' principal'}" data-sans-croisement>Continuer sans</button>${lien ? `<a class="btn principal" href="${echapper(lien)}" data-croiser-mots>Croiser les mots</a>` : ''}</div>`);
  const f = document.getElementById('fenetre');
  f.querySelector('[data-croiser-mots]')?.addEventListener('click', () => fermerFenetre());
  f.querySelector('[data-sans-croisement]').addEventListener('click', () => { etat.sansCroisement = signatureCroisement(etat); fermerFenetre(); bouton.click(); });
}

// Le lexique des racines des versets du dossier (celles déjà écrites sont à part) : [{ racine, defs, erreur }].
export async function lexiquesDesVersets(refs, dejaLues) {
  const I = await indexDuTexte();
  const cles = [...new Set(refs.flatMap((ref) => motsDecisifs(I, ref).map((m) => m.racine)))].filter((r) => !dejaLues.includes(r));
  return Promise.all(cles.map((r) => lexiqueDe(r).then((defs) => ({ racine: r, defs }), (e) => ({ racine: r, defs: [], erreur: messageErreur(e) }))));
}

// Correction 5 : une nouvelle version attend. La page tourne avec l'ancien code, mais les consignes lues sont les nouvelles.
export function avertirVersion(etat, bouton) {
  ouvrirFenetre(`<h2>Une nouvelle version d’Alfamous attend</h2>
    <p>Cette page tourne encore avec l’ancienne version. Les consignes sont les nouvelles : le dossier risque de ne pas leur correspondre. Recharge la page, puis rassemble de nouveau.</p>
    <div class="fenetre-bas"><button type="button" class="btn" data-quand-meme>Rassembler quand même</button><button type="button" class="btn principal" data-recharger-version>Recharger la page</button></div>`);
  const f = document.getElementById('fenetre');
  f.querySelector('[data-recharger-version]').addEventListener('click', () => location.reload());
  f.querySelector('[data-quand-meme]').addEventListener('click', () => { etat.versionIgnoree = true; fermerFenetre(); bouton.click(); });
}
