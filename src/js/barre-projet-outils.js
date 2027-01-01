// Barre du bas (barre-projet.js) : calculs purs, testés par tests/barre-projet.test.mjs (sans navigateur).
import { LIMITES } from './projets-outils.js';
import { plierNom } from './themes-index.js';
import { libelleType } from './projets-types.js';
import { titreEcran, refEcran } from './references.js';

export const SEUIL_FILTRE = 8; // au-delà, le sélecteur de projets offre un filtre
export const SEUIL_CLAVIER = 150; // px de hauteur perdus par la vue : le clavier est ouvert

export const titreProjet = (projet) => titreEcran(String(projet?.titre || '').trim() || 'Sans titre');
export const libelleProjet = (projet) => (projet ? titreProjet(projet) : 'aucun projet');
export const libelleApercu = (n) => `Aperçu · ${n}`;
// projet : son nom, déjà échappé (« » : hors projet).
export const titreApercu = (n, projet = '') => (projet ? `${n} verset${n > 1 ? 's' : ''} de « ${projet} »` : `${n} verset${n > 1 ? 's' : ''} choisi${n > 1 ? 's' : ''}`);
export const phraseVersets = (n) => `${n.toLocaleString('fr-CA')} verset${n > 1 ? 's' : ''}`;

// Le titre d'un nouveau projet : seul champ obligatoire (jamais une recherche). Rend { titre } ou { erreur }.
export function verifierTitre(saisie) {
  const t = String(saisie ?? '').replace(/\s+/g, ' ').trim();
  return t ? { titre: t.slice(0, LIMITES.titre) } : { erreur: 'Écris un titre pour ton projet.' };
}

// Le filtre du sélecteur : une partie du titre ou du type, accents et voyelles longues ignorés ; liste = [{ id, projet }].
export function filtrerProjets(liste, filtre) {
  const q = plierNom(refEcran(filtre)); // « 2.87 » se tape encore
  return q ? liste.filter((x) => plierNom(`${titreProjet(x.projet)} ${libelleType(x.projet)}`).includes(q)) : liste;
}
// Plus récent d'abord (copies de cet appareil, avant la lecture du serveur).
export const trierProjets = (liste) => [...liste].sort((a, b) => (b.projet.metaT || b.projet.cree || 0) - (a.projet.metaT || a.projet.cree || 0));

// Le clavier de l'appareil est ouvert quand la vue visible a perdu une bonne part de la fenêtre (iPhone : visualViewport rétrécit).
export const clavierOuvert = (hauteurFenetre, hauteurVue) => Number(hauteurFenetre) - Number(hauteurVue) > SEUIL_CLAVIER;

// Depuis la page d'un projet, choisir un autre projet dans la barre ouvre sa page. Ailleurs : '' (on reste où l'on est).
export function adresseApresChoix(adresse, id) {
  const vers = `#/projet/${id}`;
  return /^#\/projet\/[\w-]{3,64}$/.test(adresse) && adresse !== vers ? vers : '';
}
