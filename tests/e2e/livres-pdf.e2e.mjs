// Essai de bout en bout (12 déc. 2026) : Biblio › Livres — import d'un PDF (tests/livre-pdf-synthese.mjs).
// pdf.js servi par l'application (vendor/pdfjs) et son worker ; titres reconnus à la taille, table des matières contrôlée,
// en-têtes et numéros de page retirés, paragraphes recousus ; création des chapitres, export Word (modèle vierge), suppression.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pdfSynthese, PAGES_SCAN } from '../livre-pdf-synthese.mjs';

export const titre = 'Livres : import PDF (pdf.js), découpage, chapitres, export Word';

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, verifier, aller, connecter } = n;
  const chemin = join(n.SORTIE, 'livre-essai.pdf');
  writeFileSync(chemin, pdfSynthese());

  await aller('#/biblio?type=livre');
  await attendre("document.querySelector('.mes-livres')", 15000);
  await connecter();
  const L = `${await evaluer("const m = await import('./js/firebase.js'); const { auth } = await m.firebase(); return auth.currentUser.uid;")}_1`;
  await aller('#/biblio?type=livre');
  await attendre("document.querySelector('[data-livre=\"nouveau\"]')", 15000);
  await evaluer("document.querySelector('[data-livre=\"nouveau\"]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] .form-livre')", 8000);
  verifier('champ : Word ou PDF', await evaluer("const i = document.querySelector('#fenetre .form-livre [name=\"fichier\"]'); return i.accept.includes('.pdf') && /ou PDF/.test(i.closest('label').textContent);"));
  const { result: { root } } = await cmd('DOM.getDocument', { depth: 0 });
  const { result: { nodeId } } = await cmd('DOM.querySelector', { nodeId: root.nodeId, selector: '#fenetre .form-livre [name="fichier"]' });
  await cmd('DOM.setFileInputFiles', { nodeId, files: [chemin] });
  await evaluer("const f = document.querySelector('#fenetre .form-livre'); f.fichier.dispatchEvent(new Event('change')); return 1;");
  verifier('titre proposé d\'après le fichier (sans .pdf)', await evaluer("return document.querySelector('#fenetre .form-livre').titre.value;") === 'livre-essai');
  await evaluer("const f = document.querySelector('#fenetre .form-livre'); f.titre.value = 'Livre PDF'; f.requestSubmit(); return 1;");

  // Validation du découpage.
  await attendre("document.querySelector('.dec-liste') || /illisible/.test(document.querySelector('#fenetre .form-msg')?.textContent || '')", 30000);
  const erreur = await evaluer("return document.querySelector('#fenetre[open] .form-msg')?.textContent || '';");
  verifier('PDF lu sans erreur', !erreur, erreur);
  const ctl = await evaluer("return [...document.querySelectorAll('.controle')].map((x) => x.textContent.replace(/\\s+/g, ' ')).join(' | ');");
  verifier('bandeau « Importé d\'un PDF (5 pages) » et table des matières conforme', /Importé d'un PDF \(5 pages\)/.test(ctl) && /Conforme à la table des matières/.test(ctl), ctl);
  const titres = await evaluer("return [...document.querySelectorAll('.dec-titre')].map((x) => x.value);");
  verifier('4 chapitres proposés', JSON.stringify(titres) === JSON.stringify(['Introduction', 'Chapitre un', 'Chapitre deux', 'Épilogue']), JSON.stringify(titres));
  verifier('partie affichée', await evaluer("return [...document.querySelectorAll('.dec-partie')].map((x) => x.textContent).join('|');") === 'Partie 1 : Chercher');
  await capture('pdf-validation');
  await evaluer("document.querySelector('[data-dec=\"creer\"]').click(); return 1;");

  // Livre créé : texte recousu, sans en-tête ni numéro de page.
  await attendre(`location.hash.startsWith('#/biblio/livre/${L}') && document.querySelector('.editeur-chapitre .zone-ed[contenteditable]')`, 30000);
  verifier('sommaire : 4 chapitres', await evaluer("return document.querySelectorAll('.sommaire-livre a').length;") === 4);
  const texte = await evaluer("return document.querySelector('.editeur-chapitre .zone-ed[contenteditable]').innerHTML;");
  verifier('Introduction : paragraphes recousus (césure retirée), sans en-tête', /comme un vrai spectateur le verrait\.<\/p>/.test(texte) && (texte.match(/<p/g) || []).length === 3 && !/Un livre d/.test(texte), texte.slice(0, 400));

  // Export Word : modèle vierge gardé comme fichier d'origine.
  await evaluer(`window.__exports = []; const orig = URL.createObjectURL; URL.createObjectURL = (b) => { window.__exports.push(b); return orig(b); };
    HTMLAnchorElement.prototype.click = function () { window.__nom = this.download; }; return 1;`);
  await evaluer("window.__nom = null; document.querySelector('[data-livre=\"exporter\"]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] .form-export')", 8000);
  await evaluer("document.querySelector('#fenetre .form-export').requestSubmit(); return 1;");
  await attendre("window.__nom && window.__exports.some((b) => b.type.includes('wordprocessingml'))", 20000);
  const word = await evaluer(`const b = window.__exports.find((x) => x.type.includes('wordprocessingml'));
    const { lirePaquet, texteXml } = await import('./js/livres-docx.js'); const p = await lirePaquet(b); const x = new TextDecoder().decode(p.get('word/document.xml'));
    return { nom: window.__nom, texte: texteXml(x), titres: (x.match(/<w:pStyle w:val="Titre[12]"\\/>/g) || []).length };`);
  verifier('export Word : « Livre PDF.docx », chapitres et titres', word.nom === 'Livre PDF.docx' && /Le second chapitre répond à la question\./.test(word.texte) && /spectateur/.test(word.texte) && word.titres >= 5, JSON.stringify({ nom: word.nom, titres: word.titres }));

  // PDF sans aucun titre reconnu : un seul chapitre, à couper à la main (plus de « Aucun chapitre à créer »).
  const sansTitre = join(n.SORTIE, 'sans-titre.pdf');
  writeFileSync(sansTitre, pdfSynthese({ pages: [PAGES_SCAN[0], [[10, 72, 700, 'Suite du texte sans aucun titre.']]] }));
  await aller('#/biblio?type=livre');
  await attendre("document.querySelector('[data-livre=\"nouveau\"]')", 15000);
  await evaluer("document.querySelector('[data-livre=\"nouveau\"]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] .form-livre')", 8000);
  const d2 = await cmd('DOM.getDocument', { depth: 0 });
  const q2 = await cmd('DOM.querySelector', { nodeId: d2.result.root.nodeId, selector: '#fenetre .form-livre [name="fichier"]' });
  await cmd('DOM.setFileInputFiles', { nodeId: q2.result.nodeId, files: [sansTitre] });
  await evaluer("const f = document.querySelector('#fenetre .form-livre'); f.titre.value = 'Sans titre'; f.requestSubmit(); return 1;");
  await attendre("document.querySelector('.dec-liste')", 30000);
  const un = await evaluer("return { bandeau: document.querySelector('.controle').textContent, titres: [...document.querySelectorAll('.dec-titre')].map((x) => x.value), creer: document.querySelector('[data-dec=\"creer\"]').textContent };");
  verifier('aucun titre : un seul chapitre « Sans titre » à couper', /aucun titre reconnu/.test(un.bandeau) && JSON.stringify(un.titres) === '["Sans titre"]' && /Créer les 1 chapitres|Créer le chapitre|Créer les 1/.test(un.creer), JSON.stringify(un));
  await evaluer("document.querySelector('[data-dec=\"annuler\"]').click(); return 1;");

  // Suppression.
  await aller(`#/biblio/livre/${L}`);
  await attendre("document.querySelector('[data-livre=\"supprimer\"]')", 15000);
  await evaluer("document.querySelector('[data-livre=\"supprimer\"]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] [data-confirmer]')", 8000);
  await evaluer("document.querySelector('#fenetre [data-confirmer]').click(); return 1;");
  await attendre("location.hash === '#/biblio?type=livre' && document.querySelector('[data-livre=\"nouveau\"]')", 20000);
  verifier('supprimé', await evaluer("return !document.querySelector('.mes-livres a.livre-ligne');"));
  await pause(200);
}
