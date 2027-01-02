// Atelier d'interprétation, dépôt version 4 : ce qu'Alfamous contrôle au retour de l'IA, sans se fier à ce qu'elle déclare
// (consignes version 4, points 9 à 12). Fonctions pures : tests/retour-controle.test.mjs.
//   - la fiche [CONTRÔLE] : le code de fin et les preuves de lecture sont comparés à ceux du dépôt ;
//   - les rubriques d'un bloc : présentes, au bon nom, dans l'ordre ;
//   - la couverture : les versets classés (FAMILLES, NON CLASSÉS) ou éprouvés (TIENT, RÉSISTE, NE SAIS PAS) sont comptés ici ;
//   - « STATUT : établi » écrit par une IA devient « à valider ».
import { normaliserRef, refPoint } from './croiser-outils.js';
import { refEcran } from './references.js';
import { lireCodeTemoin, codePlausible } from './temoin-outils.js';

const sansAccent = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
const nettoyer = (l) => String(l).replace(/^[\s>]*[-*•]?\s*/, '').replace(/^[*_`]+|[*_`]+$/g, '').trim();

// Rubriques attendues, dans l'ordre. `anciennes` : textes de la version 4, encore acceptés.
export const RUBRIQUES = {
  LEXIQUE: ['SENS', 'BASE', 'CROISEMENTS', 'FAMILLES', 'RÉSISTE', 'NON CLASSÉS', 'ÉCARTS', 'DONNÉES MANQUANTES', 'STATUT'],
  ÉPREUVE: ['SENS ÉPROUVÉ', 'TIENT', 'RÉSISTE', 'NE SAIS PAS', 'LES PLUS FAIBLES', 'AVIS', 'SENS PRÉCISÉ'],
  VERSET: ['LECTURE', 'INTERPRÉTATION', 'MOTS DÉCISIFS', 'APPUIS', 'CONTEXTE', 'AUTRE LECTURE', 'DONNÉES MANQUANTES', 'STATUT'],
  CONTRÔLE: ['CODE DE FIN', 'PREUVES DE LECTURE', 'À ÉTUDIER', 'HORS TÂCHE', 'VERSETS', 'LEXIQUE', 'INTERPRÉTATIONS', 'ARTICLES', 'ACCÈS WEB', 'PAGES OUVERTES SUR LE WEB', 'MANQUE', 'DÉCISION'],
};
// Un bloc de la version 4 (APPUIS à la place de BASE et CROISEMENTS) reste lu. Un bloc VERSET d'avant la 5.5 (sans INTERPRÉTATION) ou
// d'avant la 5.4 (sans CONTEXTE) reste lu aussi ; l'absence d'INTERPRÉTATION est signalée à part (interpretationManquante), sans bloquer.
const FACULTATIVES = { LEXIQUE: ['BASE', 'CROISEMENTS', 'APPUIS'], VERSET: ['INTERPRÉTATION', 'CONTEXTE'] };

// Texte de chaque rubrique : « NOM : suite » ; la rubrique court jusqu'à la suivante reconnue.
export function lireRubriques(corps, type) {
  const noms = [...(RUBRIQUES[type] || []), ...(type === 'LEXIQUE' ? ['APPUIS'] : [])];
  const cles = new Map(noms.map((n) => [sansAccent(n), n]));
  const trouvees = []; let courante = null;
  for (const brute of String(corps ?? '').replace(/\r\n?/g, '\n').split('\n')) {
    const m = /^([^:：]{2,30})\s*[:：]\s*(.*)$/.exec(nettoyer(brute));
    const nom = m && cles.get(sansAccent(m[1]));
    if (nom) { courante = { nom, lignes: m[2] ? [m[2]] : [] }; trouvees.push(courante); } else if (courante) courante.lignes.push(brute.trim());
  }
  return trouvees.map((r) => ({ nom: r.nom, texte: r.lignes.join('\n').trim() }));
}

// Rubriques manquantes ou dans le désordre, et la phrase à renvoyer à l'IA.
export function verifierRubriques(corps, type) {
  const attendues = (RUBRIQUES[type] || []).filter((n) => !(FACULTATIVES[type] || []).includes(n));
  const lues = lireRubriques(corps, type).map((r) => r.nom);
  const manquantes = attendues.filter((n) => !lues.includes(n));
  const ordre = lues.filter((n) => attendues.includes(n));
  const attenduOrdre = attendues.filter((n) => ordre.includes(n));
  const desordre = !manquantes.length && ordre.join('|') !== attenduOrdre.join('|');
  const problemes = [];
  if (manquantes.length) problemes.push(`Il manque ${manquantes.length > 1 ? 'les rubriques' : 'la rubrique'} ${manquantes.join(', ')}. Redonne le bloc entier.`);
  if (desordre) problemes.push('Les rubriques ne sont pas dans l\'ordre demandé. Redonne le bloc entier, dans l\'ordre.');
  return { ok: !problemes.length, manquantes, desordre, problemes };
}

// ---------- Références ----------
// « 2.178 », « 2:178 », « 2.178-180 » : toutes les références citées, au format interne « 2:178 ».
export function referencesDe(texte) {
  const sortie = [];
  for (const m of String(texte ?? '').matchAll(/(?<![\d.:])(\d{1,3})\s*[.:]\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?(?!\d|[.:]\d)/g)) {
    const a = Number(m[2]); const b = m[3] ? Number(m[3]) : a;
    if (b >= a && b - a <= 300) for (let v = a; v <= b; v++) { const r = normaliserRef(`${m[1]}.${v}`); if (r) sortie.push(r); }
  }
  return sortie;
}

// Ligne « ACCÈS WEB » (5.8) : comparée au code de la page témoin ; facultative (une ancienne fiche reste lue). Rien ne bloque.
//   temoin : le code lu aujourd'hui sur /acces-ia.txt, '' s'il n'a pas pu être lu.
export const PHRASE_PAGES_FERMEES = 'Ton IA n\'a pas pu ouvrir les pages. Le dossier suffit souvent ; sinon, colle-lui le texte qu\'elle demande.';
export function verifierAcces(corps, temoin = '') {
  const r = Object.fromEntries(lireRubriques(corps, 'CONTRÔLE').map((x) => [x.nom, x.texte]));
  const brut = String(r['ACCÈS WEB'] ?? '').trim();
  if (!brut) return [];
  const debut = sansAccent(brut).replace(/[’‘]/g, "'").replace(/^[^A-Z]+/, '');
  const etat = debut.startsWith('PROUVE') ? 'prouve' : debut.startsWith("PAS D'OUTIL") ? 'sans-outil' : debut.startsWith('ECHEC') ? 'echec' : debut.startsWith('ILLISIBLE') ? 'illisible' : '';
  const notes = []; let prouve = false;
  if (etat === 'prouve') {
    const code = lireCodeTemoin(brut);
    if (!code) notes.push({ niveau: 'avert', texte: 'Ton IA écrit « PROUVÉ » sans donner le code de la page témoin : rien ne montre qu\'elle a ouvert une page.' });
    else if (code === temoin) { prouve = true; notes.push({ niveau: 'ok', texte: 'Accès au web prouvé : le code de la page témoin est juste.' }); }
    else if (codePlausible(code)) { prouve = true; notes.push({ niveau: 'ok', texte: temoin ? 'Code d\'une publication précédente : ton IA a lu une ancienne copie de la page témoin.' : 'Code de page témoin reconnu (la page n\'a pas pu être relue pour le comparer).' }); }
    else notes.push({ niveau: 'avert', texte: `Le code donné (${code}) n'est pas un code d'Alfamous : ton IA l'a inventé. Ne te fie pas à ce qu'elle dit avoir lu en ligne.` });
  } else if (etat) notes.push({ niveau: 'avert', texte: PHRASE_PAGES_FERMEES });
  const pages = String(r['PAGES OUVERTES SUR LE WEB'] ?? '').trim();
  if (!prouve && pages && !/^[«"*\s]*(aucune?|rien|néant|—|-)/i.test(pages)) notes.push({ niveau: 'avert', texte: 'Ton IA dit avoir ouvert des pages, mais l\'accès au web n\'est pas prouvé : vérifie ce qu\'elle en tire.' });
  return notes;
}

// Fiche [CONTRÔLE] comparée au dépôt : { code, preuves:[{n, ref, dernierMot}], nbVersets }. « Écart » = le texte n'est pas arrivé en entier.
export function verifierControle(corps, depot) {
  const r = Object.fromEntries(lireRubriques(corps, 'CONTRÔLE').map((x) => [x.nom, x.texte]));
  const problemes = [];
  const code = (/(?<![A-Z-])[A-Z]{3}-\d{4}/.exec(String(r['CODE DE FIN'] || '').toUpperCase()) || [])[0] || '';
  if (!code) problemes.push('Ton IA n\'a pas trouvé le code de fin : elle n\'a pas reçu tout le dossier. Colle-le de nouveau, ou donne-le en parties.');
  else if (code !== depot.code) problemes.push(`Le code de fin de ton IA (${code}) n'est pas celui du dossier (${depot.code}) : elle n'a pas reçu tout le dossier.`);
  const lues = String(r['PREUVES DE LECTURE'] || '');
  for (const p of depot.preuves || []) {
    const ligne = lues.split('\n').find((l) => l.includes(refPoint(p.ref)) || l.includes(refEcran(p.ref))) || (lues.includes(refPoint(p.ref)) || lues.includes(refEcran(p.ref)) ? lues : '');
    const norm = (t) => String(t).replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '');
    if (!ligne) problemes.push(`Preuve fausse ou absente pour le verset n° ${p.n} : attendu ${refEcran(p.ref)}.`);
    else if (!norm(ligne).includes(norm(p.dernierMot))) problemes.push(`Preuve fausse pour ${refEcran(p.ref)} (n° ${p.n}) : le dernier mot attendu est « ${p.dernierMot} ».`);
  }
  const m = /(\d[\d\s\u202f\u00a0]*)\s*(?:sur|\/)\s*(\d[\d\s\u202f\u00a0]*)/.exec(String(r.VERSETS || ''));
  if (m) {
    const lus = Number(m[1].replace(/\D/g, '')); const total = Number(m[2].replace(/\D/g, ''));
    if (depot.nbVersets && (lus !== depot.nbVersets || total !== depot.nbVersets)) problemes.push(`Ton IA annonce ${lus} versets sur ${total}, le dossier en contient ${depot.nbVersets}.`);
  }
  return { ok: !problemes.length, problemes, decision: sansAccent(r['DÉCISION'] || '').includes('INCOMPLET') ? 'INCOMPLET' : /COMPLET/i.test(String(r['DÉCISION'] || '')) ? 'COMPLET' : '' };
}

// Couverture d'un bloc : `attendus` = références du dépôt (« 2:208 »), `groupes` = rubriques où chaque verset doit être classé.
// Un verset cité hors du dépôt, ou sans la racine, est signalé ; « 53 versets classés sur 127 » est compté ici.
export function couverture(corps, type, groupes, attendus, { contientRacine = null } = {}) {
  const rub = lireRubriques(corps, type).filter((x) => groupes.includes(x.nom));
  const vus = new Map();
  // Une famille = une ligne « - nom : références » de FAMILLES : un verset dans deux familles, ou dans une famille et dans NON CLASSÉS, est classé deux fois.
  const morceaux = (x) => (x.nom === 'FAMILLES' ? x.texte.split('\n').reduce((a, l) => { if (/^\s*[-*•]/.test(l) || !a.length) a.push(l); else a[a.length - 1] += `\n${l}`; return a; }, []).map((s, i) => [`FAMILLES ${i + 1}`, s]) : [[x.nom, x.texte]]);
  for (const x of rub) for (const [nom, texte] of morceaux(x)) for (const ref of new Set(referencesDe(texte))) vus.set(ref, [...(vus.get(ref) || []), nom]);
  const att = new Set(attendus);
  const classes = [...att].filter((r) => vus.has(r));
  const manquants = [...att].filter((r) => !vus.has(r));
  const hors = [...vus.keys()].filter((r) => !att.has(r));
  const doubles = [...vus].filter(([, g]) => g.length > 1).map(([r]) => r);
  const sansRacine = contientRacine ? classes.filter((r) => !contientRacine(r)) : [];
  const phrase = `${classes.length} versets classés sur ${att.size}`;
  return { classes, manquants, hors, doubles, sansRacine, phrase, complet: !manquants.length };
}

// Bloc VERSET : chaque ligne de MOTS DÉCISIFS (« - سلم (slm) : … ; références ») doit citer les versets joints qui contiennent la racine
// (cas réel du 26 déc. : سلم est dans 8 des 12 versets joints, l'IA en citait 7). Rend [{ mot, manquants }] ; avertit, ne bloque pas.
//   joints : références du dossier (« 68:35 ») ; versetsDeRacine(racine) : références (« 2:178 ») des versets qui contiennent la racine, ou null si inconnue ;
//   frequent : un mot dans plus de ce nombre de versets n'est pas vérifié (la consigne demande d'étudier surtout sa construction).
export const MOT_FREQUENT = 200;
export const LISTE_COMPLETE = 6; // jusqu'à 6 versets joints qui contiennent le mot : tous sont cités ; au-delà : le nombre total et 3 références au moins
export const MIN_PARLANTES = 3;
// LECTURE d'un bloc VERSET (5.6) : en français, sans arabe ni translittération (muslimīn, mujrimūn). Rend les mots fautifs.
const TRANSLIT = /[\u0101\u012B\u016B\u1E25\u1E63\u1E0D\u1E6D\u1E93\u02BF\u02BE]/;
export function lectureAvecArabe(corps) {
  const t = (lireRubriques(corps, 'VERSET').find((x) => x.nom === 'LECTURE') || {}).texte || '';
  const mots = t.normalize('NFC').split(/[\s,;:.!?«»()"]+/).filter((m) => /[\u0600-\u06FF]/.test(m) || TRANSLIT.test(m));
  return [...new Set(mots)];
}
const SIGNES = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
export function couvertureMotsDecisifs(corps, joints, versetsDeRacine, frequent = MOT_FREQUENT) {
  const texte = (lireRubriques(corps, 'VERSET').find((x) => x.nom === 'MOTS DÉCISIFS') || {}).texte || '';
  const lignes = texte.split('\n').reduce((a, l) => { if (/^\s*[-*•]/.test(l) || !a.length) a.push(l); else a[a.length - 1] += ` ${l}`; return a; }, []);
  const dedans = new Set(joints || []); const sortie = [];
  for (const ligne of lignes) {
    const mot = (/[\u0621-\u064A]+/.exec(ligne.replace(SIGNES, '')) || [])[0];
    if (!mot) continue;
    const versets = versetsDeRacine?.(mot); if (!versets || versets.length > frequent) continue;
    const cites = new Set(referencesDe(ligne));
    const contenus = versets.filter((r) => dedans.has(r));
    const manquants = contenus.filter((r) => !cites.has(r));
    if (!manquants.length) continue;
    // Consigne 5.7 : au-delà de LISTE_COMPLETE versets, la ligne donne le nombre total et les références les plus parlantes (pas la liste entière).
    const total = contenus.length;
    if (total > LISTE_COMPLETE) {
      const sansRefs = ligne.replace(/\d{1,3}\s*[.:]\s*\d{1,3}(?:\s*[-–]\s*\d{1,3})?/g, ' ');
      const nombreDit = new RegExp(`(?<![\\d])${total}(?![\\d])`).test(sansRefs);
      if (nombreDit && contenus.filter((r) => cites.has(r)).length >= MIN_PARLANTES) continue;
      sortie.push({ mot, manquants, total, nombreDit });
    } else sortie.push({ mot, manquants, total });
  }
  return sortie;
}

// Chaque mot croisé doit citer tous les versets communs annoncés par le dépôt (communs : { mot: [« 2:208 », …] }).
// Rend [{ mot, manquants, trouve }] pour les mots dont la ligne manque ou est incomplète.
export function couvertureCroisements(corps, communs) {
  const texte = (lireRubriques(corps, 'LEXIQUE').find((x) => x.nom === 'CROISEMENTS') || {}).texte || '';
  const lignes = texte.split('\n').reduce((a, l) => { if (/^\s*[-*•]/.test(l) || !a.length) a.push(l); else a[a.length - 1] += ` ${l}`; return a; }, []);
  const norm = (s) => String(s).replace(/[\u064B-\u065F\u0670\u0640]/g, '');
  const sortie = [];
  for (const [mot, refs] of Object.entries(communs || {})) {
    if (!refs.length) continue;
    const ligne = lignes.find((l) => norm(l.replace(/^\s*[-*•]\s*/, '')).startsWith(norm(mot)));
    const cites = new Set(ligne ? referencesDe(ligne) : []);
    const manquants = refs.filter((r) => !cites.has(r));
    if (manquants.length) sortie.push({ mot, manquants, trouve: !!ligne });
  }
  return sortie;
}

// Résumé d'un bloc [ÉPREUVE] : combien de versets dans chaque rubrique, l'avis et le sens précisé.
// `attendus` (références du dossier) : seuls ces versets sont comptés, un verset inventé ne « tient » jamais.
export function resumeEpreuve(corps, attendus = null) {
  const r = Object.fromEntries(lireRubriques(corps, 'ÉPREUVE').map((x) => [x.nom, x.texte]));
  const dedans = attendus ? new Set(attendus) : null;
  const n = (nom) => new Set(referencesDe(r[nom] || '').filter((x) => !dedans || dedans.has(x))).size;
  const avis = sansAccent(r.AVIS || '');
  const precis = String(r['SENS PRÉCISÉ'] || '').trim();
  return { tient: n('TIENT'), resiste: n('RÉSISTE'), nesaispas: n('NE SAIS PAS'), avis: avis.startsWith('GARDER') ? 'garder' : avis.startsWith('PRECISER') ? 'préciser' : avis.startsWith('ABANDONNER') ? 'abandonner' : '', sensPrecise: /^(rien|aucun|—|-)?\.?$/i.test(precis) ? '' : precis, sens: String(r['SENS ÉPROUVÉ'] || '').trim() };
}

// Texte à renvoyer à l'IA quand des versets manquent.
// Texte à renvoyer à l'IA : les absents, mais aussi les versets inventés ou hors dossier (à retirer) et les versets classés deux fois.
const listeRefs = (l) => { const s = l.slice(0, 40).map(refEcran).join(', '); return l.length > 40 ? `${s}, … (${l.length - 40} de plus)` : s; };
export function demandeRenvoi(manquants, type, { hors = [], doubles = [] } = {}) {
  const ou = type === 'ÉPREUVE' ? 'TIENT, RÉSISTE ou NE SAIS PAS' : 'FAMILLES ou NON CLASSÉS';
  const p = [];
  if (manquants.length) p.push(`Il manque ${manquants.length} verset${manquants.length > 1 ? 's' : ''} dans ${ou} : ${listeRefs(manquants)}.`);
  if (hors.length) p.push(`Retire ${listeRefs(hors)} : ${hors.length > 1 ? 'ces versets ne sont' : 'ce verset n\'est'} pas dans le dossier (inventé${hors.length > 1 ? 's' : ''} ou hors sujet).`);
  if (doubles.length) p.push(`Classe une seule fois ${listeRefs(doubles)} : ${doubles.length > 1 ? 'ces versets sont' : 'ce verset est'} dans plus d'un endroit.`);
  p.push(manquants.length && !hors.length && !doubles.length ? 'Redonne le bloc entier, avec chacun de ces versets classé une seule fois.' : 'Redonne le bloc entier, corrigé.');
  return p.join(' ');
}

// « STATUT : établi » écrit par une IA : seul le membre peut le décider ; Alfamous le lit « à valider ».
export function statutLu(corps) {
  const r = lireRubriques(corps, 'LEXIQUE').find((x) => x.nom === 'STATUT');
  const t = sansAccent(r?.texte || '');
  if (!t) return { statut: '', corrige: false };
  if (t.startsWith('ETABLI')) return { statut: 'à valider', corrige: true };
  return { statut: t.startsWith('PROVISOIRE') ? 'provisoire' : 'à valider', corrige: false };
}

// Tout ce qu'Alfamous compare pour un bloc lu, quand le dépôt est connu : [{ niveau: 'ok' | 'avert', texte, renvoi? }].
// Un avertissement ne bloque pas la publication (le membre décide) ; seul un verset faux ou un arabe faux bloque, comme avant (controler).
// depot : { code, preuves:[{n, ref, dernierMot}], nbVersets, refs:[« 2:208 »], racine, contientRacine?(ref) }.
export function controlesDepot(bloc, depot, { temoin = '' } = {}) {
  const acces = bloc.type === 'CONTRÔLE' ? verifierAcces(bloc.corps, temoin) : [];
  if (!depot) {
    return ['CONTRÔLE', 'LEXIQUE', 'ÉPREUVE'].includes(bloc.type) ? [{ niveau: 'avert', texte: 'Dossier d\'origine introuvable : code et versets non comparés.' }, ...acces] : [];
  }
  const notes = [];
  if (bloc.type === 'CONTRÔLE') {
    const c = verifierControle(bloc.corps, depot);
    if (c.ok) notes.push({ niveau: 'ok', texte: 'Le code de fin et les preuves de lecture sont justes : ton IA a reçu tout le dossier.' });
    for (const p of c.problemes) notes.push({ niveau: 'avert', texte: p });
    if (c.decision === 'INCOMPLET') notes.push({ niveau: 'avert', texte: 'Ton IA dit que le dossier est incomplet : lis ce qui lui manque dans sa fiche, avant de continuer.' });
    return [...notes, ...acces];
  }
  if (!RUBRIQUES[bloc.type]) return notes;
  const r = verifierRubriques(bloc.corps, bloc.type);
  for (const p of r.problemes) notes.push({ niveau: 'avert', texte: p, renvoi: p });
  if (bloc.type === 'LEXIQUE' && depot.refs?.length) {
    const c = couverture(bloc.corps, 'LEXIQUE', ['FAMILLES', 'NON CLASSÉS'], depot.refs, { contientRacine: depot.contientRacine });
    notes.push({ niveau: c.complet ? 'ok' : 'avert', texte: `${c.phrase} (familles et non classés).` });
    const renvoi = demandeRenvoi(c.manquants, 'LEXIQUE', c); let donne = false; const une = () => (donne ? undefined : ((donne = true), renvoi));
    if (c.manquants.length) notes.push({ niveau: 'avert', texte: `Absents : ${c.manquants.slice(0, 30).map(refEcran).join(', ')}${c.manquants.length > 30 ? ', …' : ''}.`, renvoi: une() });
    if (c.hors.length) notes.push({ niveau: 'avert', texte: `Versets cités qui ne sont pas dans le dépôt : ${c.hors.slice(0, 15).map(refEcran).join(', ')}.`, renvoi: une() });
    if (c.doubles.length) notes.push({ niveau: 'avert', texte: `Classés plus d'une fois (deux familles, ou une famille et NON CLASSÉS) : ${c.doubles.slice(0, 15).map(refEcran).join(', ')}.`, renvoi: une() });
    for (const x of couvertureCroisements(bloc.corps, depot.communs)) notes.push({ niveau: 'avert', texte: x.trouve ? `CROISEMENTS : pour ${x.mot}, il manque ${x.manquants.slice(0, 15).map(refEcran).join(', ')}.` : `CROISEMENTS : le mot ${x.mot} n'est pas traité (versets communs : ${x.manquants.slice(0, 15).map(refEcran).join(', ')}).`, renvoi: `Dans CROISEMENTS, ${x.mot} : cite aussi ${x.manquants.map(refEcran).join(', ')}. Redonne le bloc entier.` });
    if (c.sansRacine.length) notes.push({ niveau: 'avert', texte: `Ces versets ne contiennent pas la racine ${depot.racine} : ${c.sansRacine.slice(0, 15).map(refEcran).join(', ')}.` });
    const s = statutLu(bloc.corps);
    if (s.corrige) notes.push({ niveau: 'avert', texte: 'Ton IA a écrit « établi » : seul toi peux le décider. Alfamous le lit « à valider ».' });
  }
  if (bloc.type === 'VERSET' && depot.refs?.length) {
    // Sans bloquer : un mot moitié latin, moitié arabe (« jرم »), et les références qui ne sont pas dans le dossier (joints ou contexte).
    const meles = [...new Set(String(bloc.corps).match(/\S*(?:[A-Za-z][\u0600-\u06FF]|[\u0600-\u06FF][A-Za-z])\S*/g) || [])];
    if (meles.length) notes.push({ niveau: 'avert', texte: `Mot moitié en lettres latines, moitié en arabe (copie ratée) : ${meles.slice(0, 8).map((m) => `« ${m} »`).join(', ')}.`, renvoi: `Ces mots sont mal écrits : ${meles.slice(0, 8).map((m) => `« ${m} »`).join(', ')}. Recopie-les du dossier signe par signe, ou donne seulement la référence. Redonne le bloc entier.` });
    if (!lireRubriques(bloc.corps, 'VERSET').some((x) => x.nom === 'INTERPRÉTATION')) notes.push({ niveau: 'avert', texte: 'Ce bloc n\'a pas de rubrique INTERPRÉTATION : il donne des mots et des appuis, pas ce que dit le verset. Tu peux le publier tel quel, ou demander à ton IA de le redonner avec une INTERPRÉTATION.', renvoi: 'Il manque la rubrique INTERPRÉTATION (trois à six phrases, avec leurs références, après LECTURE). Redonne le bloc entier.' });
    const arabes = lectureAvecArabe(bloc.corps);
    if (arabes.length) notes.push({ niveau: 'avert', texte: `La LECTURE garde des mots arabes ou en translittération : ${arabes.slice(0, 8).map((m) => `« ${m} »`).join(', ')}. Elle doit être en français, avec le sens de travail à la place de chaque mot.`, renvoi: `Dans LECTURE, remplace ${arabes.slice(0, 8).map((m) => `« ${m} »`).join(', ')} par le sens de travail du mot, en français, sans mot arabe ni translittération. Redonne le bloc entier.` });
    for (const x of couvertureMotsDecisifs(bloc.corps, depot.refs, depot.versetsDeRacine)) notes.push(x.total > LISTE_COMPLETE
      ? { niveau: 'avert', texte: `MOTS DÉCISIFS : pour ${x.mot}, ${x.nombreDit ? '' : `le nombre total manque (${x.total} versets joints le contiennent) et `}il faut citer au moins ${MIN_PARLANTES} références parlantes.`, renvoi: `Dans MOTS DÉCISIFS, ${x.mot} : donne le nombre total de versets joints qui le contiennent (${x.total}) et les ${MIN_PARLANTES} à 6 références les plus parlantes, pas la liste entière. Redonne le bloc entier.` }
      : { niveau: 'avert', texte: `MOTS DÉCISIFS : pour ${x.mot}, il manque ${x.manquants.slice(0, 15).map(refEcran).join(', ')} (versets joints qui contiennent ce mot).`, renvoi: `Dans MOTS DÉCISIFS, ${x.mot} : cite aussi ${x.manquants.slice(0, 15).map(refEcran).join(', ')}, qui sont dans le dossier et contiennent ce mot. Redonne le bloc entier.` });
    const connus = new Set([...depot.refs, ...(depot.contexte || [])]);
    const hors = [...new Set(referencesDe(bloc.corps))].filter((r) => !connus.has(r));
    if (hors.length) notes.push({ niveau: 'avert', texte: `Références qui ne sont pas dans le dossier : ${hors.slice(0, 15).map(refEcran).join(', ')}.`, renvoi: `Retire ${hors.slice(0, 15).map(refEcran).join(', ')} : ${hors.length > 1 ? 'ces versets ne sont' : 'ce verset n\'est'} pas dans le dossier. Redonne le bloc entier.` });
  }
  if (bloc.type === 'ÉPREUVE' && depot.refs?.length) {
    const c = couverture(bloc.corps, 'ÉPREUVE', ['TIENT', 'RÉSISTE', 'NE SAIS PAS'], depot.refs);
    const r = resumeEpreuve(bloc.corps, depot.refs);
    notes.push({ niveau: c.complet && !c.doubles.length && !c.hors.length ? 'ok' : 'avert', texte: `${c.classes.length} versets éprouvés sur ${depot.refs.length} : ${r.tient} tiennent, ${r.resiste} résistent, ${r.nesaispas} ne se décident pas${r.avis ? ` ; avis : ${r.avis}` : ''}.` });
    if (c.complet && depot.etudies > 0) notes.push({ niveau: 'ok', texte: `Avec les ${depot.etudies} versets déjà étudiés, le sens a été confronté aux ${depot.etudies + depot.refs.length} versets de la racine${r.resiste ? ` ; ${r.resiste} résistent` : ''}. Ce statut reste le tien : Alfamous ne l'enregistre pas encore.` });
    const renvoi = demandeRenvoi(c.manquants, 'ÉPREUVE', c); let donne = false; const une = () => (donne ? undefined : ((donne = true), renvoi));
    if (c.manquants.length) notes.push({ niveau: 'avert', texte: `Absents : ${c.manquants.slice(0, 30).map(refEcran).join(', ')}.`, renvoi: une() });
    if (c.hors.length) notes.push({ niveau: 'avert', texte: `Versets cités qui ne sont pas dans le dossier (non comptés) : ${c.hors.slice(0, 15).map(refEcran).join(', ')}.`, renvoi: une() });
    if (c.doubles.length) notes.push({ niveau: 'avert', texte: `Classés plus d'une fois : ${c.doubles.slice(0, 15).map(refEcran).join(', ')}.`, renvoi: une() });
  }
  return notes;
}

// Lot F : l'épreuve que propose un bloc lu. LEXIQUE avec un sens → l'éprouver sur les versets restants ;
// ÉPREUVE avec un sens précisé → éprouver ce sens sur tous les versets de la racine (nouvelle conversation, rien n'est « restant »).
export function epreuveProposee(bloc) {
  const racine = String(bloc.cle || '').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u0640\s]/g, '');
  if (!racine) return null;
  if (bloc.type === 'LEXIQUE') {
    const sens = ((lireRubriques(bloc.corps, 'LEXIQUE').find((x) => x.nom === 'SENS') || {}).texte || '').trim();
    if (!sens || /^pas de sens unique/i.test(sens)) return null;
    return { racine, sens, tous: false, libelle: 'Éprouver ce sens sur les versets restants' };
  }
  if (bloc.type === 'ÉPREUVE') {
    const r = resumeEpreuve(bloc.corps);
    return r.sensPrecise ? { racine, sens: r.sensPrecise, tous: true, libelle: 'Éprouver le sens précisé sur tous les versets de la racine' } : null;
  }
  return null;
}
