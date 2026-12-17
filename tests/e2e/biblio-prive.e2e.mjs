// Essai de bout en bout (11 déc. 2026) : Biblio privée / publique ; accueil = statistiques, tableau dans une fenêtre qui défile.
export const titre = 'Biblio : privé puis public ; accueil avec les statistiques';

export default async function (n) {
  const { evaluer, attendre, capture, pause, verifier, aller, clic, connecter, texte } = n;
  await aller('#/stats'); // « Les mots en chiffres » (lot J : ce n'est plus l'accueil)
  await attendre("document.querySelectorAll('#stats-corps tr').length > 1000", 20000);
  verifier('Les mots en chiffres : racines dans une fenêtre qui défile', await evaluer("const c = document.querySelector('.tableau-cadre'); return c.clientHeight <= 601 && c.scrollHeight > 2000 && document.documentElement.scrollWidth <= innerWidth;"));
  verifier('en-tête du tableau toujours visible', await evaluer("const c = document.querySelector('.tableau-cadre'); c.scrollTop = 900; await new Promise((r) => setTimeout(r, 100)); return Math.abs(c.querySelector('th').getBoundingClientRect().top - c.getBoundingClientRect().top) < 4;"));
  await evaluer("document.querySelector('.tableau-cadre').scrollIntoView(); return 1;");
  await capture('b1-accueil');

  const remplir = (o) => evaluer(`const f = document.querySelector('#editeur-bib'); const o = ${JSON.stringify(o)}; for (const [k, v] of Object.entries(o)) f.elements[k].value = v; f.elements.gratuit.checked = true; f.elements.resume.dispatchEvent(new Event('input')); return 1;`);

  // Membre : proposition de lien gardée privée, puis proposée.
  await connecter();
  await aller('#/articles');
  await attendre("document.querySelector('[data-visible=\"prives\"]')", 15000);
  // Depuis le 13 déc. 2026, tout membre vérifié écrit des articles (contributions des membres).
  verifier('membre : Tous · Publics · Privés, « Proposer un lien », « Nouvel article »', await evaluer("return !!document.querySelector('a[href=\"#/biblio/proposer?type=article\"]') && !!document.querySelector('a[href=\"#/articles/nouveau\"]');"));
  await capture('b2-articles-membre');
  await aller('#/biblio/proposer?type=site');
  await attendre("document.querySelector('#editeur-bib')", 15000);
  verifier('type déjà choisi', (await evaluer("return document.querySelector('#editeur-bib').elements.type.value;")) === 'site');
  await remplir({ titre: 'Site privé e2e', url: 'https://example.org/e2e' });
  await capture('b3-proposer');
  await clic('#editeur-bib [data-public]');
  await pause(400);
  verifier('rendre public sans résumé : refusé', /200/.test(await texte('#editeur-bib .form-msg')), await texte('#editeur-bib .form-msg'));
  await clic('#editeur-bib [type=submit]:not([data-public])');
  await attendre("document.querySelector('.bib-fiche h1')?.textContent === 'Site privé e2e'", 15000);
  verifier('gardé privé', /Privé : visible de vous seul/.test(await texte('.bib-attente')));
  await aller('#/biblio?type=site');
  await attendre("document.querySelector('.filtre-biblio')", 15000);
  await clic('[data-visible="prives"]');
  verifier('liste « Privés » : la fiche, marquée privée', /Site privé e2e/.test(await texte('.liste-fils')) && await evaluer("return !!document.querySelector('.liste-fils .etat.prive');"));
  await capture('b4-sites-prives');
  await clic('[data-visible="publics"]');
  verifier('liste « Publics » : sans la fiche', !/Site privé e2e/.test(await texte('.liste-fils')));

  // Modérateur : nouveau livre avec fichier, privé puis public.
  await connecter('modo@essai.local');
  await aller('#/biblio?type=livre');
  await attendre("document.querySelector('a[href=\"#/biblio/nouveau?type=livre\"]')", 15000);
  verifier('le modérateur ne voit pas la fiche privée du membre', !/Site privé e2e/.test(await texte('#contenu')));
  await aller('#/biblio/nouveau?type=livre');
  await attendre("document.querySelector('#editeur-bib input[type=file]')", 15000);
  await remplir({ titre: 'Livre e2e' });
  await evaluer("const dt = new DataTransfer(); dt.items.add(new File(['bonjour'], 'livre.pdf', { type: 'application/pdf' })); document.querySelector('#editeur-bib input[type=file]').files = dt.files; return 1;");
  await capture('b5-nouveau-livre');
  await clic('#editeur-bib [type=submit]:not([data-public])');
  await attendre("document.querySelector('.bib-fiche [data-fichier] .bib-lien')", 20000);
  verifier('livre privé, fichier affiché', /Privé/.test(await texte('.bib-attente')) && /livre\.pdf/.test(await texte('[data-fichier]')));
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
  await clic('[data-visible="tous"]');
}
