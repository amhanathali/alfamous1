// Audit, passe 2 (docs/AUDIT.md) : le membre (niveau 1) ouvre toutes les pages.
import { parcourir, BROUILLON_PRIVE } from './audit/outils.mjs';

export const titre = 'Audit : pages du membre';
export default (n) => parcourir(n, 'membre', 'membre@essai.local', BROUILLON_PRIVE);
