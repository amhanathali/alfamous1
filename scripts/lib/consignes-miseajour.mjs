// Mise à jour des consignes de départ sur une base qui en contient déjà (scripts/installer-consignes.mjs).
// Règle : une consigne que l'admin n'a jamais touchée passe à la nouvelle version ; une consigne (ou sa note Skill_) qu'il
// a modifiée n'est jamais écrasée : le script la montre et la laisse.
//
// existante : le document { texte, version, noteId? } ou null ; noteTexte : texte de sa note Skill_ (null : pas de note ou
// note introuvable) ; nouveau : le texte à installer ; precedents : les textes déjà installés par le script, [{ texte, versionMax }]
// (une consigne `creer` à la version N porte la version 1 ; chaque mise à jour ajoute 1 : versionMax dit jusqu'où le script seul
// peut avoir mené). `precedent` (un seul texte, version 1) reste accepté.
// Rend { action, pourquoi } : 'creer' | 'a-jour' | 'mettre' | 'garder'.
export function planifier({ existante, noteTexte = null, precedent, precedents, nouveau }) {
  const egal = (a, b) => String(a ?? '').trim() === String(b ?? '').trim();
  const anciens = precedents ?? [{ texte: precedent, versionMax: 1 }];
  if (!existante) return { action: 'creer', pourquoi: 'absente de la base' };
  if (egal(existante.texte, nouveau)) return { action: 'a-jour', pourquoi: 'déjà à la dernière version' };
  const connu = anciens.find((a) => egal(existante.texte, a.texte) && Number(existante.version) <= a.versionMax);
  if (!connu) return { action: 'garder', pourquoi: 'la consigne a été modifiée depuis la version de départ' };
  if (noteTexte !== null && !egal(noteTexte, connu.texte)) return { action: 'garder', pourquoi: 'sa note Skill_ a été modifiée et pas encore mise en service' };
  return { action: 'mettre', pourquoi: 'jamais modifiée' };
}
