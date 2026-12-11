// Essai de bout en bout (11 déc. 2026) : bouton Partager (témoignage, application) ; fenêtre de secours sans feuille de partage.
export const titre = 'Partager : un contenu public et l\'application';

export default async function (n) {
  const { evaluer, attendre, capture, verifier, aller, clic, cmd, pause } = n;
  await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await aller('#/');
  // Sans feuille de partage de l'appareil : la fenêtre de secours prend le relais.
  const sansFeuille = "Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); return 1;";
  await evaluer(sansFeuille);

  await aller('#/temoignage/essai-tem-1');
  await attendre("document.querySelector('.art-page [data-partager]')", 15000);
  verifier('témoignage : bouton Partager', await evaluer("return document.querySelector('.art-page [data-partager]').dataset.partager === '#/temoignage/essai-tem-1';"));
  await clic('.art-page [data-partager]');
  await attendre("document.querySelector('#fenetre[open] .partage-lien input')", 5000);
  const f = await evaluer("const f = document.querySelector('#fenetre'); return { url: f.querySelector('.partage-lien input').value, services: [...f.querySelectorAll('[data-service]')].map((a) => a.dataset.service).join(' '), wa: f.querySelector('[data-service=\"whatsapp\"]').href };");
  verifier('fenêtre : lien complet du témoignage', f.url === `${await evaluer('return location.origin;')}/#/temoignage/essai-tem-1`, f.url);
  verifier('fenêtre : WhatsApp, Facebook, X, Telegram, courriel', f.services === 'whatsapp facebook x telegram courriel' && f.wa.includes(encodeURIComponent(f.url)), f.services);
  verifier('pas de défilement horizontal', (await evaluer('return document.scrollingElement.scrollWidth;')) <= 392);
  await capture('partage1-fenetre');
  await clic('#fenetre [data-fermer]');
  await pause(300);

  // Pied de page : la page ouverte, avec son titre.
  await clic('footer.pied [data-partager]');
  await attendre("document.querySelector('#fenetre[open] .partage-lien input')", 5000);
  const pied = await evaluer("const f = document.querySelector('#fenetre'); return [f.querySelector('.partage-lien input').value, f.querySelector('.aide').textContent];");
  verifier('pied de page : partage la page ouverte et son titre', pied[0] === `${await evaluer('return location.origin;')}/#/temoignage/essai-tem-1` && /Témoignage signé/.test(pied[1]), pied.join(' · '));
  await clic('#fenetre [data-fermer]');
  await pause(300);
  // L'application elle-même : À propos.
  await aller('#/apropos');
  await attendre("document.querySelector('.apropos [data-partager]')", 15000);
  await evaluer(sansFeuille);
  await clic('.apropos [data-partager]');
  await attendre("document.querySelector('#fenetre[open] .partage-lien input')", 5000);
  verifier('À propos : partage l\'adresse de l\'application', (await evaluer("return document.querySelector('#fenetre .partage-lien input').value;")) === `${await evaluer('return location.origin;')}/`);
  await capture('partage2-application');
  await clic('#fenetre [data-fermer]');

  // Un contenu privé n'a pas de bouton (note privée : pas de route publique) ; une fiche de verset en a un.
  await aller('#/tafsir/1:1');
  await attendre("document.querySelector('.titre [data-partager]')", 15000);
  verifier('fiche du verset : bouton Partager', await evaluer("return document.querySelector('.titre [data-partager]').dataset.partager.includes('1:1');"));
}
