// Essai de bout en bout : menu (11 déc. 2026, décision de l'auteur) : Loupe · Tafsir · Biblio · « ? » (Notes dans Biblio, Forum
// dans Aide : 12 déc. 2026), second bandeau de
// chaque groupe, troisième bandeau pour Iqraʾ ; sur téléphone, rien de caché.
export const titre = 'Menu à 4 onglets, second bandeau, une seule ligne sur téléphone';

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, verifier, aller, clic } = n;

  const etat = () => evaluer("const c = document.querySelector('.menu-cadre'), m = document.querySelector('#menu'); return JSON.stringify({ g: !c.querySelector('.gauche').hidden, d: !c.querySelector('.droite').hidden, s: Math.round(m.scrollLeft), w: m.scrollWidth, cw: m.clientWidth });");
  const actifVisible = () => evaluer("const m = document.querySelector('#menu').getBoundingClientRect(), a = document.querySelector('#menu a.actif').getBoundingClientRect(); return a.left >= m.left - 1 && a.right <= m.right + 1;");
  const sous = () => evaluer("const s = document.querySelector('#sous-menu'); return s.hidden ? '' : [...s.querySelectorAll('a')].map((a) => (a.classList.contains('actif') ? '*' : '') + a.textContent.trim()).join(' | ');");
  const hrefGroupe = (g) => evaluer(`return document.querySelector('#menu a[data-groupe="${g}"]').getAttribute('href');`);

  await aller('#/');
  await attendre("document.querySelector('#menu a[data-groupe=\"aide\"]')", 15000);
  await pause(300);
  const onglets = await evaluer("return [...document.querySelectorAll('#menu a')].map((a) => a.querySelector('.onglet-txt').textContent.trim()).join(' | ');");
  verifier('menu : Recherche · Tafsir · Biblio · Aide, chacun avec son icône', onglets === 'Recherche | Tafsir | Biblio | Aide' && await evaluer("return [...document.querySelectorAll('#menu a')].every((a) => a.querySelector('.onglet-ic svg'));"), onglets);
  verifier('loupe : Recherche principale et Recherche par sourate', (await sous()) === '*Recherche principale | Recherche par sourate', await sous());
  let e = JSON.parse(await etat());
  verifier('420 px : tout le menu visible, sans flèches', !e.d && !e.g && e.w <= e.cw + 2
    && await evaluer("const m = document.querySelector('#menu').getBoundingClientRect(); return [...document.querySelectorAll('#menu a')].every((a) => { const r = a.getBoundingClientRect(); return r.left >= m.left - 1 && r.right <= m.right + 1; });"), JSON.stringify(e));
  await capture('menu1-accueil');

  await clic('#sous-menu a[href="#/sourates"]');
  await attendre("document.querySelectorAll('.grille-sourates a').length === 114", 10000);
  verifier('Recherche par sourate : sans le champ principal', (await sous()) === 'Recherche principale | *Recherche par sourate' && await evaluer("return getComputedStyle(document.querySelector('#formulaire')).display === 'none';"));
  verifier('la loupe revient à la recherche principale', (await hrefGroupe('lecture')) === '#/');

  // Biblio et ses pages ; Iqraʾ a son propre bandeau.
  const sous2 = async () => (await evaluer("const s = document.querySelector('#sous-menu-2'); return s.hidden ? '' : [...s.querySelectorAll('a')].map((a) => (a.classList.contains('actif') ? '*' : '') + a.textContent.trim()).join(' | ');"));
  await clic('#menu a[data-groupe="biblio"]');
  await attendre("location.hash === '#/notes'", 10000);
  verifier('Biblio : huit pages, Notes en tête', (await sous()) === '*Notes | Témoignages | Articles | Livres | Audio | Vidéo | Sites | 🎓 Iqraʾ', await sous());
  await clic('#sous-menu a[href="#/biblio?type=audio"]');
  await attendre("document.querySelector('#contenu h1')?.textContent === 'Audio' && document.querySelector('.filtre-biblio')", 15000);
  verifier('Audio : ressources audio seulement', (await sous()).includes('*Audio') && (await sous2()) === '', await sous());
  await capture('menu1b-biblio');
  await clic('#sous-menu a[href="#/apprendre"]');
  await attendre("document.querySelector('.app-cartes')", 10000);
  verifier('Iqraʾ : sans champ de recherche, avec son bandeau', (await sous2()) === '*Lire | 🎵 Sons | ⌨️ Clavier | 🎙 Ma voix' && await evaluer("return getComputedStyle(document.querySelector('#formulaire')).display === 'none';"), await sous2());
  await capture('menu1c-iqra');
  await clic('#sous-menu-2 a[href="#/clavier"]');
  await attendre("document.querySelector('#tableau')", 15000);
  verifier('Clavier parlant : Biblio et Iqraʾ actifs', (await sous2()).includes('*⌨️ Clavier') && (await sous()).includes('*🎓 Iqraʾ'));
  await aller('#/sons/clavier');
  await attendre("location.hash === '#/clavier'", 10000);
  await clic('#sous-menu-2 a[href="#/voix"]');
  await attendre("document.querySelector('#contenu h1')?.textContent === 'Enregistrer ma voix'", 10000);
  verifier('Enregistrer ma voix (visiteur) : invité à se connecter', await evaluer("return !!document.querySelector('#contenu [data-compte=\"connexion\"]');"));
  await aller('#/biblio/proposer?type=audio');
  verifier('Biblio › proposer : Biblio actif', await evaluer("return document.querySelector('#menu a.actif')?.dataset.groupe === 'biblio';"));

  // La page du type reste marquée (11 déc. 2026) : proposer, lire une fiche.
  verifier('Biblio › proposer un audio : Audio reste marqué', (await sous()).includes('*Audio'), await sous());
  await aller('#/biblio/nouveau?type=livre');
  verifier('Biblio › nouveau livre : Livres marqué', (await sous()).includes('*Livres'), await sous());
  await aller('#/biblio/proposer?type=article');
  verifier('Biblio › proposer un article : Articles marqué', (await sous()).includes('*Articles'), await sous());
  await aller('#/biblio/essai-bib-2');
  await attendre("document.querySelector('.bib-fiche')", 15000);
  verifier('fiche d\'une vidéo : Vidéo marqué', (await sous()).includes('*Vidéo'), await sous());
  await aller('#/biblio');
  verifier('toutes les ressources : aucune page marquée', !(await sous()).includes('*'), await sous());

  // Tafsir : Lexique et Versets
  await clic('#menu a[data-groupe="tafsir"]');
  await attendre("location.hash === '#/lexique' && !document.querySelector('#sous-menu').hidden", 10000);
  verifier('Tafsir → Lexique, second bandeau Lexique · Versets · Mes données', (await sous()) === '*Lexique | Versets | Mes données', await sous());
  await clic('#sous-menu a[href="#/tafsir/versets"]');
  await attendre("location.hash === '#/tafsir/versets' && document.querySelector('#contenu h1')?.textContent === 'Versets'", 10000);
  verifier('Versets : onglet Tafsir actif, flèche ←, champ de recherche caché', (await sous()) === 'Lexique | *Versets | Mes données'
    && await evaluer("return document.querySelector('#menu a.actif')?.dataset.groupe === 'tafsir' && !!document.querySelector('.nav-hist [data-nav=\"precedent\"]:not(:disabled)') && !document.querySelector('#contenu a.retour') && document.documentElement.dataset.vue === 'autre';"), await sous());
  await capture('menu2-tafsir');
  await clic('#sous-menu a[href="#/tafsir/donnees"]');
  await attendre("document.querySelector('#contenu h1')?.textContent === 'Mes données' && document.querySelector('#mes-donnees .ecrire.connexion')", 15000);
  verifier('Mes données : troisième page du bandeau', (await sous()) === 'Lexique | Versets | *Mes données' && await evaluer('return document.documentElement.scrollWidth <= innerWidth;'), await sous());
  await capture('menu2b-donnees');
  await clic('#sous-menu a[href="#/tafsir/versets"]');
  await attendre("location.hash === '#/tafsir/versets' && document.querySelector('#contenu h1')?.textContent === 'Versets'", 10000);
  await aller('#/tafsir');
  await attendre("location.hash === '#/tafsir/versets' && document.querySelector('#contenu h1')?.textContent === 'Versets'", 10000);
  verifier('ancienne adresse #/tafsir → #/tafsir/versets', true);
  await aller('#/tafsir/112:1');
  await attendre("document.querySelector('#contenu h1')?.textContent === 'Tafsir 112:1'", 15000);
  verifier('fiche du verset : Versets actif dans le bandeau', (await sous()) === 'Lexique | *Versets | Mes données', await sous());

  // FAQ (13 déc. 2026) : l'ancienne Méthode de Tafsir, dans Aide ; l'ancienne adresse y mène.
  await aller('#/tafsir/methode');
  await attendre("location.hash === '#/aide/faq' && document.querySelector('#contenu h1')?.textContent === 'FAQ'", 10000);
  verifier('FAQ : ancienne adresse de la Méthode redirigée, troisième page de Aide', (await sous()) === 'À propos | Aide | *FAQ | Forum | Contact', await sous());

  await aller('#/apropos');
  await attendre("document.querySelector('#menu a.actif[data-groupe=\"aide\"]')", 10000);
  await pause(700);
  verifier('#/apropos : « ? » actif et visible', await actifVisible(), await etat());
  verifier('#/apropos : second bandeau À propos · Aide · FAQ · Forum · Contact', (await sous()) === '*À propos | Aide | FAQ | Forum | Contact', await sous());
  await clic('#sous-menu a[href="#/forum"]');
  await attendre("location.hash === '#/forum' && document.querySelector('#contenu h1')?.textContent.startsWith('Forum')", 15000);
  verifier('Forum : dans Aide, avant Contact', (await sous()) === 'À propos | Aide | FAQ | *Forum | Contact'
    && await evaluer("return document.querySelector('#menu a.actif')?.dataset.groupe === 'aide';"), await sous());
  await aller('#/apropos');
  await capture('menu3-apropos');

  // iPhone (390 px) : le menu tient-il sans défiler ? (sinon flèches ‹ › : acceptable, mais on le note)
  await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await aller('#/');
  await attendre("document.querySelector('#menu a[data-groupe=\"aide\"]')", 15000);
  await pause(500);
  e = JSON.parse(await etat());
  const uneLigne = () => evaluer("const t = [...document.querySelectorAll('#menu a')].map((a) => Math.round(a.getBoundingClientRect().top)); return Math.max(...t) - Math.min(...t) < 4;");
  verifier('390 px : tout le menu visible, sans flèches, sur une seule ligne', !e.d && !e.g && e.w <= e.cw + 2 && await uneLigne(), JSON.stringify(e));
  await capture('menu4-iphone');
  // iPhone SE et mini (375 px), connecté ou non, avec la pastille de Contact : une seule ligne aussi.
  await cmd('Emulation.setDeviceMetricsOverride', { width: 375, height: 667, deviceScaleFactor: 1, mobile: true });
  await pause(400);
  e = JSON.parse(await etat());
  verifier('375 px : une seule ligne, sans flèches', !e.d && !e.g && e.w <= e.cw + 2 && await uneLigne(), JSON.stringify(e));
  await capture('menu4-iphone-375');
  await aller('#/aide/faq');
  await pause(300);
  verifier('375 px : bandeau de Aide (avec FAQ) sur une ligne', await evaluer("const t = [...document.querySelectorAll('#sous-menu a')].map((a) => a.getBoundingClientRect().top + a.getBoundingClientRect().height / 2); return Math.max(...t) - Math.min(...t) < 6;"));
  await capture('menu4b-tafsir-375');
  // Aucun nom d'onglet coupé ; l'onglet ouvert se détache (fond de la page, trait d'accent en haut).
  const coupes = await evaluer("return [...document.querySelectorAll('#menu .onglet-txt')].filter((t) => t.scrollWidth > t.clientWidth + 1).map((t) => t.textContent).join(', ');");
  verifier('375 px : aucun nom d\'onglet coupé', !coupes, coupes);
  verifier('onglet ouvert : trait d\'accent en haut', await evaluer("return /inset/.test(getComputedStyle(document.querySelector('#menu a.actif')).boxShadow);"));

  await cmd('Emulation.setDeviceMetricsOverride', { width: 1000, height: 800, deviceScaleFactor: 1, mobile: false });
  await aller('#/');
  await attendre("document.querySelector('#menu a[data-groupe=\"aide\"]')", 15000);
  await pause(500);
  e = JSON.parse(await etat());
  verifier('1000 px : tout le menu tient, sans flèches', !e.d && !e.g && e.w <= e.cw + 2, JSON.stringify(e));
  await capture('menu4-bureau');
}
