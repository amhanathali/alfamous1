// Essai de bout en bout (11 déc. 2026) : Tafsir › Mes données › Mes traductions : trois au plus, remplissent le menu de l'en-tête.
export const titre = 'Mes traductions : trois au plus, dans le menu de l\'en-tête';

export default async function (n) {
  const { evaluer, attendre, capture, verifier, aller, clic, cmd, texte, pause } = n;
  const menu = () => evaluer("return [...document.querySelectorAll('#traduction optgroup[label=\"Tanzil\"] option')].map((o) => o.value).join(' ');");
  const changer = (v) => evaluer(`const s = document.querySelector('#traduction'); s.value = '${v}'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1;`);
  await aller('#/');
  await evaluer("localStorage.removeItem('alfamous1.traductionsTanzil'); localStorage.removeItem('traduction'); return 1;");
  await cmd('Page.reload');
  await pause(1500);
  await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await aller('#/tafsir/donnees/traductions');
  await attendre("document.querySelectorAll('[data-trad-choix]').length === 16", 20000);
  verifier('visiteur, au départ : trois traductions', (await menu()) === 'fr.hamidullah en.yusufali ber.mensur', await menu());
  verifier('trois cochées, les autres bloquées', await evaluer("return document.querySelectorAll('[data-trad-choix]:checked').length === 3 && document.querySelectorAll('[data-trad-choix]:disabled').length === 13;"));
  verifier('lien vers Tanzil', await evaluer("return !!document.querySelector('[data-traductions] a[href=\"https://tanzil.net/trans/\"]');"));
  verifier('rien ne dépasse à 390 px', await evaluer('return document.documentElement.scrollWidth <= innerWidth;'));
  await capture('t1-choix');
  await changer('en.yusufali');
  await pause(800);
  await aller('#/tafsir/donnees');
  await attendre("document.querySelector('[data-trad-choix=\"en.yusufali\"]')", 15000);
  await clic('[data-trad-choix="en.yusufali"]');
  await attendre("document.querySelector('[data-traductions] b')?.textContent === '2 sur 3'", 5000);
  verifier('traduction ouverte retirée : No Comment', await evaluer("return document.querySelector('#traduction').value === '' && localStorage.getItem('traduction') === '';"));
  await clic('[data-trad-choix="ar.muyassar"]');
  await attendre("document.querySelector('[data-traductions] b')?.textContent === '3 sur 3'", 5000);
  verifier('menu refait', (await menu()) === 'fr.hamidullah ber.mensur ar.muyassar', await menu());
  await cmd('Page.reload');
  await pause(1500);
  await attendre("document.querySelectorAll('#traduction optgroup[label=\"Tanzil\"] option').length === 3", 20000);
  verifier('choix gardé après rechargement', (await menu()) === 'fr.hamidullah ber.mensur ar.muyassar', await menu());
  await changer('ar.muyassar');
  await aller('#/q/112%3A1');
  await attendre("document.querySelector('.verset .pied-boutons button')", 15000);
  await clic('.verset .pied-boutons button');
  await attendre("/[\\u0600-\\u06FF]/.test(document.querySelector('.interp-item.tanzil .com-texte')?.textContent || '')", 15000);
  verifier('texte arabe de droite à gauche', await evaluer("return getComputedStyle(document.querySelector('.interp-item.tanzil .com-texte')).direction === 'rtl';"), await texte('.interp-item.tanzil'));
}
