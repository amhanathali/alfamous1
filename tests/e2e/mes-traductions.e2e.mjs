// Essai de bout en bout (11 déc. 2026 ; lot J, étape 2, 14 déc.) : Tafsir › Mes données › Mes traductions : trois au
// plus ; elles forment la rangée grise « Traductions (pour comparer) » sous chaque verset (plus de menu dans l'en-tête).
export const titre = 'Mes traductions : trois au plus, dans la rangée « Traductions » sous chaque verset';

export default async function (n) {
  const { evaluer, attendre, capture, verifier, aller, clic, cmd, texte, pause } = n;
  const rangee = () => evaluer("return [...document.querySelectorAll('.verset[data-cle=\"112:1\"] .rangee-trad [data-trad-lire]')].map((b) => b.dataset.tradLire).join(' ');");
  const voirVerset = async () => {
    await aller('#/q/112%3A1');
    await attendre("document.querySelector('.verset[data-cle=\"112:1\"] .rangee-trad')", 15000);
  };
  await aller('#/');
  await evaluer("localStorage.removeItem('alfamous1.traductionsTanzil'); localStorage.removeItem('traduction'); return 1;");
  await cmd('Page.reload');
  await pause(1500);
  await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  verifier('plus de menu de traduction dans l\'en-tête', !(await evaluer("return !!document.querySelector('#traduction');")));
  await aller('#/tafsir/donnees/traductions');
  await attendre("document.querySelectorAll('[data-trad-choix]').length === 16", 20000);
  verifier('trois cochées, les autres bloquées', await evaluer("return document.querySelectorAll('[data-trad-choix]:checked').length === 3 && document.querySelectorAll('[data-trad-choix]:disabled').length === 13;"));
  verifier('lien vers Tanzil', await evaluer("return !!document.querySelector('[data-traductions] a[href=\"https://tanzil.net/trans/\"]');"));
  verifier('rien ne dépasse à 390 px', await evaluer('return document.documentElement.scrollWidth <= innerWidth;'));
  await capture('t1-choix');
  await voirVerset();
  verifier('visiteur, au départ : trois pastilles sous le verset', (await rangee()) === 'fr.hamidullah en.yusufali ber.mensur', await rangee());
  await aller('#/tafsir/donnees');
  await attendre("document.querySelector('[data-trad-choix=\"en.yusufali\"]')", 15000);
  await clic('[data-trad-choix="en.yusufali"]');
  await attendre("document.querySelector('[data-traductions] b')?.textContent === '2 sur 3'", 5000);
  await clic('[data-trad-choix="ar.muyassar"]');
  await attendre("document.querySelector('[data-traductions] b')?.textContent === '3 sur 3'", 5000);
  await cmd('Page.reload');
  await pause(1500);
  await voirVerset();
  verifier('choix gardé après rechargement, rangée refaite', (await rangee()) === 'fr.hamidullah ber.mensur ar.muyassar', await rangee());
  await clic('.verset[data-cle="112:1"] [data-trad-lire="ar.muyassar"]');
  await attendre("/[\\u0600-\\u06FF]/.test(document.querySelector('.verset[data-cle=\"112:1\"] .rangee-trad .texte-r')?.textContent || '')", 15000);
  verifier('texte arabe de droite à gauche', await evaluer("return getComputedStyle(document.querySelector('.verset[data-cle=\"112:1\"] .rangee-trad .texte-r')).direction === 'rtl';"), await texte('.rangee-trad'));
  await clic('.verset[data-cle="112:1"] [data-trad-lire="ar.muyassar"]');
  verifier('second clic : la traduction se referme', !(await evaluer("return !!document.querySelector('.verset[data-cle=\"112:1\"] .rangee-trad .lecture-r');")));
  await capture('t2-rangee');
  // Ouverte, une traduction arabe va sur sa ligne, alignée à droite (14 déc. 2026).
  await clic('.verset[data-cle="112:1"] [data-trad-lire="ar.muyassar"]');
  await attendre("document.querySelector('.verset[data-cle=\"112:1\"] .rangee-trad .texte-rtl')", 15000);
  verifier('traduction arabe : sur sa ligne, alignée à droite', await evaluer("const t = document.querySelector('.verset[data-cle=\"112:1\"] .rangee-trad .texte-rtl'); const s = getComputedStyle(t); return s.display === 'block' && s.textAlign === 'right' && s.direction === 'rtl';"));
  await evaluer("document.querySelector('.verset[data-cle=\"112:1\"] .rangee-trad').scrollIntoView({ block: 'center' }); return 1;");
  await capture('t3-arabe');
  // « Choisir mes traductions » sous le verset : une fenêtre (× et Fermer), on reste sur le verset.
  await clic('.verset[data-cle="112:1"] [data-choisir-traductions]');
  await attendre("document.querySelector('#fenetre[open] [data-trad-choix]')", 5000);
  verifier('fenêtre : les 16 traductions, × et Fermer, adresse inchangée', await evaluer("const f = document.querySelector('#fenetre[open]'); return f.querySelectorAll('[data-trad-choix]').length === 16 && !!f.querySelector('.fermer[data-fermer]') && !!f.querySelector('.fenetre-bas [data-fermer]') && location.hash === '#/q/112%3A1';"));
  await clic('#fenetre [data-trad-choix="en.yusufali"]');
  await attendre("document.querySelector('#fenetre [data-traductions] b')?.textContent === '3 sur 3' || document.querySelector('#fenetre [data-traductions] b')?.textContent === '2 sur 3'", 5000);
  await capture('t4-fenetre');
  await clic('#fenetre .fenetre-bas [data-fermer]');
  await pause(500);
  verifier('Fermer : retour au verset, rangée refaite', await evaluer("return !document.querySelector('#fenetre[open]') && location.hash === '#/q/112%3A1' && !!document.querySelector('.verset[data-cle=\"112:1\"] .rangee-trad');"));
}
