// Essai de bout en bout (lot J, étape 2, 14 déc. 2026 ; affichage des sections, 16 déc. 2026) : translittération dans une
// section pliable sous chaque verset (ouverte d'office, sans bouton « Aa ») ; page d'un verset (fil d'Ariane, voisins, aide
// mot à mot établie par Amghar Azemni, un mot par ligne, section pliable) ; bascule 📖 / 💬 / 🌍 sous le champ de recherche.
export const titre = 'Page d\'un verset : sections pliables (translittération, aide mot à mot), fil d\'Ariane, bascule de recherche';

export default async function (n) {
  const { evaluer, attendre, capture, pause, verifier, aller, clic, cmd } = n;
  const carte = '.verset[data-cle="112:1"]';
  const trVisible = (c = carte) => evaluer(`const t = document.querySelector('${c} .sec-tr > .tr'); return !!t && t.closest('details')?.open !== false && t.offsetParent !== null && getComputedStyle(t).display !== 'none';`); // un <details> fermé garde offsetParent dans Chrome récent : on lit aussi « open »
  await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await aller('#/');
  await evaluer("localStorage.removeItem('rechercheMode'); return 1;");
  await cmd('Page.reload');
  await pause(1500);

  // Choix de l'espace sous le champ (« dans 📖 Le Coran ▾ ») : 📖 Le Coran par défaut ; plus de menu de traduction.
  await attendre("document.querySelector('#mode-bouton')", 15000);
  await clic('#mode-bouton');
  verifier('menu des espaces : trois choix, 📖 Le Coran coché', (await evaluer("return [...document.querySelectorAll('#modes-menu button')].map((b) => (b.getAttribute('aria-checked') === 'true' ? '*' : '') + b.dataset.mode).join(' ');")) === '*coran interpretations lexique');
  await clic('#modes-menu [data-mode="coran"]');
  verifier('plus de menu « No Comment »', !(await evaluer("return !!document.querySelector('#traduction');")));

  // Page d'un verset.
  await aller('#/q/112%3A1');
  await attendre(`document.querySelector('${carte} .sec-mam')`, 15000);
  verifier('fil d\'Ariane : Accueil › Sourate 112 › verset 1, voisin suivant 112:2', await evaluer(
    "const a = document.querySelector('#contenu nav.ariane'); return !!a && /Accueil/.test(a.textContent) && /Sourate 112/.test(a.textContent) && /verset 1/.test(a.textContent) && !!a.querySelector('a[href*=\"112%3A2\"], a[href*=\"112:2\"]');"),
    await evaluer("return document.querySelector('#contenu nav.ariane')?.innerHTML || '';"));
  verifier('aide mot à mot : section pliable, fermée par défaut, libellé « établie par Amghar Azemni » et ampoule', await evaluer(
    `const m = document.querySelector('${carte} details.sec-mam'); return !!m && !m.open && /Aide mot à mot — établie par Amghar Azemni/.test(m.querySelector('summary').textContent) && /pas le sens du verset/.test(m.querySelector('template.ampoule-contenu').innerHTML);`));
  verifier('translittération : section pliable, fermée par défaut, sans bouton « Aa »', !(await trVisible()) && !(await evaluer(`return !!document.querySelector('[data-tr], .bouton-aa');`)));
  await clic(`${carte} details.sec-mam > summary`);
  verifier('aide mot à mot dépliée : un mot par ligne (4 lignes, en colonne)', await evaluer(`const mots = [...document.querySelectorAll('${carte} .mam-mot')]; return mots.length === 4 && mots.every((b) => b.getBoundingClientRect().width > 200) && mots[1].getBoundingClientRect().top > mots[0].getBoundingClientRect().top;`));
  await clic(`${carte} .sec-tr > summary`);
  verifier('translittération dépliée au clic', await trVisible());
  verifier('rien ne dépasse à 390 px', await evaluer('return document.documentElement.scrollWidth <= innerWidth;'));
  await capture('pv1-verset');
  await clic(`${carte} .mam-mot`);
  await attendre("!document.querySelector('#fiche-mot').hidden", 10000);
  verifier('un mot touché : sa fiche', /Chercher ce mot/.test(await evaluer("return document.querySelector('#fiche-mot').textContent;")));
  await clic('#fiche-mot .fermer');

  // Pliage local : la translittération de ce verset se plie ; les autres versets ne bougent pas.
  await clic(`${carte} .sec-tr > summary`);
  verifier('translittération pliée (ce verset seulement)', !(await trVisible()) && (await evaluer(`return document.querySelector('${carte} details.sec-tr').open === false;`)));
  await aller('#/q/112%3A1-4');
  await attendre("document.querySelector('.verset[data-cle=\"112:4\"] .sec-tr > .tr')", 15000);
  verifier('les autres versets ne bougent pas (translittération fermée chez eux)', !(await trVisible('.verset[data-cle="112:4"]')));
  verifier('plusieurs versets : pas d\'aide mot à mot ni de fil d\'Ariane', !(await evaluer("return !!document.querySelector('#contenu .mam-mot, #contenu nav.ariane');")));
  await capture('pv2-plusieurs');
  // Remise à l'état de départ : dépliée.
  await aller('#/q/112%3A1');
  await attendre(`document.querySelector('${carte} .sec-tr > summary')`, 15000);
  await clic(`${carte} .sec-tr > summary`);
  await pause(500);
  verifier('translittération de nouveau dépliée', await trVisible());
}
