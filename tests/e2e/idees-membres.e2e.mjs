// Essai de bout en bout : « Idées des membres » (1er janv. 2027) — privée, publiée, vue par un visiteur, masquée, supprimée.
export const titre = 'Idées des membres : ajouter, publier, visiteur, masquer, projet, supprimer';

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, verifier } = n;
  const base = `http://localhost:${process.env.PORT || 5050}/`;
  const clic = (sel) => evaluer(`document.querySelector(${JSON.stringify(sel)}).click(); return 1;`);
  const compte = async (email) => {
    await evaluer(`const m = await import('./js/firebase.js'); const { auth, A } = await m.firebase(); ${email ? `await A.signInWithEmailAndPassword(auth, '${email}', 'essai123')` : 'await A.signOut(auth)'}; return 1;`);
    await pause(1200);
  };
  const ouvrir = async () => {
    await evaluer("if (document.querySelector('#fenetre').open) document.querySelector('#fenetre').close(); location.hash = '#/'; return 1;");
    await pause(300);
    await evaluer("location.hash = '#/idees'; return 1;");
    await attendre("document.querySelector('[data-rub=\"membres\"] .idees-liste, [data-rub=\"membres\"] p.message:not([role=status])')", 15000);
    await evaluer("document.querySelector('[data-rub=\"membres\"]').open = true; return 1;");
  };
  const ligne = "document.querySelector('[data-rub=\"membres\"] .idees-ligne')";

  await cmd('Page.navigate', { url: `${base}#/idees` });
  await attendre("document.querySelector('[data-rub=\"membres\"]')", 15000);
  // Un petit fichier d'idées, installé par l'admin : « Reprendre dans le fichier » en a besoin.
  await compte('admin@essai.local');
  await evaluer("const d = await import('./js/idees-donnees.js'); await d.installerIdees({ intro: 'i', chapeau: 'c', ouverture: [], comment: [], rubriques: [{ n: 1, titre: 'Rubrique d’essai' }], idees: {} }); return 1;");
  await compte('membre@essai.local');
  await ouvrir();
  verifier('membre : « Ajouter une idée », pas « Ajouter au fichier »', await evaluer("return !!document.querySelector('[data-idees=\"ajouter-mienne\"]') && !document.querySelector('[data-idees=\"ajouter\"]');"));
  await clic('[data-idees="ajouter-mienne"]');
  await attendre("document.querySelector('#fenetre[open] form')");
  verifier('« Elle sera privée » : une indication, pas une erreur', await evaluer("const f = document.querySelector('#fenetre form'); return /Elle sera privée/.test(f.querySelector('.aide')?.textContent || '') && !f.querySelector('.form-msg').textContent;"));
  await evaluer("const f = document.querySelector('#fenetre form'); f.titre.value = 'Idée d’essai salām (سلام)'; f.refs.value = '2.16'; f.question.value = 'Que dit 2.16 ?'; f.querySelector('[type=submit]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] [data-membre=\"publier\"]')", 15000);
  verifier('enregistrée : privée, dite dans la fenêtre', await evaluer("return /Privée/.test(document.querySelector('#fenetre').textContent);"));
  await capture('idee-privee');
  await compte(null);
  await ouvrir();
  verifier('visiteur : la privée n’apparaît pas', await evaluer(`return !${ligne};`));
  await compte('membre@essai.local');
  await ouvrir();
  verifier('liste : badge « privée »', await evaluer(`return /privée/.test(${ligne}?.textContent || '');`));
  await evaluer(`${ligne}.click(); return 1;`);
  await attendre("document.querySelector('#fenetre[open] [data-membre=\"publier\"]')");
  await clic('[data-membre="publier"]');
  await attendre("document.querySelector('#fenetre[open] [data-membre=\"retirer\"]')", 15000);
  await clic('#fenetre [data-commencer]');
  await attendre("/Projet créé/.test(document.querySelector('#fenetre h2')?.textContent || '')", 20000);
  verifier('« Commencer ce projet » marche sur une idée de membre', true);
  await compte(null);
  await ouvrir();
  verifier('visiteur : publiée, avec le nom de l’auteur', await evaluer(`return /par Membre Essai/.test(${ligne}?.textContent || '');`));
  await capture('idee-publiee-visiteur');
  await compte('admin@essai.local');
  await ouvrir();
  await evaluer(`${ligne}.click(); return 1;`);
  await attendre("document.querySelector('#fenetre[open] [data-membre=\"masquer\"]')");
  verifier('admin : Masquer et « Reprendre dans le fichier » (s’il y a un fichier), jamais Modifier', await evaluer("return !document.querySelector('#fenetre [data-membre=\"modifier\"]') && !document.querySelector('#fenetre [data-modifier]');"));
  await clic('[data-membre="reprendre"]');
  await attendre("document.querySelector('#fenetre[open] [data-idees-form]')");
  verifier('Reprendre : formulaire prérempli, rubrique à choisir', await evaluer("const f = document.querySelector('#fenetre form'); return /salām/.test(f.titre.value) && f.refs.value === '2.16' && !!f.r;"));
  await clic('#fenetre [type="submit"]');
  await attendre("/Rubrique d’essai/.test(document.querySelector('.idees')?.textContent || '') && !document.querySelector('#fenetre').open", 15000);
  verifier('copie dans le fichier : son auteur est cité, l’idée du membre reste', await evaluer("const d = await import('./js/idees-donnees.js'); const f = (await d.lireIdees({ forcer: true })).fiche; return Object.values(f.idees).some((i) => i.note === 'Idée proposée par Membre Essai.') && !!document.querySelector('[data-rub=\"membres\"] .idees-ligne');"));
  for (const [largeur, height] of [[320, 700], [1280, 900]]) {
    await cmd('Emulation.setDeviceMetricsOverride', { width: largeur, height, deviceScaleFactor: 1, mobile: largeur < 700 });
    await evaluer("document.querySelector('[data-rub=\"membres\"]').open = true; document.querySelector('[data-rub=\"membres\"]').scrollIntoView(); return 1;");
    await pause(400);
    await capture(`idees-${largeur}-liste`);
    await evaluer(`${ligne}.click(); return 1;`);
    await attendre("document.querySelector('#fenetre[open] [data-membre=\"masquer\"]')");
    await pause(600);
    await capture(`idees-${largeur}-fenetre-admin`);
    verifier(`pas de défilement horizontal à ${largeur} px`, await evaluer('return document.scrollingElement.scrollWidth <= innerWidth;'));
    if (largeur === 320) await evaluer("document.querySelector('#fenetre').close(); return 1;");
  }
  await cmd('Emulation.setDeviceMetricsOverride', { width: 420, height: 900, deviceScaleFactor: 1, mobile: true });
  await clic('[data-membre="masquer"]');
  await attendre("document.querySelector('#fenetre[open] [data-membre=\"reafficher\"]')", 15000);
  await compte(null);
  await ouvrir();
  verifier('visiteur : masquée, elle n’apparaît plus', await evaluer(`return !${ligne};`));
  await compte('membre@essai.local');
  await ouvrir();
  verifier('auteur : voit « masquée »', await evaluer(`return /masquée/.test(${ligne}?.textContent || '');`));
  await evaluer(`${ligne}.click(); return 1;`);
  await attendre("document.querySelector('#fenetre[open] [data-membre=\"modifier\"]')");
  await clic('[data-membre="modifier"]');
  await attendre("document.querySelector('#fenetre[open] [data-supprimer]')");
  await clic('#fenetre [data-supprimer]');
  await attendre("document.querySelector('#fenetre[open] [data-oui]')");
  await clic('#fenetre [data-oui]');
  await attendre(`!document.querySelector('#fenetre').open && !${ligne}`, 15000);
  verifier('supprimée par son auteur', true);
  await clic('[data-idees="ajouter-mienne"]');
  await attendre("document.querySelector('#fenetre[open] form')");
  verifier('pas de défilement horizontal', await evaluer('return document.scrollingElement.scrollWidth <= innerWidth;'));
  await capture('idee-formulaire');
}
