// Ménage de Storage (lot F de l'audit, constat S4, 14 déc. 2026) : fonctions pures, testées par npm test
// (tests/menage-stockage.test.mjs).
//
// Les règles Storage ne savent pas compter : un membre peut envoyer des fichiers dans un dossier de note qui
// n'existera jamais (l'identifiant de la note est choisi à l'ouverture de l'éditeur, avant l'enregistrement). Chaque
// nuit, les dossiers dont le document n'existe pas, ou appartient à un autre, sont effacés quand leur fichier le plus
// récent a plus de GARDE_JOURS jours (une note en cours d'écriture n'est jamais touchée).

export const GARDE_JOURS = 3;

// Dossier Storage → document Firestore qui le justifie, et champ qui en donne l'auteur.
// notes/{uid}/{note}/…        → notes/{note}, auteurUid == uid
// biblio/{uid}/{fiche}/…      → biblio/{fiche}, proposeParUid == uid
// livres/{uid}/{livre}/…      → livresTravail/{livre}, livre de la forme uid_1..3
// articles/{id}/…             → articles/{id} (son existence suffit : les règles exigent déjà l'auteur)
export function dossierDe(nom) {
  const p = String(nom || '').split('/');
  if (p[0] === 'notes' && p.length > 3) return { prefixe: `notes/${p[1]}/${p[2]}/`, doc: `notes/${p[2]}`, champ: 'auteurUid', uid: p[1] };
  if (p[0] === 'biblio' && p.length > 3) return { prefixe: `biblio/${p[1]}/${p[2]}/`, doc: `biblio/${p[2]}`, champ: 'proposeParUid', uid: p[1] };
  if (p[0] === 'livres' && p.length > 3) {
    return { prefixe: `livres/${p[1]}/${p[2]}/`, doc: `livresTravail/${p[2]}`, champ: null, uid: p[1], livreValide: new RegExp(`^${p[1].replace(/[^\w-]/g, '')}_[1-3]$`).test(p[2]) };
  }
  if (p[0] === 'articles' && p.length > 2) return { prefixe: `articles/${p[1]}/`, doc: `articles/${p[1]}`, champ: null, uid: null };
  return null; // sons/ (vérifiés à l'envoi par leur fiche) et le reste : pas concernés
}

// fichiers : [{ name, updated }] (updated : date ISO ou millisecondes). Rend les dossiers assez anciens pour être
// examinés : [{ prefixe, doc, champ, uid, livreValide }], un par dossier.
export function dossiersAExaminer(fichiers, maintenant = Date.now(), gardeJours = GARDE_JOURS) {
  const limite = maintenant - gardeJours * 24 * 3600e3;
  const dossiers = new Map();
  for (const f of fichiers || []) {
    const d = dossierDe(f.name);
    if (!d) continue;
    const t = typeof f.updated === 'number' ? f.updated : Date.parse(f.updated);
    const deja = dossiers.get(d.prefixe);
    const recent = Number.isFinite(t) ? t : maintenant; // date illisible : considéré récent, donc gardé
    if (!deja) dossiers.set(d.prefixe, { ...d, recent });
    else deja.recent = Math.max(deja.recent, recent);
  }
  return [...dossiers.values()].filter((d) => d.recent < limite).map(({ recent, ...d }) => d);
}

// Le dossier est-il orphelin ? donnees : contenu du document (null s'il n'existe pas).
export function estOrphelin(dossier, donnees) {
  if (dossier.livreValide === false) return true;
  if (!donnees) return true;
  if (dossier.champ && donnees[dossier.champ] !== dossier.uid) return true;
  return false;
}
