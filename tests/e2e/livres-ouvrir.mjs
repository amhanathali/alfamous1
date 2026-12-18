// Aide des essais de livres (18 déc. 2026) : « + Nouveau livre » passe désormais par le formulaire unique « Partager une ressource »
// (#/biblio/proposer?type=livre&mode=manuscrit). On y choisit le fichier, « manuscrit » est déjà coché, « Continuer » ouvre la
// fenêtre « Nouveau livre » avec le fichier déjà choisi (titre proposé d'après le fichier). Les essais n'ont plus qu'à régler
// le titre, les cases, puis envoyer la fenêtre (requestSubmit).
export async function ouvrirNouveauLivre({ cmd, evaluer, attendre }, fichier) {
  await attendre("document.querySelector('[data-livre=\"nouveau\"]')", 15000);
  await evaluer("document.querySelector('[data-livre=\"nouveau\"]').click(); return 1;");
  await attendre("document.querySelector('#editeur-bib [name=\"fichier\"]')", 15000);
  const { result: { root } } = await cmd('DOM.getDocument', { depth: 0 });
  const { result: { nodeId } } = await cmd('DOM.querySelector', { nodeId: root.nodeId, selector: '#editeur-bib [name="fichier"]' });
  await cmd('DOM.setFileInputFiles', { nodeId, files: [fichier] });
  await evaluer("document.querySelector('#editeur-bib [name=\"fichier\"]').dispatchEvent(new Event('change')); return 1;");
  await attendre("!document.querySelector('[data-choix-livre]').hidden && document.querySelector('[name=devenir]:checked')?.value === 'manuscrit'", 8000);
  await evaluer("document.querySelector('#envoyer').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] .form-livre')", 8000);
}
