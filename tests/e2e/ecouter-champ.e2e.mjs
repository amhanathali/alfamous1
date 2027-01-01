// Essai de bout en bout (11 déc. 2026) : recherche principale — bouton ▶ Écouter dans le champ quand la saisie
// désigne un verset, une plage, une sourate ou une page ; sinon (mot, racine, vide), le dernier verset lu ou 1:1
// (20 déc. 2026 : « Réciter » n'est plus masqué) ; sans chevauchement.
export const titre = 'Recherche principale : ▶ Écouter dans le champ (verset, plage, sourate, page)';

export default async function (n) {
  const { evaluer, attendre, capture, pause, verifier, aller } = n;
  const etat = () => evaluer("const b = document.querySelector('#ecouter-champ'); return b.hidden ? '' : b.dataset.ecouter;");
  const saisir = async (t) => {
    await evaluer(`const c = document.querySelector('#requete'); c.value = ${JSON.stringify(t)}; c.dispatchEvent(new Event('input', { bubbles: true })); return 1;`);
    await pause(400);
  };

  // 1. Verset ouvert par l'adresse : le champ est rempli par le routeur, le bouton apparaît.
  await aller('#/q/2:255');
  await attendre("document.querySelector('[data-ecouter=\"2:255\"].ecouter:not(#ecouter-champ)')", 15000);
  await attendre("!document.querySelector('#ecouter-champ').hidden", 5000).catch(() => {});
  verifier('verset 2:255 (adresse) : bouton dans le champ', (await etat()) === '2:255', await etat());
  verifier('nom accessible', await evaluer("return document.querySelector('#ecouter-champ').getAttribute('aria-label');") === 'Écouter à partir du verset 2:255');

  // Page de résultats (31 déc. 2026) : la rangée du bas est dans le volet de recherche, qu'on ouvre.
  await evaluer("document.querySelector('#bouton-options').click(); return 1;"); await pause(400);
  // 2. Pas de chevauchement : depuis le 15 déc. 2026, ▶ est dans la rangée du bas de la carte de recherche (à gauche), sous le champ de saisie.
  const geo = await evaluer(`const r = (s) => document.querySelector(s)?.getBoundingClientRect();
    const b = r('#ecouter-champ'), carte = r('.recherche'), c = r('.recherche .champ'), bas = r('.rangee-bas');
    return { dansCarte: b.left >= carte.left && b.right <= carte.right && b.top >= carte.top && b.bottom <= carte.bottom,
      sousChamp: b.top >= c.bottom - 1, dansRangee: b.top >= bas.top - 1 && b.bottom <= bas.bottom + 1, visible: b.width > 0 && b.height > 0 };`);
  verifier('bouton dans la carte de recherche, rangée du bas', geo.dansCarte && geo.dansRangee && geo.visible, JSON.stringify(geo));
  verifier('le bouton ne recouvre pas le champ de saisie', geo.sousChamp, JSON.stringify(geo));
  verifier('pas de défilement horizontal', (await evaluer('return document.scrollingElement.scrollWidth;')) <= 420);
  await capture('verset');
  await evaluer("document.querySelector('#bouton-options').click(); return 1;"); await pause(300);

  // 3. Saisie au clavier : plage, sourate, page, puis mot et racine (rien lu : départ 1:1).
  await saisir('2:1-5');
  verifier('plage 2:1-5 : départ 2:1', (await etat()) === '2:1', await etat());
  await saisir('2.5');
  verifier('notation décimale 2.5 : départ 2:5', (await etat()) === '2:5', await etat());
  await saisir('2.1-5');
  verifier('plage décimale 2.1-5 : départ 2:1', (await etat()) === '2:1', await etat());
  await saisir('2,5');
  verifier('virgule 2,5 : départ 2:5', (await etat()) === '2:5', await etat());
  await saisir('36');
  verifier('sourate 36 : départ 36:1', (await etat()) === '36:1', await etat());
  await saisir('p 3');
  verifier('page 3 : départ 2:6', (await etat()) === '2:6', await etat());
  verifier('page : nom accessible', /la page 3/.test(await evaluer("return document.querySelector('#ecouter-champ').getAttribute('aria-label');")));
  await capture('page');
  await saisir('r:ktb');
  verifier('racine : départ 1:1', (await etat()) === '1:1', await etat());
  await saisir('lumière');
  verifier('mot : départ 1:1', (await etat()) === '1:1', await etat());
  await saisir('2:999');
  verifier('verset inexistant : départ 1:1', (await etat()) === '1:1', await etat());
  await saisir('');
  verifier('champ vide : départ 1:1', (await etat()) === '1:1', await etat());

  // 4. Le clic ouvre la fenêtre de lecture (lecture, voix de l'appareil ou message si l'écoute est fermée).
  await saisir('1:1');
  await evaluer("document.querySelector('#ecouter-champ').click(); return 1;");
  await attendre("!document.querySelector('#lecteur').hidden", 8000).catch(() => {});
  verifier('clic : fenêtre de lecture ouverte', await evaluer("return !document.querySelector('#lecteur').hidden;"));
  await capture('clic');

  // 5. Le routeur vide le champ (autre vue de Lecture) : le bouton reste, sur le dernier verset lu.
  await evaluer("document.querySelector('#lecteur [data-l=\"fermer\"]')?.click(); return 1;");
  await aller('#/');
  await pause(500);
  verifier('accueil : bouton toujours là', /^\d+:\d+$/.test(await etat()), await etat());
}
