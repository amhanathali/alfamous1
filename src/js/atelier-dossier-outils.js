// Atelier d'interprétation, lot 2 : le dossier. Assemblage du texte (Markdown) à partir de données déjà lues ; aucune IA,
// aucun accès réseau (la lecture est dans atelier-dossier.js). Fonctions pures : tests/atelier-dossier.test.mjs.
//
// Le dossier est toujours complet (27 déc. 2026) : plus de choix Court / Complet. 40 000 caractères sont un objectif, pas une coupe :
// au-delà, assemblerAllege retire seul, dans l'ordre et en le disant, les articles, les commentaires, les amis faibles, les vieilles
// interprétations. Jamais : les consignes, « Mes commentaires », les versets gardés. Les mots de liaison restent dans un bloc à part.
import { separerLiaison } from './mots-liaison.js';
import { AVERTISSEMENT_TAILLE } from './croiser-outils.js';

// Limites techniques : un seuil de sécurité évite un texte de plusieurs Mo, il ne coupe aucun projet courant.
export const VERSETS_AVEC_LEXIQUE = 5; // au-delà, les racines de chaque verset seraient trop nombreuses : seules les racines écrites comptent
export const LIMITES_DOSSIER = { texteSource: 60000, formes: 40, amis: 80, contigus: 60, liaison: 40, exemples: 400, interpretations: 50, versetsInterprets: 60, articles: 40, commentaires: 80 };
export const MAX_VERSETS_DOSSIER = 400; // plus que toute sourate (286) : filet de sécurité seulement
// Objectif de taille (consignes comprises) : au-delà, le dossier est allégé, puis signalé comme long.
export const OBJECTIF_TAILLE = AVERTISSEMENT_TAILLE;

// Ce qui est vraiment dans le dossier d'après les pastilles du repérage : versets, racines (écrites ou trouvées derrière un mot),
// mots absents du Coran, mots-clés. Partagé par la lecture du dossier et par les consignes (consignes.js).
export function elementsActifs(reperes) {
  const tous = reperes || [];
  const actifs = tous.filter((x) => x.ok && !x.retire);
  return {
    versets: [...new Set(actifs.filter((x) => x.type === 'verset').flatMap((x) => x.refs || []))],
    racines: [...new Set(actifs.flatMap((x) => (x.type === 'racine' ? [x.cle] : x.type === 'mot' && x.racine ? [x.racine] : [])))],
    mots: tous.filter((x) => x.type === 'mot' && x.inconnu).map((x) => x.cle),
    motsCles: actifs.filter((x) => x.type === 'mot-cle').map((x) => x.cle),
  };
}

// Adresses publiques d'Alfamous, écrites en entier dans le dossier : une IA sans navigateur les lit telles quelles, et le
// membre peut les ouvrir. Toujours l'adresse de production, même quand on travaille sur l'essai.
export const SITE_PUBLIC = 'https://alfamous.ca';
export const adresseArticle = (slug) => (/^[a-z0-9-]{3,100}$/.test(slug || '') ? `${SITE_PUBLIC}/articles/${slug}/` : '');
export const adresseLexique = (racine) => `${SITE_PUBLIC}/#/lexique/${racine}`;
export const adresseVerset = (ref) => `${SITE_PUBLIC}/#/tafsir/${String(ref).replace('.', ':')}`;

const nombre = (n) => Number(n).toLocaleString('fr-CA');
const mot = (n, singulier, pluriel = `${singulier}s`) => `${nombre(n)} ${n > 1 ? pluriel : singulier}`;
const une = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();

// Combien d'éléments sont gardés, et la phrase qui dit ce qui est omis.
function borner(liste, max) {
  return { gardes: liste.slice(0, max), reste: Math.max(0, liste.length - max) };
}
const reste = (n, quoi) => (n > 0 ? [`(… ${mot(n, quoi)} de plus, non listé${n > 1 ? 's' : ''} pour tenir en ${nombre(OBJECTIF_TAILLE)} caractères)`] : []);

export const ligneAmi = (x) => `- ${x.racine} — ${mot(x.n, 'paire')}, distance moyenne ${(Math.round(x.moyenne * 10) / 10).toLocaleString('fr-CA')}, dans ${mot(x.versets, 'verset')}`;

function blocAmis(titre, amis, max, maxLiaison) {
  const { significatifs, liaison } = separerLiaison(amis.liste);
  const a = borner(significatifs, max);
  const l = borner(liaison, maxLiaison);
  const L = ['', `#### ${titre} — significatifs (${mot(significatifs.length, 'racine')})`];
  if (!a.gardes.length) L.push('(aucun)');
  L.push(...a.gardes.map(ligneAmi), ...reste(a.reste, 'racine'));
  if (liaison.length) {
    L.push('', `#### ${titre} — mots de liaison (classés à part : ${mot(liaison.length, 'racine')})`, ...l.gardes.map(ligneAmi), ...reste(l.reste, 'racine'));
  }
  return L;
}

// Une racine : occurrences, formes, versets d'exemple, amis, amis contigus.
function blocRacine(r, lim) {
  const L = ['', `### Racine ${r.racine} — ${mot(r.total, 'occurrence')} dans ${mot(r.nbVersets, 'verset')}`];
  if (!r.total) return [...L, '(pas une racine du Coran dans les données)'];
  const f = borner(r.formes, lim.formes);
  L.push('', 'Formes du texte :', ...f.gardes.map((x) => `- ${x.forme} (${x.tr}) × ${nombre(x.n)} — premier emploi ${x.premier}`), ...reste(f.reste, 'forme'));
  L.push('', `Versets où elle apparaît : ${r.refs.join(' ')}`);
  const e = borner(r.exemples, lim.exemples);
  L.push('', `Versets copiés (arabe puis translittération)${e.reste ? ` : les ${e.gardes.length} premiers` : ''} :`);
  for (const v of e.gardes) L.push('', `#### ${v.ref}`, v.ar, v.tr);
  L.push(...reste(e.reste, 'verset'));
  L.push(...blocAmis('Amis', r.amis, lim.amis, lim.liaison), ...blocAmis('Amis contigus (mot juste à côté)', r.contigus, lim.contigus, lim.liaison));
  return L;
}

const ligneInterp = (z) => `- ${z.auteurNom}, ${z.date} : ${une(z.texte)}`;

// d : voir atelier-dossier.js (lecture). Champs : titre, texte, format, reperes {versets, racines, mots, motsCles},
// versets [{ref, ar, tr, introuvable, interpretations:{defs, erreur}}], racines [blocs ci-dessus + lexique:{defs, erreur}],
// articles [{titre, resume, adresse}] | null (non demandés), commentaires [...] | null, mesCommentaires (texte de l'auteur, facultatif), incomplets [texte], date.
// Ce que retire chaque étape d'allègement, dans l'ordre (cumulatif). « amis » et « interps » sont des plafonds par liste :
// les amis sont classés du plus fort au plus faible, les interprétations du plus récent au plus ancien.
export const ETAPES_ALLEGEMENT = [
  { quoi: 'le bloc « Thèmes des passages » (facultatif)', va: (d) => !!d.themes, a: { themes: true } }, // seulement s'il est dans le dossier
  { quoi: 'les textes des articles (le titre et l\'adresse restent)', va: (d) => !!d.textesArticles && !!d.articles?.some((a) => a.texte), a: { textes: true } },
  { quoi: 'les résumés des articles liés (le titre et l\'adresse restent)', a: { resumes: true } },
  { quoi: 'les commentaires des articles liés', a: { commentaires: true } },
  { quoi: 'les amis les plus faibles des racines (les plus forts restent)', a: { amis: 30 } },
  { quoi: 'les amis les plus faibles des racines (les plus forts restent)', a: { amis: 12 } },
  { quoi: 'les amis les plus faibles des racines (les plus forts restent)', a: { amis: 5 } },
  { quoi: 'les interprétations les plus anciennes (les plus récentes restent)', a: { interps: 20 } },
  { quoi: 'les interprétations les plus anciennes (les plus récentes restent)', a: { interps: 8 } },
  { quoi: 'les interprétations les plus anciennes (les plus récentes restent)', a: { interps: 3 } },
  { quoi: 'les interprétations les plus anciennes (les plus récentes restent)', a: { interps: 1 } },
];
export const NE_JAMAIS_RETIRER = 'les consignes, « Mes commentaires » et les versets gardés';

// « Mes commentaires » est la première chose du dossier : jamais coupé, jamais allégé.
export const blocCommentaires = (t, de = 'de l\'auteur') => ((t || '').trim() ? ['', `## Mes commentaires (note ${de} pour toi)`, t.trim()] : []);
export const blocAllege = (retires) => (retires?.length ? ['', '## Dossier allégé', `Pour tenir en environ ${nombre(OBJECTIF_TAILLE)} caractères, Alfamous a retiré, dans cet ordre : ${retires.join(' ; ')}. Jamais retirés : ${NE_JAMAIS_RETIRER}.`] : []);

// Assemble, puis allège étape par étape tant que le texte dépasse la cible (la taille des consignes est déjà soustraite par l'appelant).
// Rend { texte, retires: [phrases], long } ; long : le dossier dépasse encore la cible, rien d'autre ne peut être retiré.
export function assemblerAllege(d, cible = OBJECTIF_TAILLE) {
  let allegement = {}; const retires = [];
  let texte = assembler({ ...d, allegement, retires });
  for (const e of ETAPES_ALLEGEMENT) {
    if (texte.length <= cible) break;
    if (e.va && !e.va(d)) continue;
    allegement = { ...allegement, ...e.a };
    if (!retires.includes(e.quoi)) retires.push(e.quoi);
    texte = assembler({ ...d, allegement, retires });
  }
  return { texte, retires, long: texte.length > cible };
}

export function assembler(d) {
  const al = d.allegement || {};
  const lim = { ...LIMITES_DOSSIER };
  if (al.amis !== undefined) { lim.amis = Math.min(lim.amis, al.amis); lim.contigus = Math.min(lim.contigus, al.amis); lim.liaison = Math.min(lim.liaison, 5); }
  if (al.interps !== undefined) lim.interpretations = Math.min(lim.interpretations, al.interps);
  const articlesListe = d.articles && al.resumes ? d.articles.map((a) => ({ ...a, resume: '' })) : d.articles;
  const L = [`# Dossier — « ${d.titre || 'Sans titre'} »`, `Rassemblé le ${d.date} par l'Atelier d'interprétation d'Alfamous, sans IA : versets et chiffres copiés des données de l'application, jamais tapés de mémoire.`];
  if (d.incomplets?.length) L.push('', '## ⚠ Dossier incomplet', ...d.incomplets.map((t) => `- ${t}`));
  L.push(...blocAllege(d.retires));
  L.push(...blocCommentaires(d.mesCommentaires)); // tout en haut, avant les données

  const t = d.texte || '';
  if (t.trim()) {
    const coupe = t.length > lim.texteSource;
    L.push('', '## Texte à étudier', coupe ? `${t.slice(0, lim.texteSource)}\n(… texte coupé à ${nombre(lim.texteSource)} caractères sur ${nombre(t.length)} : au-delà, il ne tient plus dans un dossier)` : t);
  }

  const r = d.reperes || {};
  const traite = [];
  if (d.versets?.length) traite.push(`${mot(d.versets.length, 'verset')}`);
  if (d.racines?.length) traite.push(`${mot(d.racines.length, 'racine')}`);
  L.push('', '## Ce qui a été repéré', traite.length ? `Traité : ${traite.join(', ')}.` : 'Rien à traiter : aucun verset ni aucune racine.');
  if (r.motsCles?.length) L.push(`Mots-clés de l'auteur : ${r.motsCles.join(' ')}`);
  if (r.mots?.length) L.push(`Mots arabes du texte absents du Coran (racine introuvable, donc non étudiés) : ${r.mots.join(' ')}`);

  if (d.versets?.length) {
    L.push('', '## Versets (arabe puis translittération, copiés des données)');
    for (const v of d.versets) {
      L.push('', `### ${v.ref}`);
      if (v.introuvable) { L.push('(introuvable dans les données)'); continue; }
      L.push(v.ar, v.tr, `Page du verset et de ses interprétations : ${adresseVerset(v.ref)}`);
    }
    const avec = d.versets.filter((v) => !v.introuvable);
    const lus = borner(avec, lim.versetsInterprets);
    const interps = lus.gardes.filter((v) => v.interpretations);
    if (interps.length) {
      L.push('', '## Interprétations de ces versets (membres, avec auteur et date)');
      for (const v of interps) {
        L.push('', `### ${v.ref}`);
        if (v.interpretations.erreur) { L.push(`(indisponibles : ${v.interpretations.erreur})`); continue; }
        const g = borner(v.interpretations.defs, lim.interpretations);
        if (!g.gardes.length) L.push('(aucune interprétation publiée)');
        L.push(...g.gardes.map(ligneInterp), ...reste(g.reste, 'interprétation'));
      }
      if (lus.reste) L.push(`(… ${mot(lus.reste, 'verset')} dont les interprétations ne sont pas listées)`);
    }
  }

  if (d.racines?.length) {
    L.push('', '## Racines');
    for (const x of d.racines) L.push(...blocRacine(x, lim));
  }
  // Les racines écrites, puis celles des versets du dossier (5.8) : une racine sans entrée est écrite « aucune entrée ».
  const entrees = [...(d.racines || []).filter((y) => y.lexique), ...(d.lexiquesVersets || []).map((x) => ({ racine: x.racine, lexique: x }))];
  if (entrees.length) {
    L.push('', '## Lexique (interprétations publiées, avec auteur et date)');
    for (const x of entrees) {
      L.push('', `### ${x.racine}`, `Page de l'entrée du lexique : ${adresseLexique(x.racine)}`);
      if (x.lexique.erreur) { L.push(`(lexique indisponible : ${x.lexique.erreur})`); continue; }
      const g = borner(x.lexique.defs, lim.interpretations);
      if (!g.gardes.length) L.push('aucune entrée');
      L.push(...g.gardes.map(ligneInterp), ...reste(g.reste, 'interprétation'));
    }
  }

  if (d.themes && !al.themes) L.push('', d.themes); // bloc facultatif de la carte des thèmes : le premier retiré par l'allègement

  if (articlesListe) {
    L.push('', '## Articles liés (déjà publiés)');
    const g = borner(articlesListe, lim.articles);
    if (!g.gardes.length) L.push('(aucun article publié ne les étudie)');
    L.push(...g.gardes.map((a) => `- ${a.titre}${a.resume ? ` — ${une(a.resume)}` : ''}${a.adresse ? ` — ${a.adresse}` : ' (pas de page publique)'}`), ...reste(g.reste, 'article'));
    if (d.textesArticles && !al.textes) for (const a of g.gardes.filter((x) => x.texte)) L.push('', `### ${a.titre} (texte entier ; un avis signé, pas une preuve)`, a.texte);
  }
  if (d.commentaires && al.commentaires) L.push('', '## Commentaires visibles sur ces articles', '(retirés pour la taille : voir « Dossier allégé » en haut)');
  else if (d.commentaires) {
    L.push('', '## Commentaires visibles sur ces articles');
    const g = borner(d.commentaires, lim.commentaires);
    if (!g.gardes.length) L.push('(aucun commentaire)');
    L.push(...g.gardes.map((c) => `- ${c.auteurNom}, ${c.date}, sur « ${c.articleTitre} » : ${une(c.texte)}`), ...reste(g.reste, 'commentaire'));
  }
  return L.join('\n');
}

// Taille du dossier : nombre de caractères et avertissement s'il est très long.
// limite : 40 000 caractères pour tous les dossiers, consignes comprises (décisions de l'auteur du 25 et du 27 déc. 2026).
export const limiteDossier = () => OBJECTIF_TAILLE;
export function tailleDossier(texte, limite = OBJECTIF_TAILLE) {
  const n = String(texte || '').length;
  return { n, long: n > limite };
}

// Ce qui a servi à rassembler le dossier : s'il change ensuite (source, tâche, texte, options), le champ montre un dossier d'avant (26 déc. 2026).
export const signatureDossier = (etat, tache) => JSON.stringify([etat.texte, etat.source?.type, etat.source?.ref, etat.source?.depot || null, tache || '', etat.epreuve || null, etat.dossier?.options, etat.dossier?.mesCommentaires || '', etat.dossier?.joints || '']);

export const phraseTaille = (t) => (t.long ? `Dossier long : ${nombre(t.n)} caractères. Certaines IA peuvent le refuser ; envoie-le alors en fichier.` : `${nombre(t.n)} caractères.`);
