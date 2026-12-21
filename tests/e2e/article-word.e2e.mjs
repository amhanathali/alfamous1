// Essai de bout en bout (21 déc. 2026) : « Nouvelle ressource » › un Word › « En faire un article » : brouillon privé ouvert
// dans l'éditeur avec le titre, le texte et le fichier d'origine dans le contexte.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { livreSynthese } from '../livre-synthese.mjs';

export const titre = 'Articles : un Word de « Nouvelle ressource » devient un article';

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, verifier, aller, connecter } = n;
  const chemin = join(n.SORTIE, 'article-essai.docx');
  writeFileSync(chemin, livreSynthese());

  await aller('#/biblio');
  await connecter();
  await pause(2000); // la page finit de se redessiner après la connexion
  await aller('#/biblio/proposer');
  await attendre("document.querySelector('#editeur-bib [name=\"fichier\"]')", 15000);
  const { result: { root } } = await cmd('DOM.getDocument', { depth: 0 });
  const { result: { nodeId } } = await cmd('DOM.querySelector', { nodeId: root.nodeId, selector: '#editeur-bib [name="fichier"]' });
  await cmd('DOM.setFileInputFiles', { nodeId, files: [chemin] });
  await evaluer("document.querySelector('#editeur-bib [name=\"fichier\"]').dispatchEvent(new Event('change')); return 1;");
  await attendre("!document.querySelector('[data-devenir-article]').hidden && !document.querySelector('[data-choix-livre]').hidden", 8000);
  await evaluer("document.querySelector('[name=devenir][value=article]').click(); return 1;");
  verifier('bouton « Continuer »', await evaluer("return document.querySelector('#envoyer').textContent;") === 'Continuer');
  await capture('choix');
  await evaluer("document.querySelector('#envoyer').click(); return 1;");
  await attendre("/^#\\/article\\/.+\\/modifier/.test(location.hash) && /Brouillon privé enregistré/.test(document.querySelector('.editeur-article .form-msg')?.textContent || '')", 40000);
  const vu = await evaluer("const f = document.querySelector('.editeur-article'); return { titre: f.titre.value, texte: f.querySelector('.zone-ed[contenteditable]').textContent.length, historique: !!f.querySelector('[data-act=historique]'), contexte: document.querySelector('.contexte').textContent };");
  verifier('titre rempli', !!vu.titre, vu.titre);
  verifier('texte du Word dans l\'éditeur', vu.texte > 100, String(vu.texte));
  verifier('boutons d\'un article existant', vu.historique);
  verifier('fichier d\'origine dans le contexte', /article-essai\.docx/.test(vu.contexte), vu.contexte.slice(0, 200));
  await capture('editeur');
}
