// Atelier d'interprétation, lot F : « Éprouver un sens ». Après l'étude d'une racine sur quelques versets (croisement), le sens
// trouvé doit être éprouvé sur les versets RESTANTS : ceux qui n'ont pas servi à le trouver. L'IA cherche ceux qui le font tomber.
// Ici : choisir ces versets et assembler le dépôt (calculs purs dans depot-croise-outils.js). Rien n'est enregistré dans Firestore
// (le statut « éprouvé » partagé vient avec le lot G) : le résultat se lit au retour de l'IA (retour-controle-outils.js).
import * as D from './donnees.js';
import { indexerTexte, versetsDe, nettoyerRacine } from './croiser-outils.js';
import { assemblerEpreuve, genererCode, choisirPreuves, depotPourControle, garderDepot, lireDepots, trouverDepot } from './depot-croise-outils.js';

let idx = null;
const index = async () => (idx ??= indexerTexte(await D.toutLeTexte()));

// Versets déjà étudiés pour cette racine : ceux du dépôt d'étude le plus récent (gardé avec le contrôle, il survit au rechargement).
export function dejaEtudies(racine, depots) {
  const d = depots.find((x) => x.genre === 'croisement' && x.racine === racine);
  return d ? d.refs : null;
}

// ep : { racine, sens, tous } ; etat : celui de la page (etat.dossier.depot si l'étude vient d'être faite).
// Rend { vide: true, total } quand tout a déjà servi (l'épreuve sur tous reste possible : tous = true, nouvelle conversation),
// sinon { texte, depot, restants, etudies, total, sansEtude }.
export async function preparerEpreuve(etat, ep) {
  const I = await index();
  const tous = versetsDe(I, ep.racine).map((i) => I.liste[i]);
  const etudiesRefs = ep.tous ? [] : dejaEtudies(ep.racine, [etat.dossier?.depot, ...lireDepots(window.localStorage)].filter(Boolean));
  const incomplets = [];
  if (!ep.tous && etudiesRefs === null) incomplets.push(`Le dossier de l'étude de ${ep.racine} est introuvable : tous ses versets sont joints, y compris ceux qui ont servi à trouver le sens.`);
  const dedans = new Set(etudiesRefs || []);
  const versets = (ep.tous ? tous : tous.filter((v) => !dedans.has(v.ref))).map((v) => ({ ref: v.ref, ar: v.ar }));
  if (!versets.length) return { vide: true, total: tous.length };
  const code = genererCode(); const preuves = choisirPreuves(versets.length);
  const etudies = tous.length - versets.length;
  const texte = assemblerEpreuve({ date: new Date().toLocaleString('fr-CA'), racine: ep.racine, sens: ep.sens, totalRacine: tous.length, versets, etudies, tous: !!ep.tous, code, preuves, incomplets });
  const depot = depotPourControle('epreuve', { code, preuves, versets, racine: ep.racine, etudies });
  garderDepot(window.localStorage, depot);
  return { texte, depot, restants: versets.length, etudies, total: tous.length, sansEtude: etudiesRefs === null && !ep.tous };
}

// « Éprouver mon propre sens » : la racine écrite par le membre (avec ou sans voyelles) et combien de versets la contiennent.
export async function racineConnue(saisie) {
  const racine = nettoyerRacine(String(saisie || '').trim().split(/[\s,،;]+/)[0] || '');
  if (!racine) return { racine: '', total: 0 };
  return { racine, total: versetsDe(await index(), racine).length };
}
