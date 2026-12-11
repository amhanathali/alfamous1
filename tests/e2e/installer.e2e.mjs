// Essai de bout en bout (11 déc. 2026) : « Installer Alfamous » selon l'appareil ; jamais dans l'application installée.
export const titre = 'Installer Alfamous : iPhone, Chrome, application installée';

export default async function (n) {
  const { evaluer, attendre, capture, verifier, aller, clic, cmd, pause, texte } = n;
  const recharger = async () => { await cmd('Page.reload'); await pause(1500); await attendre("document.querySelector('#menu a')", 15000); };
  const visible = () => evaluer("return !document.querySelector('#installation').hidden;");
  await aller('#/');
  await attendre("document.querySelector('#menu a')", 15000);
  // Chrome : fausse invitation du navigateur.
  await evaluer("const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = async () => { window.invite = 1; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(e); return 1;");
  verifier('Chrome : bandeau', await visible());
  await clic('#installation [data-installer-app]');
  await pause(300);
  verifier('Chrome : invitation du navigateur, puis bandeau retiré', await evaluer('return window.invite === 1;') && !(await visible()));
  // iPhone.
  await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await cmd('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1', platform: 'iPhone' });
  await recharger();
  verifier('iPhone : bandeau sur l\'accueil, rien ne dépasse', await visible() && await evaluer('return document.documentElement.scrollWidth <= innerWidth;'));
  await capture('i1-bandeau');
  await aller('#/lexique');
  verifier('pas sur les autres pages', !(await visible()));
  await aller('#/');
  await clic('#installation [data-installer-app]');
  await attendre("document.querySelector('#fenetre[open] .etapes-installer')", 5000);
  verifier('iPhone : mode d\'emploi', /Sur l'écran d'accueil/.test(await texte('#fenetre')));
  await capture('i2-mode-emploi');
  await clic('#fenetre [data-installer-refus="tard"]');
  verifier('Plus tard : fenêtre fermée, bandeau caché', !(await visible()) && await evaluer("return !document.querySelector('#fenetre').open;"));
  await recharger();
  verifier('Plus tard : gardé après rechargement', !(await visible()));
  await aller('#/apropos');
  await attendre("document.querySelector('#hors-ligne [data-installer-app]')", 15000);
  verifier('À propos : bouton toujours là', true);
  // Application installée.
  await evaluer("localStorage.removeItem('alfamous1.installer'); return 1;");
  await cmd('Page.addScriptToEvaluateOnNewDocument', { source: "Object.defineProperty(navigator, 'standalone', { get: () => true });" });
  await aller('#/');
  await recharger();
  verifier('application installée : jamais de bandeau', !(await visible()));
  await aller('#/apropos');
  await attendre("/Application installée/.test(document.querySelector('#hors-ligne')?.textContent || '')", 15000);
  verifier('application installée : pas de bouton dans À propos', await evaluer("return !document.querySelector('#hors-ligne [data-installer-app]');"));
}
