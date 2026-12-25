// Statut de l'épreuve d'une interprétation du lexique (lot G, 25 déc. 2026) : fonctions pures, tests/epreuve-statut.test.mjs.
// Champ facultatif « epreuve » de l'interprétation : { statut: 'provisoire' | 'eprouve', total, etudies, classes, resistent, par, le }.
//  - provisoire : tant que tous les versets de la racine ne sont pas étudiés et classés ;
//  - éprouvé : déclaré par le membre, seulement si tous les versets sont classés ; il redevient provisoire dès que le texte change.
import { lireRubriques, referencesDe, couverture } from './retour-controle-outils.js';
import { refPoint } from './croiser-outils.js';

export const RESISTENT_MAX = 60; // comme firestore.rules (epreuveValide)

// Chiffres du statut à partir d'un bloc [ÉPREUVE] lu et de son dépôt (refs : versets joints ; etudies : déjà étudiés avant).
// Renvoie null quand le dépôt est inconnu ou que le bloc ne dit rien d'exploitable.
export function chiffresEpreuve(bloc, depot) {
  if (!bloc || bloc.type !== 'ÉPREUVE' || !depot?.refs?.length) return null;
  const c = couverture(bloc.corps, 'ÉPREUVE', ['TIENT', 'RÉSISTE', 'NE SAIS PAS'], depot.refs);
  const avant = Math.max(0, Number(depot.etudies) || 0);
  const total = avant + depot.refs.length;
  const etudies = Math.min(total, avant + c.classes.length);
  const rub = lireRubriques(bloc.corps, 'ÉPREUVE').find((x) => x.nom === 'RÉSISTE');
  const att = new Set(depot.refs);
  const resistent = [...new Set(referencesDe(rub?.texte || ''))].filter((r) => att.has(r)).slice(0, RESISTENT_MAX);
  return { total, etudies, classes: etudies, resistent, complet: c.complet && !c.doubles.length && !c.hors.length, racine: depot.racine || '' };
}

// Le membre peut déclarer « éprouvé » seulement si tous les versets sont classés.
export const peutEtreEprouve = (ch) => !!ch && ch.total > 0 && ch.etudies === ch.total && ch.classes === ch.total;

// Objet à écrire dans le champ « epreuve » (par = nom du membre ; le = horodatage du serveur, mis par l'appelant).
export function fabriquerEpreuve(ch, { eprouve = false, par, le }) {
  const ok = eprouve && peutEtreEprouve(ch);
  return { statut: ok ? 'eprouve' : 'provisoire', total: ch.total, etudies: ch.etudies, classes: ch.classes, resistent: ch.resistent.slice(0, RESISTENT_MAX), par, le };
}

const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const dateDe = (le) => { const d = le?.toDate ? le.toDate() : le ? new Date(le) : null; return d && !Number.isNaN(d.getTime()) ? `${d.getDate()} ${MOIS[d.getMonth()]}` : ''; };
const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;

// Phrase affichée sous l'interprétation. Un statut éprouvé qui ne tient plus (chiffres incomplets) est dit provisoire.
export function phraseStatut(e) {
  if (!e || typeof e !== 'object') return '';
  const r = (e.resistent || []).length;
  if (e.statut === 'eprouve' && e.total > 0 && e.etudies === e.total && e.classes === e.total) {
    const quand = dateDe(e.le);
    return `éprouvé par ${e.par}${quand ? `, le ${quand}` : ''} · ${pluriel(e.total, 'verset', 'versets')}${r ? `, dont ${pluriel(r, 'résiste', 'résistent')}` : ''}`;
  }
  return `provisoire · ${pluriel(e.etudies || 0, 'verset étudié', 'versets étudiés')} sur ${e.total || 0}${r ? ` · ${pluriel(r, 'référence résiste', 'références résistent')}` : ''}`;
}
export const libelleRef = refPoint;

// Un texte qui change fait retomber le statut : « éprouvé » ne survit jamais à une modification du texte.
export const apresModification = (e) => (e && e.statut === 'eprouve' ? null : e || null);
