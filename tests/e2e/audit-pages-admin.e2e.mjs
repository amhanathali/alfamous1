// Audit, passe 2 (docs/AUDIT.md) : l'admin (niveau 3) ouvre toutes les pages.
import { parcourir } from './audit/outils.mjs';

export const titre = 'Audit : pages de l\'admin';
export default (n) => parcourir(n, 'admin', 'admin@essai.local');
