// Audit, passe 2 (docs/AUDIT.md) : le modérateur (niveau 2) ouvre toutes les pages ; le brouillon essai-a3 est le sien.
import { parcourir } from './audit/outils.mjs';

export const titre = 'Audit : pages du modérateur';
export default (n) => parcourir(n, 'modo', 'modo@essai.local');
