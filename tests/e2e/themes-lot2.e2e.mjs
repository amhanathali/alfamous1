// Essai de bout en bout : carte des thèmes, lot 2 (H fiche de verset, I fiche de racine, J bloc de l'Atelier, K passage du verset),
// d'abord comme visiteur (la carte est ouverte à tous en lecture depuis le 28 déc. 2026 : tout apparaît), puis comme membre qui se connecte SANS recharger la page (rien ne disparaît),
// à 390 et à 1440 px. La carte de départ est installée par le peuplement des émulateurs. Captures : .e2e-captures/themes-lot2/.
export const titre = 'Carte des thèmes, lot 2 : verset, racine, Atelier, passage du verset (visiteur puis membre, 390 et 1440 px)'; // visiteur : lecture ouverte
export const options = { largeur: 390, hauteur: 900 };

export default async function (n) {
  const { aller, attendre, clic, evaluer, verifier, pause, texte, capture, cmd } = n;
  const taille = (largeur) => cmd('Emulation.setDeviceMetricsOverride', { width: largeur, height: 900, deviceScaleFactor: 1, mobile: largeur < 700 });
  const visible = (sel) => evaluer(`const e = document.querySelector(${JSON.stringify(sel)}); return !!e && !e.hidden && e.getClientRects().length > 0;`);
  const debordement = () => evaluer('return document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;');
  const cadrer = (sel) => evaluer(`document.querySelector(${JSON.stringify(sel)}).scrollIntoView({ block: 'center' }); return 1;`);
  const themeClair = async (nom) => { await evaluer("document.documentElement.dataset.theme = 'clair'; return 1;"); await pause(300); await capture(nom); await evaluer("document.documentElement.dataset.theme = 'sombre'; return 1;"); await pause(200); };
  const RACINE = encodeURIComponent('r:سلم');

  // Depuis le 31 déc. 2026, la ligne « Thème : » d'un verset s'ouvre par le bouton « Thèmes » de sa carte.
  const ouvrirThemes = async () => {
    await attendre("document.querySelector('.verset [data-ouvre=\"themes\"]:not([hidden])')", 30000);
    await evaluer("const b = document.querySelector('.verset [data-ouvre=\"themes\"]:not([hidden])'); if (document.querySelector('.verset-theme').hidden) b.click(); return 1;");
    await attendre("document.querySelector('.verset-theme:not([hidden])')", 30000);
  };

  // ---------- Visiteur (pas de compte) : la carte se lit comme pour un membre ----------
  await aller('#/tafsir/68:35');
  await attendre("document.querySelector('.fiche-tafsir .verset')", 30000);
  await attendre("document.querySelector('[data-crv-mot]')", 30000);
  await pause(1500);
  await ouvrirThemes();
  verifier('H visiteur : la ligne « Thème : » apparaît sur la fiche Tafsir', await visible('.verset-theme'));
  await attendre("!document.querySelector('[data-crv-contexte]').hidden", 30000);
  verifier('K visiteur : le choix « Le passage du verset » apparaît', await visible('[data-crv-contexte]'));
  verifier('visiteur : aucun outil de correction sur la fiche', !(await visible('[data-themes-corriger]')));
  await capture('visiteur-tafsir-390');
  await aller(`#/q/${RACINE}`);
  await attendre("document.querySelector('[data-onglet=amis]')", 30000);
  await pause(1500);
  await attendre("document.querySelector('[data-onglet=\"themes\"]:not([hidden])')", 30000);
  verifier('I visiteur : l\'onglet « Thèmes » apparaît sur la fiche de racine', await visible('[data-onglet="themes"]'));
  await aller('#/q/68:35');
  await attendre("document.querySelector('.verset')", 30000);
  await pause(1500);
  await ouvrirThemes();
  verifier('H visiteur : la ligne « Thème : » apparaît dans Lecture', await visible('.verset-theme'));

  // ---------- Membre : il se connecte sans recharger ----------
  await aller('#/tafsir/68:35');
  await attendre("document.querySelector('[data-crv-mot]')", 30000);
  await n.connecter('membre@essai.local');
  await attendre("document.querySelector('.compte-moi')", 20000);
  await ouvrirThemes();
  const ligne = await texte('.verset-theme');
  verifier('H membre : « Thème : … » apparaît sur la fiche Tafsir sans recharger la page', /Thèmes? :/.test(ligne) && /Voir dans la carte/.test(ligne), ligne);
  verifier('H : chaque thème est une puce-lien, la première à contour épais (thème principal) ; le dernier lien ouvre la carte à ce verset', (await evaluer("const a = [...document.querySelectorAll('.verset-theme a')]; return /^#\\/themes\\?theme=/.test(a[0]?.getAttribute('href')) && a[0].classList.contains('puce-principal') && a.at(-1).getAttribute('href') === '#/themes?q=68:35' && a.length >= 2;")) === true);
  verifier('H : zones touchables de 44 px au moins', (await evaluer("return [...document.querySelectorAll('.verset-theme a')].every((x) => x.getBoundingClientRect().height >= 44);")) === true);
  await attendre("!document.querySelector('[data-crv-contexte]').hidden", 30000);
  verifier('K membre : le choix du contexte apparaît (sans recharger)', await visible('[data-crv-contexte]'));
  await capture('membre-tafsir-390');
  await cadrer('[data-crv-contexte]'); await pause(300); await capture('membre-contexte-390'); await themeClair('membre-contexte-clair-390');
  await taille(1440); await pause(500);
  verifier('H/K à 1440 px : pas de débordement horizontal', !(await debordement()));
  await capture('membre-tafsir-1440');
  await cadrer('[data-crv-contexte]'); await pause(300); await capture('membre-contexte-1440');
  await taille(390); await pause(300);

  // H dans Lecture
  await aller('#/q/68:35');
  await ouvrirThemes();
  verifier('H membre : « Thème : … » dans Lecture', /Thèmes? :/.test(await texte('.verset-theme')));
  await capture('membre-lecture-390');

  // K : le passage du verset, à la place des versets d'avant et d'après
  await aller('#/tafsir/68:35');
  await attendre("document.querySelector('[data-crv-mot]') && !document.querySelector('[data-crv-contexte]').hidden", 30000);
  for (const mot of ['سلم', 'جرم']) { // une case à la fois : la liste est redessinée après chaque choix
    await evaluer(`const c = document.querySelector('[data-crv-mot="${mot}"]'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); return 1;`);
    await pause(400);
  }
  await attendre("!document.querySelector('[data-crv-voir]').disabled", 15000);
  await clic('[data-crv-voir]');
  await attendre("document.querySelector('.croiser-vois')", 20000);
  const voisins = await evaluer("return document.querySelectorAll('.croiser-vois').length;");
  await evaluer("const r = document.querySelector('[name=\"crv-contexte\"][value=\"passage\"]'); r.click(); return 1;");
  await pause(600);
  const passage = await evaluer("return [...document.querySelectorAll('.croiser-vois a')].map((a) => a.textContent);");
  verifier('K : avec « Le passage du verset », le contexte est le passage 34-41 (7 versets, sans 35)', passage.length === 7 && passage.includes('68:34') && passage.includes('68:41') && !passage.includes('68:35'), passage.join(' '));
  verifier('K : par défaut, les versets d\'avant et d\'après (4 versets)', voisins === 4, voisins);
  await capture('membre-passage-390');
  await taille(1440); await pause(500);
  verifier('K à 1440 px : pas de débordement horizontal', !(await debordement()));
  await capture('membre-passage-1440');
  await taille(390); await pause(300);
  // le choix est gardé quand on revient sur la page
  await aller('#/tafsir/68:35');
  await attendre("document.querySelector('[data-crv-mot]') && !document.querySelector('[data-crv-contexte]').hidden", 30000);
  verifier('K : le choix « passage » est gardé au retour sur la page', await evaluer("return document.querySelector('[name=\"crv-contexte\"][value=\"passage\"]').checked;"));

  // I : les thèmes d'une racine
  await aller(`#/q/${RACINE}`);
  await attendre("document.querySelector('[data-onglet=\"themes\"]') && !document.querySelector('[data-onglet=\"themes\"]').hidden", 40000);
  await clic('[data-onglet="themes"]');
  await attendre("document.querySelector('#o-themes .themes-racine li')", 15000);
  const themes = await texte('#o-themes');
  verifier('I membre : onglet « Thèmes » avec des thèmes, des nombres de versets et la mise en garde', /verset/.test(themes) && /ne prouve pas le sens d’un mot/.test(themes), themes.slice(0, 160));
  verifier('I : le premier thème ouvre la carte', /^#\/themes\?theme=[a-z]{3}$/.test(await evaluer("return document.querySelector('#o-themes .themes-racine a').getAttribute('href');")));
  await capture('membre-racine-390'); await themeClair('membre-racine-clair-390');
  await taille(1440); await pause(500);
  verifier('I à 1440 px : pas de débordement horizontal', !(await debordement()));
  await capture('membre-racine-1440');
  await taille(390); await pause(300);

  // J : le bloc « Thèmes des passages » du dossier de l'Atelier
  const ecrire = (t) => evaluer(`const t = document.querySelector('textarea[name="texte"]'); t.value = ${JSON.stringify(t)}; t.dispatchEvent(new Event('input', { bubbles: true })); return 1;`);
  const rassembler = async () => {
    await clic('[data-rassembler]');
    await attendre("(document.querySelector('textarea.dossier')?.value || '').includes('FIN DU DOSSIER') || document.querySelector('.message.erreur') || document.querySelector('#fenetre')?.open", 90000);
    await pause(500);
    return evaluer("return document.querySelector('textarea.dossier')?.value || '';");
  };
  await aller('#/atelier');
  await attendre("document.querySelector('[data-genre=\"texte\"]')", 30000); // le champ long est sous le choix « Un texte »
  await clic('[data-genre="texte"]');
  await attendre("document.querySelector('textarea[name=\"texte\"]')", 30000);
  await ecrire('Je veux comprendre le verset 68:35.');
  await attendre("document.querySelector('[data-option=\"themes\"]')", 20000);
  verifier('J : la case « Les thèmes des passages » existe et est décochée au départ', (await evaluer("return document.querySelector('[data-option=\"themes\"]').checked;")) === false);
  await cadrer('[data-option="themes"]'); await pause(300); await capture('membre-atelier-case-390'); await themeClair('membre-atelier-case-clair-390');
  await clic('[data-option="themes"]');
  await pause(500);
  verifier('J : cocher la case n\'ouvre aucune fenêtre (la copie de versets n\'écoute plus les cases de l\'Atelier)', !(await evaluer("return !!document.querySelector('#fenetre')?.open;")));
  // Le dossier seul est mesuré ici : « Aucune consigne » (les consignes sont installées par le peuplement).
  await attendre("document.querySelector('[data-consigne-tache]')", 30000);
  await evaluer("const s = document.querySelector('[data-consigne-tache]'); s.value = 'aucune'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1;");
  await pause(500);
  let dossier = await rassembler();
  const debut = dossier.indexOf('## Thèmes des passages');
  verifier('J : case cochée, le dossier d\'un verset contient le bloc « Thèmes des passages » et la mise en garde', debut > 0 && /ne prouvent pas le sens d'un mot/.test(dossier) && /### Les versets du dossier/.test(dossier), dossier.slice(debut, debut + 160));
  verifier('J : ce dossier tient dans les 40 000 caractères, sans être allégé', dossier.length <= 40000 && !dossier.includes('## Dossier allégé'), dossier.length);
  await evaluer(`const d = document.querySelector('.atelier-voir'); d.open = true; const t = d.querySelector('textarea'); t.scrollIntoView({ block: 'start' }); t.scrollTop = t.scrollHeight * ${debut} / ${dossier.length} - 20; return 1;`); await pause(300);
  await capture('membre-atelier-dossier-390');
  await taille(1440); await pause(500);
  verifier('J à 1440 px : pas de débordement horizontal', !(await debordement()));
  await cadrer('[data-option="themes"]'); await pause(300); await capture('membre-atelier-case-1440');
  await taille(390); await pause(300);
  // case décochée : plus de bloc
  await clic('[data-option="themes"]'); await pause(300);
  dossier = await rassembler();
  verifier('J : case décochée, aucune trace du bloc dans le dossier', dossier.includes('FIN DU DOSSIER') && !dossier.includes('Thèmes des passages'));
  // gros dossier (la racine سلم) : le bloc est le premier retiré, et le dossier le dit
  await ecrire('Je veux comprendre le verset 68:35 et la racine سلم.');
  await clic('[data-option="themes"]'); await pause(300);
  dossier = await rassembler();
  const phrase = dossier.indexOf('Alfamous a retiré, dans cet ordre : ');
  verifier('J : dossier trop long : le bloc « Thèmes des passages » est le premier retiré, et le dossier le dit', dossier.includes('## Dossier allégé') && phrase > 0 && dossier.slice(phrase + 36, phrase + 80).startsWith('le bloc « Thèmes des passages »') && !dossier.includes('## Thèmes des passages'), dossier.slice(phrase, phrase + 140));
}
