// Essai de bout en bout (1er janv. 2027) : le menu « Aller vers » de la barre du bas, visiteur puis membre, à 375 px.
export const titre = 'Menu « Aller vers » : idées de projets et Mes notes, lignes accessibles à 375 px';

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, verifier, aller, connecter } = n;
  const taille = (height) => cmd('Emulation.setDeviceMetricsOverride', { width: 375, height, deviceScaleFactor: 1, mobile: true });
  const ouvrir = async (hash) => {
    await evaluer(`location.hash = ${JSON.stringify(hash)}; return 1;`); await pause(900);
    await evaluer("if (document.querySelector('#volet-projet a.bp-lien')?.offsetParent) return 1; document.querySelector('[data-bp=loupe]').click(); return 1;");
    await attendre("document.querySelector('#volet-projet a.bp-lien')", 10000);
  };
  const lignes = () => evaluer("return [...document.querySelectorAll('#volet-projet a.bp-lien')].map((a) => a.lastElementChild.textContent).join(' | ');");
  const fermer = () => evaluer("document.querySelector('#volet-projet [data-bp-fermer]')?.click(); return 1;");
  // Chaque ligne : 44 px au moins, et atteignable en faisant défiler le volet (jamais cachée sous la barre).
  const accessibles = () => evaluer(`const v = document.querySelector('#volet-projet'); const barre = document.querySelector('#barre-projet').getBoundingClientRect();
    return [...v.querySelectorAll('a.bp-lien')].every((a) => { a.scrollIntoView({ block: 'nearest' }); const r = a.getBoundingClientRect();
      return r.height >= 43.5 && r.top >= 0 && r.bottom <= barre.top + 1 && a.contains(document.elementFromPoint(r.left + 20, r.top + r.height / 2)); })
      && document.documentElement.scrollWidth <= innerWidth;`);

  await taille(667);
  await aller('#/lexique');
  await ouvrir('#/lexique');
  verifier('visiteur : idées de projets, sans Mes notes ni Mes projets', (await lignes()) === 'Recherche | Les sourates | La bibliothèque | Les articles | Atelier d’interprétation | Le lexique | Carte des thèmes | Les versets | Idées de projets', await lignes());
  await fermer();

  await connecter('membre@essai.local');
  await ouvrir('#/aide');
  verifier('membre : trois rubriques, dans l’ordre du menu', (await lignes()) === 'Recherche | Les sourates | La bibliothèque | Les articles | Atelier d’interprétation | Le lexique | Carte des thèmes | Les versets | Mes notes | Mes projets | Idées de projets', await lignes());
  for (const h of [667, 568]) {
    await taille(h); await pause(300);
    verifier(`375 × ${h} : les lignes sont lisibles et accessibles`, await accessibles());
    await evaluer("document.querySelector('#volet-projet').scrollTop = 0; return 1;");
    await capture(`menu-375x${h}`);
  }
  await fermer();
  await ouvrir('#/idees');
  verifier('la page ouverte est marquée (idées)', await evaluer("return document.querySelector('#volet-projet a[aria-current=page]')?.getAttribute('href') === '#/idees';"));
  await fermer();
  await ouvrir('#/notes');
  verifier('Mes notes marquée sur Mes notes', await evaluer("return document.querySelector('#volet-projet a[aria-current=page]')?.getAttribute('href') === '#/notes';"));
}
