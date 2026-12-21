// Essai de bout en bout : menu ☰ et accueil qui guide (lot J, étape 1, 14 déc. 2026 ; maquette v3 validée,
// docs/maquettes/accueil-guide.html). Une seule liste (src/js/services.js) donne les tuiles, le menu ☰ et le pied de page ;
// les nombres des tuiles sont calculés à partir des données ; bandeaux de sous-pages remplacés par le fil d'Ariane (étape 3).
export const titre = 'Menu ☰ et accueil qui guide : tuiles, compteurs calculés, pied de page, téléphone';

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, verifier, aller, clic, connecter } = n;
  // Fil d'Ariane (lot J, étape 3 : remplace le second bandeau) : son texte, vide quand il est caché.
  const sous = () => evaluer("const s = document.querySelector('#ariane'); return s.hidden ? '' : s.textContent.replace(/\\s+/g, ' ').trim();");
  const tuiles = () => evaluer("return [...document.querySelectorAll('#accueil-tuiles .acc-tuile')].map((t) => t.getAttribute('href') || t.dataset.service || t.dataset.compte).join(' ');");
  const familles = () => evaluer("return [...document.querySelectorAll('#accueil-tuiles h2')].map((h) => h.textContent.trim()).join(' | ');");
  const uneLigne = () => evaluer("const r = [...document.querySelectorAll('.entete-haut > *')].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect()); return Math.max(...r.map((x) => x.top)) - Math.min(...r.map((x) => x.top)) < 12 && document.documentElement.scrollWidth <= innerWidth;");

  // ---------- Visiteur, téléphone (390 px) ----------
  await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await aller('#/');
  await attendre("document.querySelector('#accueil-tuiles .acc-tuile') && !document.querySelector('#accueil-tete').hidden", 15000);
  await pause(500);
  verifier('accueil : « Bienvenue » au-dessus de la recherche, en-tête non collé', await evaluer("return /Bienvenue/.test(document.querySelector('#accueil-tete h1').textContent) && getComputedStyle(document.querySelector('.entete')).position === 'relative' && !!(document.querySelector('#accueil-tete').compareDocumentPosition(document.querySelector('#formulaire')) & 4);"));
  verifier('page réécrite : le champ de recherche reste (pas déplacé dans la page)', await evaluer("const c = document.querySelector('#contenu'); const avant = c.innerHTML; c.innerHTML = ''; const ok = !!document.querySelector('#requete'); c.innerHTML = avant; return ok;"));
  verifier('barre de recherche : entiers et qui se suivent avec 💡, plus de choix d\'espace', await evaluer("const o = document.querySelector('.barre-recherche'); return !document.querySelector('#modes-menu, #mode-bouton') && /entiers/.test(o.textContent) && /qui se suivent/.test(o.textContent) && o.querySelectorAll('.ampoule-titre').length === 2;"));
  verifier('Réciter toujours visible, champ vide : départ 1:1', await evaluer("const b = document.querySelector('#ecouter-champ'); return !b.hidden && /Réciter/.test(b.textContent) && b.dataset.ecouter === '1:1';"));
  verifier('« Apprendre à lire » ; les exemples de recherche ont quitté l\'accueil (ils sont dans Les mots en chiffres)', await evaluer("return !document.querySelector('.acc-exemples') && !!document.querySelector('.acc-apprendre a[href=\"#/apprendre\"]');"));
  verifier('visiteur : familles Lire, Écrire et échanger, Apprendre, Écrire moi aussi', (await familles()) === '📖 Lire | ✍️ Écrire et échanger | 🎓 Apprendre | ✍️ Écrire moi aussi', await familles());
  verifier('visiteur : ni Mes notes, ni réglages en tuiles ; « Créer mon compte »', !/#\/notes|#\/moi|traductions/.test(await tuiles()) && /inscription/.test(await tuiles()), await tuiles());
  verifier('visiteur : pas de fil d\'Ariane sur l\'accueil, plus de bandeau', (await sous()) === '' && !(await evaluer("return !!document.querySelector('#sous-menu, #sous-menu-2');")));
  verifier('390 px : en-tête sur une ligne, rien ne déborde', await uneLigne());
  verifier('390 px : tuiles sur deux colonnes', await evaluer("const t = [...document.querySelectorAll('#accueil-tuiles .acc-tuiles')][0].children; return t[0].getBoundingClientRect().top === t[1].getBoundingClientRect().top && t[2].getBoundingClientRect().top > t[0].getBoundingClientRect().top;"));
  // Compteurs calculés : lexique et versets interprétés (données d'essai).
  await attendre("/définition/.test(document.querySelector('[data-compte-service=\"lexique\"] .acc-nb')?.textContent || '')", 15000);
  verifier('compteur du lexique calculé (pas de « dont … à moi » pour un visiteur)', await evaluer("const t = document.querySelector('[data-compte-service=\"lexique\"] .acc-nb').textContent; return /^\\d+ définitions?$/.test(t);"), await evaluer("return document.querySelector('[data-compte-service=\"lexique\"] .acc-nb').textContent;"));
  await capture('menu1-accueil-visiteur');

  // Menu ☰ : tiroir, « Se connecter » en tête, une seule entrée Discussions, réglages et aide.
  await clic('#bouton-menu');
  await pause(300);
  verifier('☰ ouvre le tiroir', await evaluer("return !document.querySelector('#menu').hidden && document.querySelector('#bouton-menu').getAttribute('aria-expanded') === 'true';"));
  verifier('accueil : le tiroir s\'ouvre sous ☰, visible à l\'écran, par-dessus la page', await evaluer("const r = document.querySelector('#menu').getBoundingClientRect(), b = document.querySelector('#bouton-menu').getBoundingClientRect(); const x = r.left + 20, y = r.top + 20; return r.top >= b.bottom - 2 && r.top < innerHeight / 2 && document.querySelector('#menu').contains(document.elementFromPoint(x, y));"), await evaluer("const r = document.querySelector('#menu').getBoundingClientRect(), b = document.querySelector('#bouton-menu').getBoundingClientRect(); const e = document.elementFromPoint(r.left + 20, r.top + 20); return JSON.stringify({ r: [r.top, r.left, r.height], b: b.bottom, h: innerHeight, e: e?.className + ' ' + e?.tagName, z: getComputedStyle(document.querySelector('.entete')).zIndex, p: getComputedStyle(document.querySelector('.entete')).position });"));
  // Récents (19 déc. 2026) : section en tête du tiroir, puis « Se connecter », puis les familles.
  verifier('tiroir : section « Récents » (3 à 5 commandes) en tête, puis « Se connecter »', await evaluer("const m = document.querySelector('#menu'); const r = m.firstElementChild; const n = r.querySelectorAll('a').length; return r.classList.contains('tiroir-recents') && /Récents/.test(r.querySelector('h4').textContent) && n >= 3 && n <= 5 && r.nextElementSibling.dataset.compte === 'connexion';"));
  verifier('tiroir du visiteur : Récents sans « Mes notes » (réservée aux membres)', await evaluer("const r = document.querySelector('#menu .tiroir-recents'); return !r.querySelector('a[href=\"#/notes\"]');"));
  verifier('tiroir : une seule entrée Discussions, aucune « Forum »', await evaluer("const t = document.querySelector('#menu').textContent; return (t.match(/Discussions/g) || []).length === 1 && !/Forum/.test(t);"));
  verifier('tiroir : Interprétations Tanzil, À propos, Contact ; thème', await evaluer("const m = document.querySelector('#menu'); return !!m.querySelector('a[href=\"#/tafsir/donnees/traductions\"]') && !!m.querySelector('a[href=\"#/apropos\"]') && !!m.querySelector('a[href=\"#/contact\"]') && !!m.querySelector('[data-theme-basculer]');"));
  verifier('tiroir dans l\'écran (390 px)', await evaluer("const r = document.querySelector('#menu').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth;"));
  verifier('tiroir : familles repliées sur l\'accueil, menu court (une ligne par famille)', await evaluer("const d = [...document.querySelectorAll('#menu details.tiroir-famille')]; return d.length >= 4 && d.every((x) => !x.open) && document.querySelector('#menu').scrollHeight <= document.querySelector('#menu').clientHeight + 2;"));
  await clic('#menu details[data-famille="aide"] > summary');
  verifier('toucher une famille la déplie', await evaluer("return document.querySelector('#menu details[data-famille=\"aide\"]').open && !!document.querySelector('#menu details[data-famille=\"aide\"] a[href=\"#/apropos\"]').offsetParent;"));
  verifier('titre de famille distinct des commandes : bandeau en capitales, commandes décalées à droite', await evaluer("const s = document.querySelector('#menu details[data-famille=\"aide\"] > summary'), a = document.querySelector('#menu a[href=\"#/apropos\"]'); return getComputedStyle(s).textTransform === 'uppercase' && a.getBoundingClientRect().left >= s.getBoundingClientRect().left + 20;"));
  await clic('#menu details[data-famille="coran"] > summary');
  await pause(200);
  verifier('plusieurs sections peuvent rester ouvertes : Lire et Info+', await evaluer("const o = [...document.querySelectorAll('#menu details[open]')].map((d) => d.dataset.famille).join(' '); return o === 'coran aide';"),
    await evaluer("return [...document.querySelectorAll('#menu details[open]')].map((d) => d.dataset.famille).join(' ');"));
  verifier('Réglages et Info+ séparés ; pas d\'entrée Articles ni « Partager une ressource »', await evaluer("const m = document.querySelector('#menu'); const t = [...m.querySelectorAll('summary')].map((s) => s.textContent).join(' | '); return /Réglages/.test(t) && /Info\\+/.test(t) && !m.querySelector('.tiroir-famille a[href=\"#/articles\"], .tiroir-famille a[href=\"#/biblio/proposer\"]');"));
  await capture('menu2-tiroir-visiteur');
  await evaluer("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); return 1;");
  verifier('Échap ferme le tiroir', await evaluer("return document.querySelector('#menu').hidden;"));
  await clic('#bouton-menu');
  await clic('#menu a[href="#/sourates"]');
  await attendre("document.querySelectorAll('.grille-sourates a').length === 114", 10000);
  verifier('un lien du tiroir ouvre la page et ferme le tiroir', await evaluer("return document.querySelector('#menu').hidden && document.querySelector('#menu a.actif')?.getAttribute('href') === '#/sourates';"));
  verifier('hors de l\'accueil : salutation cachée, en-tête collé, recherche cachée sur cette page', await evaluer("return document.querySelector('#accueil-tete').hidden && getComputedStyle(document.querySelector('.entete')).position === 'sticky' && getComputedStyle(document.querySelector('#formulaire')).display === 'none';"));
  verifier('fil d\'Ariane : Accueil › Lire › Les sourates', (await sous()) === 'Accueil › Lire › Les sourates', await sous());
  await clic('#ariane [data-menu-ouvrir]');
  verifier('fil d\'Ariane : la famille ouvre le menu ☰', await evaluer("return !document.querySelector('#menu').hidden;"));
  await evaluer("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); return 1;");

  // « Les mots en chiffres » : l'ancien contenu de l'accueil.
  await aller('#/stats');
  await attendre("document.querySelector('#stats-racines') && document.querySelector('#contenu h1')", 15000);
  verifier('« Les mots en chiffres » (#/stats) : titre, plus consultés, statistiques', await evaluer("return /Les mots en chiffres/.test(document.querySelector('#contenu h1').textContent) && !!document.querySelector('#palmares');"));

  // Thème depuis le tiroir (le bouton ◐ de l'en-tête est caché sur téléphone).
  const theme = await evaluer('return document.documentElement.dataset.theme || "";');
  await clic('#bouton-menu');
  await clic('#menu [data-theme-basculer]');
  verifier('thème changé depuis le tiroir', (await evaluer('return document.documentElement.dataset.theme || "";')) !== theme);
  await clic('#menu [data-theme-basculer]');
  await evaluer("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); return 1;");

  // Pied de page : Comprendre, Apprendre, Parler.
  verifier('pied de page : Comprendre · Apprendre · Parler', (await evaluer("return [...document.querySelectorAll('#pied-services h3')].map((h) => h.textContent).join(' | ');")) === 'Comprendre | Apprendre | Parler');

  // ---------- Membre ----------
  await connecter('membre@essai.local');
  await aller('#/');
  await attendre("/Bonjour/.test(document.querySelector('.acc-heros h1')?.textContent || '')", 15000);
  verifier('membre : « Bonjour Membre Essai »', await evaluer("return /Bonjour Membre Essai/.test(document.querySelector('.acc-heros h1').textContent);"));
  verifier('membre : « Mes notes » en tête d\'Écrire et échanger, sans « Créer mon compte »', /✍️ Écrire et échanger/.test(await familles()) && !/inscription/.test(await tuiles()) && /#\/notes #\/discussions/.test(await tuiles()), await tuiles());
  await attendre("/\\d/.test(document.querySelector('[data-compte-service=\"notes\"] .acc-nb')?.textContent || '')", 15000);
  verifier('membre : nombre de ses notes calculé', true, await evaluer("return document.querySelector('[data-compte-service=\"notes\"] .acc-nb').textContent;"));
  // Une seule bibliothèque : ses propositions sont comptées sur sa tuile.
  await attendre("/à moi/.test(document.querySelector('[data-compte-service=\"biblio\"] .acc-nb')?.textContent || '')", 15000);
  verifier('membre : La bibliothèque « N à moi » ; pas de tuiles par type ni Articles', /#\/biblio( |$)/.test(await tuiles()) && !/type=|#\/articles/.test(await tuiles()), await tuiles());
  verifier('membre : réglages pas en tuiles', !/#\/moi|donnees/.test(await tuiles()), await tuiles());
  verifier('390 px : en-tête du membre sur une ligne', await uneLigne());
  await capture('menu3-accueil-membre');
  await clic('#bouton-menu');
  verifier('tiroir du membre : Mes notes, Ma récitation, Mon compte ; pas À valider ni Membres', await evaluer("const m = document.querySelector('#menu'); return !!m.querySelector('a[href=\"#/notes\"]') && !!m.querySelector('a[href=\"#/tafsir/donnees/recitation\"]') && !!m.querySelector('a[href=\"#/moi\"]') && !m.querySelector('a[href=\"#/contact?onglet=valider\"]') && !m.querySelector('a[href=\"#/membres\"]') && !m.querySelector('[data-compte=\"connexion\"]');"));
  verifier('tiroir du membre : Récents présent, 3 à 5 commandes', await evaluer("const r = document.querySelector('#menu .tiroir-recents'); const n = r ? r.querySelectorAll('a').length : 0; return n >= 3 && n <= 5;"));
  await capture('menu4-tiroir-membre');
  await evaluer("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); return 1;");

  // ---------- Modérateur : tuile À valider → Contact › À valider ----------
  await connecter('modo@essai.local');
  await aller('#/');
  await attendre("document.querySelector('#accueil-tuiles [data-compte-service=\"valider\"]')", 15000);
  await attendre("document.querySelector('[data-compte-service=\"valider\"] .acc-nb')?.textContent", 15000);
  verifier('modérateur : tuile « À valider » avec son compte', /en attente/.test(await evaluer("return document.querySelector('[data-compte-service=\"valider\"] .acc-nb').textContent;")));
  await clic('#accueil-tuiles [data-compte-service="valider"]');
  await attendre("location.hash === '#/contact?onglet=valider' && document.querySelector('[data-onglet=\"valider\"].actif')", 15000);
  verifier('À valider : Contact ouvert sur l\'onglet À valider', true);

  // ---------- iPhone mini (375 px) et ordinateur ----------
  await cmd('Emulation.setDeviceMetricsOverride', { width: 375, height: 667, deviceScaleFactor: 1, mobile: true });
  await aller('#/');
  await attendre("document.querySelector('#accueil-tuiles .acc-tuile')", 15000);
  await pause(400);
  verifier('375 px : en-tête sur une ligne, rien ne déborde', await uneLigne());
  await capture('menu5-iphone-375');
  await cmd('Emulation.setDeviceMetricsOverride', { width: 1000, height: 800, deviceScaleFactor: 1, mobile: false });
  await aller('#/');
  await attendre("document.querySelector('#accueil-tuiles .acc-tuile')", 15000);
  await pause(400);
  verifier('1000 px : bouton ◐ visible dans l\'en-tête', await evaluer("return getComputedStyle(document.querySelector('#theme')).display !== 'none';"));
  await capture('menu6-bureau');
}
