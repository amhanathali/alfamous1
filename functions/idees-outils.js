// Page « Idées de projets » : calculs du compteur « En cours chez N membres » (testés par tests/idees-serveur.test.mjs).

// Les idées dont le nombre peut avoir changé : projet créé, supprimé (ou archivé) ou dont l'idée change.
export function ideesAReconter(avant, apres) {
  const a = avant?.idee || ''; const b = apres?.idee || '';
  return a === b ? [] : [a, b].filter(Boolean);
}

// Une idée de membre est comptée seulement si tous la voient (publiée, pas masquée) ; jamais une privée.
export const visibleDeTous = (d) => d?.publiee === true && d?.masquee !== true;

// Des membres distincts : un membre qui a deux projets sur la même idée compte une fois.
export const nbMembres = (projets) => new Set(projets.map((p) => p.auteurUid).filter(Boolean)).size;
