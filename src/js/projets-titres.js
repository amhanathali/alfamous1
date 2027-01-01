// Le titre d'une recherche d'un projet tel qu'on le lit à l'écran (références en « 2:152 »). Le titre enregistré et le dossier
// pour l'IA ne changent pas (projets-outils.js, titreRecherche).
import { titreRecherche } from './projets-outils.js';
import { refEcran } from './references.js';

export const titreAffiche = (r, connues = null) => (r?.type === 'verset' || r?.type === 'liste' ? refEcran(titreRecherche(r, connues)) : titreRecherche(r, connues));
