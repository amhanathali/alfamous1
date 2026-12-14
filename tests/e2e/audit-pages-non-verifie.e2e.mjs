// Audit, passe 2 (docs/AUDIT.md) : un compte au courriel non vérifié (niveau 0) ouvre toutes les pages.
import { parcourir, BROUILLON_PRIVE } from './audit/outils.mjs';

export const titre = 'Audit : pages d\'un compte au courriel non vérifié';
export default (n) => parcourir(n, 'non-verifie', 'visiteur@essai.local', BROUILLON_PRIVE);
