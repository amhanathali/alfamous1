// Essai de bout en bout : Infobulles et clavier au premier plan ; Aide ; À propos ; menu 🎵.
// Repris des essais des chantiers (dossier temporaire de Claude) ; lancé par npm run test:e2e.
export const titre = "Infobulles et clavier au premier plan ; Aide ; À propos ; menu 🎵";

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, verifier, clic, texte, visible } = n;
  async function cliquer(sel) { // vrai clic au centre (passe par le hit-testing)
    const c = await evaluer(`const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 };`);
    for (const type of ['mousePressed', 'mouseReleased']) await cmd('Input.dispatchMouseEvent', { type, x: c.x, y: c.y, button: 'left', clickCount: 1 });
    await pause(250);
  }
  const devant = (sel) => evaluer(`const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; const r = el.getBoundingClientRect(); const x = document.elementFromPoint(r.x + r.width / 2, r.y + Math.min(20, r.height / 2)); return el === x || el.contains(x);`);

  await cmd('Page.navigate', { url: 'http://localhost:5050/#/sons/b' });

  await attendre("document.querySelectorAll('.son-syllabe').length === 7", 15000);
  verifier('fil d\'Ariane : Accueil › Apprendre › Les sons (fiche d\'un son)', /Apprendre/.test(await evaluer("return document.querySelector('#ariane').textContent;")) && await evaluer("return !!document.querySelector('#ariane a[href=\"#/sons\"]') && !document.querySelector('#sous-menu, #sous-menu-2');"));
  await evaluer("const m = await import('./js/firebase.js'); const { auth, A } = await m.firebase(); await A.signInWithEmailAndPassword(auth, 'membre@essai.local', 'essai123'); return 1;");
  await attendre("document.querySelector('#syl-a [data-sons=\"enregistrer\"]')", 15000);
  await cliquer('#syl-a [data-sons="enregistrer"]');
  await attendre("document.querySelector('#fenetre[open] input[name=\"syllabe\"] ~ .bouton-aide')");
  await cliquer('#fenetre input[name="syllabe"] ~ .bouton-aide');
  await attendre("document.querySelector('.infobulle')");
  verifier('infobulle dans la fenêtre et visible devant elle', await evaluer("return document.querySelector('.infobulle').parentElement === document.querySelector('#fenetre');") && await devant('.infobulle'));
  await capture('13-infobulle-fenetre');
  await cliquer('.infobulle .fermer-bulle');
  // Clavier puis infobulle : la dernière ouverte passe devant.
  await cliquer('#fenetre input[name="syllabe"] ~ .bouton-clavier');
  await attendre("!document.querySelector('.clavier-ar').hidden");
  await cliquer('#fenetre input[name="syllabe"] ~ .bouton-aide');
  await attendre("document.querySelector('.infobulle')");
  const z = await evaluer("return [Number(document.querySelector('.clavier-ar').style.zIndex), Number(document.querySelector('.infobulle').style.zIndex)];");
  verifier('clavier puis infobulle : zmax + 1, l\'infobulle devant le clavier', z[1] > z[0] && await devant('.infobulle'), z.join(' < '));
  await cliquer('.infobulle .fermer-bulle');
  await cliquer('#fenetre .fenetre-bas [data-fermer]');
  await pause(300);
  verifier('fenêtre fermée : infobulle et clavier fermés', await evaluer("return !document.querySelector('.infobulle') && document.querySelector('.clavier-ar').hidden && !document.querySelector('#fenetre').open;"));

  await evaluer("location.hash = '#/aide'; return 1;");
  await attendre("document.querySelector('.aide-sommaire')", 8000);
  const nb = await evaluer("return [document.querySelectorAll('.aide-rubrique').length, document.querySelectorAll('.aide-rubrique h3').length, document.querySelectorAll('.aide-sommaire [data-aide-vers]').length];");
  verifier('Aide : 6 rubriques (une par entrée du menu), sous-rubriques, sommaire', nb[0] === 6 && nb[1] >= 30 && nb[2] === nb[0] + nb[1], nb.join(' / '));
  verifier('Aide : ordre du menu', (await evaluer("return [...document.querySelectorAll('.aide-rubrique')].map((s) => s.id).join(' ');")) === 'aide-recherche aide-tafsir aide-biblio aide-aide aide-moi aide-outils');
  verifier('Aide : réflexion « De la lettre au texte » dans Apprendre › Les sons', /proton/.test(await evaluer("let t = '', el = [...document.querySelectorAll('#aide-biblio h3')].find((h) => h.textContent === 'Apprendre › Les sons').nextElementSibling; while (el && el.tagName !== 'H3') { t += el.textContent; el = el.nextElementSibling; } return t;")));
  verifier('Aide : tutoiement', !/\b(vous|votre)\b/i.test(await evaluer("return document.querySelector('.aide-page').textContent;")));
  verifier('Aide : rubriques fermées à l\'arrivée', (await evaluer("return document.querySelectorAll('details.aide-rubrique[open]').length;")) === 0);
  const carte = await evaluer("const c = document.querySelector('.carte-menu'); const { liensCarte } = await import('./js/aide-textes.js'); return c ? [c.querySelectorAll('a').length === liensCarte().length, c.scrollWidth > c.clientWidth, !!c.querySelector('a[href=\"#/aide/faq\"]'), !!(document.querySelector('.aide-sommaire').compareDocumentPosition(c) & 4)] : null;");
  verifier('carte du menu après le sommaire : tous ses liens, FAQ', carte && carte[0] && carte[2] && carte[3], JSON.stringify(carte));
  await evaluer("document.querySelector('.aide-sommaire a[data-aide-vers=\"biblio-5\"]').scrollIntoView({ block: 'center' }); return 1;");
  await pause(300);
  await cliquer('.aide-sommaire a[data-aide-vers="biblio-5"]');
  await pause(1800);
  verifier('sommaire : ouvre la rubrique et défile jusqu\'à la sous-rubrique, adresse inchangée', (await evaluer("return location.hash;")) === '#/aide' && await evaluer("const t = document.querySelector('#aide-biblio-5'); const r = t.getBoundingClientRect(); return t.closest('details').open && r.top >= 0 && r.top < 400;"));
  verifier('pas de défilement horizontal (Aide)', (await evaluer('return document.scrollingElement.scrollWidth;')) <= 420);
  await evaluer("window.scrollTo(0, 0); return 1;");
  await capture('14b-carte-menu');
  await evaluer("document.querySelector('.carte-menu a[href=\"#/aide/faq\"]').click(); return 1;");
  await attendre("location.hash === '#/aide/faq' && document.querySelector('.faq')", 8000);
  const m = await evaluer("return [document.querySelectorAll('.methode-etapes > li').length, document.querySelectorAll('.je-veux tbody tr').length, document.querySelectorAll('details.faq').length];");
  verifier('Méthode : 6 étapes, Je veux… (15 lignes), FAQ (11 questions)', m[0] === 6 && m[1] === 15 && m[2] === 11, m.join(' / '));
  await evaluer("document.querySelectorAll('details.faq')[8].scrollIntoView({ block: 'center' }); return 1;");
  await pause(300);
  await cliquer('details.faq:nth-of-type(9) summary');
  verifier('FAQ : une question s\'ouvre au clic', await evaluer("return document.querySelectorAll('details.faq')[8].open && /historique/.test(document.querySelectorAll('details.faq')[8].textContent);"));
  verifier('pas de défilement horizontal (Méthode)', (await evaluer('return document.scrollingElement.scrollWidth;')) <= 420);
  await capture('14c-methode');
  await evaluer("location.hash = '#/aide'; return 1;");
  await attendre("document.querySelector('.aide-sommaire')", 8000);
  await capture('14-aide');
  await evaluer("document.querySelector('.titre a[href=\"#/apropos\"]').click(); return 1;");
  await attendre("location.hash === '#/apropos' && document.querySelector('.apropos')", 8000);
  verifier('À propos : chokr et kofr, champ de recherche caché', /chokr/.test(await evaluer("return document.querySelector('.apropos').textContent;")) && (await evaluer("return document.documentElement.dataset.vue;")) === 'autre');
  verifier('pied de page : lien À propos', await evaluer("return !!document.querySelector('footer a[href=\"#/apropos\"]');"));
  await capture('15-apropos');
}
