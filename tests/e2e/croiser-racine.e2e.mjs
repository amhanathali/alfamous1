// Essai de bout en bout : panneau « Croiser les mots » d'une racine (croiser les mots, lot C, 25 déc. 2026).
// Lancé par npm run test:e2e (jamais sans l'accord de l'auteur).
export const titre = 'Croiser une racine : mots, voisins, racine étudiée refusée, Tout choisir, reprise en session';

export default async function (n) {
  const { aller, attendre, evaluer, clic, pause, verifier } = n;
  await aller(`#/q/${encodeURIComponent('r:سلم')}`);
  await attendre("document.querySelector('[data-onglet=amis]')", 30000);
  await clic('[data-onglet=amis]');
  await attendre("document.querySelector('.croiser [data-cr-liste] .croiser-mot')", 20000);
  verifier('aucun bouton d\'hypothèse tant qu\'aucun mot n\'est choisi', (await evaluer("return document.querySelectorAll('.croiser-hyp').length;")) === 0);
  await evaluer("document.querySelector('[data-cr-liste] [data-cr-mot=\"أمن\"]').click(); const f = document.querySelector('[data-cr-ajout]'); f.elements.mot.value = 'كفر'; f.requestSubmit(); return 1;");
  await pause(400);
  verifier('2 mots choisis, 2 jeux de boutons d\'hypothèse', (await evaluer("return document.querySelectorAll('[data-cr-choisis] .croiser-mot').length;")) === 2 && (await evaluer("return document.querySelectorAll('.croiser-hyp').length;")) === 2);
  await evaluer("const f = document.querySelector('[data-cr-ajout]'); f.elements.mot.value = 'سلم'; f.requestSubmit(); return 1;");
  await pause(300);
  verifier('la racine étudiée est refusée avec un message clair', (await evaluer("return document.querySelector('[data-cr-msg]').textContent;")).includes('racine que tu étudies'));
  verifier('et n\'entre pas dans les mots', (await evaluer("return document.querySelectorAll('[data-cr-choisis] .croiser-mot').length;")) === 2);
  await clic('[data-cr-voir]');
  await pause(500);
  verifier('liste des versets croisés avec « Tout choisir »', await evaluer("return document.querySelectorAll('.croiser-v').length > 10 && !!document.querySelector('[data-cr-res] .sel-liste');"));
  await clic('[data-cr-res] [data-sel-tout]');
  await pause(400);
  verifier('Tout choisir : pastilles « automatique »', (await evaluer("return document.querySelectorAll('.croiser-puce.auto').length;")) > 10);
  await evaluer("const r = document.querySelector('#croiser-voisins'); r.value = '5'; r.dispatchEvent(new Event('input', { bubbles: true })); return 1;");
  await pause(600);
  verifier('versets voisins joints, marqués « pour le contexte »', await evaluer("return document.querySelectorAll('.croiser-vois').length > 0 && document.querySelector('.croiser-vois').textContent.includes('pour le contexte');"));
  verifier('les choix automatiques suivent la nouvelle liste', (await evaluer("return document.querySelectorAll('.croiser-puce.auto').length;")) > 10);
  await evaluer('location.reload(); return 1;');
  await attendre("document.querySelector('[data-onglet=amis]')", 30000);
  await clic('[data-onglet=amis]');
  await attendre("document.querySelector('.croiser [data-cr-choisis] .croiser-mot')", 20000);
  verifier('mots, voisins et liste repris après rechargement', (await evaluer("return document.querySelectorAll('[data-cr-choisis] .croiser-mot').length;")) === 2 && (await evaluer("return document.querySelector('#croiser-voisins').value;")) === '5' && (await evaluer("return document.querySelectorAll('.croiser-v').length;")) > 0);
}
