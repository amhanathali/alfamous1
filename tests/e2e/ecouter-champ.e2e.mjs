// Essai de bout en bout (11 déc. 2026) : recherche principale — bouton ▶ Écouter dans le champ quand la saisie
// désigne un verset, une plage, une sourate ou une page ; absent pour un mot ou une racine ; sans chevauchement.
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

  // 2. Pas de chevauchement : ▶ dans le champ, à gauche de l'ampoule, et le texte s'arrête avant lui.
  const geo = await evaluer(`const r = (s) => document.querySelector(s)?.getBoundingClientRect();
    const b = r('#ecouter-champ'), c = r('#requete'), a = r('.recherche .bouton-aide.ampoule'), x = r('#effacer');
    const pad = parseFloat(getComputedStyle(document.querySelector('#requete')).paddingRight);
    return { dedans: b.left >= c.left && b.right <= c.right && b.top >= c.top && b.bottom <= c.bottom,
      avantAmpoule: !a || !a.width || b.right <= a.left + 1, avantCroix: b.right <= x.left + 1, texte: c.right - pad <= b.left + 1 };`);
  verifier('bouton dans le champ', geo.dedans, JSON.stringify(geo));
  verifier('bouton à gauche de l’ampoule et de la croix', geo.avantAmpoule && geo.avantCroix, JSON.stringify(geo));
  verifier('le texte saisi ne passe pas sous le bouton', geo.texte, JSON.stringify(geo));
  verifier('pas de défilement horizontal', (await evaluer('return document.scrollingElement.scrollWidth;')) <= 420);
  await capture('verset');

  // 3. Saisie au clavier : plage, sourate, page, puis mot et racine (bouton absent).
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
  verifier('racine : pas de bouton', (await etat()) === '');
  await saisir('lumière');
  verifier('mot : pas de bouton', (await etat()) === '');
  await saisir('2:999');
  verifier('verset inexistant : pas de bouton', (await etat()) === '');
  await saisir('');
  verifier('champ vide : pas de bouton', (await etat()) === '');

  // 4. Le clic ouvre la fenêtre de lecture (lecture, voix de l'appareil ou message si l'écoute est fermée).
  await saisir('1:1');
  await evaluer("document.querySelector('#ecouter-champ').click(); return 1;");
  await attendre("!document.querySelector('#lecteur').hidden", 8000).catch(() => {});
  verifier('clic : fenêtre de lecture ouverte', await evaluer("return !document.querySelector('#lecteur').hidden;"));
  await capture('clic');

  // 5. Le routeur vide le champ (autre vue de Lecture) : le bouton disparaît.
  await evaluer("document.querySelector('#lecteur [data-l=\"fermer\"]')?.click(); return 1;");
  await aller('#/');
  await pause(500);
  verifier('accueil : pas de bouton', (await etat()) === '');
}
