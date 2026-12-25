// Mise à jour des consignes de départ sur une base qui en contient déjà (scripts/installer-consignes.mjs).
// Règle : une consigne que l'admin n'a jamais touchée passe à la nouvelle version ; une consigne (ou sa note Skill_) qu'il
// a modifiée n'est jamais écrasée : le script la montre et la laisse.
//
// existante : le document { texte, version, noteId? } ou null ; noteTexte : texte de sa note Skill_ (null : pas de note ou
// note introuvable) ; precedent : le texte de la version d'avant ; nouveau : le texte à installer.
// Rend { action, pourquoi } : 'creer' | 'a-jour' | 'mettre' | 'garder'.
export function planifier({ existante, noteTexte = null, precedent, nouveau }) {
  const egal = (a, b) => String(a ?? '').trim() === String(b ?? '').trim();
  if (!existante) return { action: 'creer', pourquoi: 'absente de la base' };
  if (egal(existante.texte, nouveau)) return { action: 'a-jour', pourquoi: 'déjà à la dernière version' };
  if (Number(existante.version) !== 1 || !egal(existante.texte, precedent)) return { action: 'garder', pourquoi: 'la consigne a été modifiée depuis la version de départ' };
  if (noteTexte !== null && !egal(noteTexte, precedent)) return { action: 'garder', pourquoi: 'sa note Skill_ a été modifiée et pas encore mise en service' };
  return { action: 'mettre', pourquoi: 'jamais modifiée' };
}
