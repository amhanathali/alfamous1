// Essai de bout en bout : Coran : mot à mot et récitation mot par mot.
// Repris des essais des chantiers (dossier temporaire de Claude) ; lancé par npm run test:e2e.
export const titre = "Coran : mot à mot et récitation mot par mot";

export default async function (n) {
  const { evaluer, attendre, capture, pause, verifier, aller, clic, texte, visible } = n;
  const fiche = (id) => evaluer(`const m = await import('./js/firebase.js'); const { db, F } = await m.firebase(); return (await F.getDoc(F.doc(db, 'audios/${id}'))).data();`);

  const motDit = () => evaluer("return [...document.querySelectorAll('.app-mot')].findIndex((m) => m.classList.contains('dit'));");
  await aller('#/q/1');
  // Récitation d'EveryAyah : tout membre connecté, récitateur par défaut (20 déc. 2026).
  await n.connecter('admin@essai.local');
  await n.attendre("document.querySelector('.compte-moi')", 15000);
  await attendre("document.querySelector('.verset[data-cle=\"1:1\"] .bouton-mam')", 15000);
  verifier('verset : bouton 🎓 mot à mot', (await evaluer("return document.querySelector('.verset[data-cle=\"1:1\"] .bouton-mam').getAttribute('href');")) === '#/apprendre/4?v=1:1&lire=mots');
  await capture('m1-carte');
  await clic('.verset[data-cle="1:1"] .bouton-mam');
  await attendre("document.querySelector('.app-mot.dit')", 15000);
  verifier('lecture lancée seule, adresse sans « lire »', (await evaluer('return location.hash;')) === '#/apprendre/4?v=1:1', await evaluer('return location.hash;'));
  verifier('bouton « ⏸ Pause »', (await texte('[data-app="mots"]')).includes('Pause'));
  const i0 = await motDit();
  await attendre(`[...document.querySelectorAll('.app-mot')].findIndex((m) => m.classList.contains('dit')) > ${i0}`, 15000);
  verifier('les mots se suivent', true, `mot ${i0 + 1} → mot ${(await motDit()) + 1}`);
  await capture('m2-lecture');
  // Pause : le mot en cours devient le départ ; Reprendre repart de lui
  const enCours = await motDit();
  await clic('[data-app="mots"]');
  await pause(300);
  const idxDepart = await evaluer("return [...document.querySelectorAll('.app-mot')].findIndex((m) => m.classList.contains('depart'));");
  verifier('pause : « ▶ Reprendre », mot en cours marqué, ⏮ visible', (await texte('[data-app="mots"]')).includes('Reprendre') && idxDepart === enCours && !(await evaluer("return document.querySelector('[data-app=\"debut\"]').hidden;")), `mot ${enCours + 1}`);
  await clic('[data-app="mots"]');
  await attendre("document.querySelector('.app-mot.dit')", 8000);
  verifier('reprise au même mot', (await motDit()) === enCours, `mot ${(await motDit()) + 1}`);
  // Pendant la lecture, toucher le dernier mot : la lecture y saute
  await clic('.app-mot:last-child .app-lecture');
  await pause(400);
  verifier('mot touché pendant la lecture : saut', (await motDit()) === (await evaluer("return document.querySelectorAll('.app-mot').length - 1;")), `mot ${(await motDit()) + 1}`);
  await clic('[data-app="mots"]');
  // ⏮ Du début ; à l'arrêt, toucher le 3e mot le choisit comme départ
  await clic('[data-app="debut"]');
  verifier('⏮ Du début : « 🔊 Mots », plus de départ', (await texte('[data-app="mots"]')).includes('🔊 Mots') && (await evaluer("return document.querySelector('[data-app=\"debut\"]').hidden && !document.querySelector('.app-mot.depart');")));
  await clic('[data-app="mots"]');
  await attendre("document.querySelector('.app-mot.dit')", 8000);
  verifier('⏮ Du début : la lecture repart du premier mot', (await motDit()) === 0, `mot ${(await motDit()) + 1}`);
  await clic('[data-app="mots"]');
  await clic('[data-app="debut"]');
  await clic('.app-mot:nth-child(3) .app-lecture');
  await pause(200);
  verifier('à l\'arrêt : mot touché = départ', (await evaluer("return [...document.querySelectorAll('.app-mot')].findIndex((m) => m.classList.contains('depart'));")) === 2);
  await capture('m4-depart');
  await clic('[data-app="mots"]');
  await attendre("document.querySelector('.app-mot.dit')", 8000);
  verifier('▶ part du mot choisi', (await motDit()) === 2, `mot ${(await motDit()) + 1}`);
  await clic('[data-app="mots"]');
  await clic('[data-app="debut"]');
  // Récitateur : pause et reprise
  await clic('[data-app="reciter"]');
  await pause(1500);
  await clic('[data-app="reciter"]');
  verifier('récitateur : pause', (await texte('[data-app="reciter"]')).includes('Reprendre'), await texte('[data-app="reciter"]'));
  await clic('[data-app="reciter"]');
  verifier('récitateur : reprise', (await texte('[data-app="reciter"]')).includes('Pause'), await texte('[data-app="reciter"]'));
  await clic('[data-app="reciter"]');
  // Syllabes (bouton « lire ») : les syllabes sont surlignées une à une
  await clic('[data-app="lire"]');
  await attendre("document.querySelector('.app-unite.dite')", 10000);
  verifier('Syllabes : « ⏸ Pause », une syllabe surlignée', (await texte('[data-app="lire"]')).includes('Pause'));
  await clic('[data-app="lire"]');
  // Mot touché, départ des lectures (30 déc. 2026) : chaque cas sur un verset fraîchement ouvert.
  const frais = async (v) => {
    await aller('#/q/1');
    await aller(`#/apprendre/4?v=${v}`);
    await attendre(`document.querySelector('.app-ref')?.textContent === '${v}'`, 10000);
  };
  const toucher = async (rang) => { await clic(`.app-mot:nth-child(${rang}) .app-lecture`); await pause(300); };
  // Clic sur une lecture : rang (dès 0) du premier mot encadré, ou de la première syllabe surlignée.
  const depuis = async (bouton) => {
    await evaluer("window.__premier = null; const v = document.querySelector('.app-verset'); const ms = [...v.querySelectorAll('.app-mot')]; window.__veille?.disconnect(); window.__veille = new MutationObserver(() => { const k = ms.findIndex((m) => m.classList.contains('dit') || m.querySelector('.app-unite.dite')); if (k >= 0 && window.__premier === null) window.__premier = k; }); window.__veille.observe(v, { subtree: true, attributes: true, attributeFilter: ['class'] }); return 1;");
    await clic(`[data-app="${bouton}"]`);
    await attendre('window.__premier !== null', 15000);
    return evaluer('return window.__premier;');
  };
  const marque = () => evaluer("return [...document.querySelectorAll('.app-mot')].findIndex((m) => m.classList.contains('depart'));");
  const sansMarque = async () => (await marque()) === -1 && await evaluer("return document.querySelector('[data-app=\"debut\"]').hidden;");
  const auMot = (k) => attendre(`[...document.querySelectorAll('.app-mot')].findIndex((m) => m.classList.contains('dit')) === ${k}`, 15000);
  const verifierRang = (nom, k, voulu) => verifier(nom, k === voulu, `mot ${k + 1}, attendu ${voulu + 1}`);

  for (const [nom, bouton, v] of [['Normal', 'normale', '1:2'], ['Mots', 'mots', '1:5'], ['Syllabes', 'lire', '1:7']]) {
    await frais(v);
    await toucher(3);
    verifierRang(`cas 1 : 3e mot touché puis « ${nom} »`, await depuis(bouton), 2);
    await clic(`[data-app="${bouton}"]`);
  }
  await frais('1:7');
  await depuis('mots');
  await auMot(1);
  await clic('[data-app="mots"]');
  verifierRang('cas 2 : « Mots » en pause au 2e mot', await marque(), 1);
  await toucher(4);
  verifierRang('cas 2 : 4e mot touché puis « Mots »', await depuis('mots'), 3);
  await clic('[data-app="mots"]');
  await frais('1:7');
  await depuis('mots');
  await auMot(1);
  await clic('[data-app="mots"]');
  const enPause = await marque();
  verifier('cas 3 : en pause, bouton « Reprendre »', (await texte('[data-app="mots"]')).includes('Reprendre'), await texte('[data-app="mots"]'));
  verifierRang('cas 3 : « Mots » reprend au même mot', await depuis('mots'), enPause);
  await auMot(enPause + 1);
  await clic('[data-app="mots"]');
  verifier('cas 3 : en pause plus loin que le premier mot', (await marque()) > 0, `mot ${(await marque()) + 1}`);
  verifierRang('cas 3 : « Mots » en pause puis « Normal »', await depuis('normale'), 0);
  await clic('[data-app="normale"]');
  await frais('1:3');
  await depuis('mots');
  await attendre("document.querySelector('[data-app=\"mots\"]').textContent.includes('🔊 Mots')", 20000);
  verifier('cas 4 : lecture finie, plus de mot marqué', await sansMarque());
  verifierRang('cas 4 : relancée', await depuis('mots'), 0);
  await clic('[data-app="mots"]');
  await frais('1:2');
  await toucher(3);
  await clic('[data-app="debut"]');
  verifier('cas 5 : « Du début » après un mot touché, plus de mot marqué', await sansMarque());
  verifierRang('cas 5 : puis « Mots »', await depuis('mots'), 0);
  await clic('[data-app="mots"]');
  // Cas 6 : changer de lecture sans pause repart du mot touché (début de la lecture en cours), pas du mot en cours.
  await frais('1:7');
  await toucher(3);
  await depuis('mots');
  await auMot(3);
  verifierRang('cas 6 : « Mots » (parti du 3e) puis « Normal » sans pause', await depuis('normale'), 2);
  await clic('[data-app="normale"]');
  // Lecture d'un mot touchée : pas d'erreur
  await clic('.app-mot .app-lecture');
  await pause(500);
  // Fiche du mot
  await aller('#/q/1');
  await attendre("document.querySelector('.verset[data-cle=\"1:2\"] .mot[data-ref]')", 15000);
  await clic('.verset[data-cle="1:2"] .mot[data-ref]');
  await attendre("!document.querySelector('#fiche-mot').hidden", 5000);
  verifier('fiche du mot : « 🎓 Lire ce verset mot à mot »', (await evaluer("return [...document.querySelectorAll('#fiche-mot a')].some((a) => a.getAttribute('href') === '#/apprendre/4?v=1:2&lire=mots');")));
}
