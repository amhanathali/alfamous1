// Essai de bout en bout (lot J, étape 4, 14 déc. 2026) : « Forum » devient « Discussions » partout ; nouvelles adresses
// #/discussions et #/discussion/<id> ; les anciennes (#/forum, #/fil/<id>) y renvoient sans entrée dans l'historique.
export const titre = 'Discussions : nouveau nom, nouvelles adresses, anciennes adresses renvoyées';

export default async function (n) {
  const { evaluer, attendre, capture, verifier, aller, cmd, pause } = n;
  await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });

  // Ancienne adresse de la liste : renvoyée.
  await aller('#/forum');
  await attendre("location.hash === '#/discussions' && document.querySelector('.filtre-forum')", 15000);
  verifier('#/forum → #/discussions', true);
  verifier('titre « 🗨️ Discussions », plus de « Forum » dans la page', await evaluer("return /Discussions/.test(document.querySelector('#contenu h1').textContent) && !/Forum|forum/.test(document.querySelector('#contenu').innerText);"),
    await evaluer("return document.querySelector('#contenu').innerText.slice(0, 300);"));
  verifier('fil d\'Ariane : Accueil › Lire ce que d\'autres ont écrit › Discussions', /Discussions/.test(await evaluer("return document.querySelector('#ariane [aria-current]')?.textContent || '';")));
  verifier('lignes vers #/discussion/<id>', await evaluer("const a = [...document.querySelectorAll('.liste-fils a.fil-ligne')]; return a.length > 0 && a.every((x) => x.getAttribute('href').startsWith('#/discussion/'));"));
  await capture('d1-liste');

  // Ancienne adresse d'une discussion (liens déjà partagés, notifications enregistrées) : renvoyée.
  await aller('#/fil/essai-f1');
  await attendre("location.hash === '#/discussion/essai-f1' && document.querySelector('.fil-tete h1')", 15000);
  verifier('#/fil/<id> → #/discussion/<id>', true);
  verifier('titre de l\'onglet sans « Forum »', !/Forum/.test(await evaluer('return document.title;')), await evaluer('return document.title;'));
  verifier('fil d\'Ariane : Discussions est un lien', await evaluer("return !!document.querySelector('#ariane a[href=\"#/discussions\"]');"));
  // Sous un verset : la ligne « Discussions : … ».
  await aller('#/q/112%3A1');
  await attendre("document.querySelector('.verset[data-cle=\"112:1\"] .bouton-int')", 15000);
  await evaluer("document.querySelector('.verset[data-cle=\"112:1\"] .bouton-int').click(); return 1;");
  await attendre("document.querySelector('.verset[data-cle=\"112:1\"] .forum-verset span')", 15000);
  await pause(300);
  verifier('sous le verset : « Discussions : … »', /^Discussions :/.test(await evaluer("return document.querySelector('.verset[data-cle=\"112:1\"] .forum-verset span').textContent;")),
    await evaluer("return document.querySelector('.verset[data-cle=\"112:1\"] .forum-verset').textContent;"));
}
