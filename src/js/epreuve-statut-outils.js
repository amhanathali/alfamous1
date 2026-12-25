// Statut de l'épreuve d'une interprétation du lexique (lot G, 25 déc. 2026) : fonctions pures, tests/epreuve-statut.test.mjs.
// Champ facultatif « epreuve » de l'interprétation : { statut, total, etudies, classes, resistent, par, le, sens, nbResistent, nbNeSaisPas }.
//  - provisoire : tant que tous les versets de la racine ne sont pas étudiés et classés ;
//  - mise (mis à l'épreuve) : tous classés, mais des versets résistent ou restent indécis : jamais le mot « éprouvé » ;
//  - éprouvé : tous classés, aucun ne résiste, aucun indécis ; déclaré par le membre, et seulement pour le sens qu'il a lu.
//  - sens : le SENS ÉPROUVÉ du bloc (400 caractères au plus), montré sous l'interprétation : le statut ne couvre que lui.
//  Un texte modifié retire le statut (il ne vaut que pour le texte éprouvé).
import { lireRubriques, referencesDe, couverture } from './retour-controle-outils.js';

export const RESISTENT_MAX = 60; // comme firestore.rules (epreuveValide)
export const SENS_MAX = 400;
// Chiffres du statut à partir d'un bloc [ÉPREUVE] lu et de son dépôt (refs : versets joints ; etudies : déjà étudiés avant).
// Renvoie null quand le dépôt est inconnu. Les vrais nombres (nbResistent, nbNeSaisPas) sont gardés en plus de la liste coupée à 60.
export function chiffresEpreuve(bloc, depot) {
  if (!bloc || bloc.type !== 'ÉPREUVE' || !depot?.refs?.length) return null;
  const c = couverture(bloc.corps, 'ÉPREUVE', ['TIENT', 'RÉSISTE', 'NE SAIS PAS'], depot.refs);
  const avant = Math.max(0, Number(depot.etudies) || 0);
  const total = avant + depot.refs.length;
  const etudies = Math.min(total, avant + c.classes.length);
  const rubriques = lireRubriques(bloc.corps, 'ÉPREUVE');
  const att = new Set(depot.refs);
  const refsDe = (nom) => [...new Set(referencesDe(rubriques.find((x) => x.nom === nom)?.texte || ''))].filter((r) => att.has(r));
  const resistent = refsDe('RÉSISTE');
  const sens = String((rubriques.find((x) => x.nom === 'SENS ÉPROUVÉ') || {}).texte || '').replace(/\s+/g, ' ').trim().slice(0, SENS_MAX);
  return { total, etudies, classes: etudies, resistent: resistent.slice(0, RESISTENT_MAX), nbResistent: resistent.length, nbNeSaisPas: refsDe('NE SAIS PAS').length, sens, complet: c.complet && !c.doubles.length && !c.hors.length, racine: depot.racine || '' };
}

// Tous les versets de la racine sont étudiés et classés.
export const toutClasse = (ch) => !!ch && ch.total > 0 && ch.etudies === ch.total && ch.classes === ch.total;
// « éprouvé » seulement si, en plus, aucun verset ne résiste et aucun n'est indécis.
export const peutEtreEprouve = (ch) => toutClasse(ch) && !ch.nbResistent && !ch.nbNeSaisPas;

// Objet à écrire dans le champ « epreuve » (par = nom du membre ; le = horodatage du serveur, mis par l'appelant).
// confirme : le membre a coché « C'est bien le sens que j'ai éprouvé » ; sans cela, le statut reste « provisoire » et sans sens.
export function fabriquerEpreuve(ch, { confirme = false, par, le }) {
  const statut = confirme && peutEtreEprouve(ch) ? 'eprouve' : confirme && toutClasse(ch) ? 'mise' : 'provisoire';
  const e = { statut, total: ch.total, etudies: ch.etudies, classes: ch.classes, resistent: ch.resistent.slice(0, RESISTENT_MAX), nbResistent: ch.nbResistent ?? ch.resistent.length, nbNeSaisPas: ch.nbNeSaisPas || 0, par, le };
  if (confirme && ch.sens) e.sens = ch.sens.slice(0, SENS_MAX);
  return e;
}

const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const dateDe = (le) => { const d = le?.toDate ? le.toDate() : le ? new Date(le) : null; return d && !Number.isNaN(d.getTime()) ? `${d.getDate()} ${MOIS[d.getMonth()]}` : ''; };
const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;

// Phrase affichée sous l'interprétation. Un statut aux chiffres incomplets est dit provisoire ; « éprouvé » ne s'affiche
// que si rien ne résiste et rien n'est indécis (le nombre réel, pas la liste coupée).
export function phraseStatut(e) {
  if (!e || typeof e !== 'object') return '';
  const r = Number.isInteger(e.nbResistent) ? e.nbResistent : (e.resistent || []).length;
  const n = Number(e.nbNeSaisPas) || 0;
  const complet = e.total > 0 && e.etudies === e.total && e.classes === e.total;
  const quand = dateDe(e.le);
  if (e.statut === 'eprouve' && complet && !r && !n) return `éprouvé par ${e.par}${quand ? `, le ${quand}` : ''} · ${pluriel(e.total, 'verset', 'versets')}`;
  if ((e.statut === 'mise' || e.statut === 'eprouve') && complet) {
    const morceaux = [r ? `${r} ${r > 1 ? 'versets' : 'verset'} sur ${e.total} ${r > 1 ? 'résistent' : 'résiste'}` : '', n ? `${n} ne ${n > 1 ? 'se décident' : 'se décide'} pas` : ''].filter(Boolean).join(', ');
    return `mis à l'épreuve par ${e.par}${quand ? `, le ${quand}` : ''} · ${morceaux || pluriel(e.total, 'verset', 'versets')}`;
  }
  return `provisoire · ${complet ? pluriel(e.classes, 'verset classé', 'versets classés') : pluriel(e.etudies || 0, 'verset étudié', 'versets étudiés')} sur ${e.total || 0}${r ? ` · ${pluriel(r, 'référence résiste', 'références résistent')}` : ''}`;
}

// Un texte qui change fait retomber le statut : « éprouvé » ne survit jamais à une modification du texte.
export const apresModification = (e) => (e && e.statut !== 'provisoire' ? null : e || null);
