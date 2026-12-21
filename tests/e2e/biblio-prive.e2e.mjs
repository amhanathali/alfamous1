// Essai de bout en bout (11 déc. 2026) : Biblio privée / publique ; accueil = statistiques, tableau dans une fenêtre qui défile.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const titre = 'Biblio : privé puis public ; accueil avec les statistiques';

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, verifier, aller, clic, connecter, texte } = n;
  await aller('#/stats'); // « Les mots en chiffres » (lot J : ce n'est plus l'accueil)
  await attendre("document.querySelectorAll('#stats-corps tr').length > 1000", 20000);
  verifier('Les mots en chiffres : racines dans une fenêtre qui défile', await evaluer("const c = document.querySelector('.tableau-cadre'); return c.clientHeight <= 601 && c.scrollHeight > 2000 && document.documentElement.scrollWidth <= innerWidth;"));
  verifier('en-tête du tableau toujours visible', await evaluer("const c = document.querySelector('.tableau-cadre'); c.scrollTop = 900; await new Promise((r) => setTimeout(r, 100)); return Math.abs(c.querySelector('th').getBoundingClientRect().top - c.getBoundingClientRect().top) < 4;"));
  await evaluer("document.querySelector('.tableau-cadre').scrollIntoView(); return 1;");
  await capture('b1-accueil');

  // Membre : « Partager une ressource » (formulaire unique) → brouillon privé ; le résumé n'est exigé qu'à la publication.
  await connecter();
  await aller('#/articles');
  await attendre("document.querySelector('[data-visible=\"prives\"]')", 15000);
  // Depuis le 13 déc. 2026, tout membre vérifié écrit des articles (contributions des membres).
  verifier('membre : « Les miens », « + Lien d\'article », « + Nouvel article »', await evaluer("return !!document.querySelector('a[href=\"#/biblio/proposer?type=article\"]') && !!document.querySelector('a[href=\"#/articles/nouveau\"]');"));
  verifier('Articles : sous-page de La bibliothèque, boutons de type visibles', await evaluer("return /La bibliothèque › Articles/.test(document.querySelector('#contenu h1').textContent) && !!document.querySelector('.bib-types [data-type=\"livre\"]');"));
  // « + Lien d'article » : onglet « Un lien » d'office, le type reste « article » après la saisie de l'adresse.
  await aller('#/biblio/proposer?type=article');
  await attendre("document.querySelector('#editeur-bib [data-source=\"lien\"]')", 15000);
  verifier('lien d\'article : onglet « Un lien » choisi, × pour fermer', await evaluer("return document.querySelector('[data-source=\"lien\"]').getAttribute('aria-pressed') === 'true' && !!document.querySelector('#editeur-bib .bib-fermer');"));
  await evaluer("const f = document.querySelector('#editeur-bib'); f.url.value = 'https://example.org/article-e2e'; f.url.dispatchEvent(new Event('input', { bubbles: true })); return 1;");
  verifier('lien d\'article : le type reste « article »', (await evaluer("return document.querySelector('#editeur-bib').elements.type?.value;")) === 'article');
  await capture('b2-articles-membre');
  await aller('#/biblio/proposer?type=site');
  await attendre("document.querySelector('#editeur-bib')", 15000);
  verifier('page Sites : un lien seulement (pas de zone de dépôt) ; le reste du formulaire attend « Envoyer »', await evaluer("return !document.querySelector('[data-depot]') && document.querySelector('[data-suite]').hidden;"));
  await evaluer("const f = document.querySelector('#editeur-bib'); f.url.value = 'https://example.org/e2e'; f.url.dispatchEvent(new Event('input', { bubbles: true })); return 1;");
  await capture('b3-partager');
  await clic('#envoyer');
  await attendre("document.querySelector('[data-attester=\"oui\"]')", 8000);
  await clic('[data-attester="oui"]');
  await attendre("/^#\\/biblio\\/[\\w-]+\\/modifier$/.test(location.hash)", 15000);
  const idSite = await evaluer("return location.hash.split('/')[2];");
  await attendre("document.querySelector('#editeur-bib [data-public]')", 15000);
  await evaluer("const f = document.querySelector('#editeur-bib'); f.titre.value = 'Site privé e2e'; f.type.value = 'site'; f.titre.dispatchEvent(new Event('input', { bubbles: true })); return 1;");
  await clic('#editeur-bib [data-public]');
  await pause(600);
  verifier('proposer la publication sans résumé : refusé', /200/.test(await texte('#editeur-bib .form-msg')), await texte('#editeur-bib .form-msg'));
  await aller('#/biblio/' + idSite); // quitter la page enregistre le brouillon
  await attendre("document.querySelector('.bib-fiche h1')?.textContent === 'Site privé e2e'", 15000);
  verifier('brouillon privé', /Privé : visible de vous seul/.test(await texte('.bib-attente')));
  await aller('#/biblio?type=site');
  await attendre("document.querySelector('.filtre-biblio')", 15000);
  await clic('[data-visible="prives"]');
  verifier('liste « Privés » : la fiche, marquée privée', /Site privé e2e/.test(await texte('.liste-fils')) && await evaluer("return !!document.querySelector('.liste-fils .etat.prive');"));
  await capture('b4-sites-prives');
  await clic('[data-visible="prives"]');
  verifier('« Les miens » désactivé : tout, la fiche comprise', /Site privé e2e/.test(await texte('.liste-fils')) && await evaluer("return document.querySelector('[data-visible=\"prives\"]').getAttribute('aria-pressed') === 'false';"));

  // Modérateur : un livre (PDF) partagé comme « C'est ma création », privé puis public.
  await connecter('modo@essai.local');
  await aller('#/biblio?type=livre');
  await attendre("document.querySelector('a[data-livre=\"nouveau\"]')", 15000);
  verifier('Livres : « + Nouveau livre » et « + Lien de livre » en haut', await evaluer("return !!document.querySelector('a[href=\"#/biblio/proposer?type=livre&mode=lien\"]');"));
  verifier('le modérateur ne voit pas la fiche privée du membre', !/Site privé e2e/.test(await texte('#contenu')));
  const pdf = join(n.SORTIE, 'livre-e2e.pdf');
  writeFileSync(pdf, '%PDF-1.4\nbonjour');
  await aller('#/biblio/proposer?type=livre');
  await attendre("document.querySelector('#editeur-bib [name=\"fichier\"]')", 15000);
  verifier('modérateur : case « C\'est ma création »', await evaluer("return !!document.querySelector('#ma-creation');"));
  const { result: { root } } = await cmd('DOM.getDocument', { depth: 0 });
  const { result: { nodeId } } = await cmd('DOM.querySelector', { nodeId: root.nodeId, selector: '#editeur-bib [name="fichier"]' });
  await cmd('DOM.setFileInputFiles', { nodeId, files: [pdf] });
  await evaluer("document.querySelector('#editeur-bib [name=\"fichier\"]').dispatchEvent(new Event('change')); return 1;");
  await attendre("!document.querySelector('[data-choix-livre]').hidden", 8000);
  verifier('un PDF : « Que voulez-vous en faire ? », « partager » par défaut', await evaluer("return document.querySelector('[name=devenir]:checked').value === 'partager';"));
  await evaluer("document.querySelector('#ma-creation').checked = true; return 1;");
  await capture('b5-partager-livre');
  await clic('#envoyer');
  await attendre("document.querySelector('[data-attester=\"oui\"]')", 8000);
  await clic('[data-attester="oui"]');
  await attendre("/^#\\/biblio\\/[\\w-]+\\/modifier$/.test(location.hash)", 20000);
  await aller('#/biblio/' + (await evaluer("return location.hash.split('/')[2];")));
  await attendre("document.querySelector('.bib-fiche [data-fichier] .bib-lien')", 20000);
  verifier('livre privé, fichier affiché', /Privé/.test(await texte('.bib-attente')) && /livre-e2e\.pdf/.test(await texte('[data-fichier]')));
  await capture('b6-livre');
  await clic('[data-bib="rendre-public"]');
  await attendre("document.querySelector('[data-bib=\"rendre-prive\"]')", 15000);
  verifier('rendu public', !(await evaluer("return !!document.querySelector('.bib-attente');")));
  const adresse = await evaluer('return location.hash;');
  await clic('[data-bib="rendre-prive"]');
  await attendre("document.querySelector('[data-bib=\"rendre-public\"]')", 15000);
  verifier('repris en privé', true);
  await aller(adresse + '/modifier');
  await attendre("document.querySelector('#editeur-bib [data-public]')", 15000);
  await evaluer("document.querySelector('#editeur-bib').elements.titre.value = 'Livre e2e modifié'; return 1;");
  await clic('#editeur-bib [data-public]');
  await attendre("document.querySelector('.bib-fiche h1')?.textContent === 'Livre e2e modifié' && document.querySelector('[data-bib=\"rendre-prive\"]')", 15000);
  verifier('modifié et rendu public d\'un geste', true);
  await aller('#/articles');
  await attendre("document.querySelector('[data-visible=\"prives\"]')", 15000);
  await clic('[data-visible="prives"]');
  verifier('modérateur : ses articles privés', /Brouillon du modérateur/.test(await texte('#contenu .travail')) && await evaluer("return !!document.querySelector('a[href=\"#/articles/nouveau\"]');"));
  await capture('b7-articles-prives');
  await clic('[data-visible="prives"]');
}
