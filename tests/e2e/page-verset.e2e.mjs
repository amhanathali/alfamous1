// Essai de bout en bout (lot J, étape 2, 14 déc. 2026) : translittération d'office sous chaque verset, « Aa » la masque
// (choix gardé : appareil pour un visiteur, compte pour un membre) ; page d'un verset (fil d'Ariane, voisins, aide mot à
// mot établie par Amghar Azemni avec son ampoule) ; bascule 📖 / 💬 / 🌍 sous le champ de recherche.
export const titre = 'Page d\'un verset : translittération et « Aa », fil d\'Ariane, aide mot à mot, bascule de recherche';

export default async function (n) {
  const { evaluer, attendre, capture, pause, verifier, aller, clic, cmd, connecter } = n;
  const carte = '.verset[data-cle="112:1"]';
  const trVisible = (c = carte) => evaluer(`const t = document.querySelector('${c} > .tr'); return !!t && getComputedStyle(t).display !== 'none';`);
  const deconnecter = () => evaluer("const m = await import('./js/firebase.js'); const { auth, A } = await m.firebase(); await A.signOut(auth); return 1;");
  await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await aller('#/');
  await evaluer("localStorage.removeItem('translitMasquee'); localStorage.removeItem('rechercheMode'); return 1;");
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
  await attendre(`document.querySelector('${carte} .mam')`, 15000);
  verifier('fil d\'Ariane : Accueil › Sourate 112 › verset 1, voisin suivant 112:2', await evaluer(
    "const a = document.querySelector('#contenu nav.ariane'); return !!a && /Accueil/.test(a.textContent) && /Sourate 112/.test(a.textContent) && /verset 1/.test(a.textContent) && !!a.querySelector('a[href*=\"112%3A2\"], a[href*=\"112:2\"]');"),
    await evaluer("return document.querySelector('#contenu nav.ariane')?.innerHTML || '';"));
  verifier('aide mot à mot : libellé « établie par Amghar Azemni » et ampoule', await evaluer(
    `const m = document.querySelector('${carte} .mam'); return /Aide mot à mot — établie par Amghar Azemni/.test(m.textContent) && /pas le sens du verset/.test(m.querySelector('template.ampoule-contenu').innerHTML);`));
  verifier('aide mot à mot : un bouton par mot (4)', (await evaluer(`return document.querySelectorAll('${carte} .mam-mot').length;`)) === 4);
  verifier('translittération affichée d\'office', await trVisible());
  verifier('rien ne dépasse à 390 px', await evaluer('return document.documentElement.scrollWidth <= innerWidth;'));
  await capture('pv1-verset');
  await clic(`${carte} .mam-mot`);
  await attendre("!document.querySelector('#fiche-mot').hidden", 10000);
  verifier('un mot touché : sa fiche', /Chercher ce mot/.test(await evaluer("return document.querySelector('#fiche-mot').textContent;")));
  await clic('#fiche-mot .fermer');

  // « Aa » : masque pour tous les versets ; gardé sur l'appareil (visiteur).
  await clic(`${carte} [data-tr]`);
  verifier('« Aa » : translittération masquée', !(await trVisible()) && (await evaluer("return localStorage.getItem('translitMasquee');")) === '1');
  await aller('#/q/112%3A1-4');
  await attendre("document.querySelector('.verset[data-cle=\"112:4\"] > .tr')", 15000);
  verifier('masquée aussi sur les autres versets', !(await trVisible('.verset[data-cle="112:4"]')));
  verifier('plusieurs versets : pas d\'aide mot à mot ni de fil d\'Ariane', !(await evaluer("return !!document.querySelector('#contenu .mam, #contenu nav.ariane');")));
  await capture('pv2-masquee');

  // Membre : le choix va dans son compte (preferences/{uid}) ; sur un autre appareil (stockage vidé), il revient.
  await connecter('membre@essai.local');
  await pause(1500);
  await aller('#/q/112%3A1');
  await attendre(`document.querySelector('${carte} [data-tr]')`, 15000);
  if (await trVisible()) await clic(`${carte} [data-tr]`); // garantit « masquée » avant l'écriture
  await clic(`${carte} [data-tr]`); // affichée
  await clic(`${carte} [data-tr]`); // masquée : écrite dans le compte
  await pause(1500);
  const lu = await evaluer("const m = await import('./js/firebase.js'); const { auth, db, F } = await m.firebase(); const d = await F.getDoc(F.doc(db, 'preferences/' + auth.currentUser.uid)); return d.exists() ? d.data().translitMasquee : null;");
  verifier('membre : choix gardé dans son compte', lu === true, String(lu));
  await evaluer("localStorage.removeItem('translitMasquee'); return 1;");
  await cmd('Page.reload');
  await pause(2500);
  await attendre("document.documentElement.hasAttribute('data-tr-masquee')", 15000);
  verifier('autre appareil (stockage vidé) : le compte remet « masquée »', true);
  // Remise à l'état de départ : affichée, pour les autres scénarios.
  await aller('#/q/112%3A1');
  await attendre(`document.querySelector('${carte} [data-tr]')`, 15000);
  await clic(`${carte} [data-tr]`);
  await pause(1000);
  verifier('« Aa » de nouveau : affichée', await trVisible());
  await deconnecter();
  await evaluer("localStorage.removeItem('translitMasquee'); return 1;");
}
