// Essai de bout en bout (11 déc. 2026 ; accueil « Je peux aussi… », 2 janv. 2027) : « Écouter ma récitation » ▶, sous la carte
// de recherche de l'accueil. Départ : le verset, la plage, la sourate ou la page écrits dans le champ ; sinon le dernier
// verset lu ou 1:1. Sur les résultats, la puce n'est pas montrée : chaque verset a son bouton d'écoute.
export const titre = 'Accueil : « Écouter ma récitation » (verset, plage, sourate, page)';

export default async function (n) {
  const { evaluer, attendre, capture, pause, verifier, aller } = n;
  const etat = () => evaluer("const b = document.querySelector('#ecouter-champ'); return b.hidden ? '' : b.dataset.ecouter;");
  const saisir = async (t) => {
    await evaluer(`const c = document.querySelector('#requete'); c.value = ${JSON.stringify(t)}; c.dispatchEvent(new Event('input', { bubbles: true })); return 1;`);
    await pause(400);
  };

  // 1. Résultats : la puce n'est pas montrée, le verset a son propre bouton.
  await aller('#/q/2:255');
  await attendre("document.querySelector('[data-ecouter=\"2:255\"].ecouter:not(#ecouter-champ)')", 15000);
  verifier('résultats : puce de l\'accueil non montrée', await evaluer("return document.querySelector('#accueil-ecoute').hidden;"));

  // 2. Accueil : hors de la carte de recherche, sans le mot « Réciter ».
  await aller('#/');
  await attendre("!document.querySelector('#accueil-ecoute').hidden && !document.querySelector('#ecouter-champ').hidden", 15000);
  const geo = await evaluer(`const b = document.querySelector('#ecouter-champ'), r = b.getBoundingClientRect(), carte = document.querySelector('.recherche').getBoundingClientRect();
    return { sous: r.top >= carte.bottom - 1, visible: r.width > 0 && r.height > 0, texte: b.textContent };`);
  verifier('puce sous la carte de recherche, référence seule', geo.sous && geo.visible && !/Réciter/.test(geo.texte), JSON.stringify(geo));
  verifier('pas de défilement horizontal', (await evaluer('return document.scrollingElement.scrollWidth;')) <= 420);
  await saisir('2:255');
  verifier('verset 2:255 écrit : départ 2:255', (await etat()) === '2:255', await etat());
  verifier('nom accessible', await evaluer("return document.querySelector('#ecouter-champ').getAttribute('aria-label');") === 'Écouter à partir du verset 2:255');
  await capture('verset');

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
