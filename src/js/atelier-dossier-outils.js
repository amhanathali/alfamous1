// Atelier d'interprétation, lot 2 : le dossier. Assemblage du texte (Markdown) à partir de données déjà lues ; aucune IA,
// aucun accès réseau (la lecture est dans atelier-dossier.js). Fonctions pures : tests/atelier-dossier.test.mjs.
//
// Deux formats : « court » (par défaut : l'essentiel, de quoi tenir dans une conversation) et « complet » (tout ce que
// l'application sait). Les mots de liaison sont toujours dans un bloc à part, jamais retirés.
import { separerLiaison } from './mots-liaison.js';
import { AVERTISSEMENT_TAILLE } from './croiser-outils.js';

export const FORMATS = { court: 'Court', complet: 'Complet' };
// Limites par format. « complet » n'est pas sans fin : un seuil de sécurité évite un texte de plusieurs Mo.
export const LIMITES_DOSSIER = {
  court: { texteSource: 3000, formes: 8, amis: 12, contigus: 10, liaison: 8, exemples: 5, interpretations: 3, versetsInterprets: 15, articles: 5, commentaires: 10 },
  complet: { texteSource: 60000, formes: 40, amis: 80, contigus: 60, liaison: 40, exemples: 400, interpretations: 50, versetsInterprets: 60, articles: 40, commentaires: 80 },
};
// Au-delà, le dossier est signalé comme très long (certaines IA le refuseront).
export const TAILLE_LONGUE = 120000;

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
const reste = (n, quoi) => (n > 0 ? [`(… ${mot(n, quoi)} de plus : choisis le format « Complet » pour tout avoir)`] : []);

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
// Beaucoup de racines à étudier : le format court réduit la part de chacune (sinon le dossier devient immense).
export const NB_RACINES_RESSERRE = 6;
export function limitesPour(format, nbRacines = 0) {
  const base = LIMITES_DOSSIER[format] || LIMITES_DOSSIER.court;
  return format === 'complet' || nbRacines <= NB_RACINES_RESSERRE ? base : { ...base, formes: 4, amis: 6, contigus: 5, liaison: 4, exemples: 2, interpretations: 2 };
}

export function assembler(d) {
  const lim = { ...limitesPour(d.format, d.racines?.length || 0) };
  // Réviser un article : le texte est lu en entier dans les deux formats (on ne révise pas un article à moitié lu).
  if (d.texteEntier) lim.texteSource = LIMITES_DOSSIER.complet.texteSource;
  const L = [`# Dossier — « ${d.titre || 'Sans titre'} »`, `Rassemblé le ${d.date} par l'Atelier d'interprétation d'Alfamous, sans IA : versets et chiffres copiés des données de l'application, jamais tapés de mémoire. Format : ${FORMATS[d.format] || FORMATS.court}${d.format !== 'complet' && (d.racines?.length || 0) > NB_RACINES_RESSERRE ? ` (beaucoup de racines : ${d.racines.length} ; chacune est donc résumée)` : ''}.`];
  if (d.incomplets?.length) L.push('', '## ⚠ Dossier incomplet', ...d.incomplets.map((t) => `- ${t}`));

  const t = d.texte || '';
  if (t.trim()) {
    const coupe = t.length > lim.texteSource;
    L.push('', '## Texte à étudier', coupe ? `${t.slice(0, lim.texteSource)}\n(… texte coupé à ${nombre(lim.texteSource)} caractères sur ${nombre(t.length)} : le format « Complet » le garde en entier)` : t);
  }

  if ((d.mesCommentaires || '').trim()) L.push('', '## Mes commentaires (note de l\'auteur pour toi)', d.mesCommentaires.trim());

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
      if (lus.reste) L.push(`(… ${mot(lus.reste, 'verset')} dont les interprétations ne sont pas listées : choisis le format « Complet »)`);
    }
  }

  if (d.racines?.length) {
    L.push('', '## Racines');
    for (const x of d.racines) L.push(...blocRacine(x, lim));
  }
  if (d.racines?.some((x) => x.lexique)) {
    L.push('', '## Lexique (interprétations publiées, avec auteur et date)');
    for (const x of d.racines.filter((y) => y.lexique)) {
      L.push('', `### ${x.racine}`, `Page de l'entrée du lexique : ${adresseLexique(x.racine)}`);
      if (x.lexique.erreur) { L.push(`(lexique indisponible : ${x.lexique.erreur})`); continue; }
      const g = borner(x.lexique.defs, lim.interpretations);
      if (!g.gardes.length) L.push('(aucune interprétation publiée)');
      L.push(...g.gardes.map(ligneInterp), ...reste(g.reste, 'interprétation'));
    }
  }

  if (d.articles) {
    L.push('', '## Articles liés (déjà publiés)');
    const g = borner(d.articles, lim.articles);
    if (!g.gardes.length) L.push('(aucun article publié ne les étudie)');
    L.push(...g.gardes.map((a) => `- ${a.titre}${a.resume ? ` — ${une(a.resume)}` : ''}${a.adresse ? ` — ${a.adresse}` : ' (pas de page publique)'}`), ...reste(g.reste, 'article'));
  }
  if (d.commentaires) {
    L.push('', '## Commentaires visibles sur ces articles');
    const g = borner(d.commentaires, lim.commentaires);
    if (!g.gardes.length) L.push('(aucun commentaire)');
    L.push(...g.gardes.map((c) => `- ${c.auteurNom}, ${c.date}, sur « ${c.articleTitre} » : ${une(c.texte)}`), ...reste(g.reste, 'commentaire'));
  }
  return L.join('\n');
}

// Taille du dossier : nombre de caractères et avertissement s'il est très long.
// limite : 120 000 caractères en général ; 40 000 pour un dépôt de croisement (consignes comprises, décision de l'auteur du 25 déc. 2026).
// Un dépôt de croisement a une limite plus courte (40 000 caractères, consignes comprises) que le dossier classique.
export const limiteDossier = (d) => (d?.depot ? AVERTISSEMENT_TAILLE : TAILLE_LONGUE);
export function tailleDossier(texte, limite = TAILLE_LONGUE) {
  const n = String(texte || '').length;
  return { n, long: n > limite };
}

// Ce qui a servi à rassembler le dossier : s'il change ensuite (source, tâche, texte, options), le champ montre un dossier d'avant (26 déc. 2026).
export const signatureDossier = (etat, tache) => JSON.stringify([etat.texte, etat.source?.type, etat.source?.ref, etat.source?.depot || null, tache || '', etat.epreuve || null, etat.dossier?.options, etat.dossier?.format]);

export const phraseTaille = (t) => `${nombre(t.n)} caractères${t.long ? ` — très long : certaines IA le refuseront. Choisis « Court », retire des éléments, ou télécharge le fichier (.md).` : '.'}`;
