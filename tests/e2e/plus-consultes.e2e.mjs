// Essai de bout en bout (11 déc. 2026) : « Les mots en chiffres » (l'accueil jusqu'au lot J), « Les plus consultés » : une rubrique à la fois, même vide.
export const titre = 'Les plus consultés : une rubrique à la fois';

export default async function (n) {
  const { evaluer, attendre, capture, pause, verifier, aller, clic, cmd, texte } = n;
  // Consultations : un verset, une ressource vidéo, un article.
  for (const [h, sel] of [['#/q/2%3A255', '.verset, [data-ref]'], ['#/biblio/essai-bib-2', '.bib-fiche'], ['#/article/essai-le-mot-ahad', '.art-page'], ['#/sons', '#contenu h1']]) {
    await aller(h);
    await attendre(`document.querySelector('${sel}')`, 15000);
    await pause(1500);
  }
  await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await aller('#/stats'); // « Les mots en chiffres » (lot J : ce n'est plus l'accueil)
  await attendre("document.querySelector('#palmares [data-palmares]')", 20000);
  const noms = await evaluer("return [...document.querySelectorAll('[data-palmares]')].map((b) => b.textContent).join(' ');");
  verifier('onze rubriques', noms === 'Versets Recherches Lexique Discussions Témoignages Articles Livres Audio Vidéo Sites Iqraʾ', noms);
  verifier('Versets ouvert seul', /2:255/.test(await texte('#palmares ol')) && await evaluer("return document.querySelectorAll('#palmares ol').length === 1 && document.querySelectorAll('[data-palmares].actif').length === 1;"), await texte('#palmares ol'));
  await capture('p1-versets');
  await clic('[data-palmares="video"]');
  verifier('Vidéo', /Lire le Coran par le Coran/.test(await texte('#palmares ol')) && !/2:255/.test(await texte('#palmares')), await texte('#palmares'));
  await capture('p2-video');
  await clic('[data-palmares="iqra"]');
  verifier('Iqraʾ : page Sons comptée, avec son lien', await evaluer("return !!document.querySelector('#palmares ol a[href=\"#/sons\"]');"), await texte('#palmares'));
  await clic('[data-palmares="articles"]');
  verifier('Articles', /aḥad/.test(await texte('#palmares ol')));
  await clic('[data-palmares="audio"]');
  verifier('Audio vide', /Rien pour l'instant/.test(await texte('.palmares-vide')));
  await clic('[data-palmares="audio"]');
  verifier('retouchée : repliée', await evaluer("return !document.querySelector('#palmares ol, .palmares-vide');"));
  verifier('rien ne dépasse à 390 px', await evaluer('return document.documentElement.scrollWidth <= innerWidth;'));
}
