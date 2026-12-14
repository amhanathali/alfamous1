// Audit, passe 2 (docs/AUDIT.md) : un visiteur sans compte ouvre toutes les pages (tests/e2e/audit/outils.mjs).
import { parcourir, BROUILLON_PRIVE } from './audit/outils.mjs';

export const titre = 'Audit : pages du visiteur sans compte';
export default (n) => parcourir(n, 'visiteur', null, BROUILLON_PRIVE);
