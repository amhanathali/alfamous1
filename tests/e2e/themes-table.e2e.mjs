// Essai de bout en bout : carte des thèmes, « Parcourir » en table des matières (deux thèmes, dont « Le jour, le rassemblement » pour la
// vitesse), descriptions et ampoules (écrites par l'admin dans la fenêtre « Les thèmes »), « Croiser », « Comparer » et « Chercher » qui ne
// remplacent ni leur formulaire ni leurs champs (avec et sans le clavier arabe ouvert), à 390 puis 1440 px.
// Captures : .e2e-captures/themes-table/.
export const titre = 'Carte des thèmes : table des matières, descriptions, Croiser sans remplacer le champ (390 et 1440 px)';
export const options = { largeur: 390, hauteur: 900 };

export default async function (n) {
  const { aller, attendre, clic, evaluer, verifier, pause, texte, capture, cmd } = n;
  const taille = (largeur) => cmd('Emulation.setDeviceMetricsOverride', { width: largeur, height: 900, deviceScaleFactor: 1, mobile: largeur < 700 });
  const existe = (sel) => evaluer(`return !!document.querySelector(${JSON.stringify(sel)});`);
  const debordement = () => evaluer('return document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;');
  const noeud = (cle) => `.tm-noeud[data-cle="${cle}"]`;
  const fleche = (cle) => `${noeud(cle)} > .tm-ligne > .tm-fleche`;
  const ouvert = (cle) => evaluer(`return document.querySelector(${JSON.stringify(fleche(cle))})?.getAttribute('aria-expanded') === 'true';`);
  const toucher = async (sel) => {
    const c = await evaluer(`const e = document.querySelector(${JSON.stringify(sel)}); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 };`);
    await cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: c.x, y: c.y }] });
    await cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await pause(250);
  };
  // Vraie frappe : le champ prend le focus, le texte arrive par le clavier (insertText), comme au téléphone.
  const frapper = async (sel, txt) => { await evaluer(`const e = document.querySelector(${JSON.stringify(sel)}); e.focus(); e.value = ''; return 1;`); await cmd('Input.insertText', { text: txt }); await pause(150); };

  // ---------- Admin : il décrit un grand thème et un thème (la fenêtre « Les thèmes ») ----------
  await aller('#/themes?vue=parcourir');
  await n.connecter('admin@essai.local');
  await attendre("document.querySelector('.tm-racine .tm-grand')", 30000);
  const v0 = await evaluer("const m = await import('/js/themes-donnees.js'); return (await m.lireCarte()).data.version;");
  const GRAND = await evaluer("const m = await import('/js/themes-donnees.js'); const c = (await m.lireCarte()).carte; return c.themes.jou.grand;");
  await attendre("document.querySelector('[data-th-act=\"themes\"]')", 30000);
  await clic('[data-th-act="themes"]');
  await attendre("document.querySelector('#fenetre input[name=\"geste\"][value=\"decrire\"]')", 15000);
  const decrire = async (valeur, desc) => {
    await evaluer(`const f = document.querySelector('#fenetre form'); document.querySelector('#fenetre input[name="geste"][value="decrire"]').click(); f.d1.value = ${JSON.stringify(valeur)}; f.d1.dispatchEvent(new Event('change', { bubbles: true })); f.desc.value = ${JSON.stringify(desc)}; f.raison.value = 'Essai des descriptions'; f.raison.dispatchEvent(new Event('input', { bubbles: true })); return 1;`);
    await attendre("!document.querySelector('#fenetre [data-th-ok]').disabled", 10000);
    await clic('#fenetre [data-th-ok]');
    await attendre("(document.querySelector('.avis')?.textContent || '').includes('Carte enregistrée')", 20000);
    await pause(900);
  };
  await decrire('T:jou', `Le jour où tout est rassemblé : un thème très présent, à lire avec prudence (${Date.now()}).`);
  await attendre("document.querySelector('.tm-racine .tm-grand')", 20000);
  await attendre("document.querySelector('[data-th-act=\"themes\"]')", 30000);
  await clic('[data-th-act="themes"]');
  await attendre("document.querySelector('#fenetre input[name=\"geste\"][value=\"decrire\"]')", 15000);
  await decrire(`G:${GRAND}`, `Ce qu’Allah crée et ce qu’Il fait connaître (${Date.now()}).`);
  verifier('admin : décrire un thème et un grand thème s\'enregistre (deux versions de plus)', (await evaluer("const m = await import('/js/themes-donnees.js'); return (await m.lireCarte()).data.version;")) >= v0 + 2);

  // ---------- Parcourir : les niveaux ----------
  await aller('#/themes?vue=parcourir');
  await attendre("document.querySelector('.tm-racine .tm-grand')", 30000);
  await evaluer('sessionStorage.clear(); return 1;'); await aller('#/themes?vue=parcourir'); await attendre("document.querySelector('.tm-racine .tm-grand')", 30000);
  verifier('6 grands thèmes, tous repliés', (await evaluer("return document.querySelectorAll('.tm-racine > .tm-noeud').length;")) === 6 && !(await ouvert(`g:${GRAND}`)));
  const tailles = await evaluer(`return [...document.querySelectorAll('.tm-racine > .tm-noeud > .tm-ligne > .tm-fleche, .tm-racine > .tm-noeud > .tm-ligne > .tm-texte')].map((b) => [b.className, Math.round(b.getBoundingClientRect().width), Math.round(b.getBoundingClientRect().height)]);`);
  verifier('flèche et texte de chaque ligne : 44 px au moins, vrais boutons', tailles.length === 12 && tailles.every(([c, w, h]) => h >= 44 && (c !== 'tm-fleche' || w >= 44)), JSON.stringify(tailles.slice(0, 2)));
  verifier('aria-expanded sur chaque flèche', await evaluer("return [...document.querySelectorAll('.tm-fleche')].every((b) => b.hasAttribute('aria-expanded') && b.hasAttribute('aria-controls'));"));
  verifier('ampoule du grand thème décrit (et d\'aucun autre grand thème)', (await evaluer("return document.querySelectorAll('.tm-racine > .tm-noeud > .tm-ligne .bouton-aide').length;")) === 1);
  await capture('table-repliee-390');
  await toucher(fleche(`g:${GRAND}`));
  verifier('la flèche déplie le grand thème : ses thèmes apparaissent', (await ouvert(`g:${GRAND}`)) && await existe(noeud('t:jou')));
  verifier('ampoule du thème « Le jour, le rassemblement » (il est décrit)', await evaluer(`return !!document.querySelector(${JSON.stringify(noeud('t:jou'))} + ' > .tm-ligne .bouton-aide');`));
  const t0 = Date.now(); await toucher(fleche('t:jou')); await attendre("document.querySelector('.tm-noeud[data-cle=\"t:jou\"] .tm-titre')", 20000); const duree = Date.now() - t0;
  verifier('« Le jour, le rassemblement » (172 passages) s\'ouvre vite', duree < 3000, `${duree} ms, touche comprise`);
  verifier('plus de 20 passages : un niveau « sourate » ; trop de versets : pas d\'envoi, la liste reste', (await existe(noeud('s:jou/pr/11'))) && !(await existe('.tm-noeud[data-cle="t:jou"] .tm-envoi')) && await existe('.tm-noeud[data-cle="t:jou"] [data-tm-liste]'));
  verifier('sections : principal puis « Aussi dans »', await evaluer("const t = [...document.querySelectorAll('.tm-noeud[data-cle=\"t:jou\"] .tm-titre')].map((x) => x.textContent); return /principal/.test(t[0]) && /Aussi dans/.test(t[1]);"));
  await toucher(fleche('s:jou/pr/11'));
  verifier('la sourate déplie ses passages, avec « Ouvrir les versets dans la recherche » et son nombre de versets', await evaluer("const z = document.querySelector('.tm-noeud[data-cle=\"s:jou/pr/11\"] .tm-contenu'); return !!z.querySelector('.tm-envoi') && /\\d+ versets?/.test(z.querySelector('.tm-envoi').textContent);"));
  const passage = await evaluer("const a = document.querySelector('.tm-noeud[data-cle=\"s:jou/pr/11\"] .tm-noeud[data-cle^=\"p:jou/\"] a.tm-texte'); return { href: a.getAttribute('href'), cle: a.closest('.tm-noeud').dataset.cle };");
  verifier('le texte d\'un passage ouvre la recherche de sa plage (#/q/11.84-95)', /^#\/q\/11\.\d+(-\d+)?$/.test(passage.href), passage.href);
  await toucher(fleche(passage.cle));
  verifier('un passage déplié montre ses versets, et « Corriger » pour l\'admin', (await existe(`${noeud(passage.cle)} .tm-noeud[data-cle^="v:jou/"]`)) && await existe(`${noeud(passage.cle)} [data-themes-corriger]`));
  const v1 = await evaluer(`return document.querySelector(${JSON.stringify(noeud(passage.cle))} + ' .tm-noeud[data-cle^="v:jou/"]').dataset.cle;`);
  verifier('l\'arabe d\'un verset n\'est pas encore chargé', !(await existe(`${noeud(v1)} .croiser-ar`)));
  await toucher(fleche(v1)); await attendre(`document.querySelector(${JSON.stringify(noeud(v1) + ' .croiser-ar')})`, 20000);
  verifier('un verset déplié montre sa référence et son arabe (chargé à l\'ouverture)', await evaluer(`return /[؀-ۿ]/.test(document.querySelector(${JSON.stringify(noeud(v1) + ' .croiser-ar')}).textContent);`));
  verifier('le texte d\'un verset ouvre la recherche de ce verset', /^#\/q\/\d+%3A\d+$/.test(await evaluer(`return document.querySelector(${JSON.stringify(noeud(v1) + ' > .tm-ligne a.tm-texte')}).getAttribute('href');`)));
  verifier('pas de débordement horizontal à 390 px', !(await debordement()));
  await capture('table-jour-390');

  // un deuxième thème, petit : « Ouvrir les versets dans la recherche »
  const petit = await evaluer("const m = await import('/js/themes-donnees.js'); const c = (await m.lireCarte()).carte; const O = await import('/js/themes-table-outils.js'); return Object.keys(c.themes).find((k) => (c.parTheme.get(k) || []).length > 3 && (c.parTheme.get(k) || []).length <= 20 && O.requeteEnvoi([...c.refsTheme.get(k)]));");
  const gPetit = await evaluer(`const m = await import('/js/themes-donnees.js'); return (await m.lireCarte()).carte.themes[${JSON.stringify(petit)}].grand;`);
  if (!(await ouvert(`g:${gPetit}`))) await toucher(fleche(`g:${gPetit}`));
  await toucher(fleche(`t:${petit}`));
  const envoi = await evaluer(`const a = document.querySelector(${JSON.stringify(noeud(`t:${petit}`))} + ' .tm-envoi'); return a && { href: a.getAttribute('href'), texte: a.textContent };`);
  verifier(`thème de 20 passages au plus (${petit}) : « Ouvrir les versets dans la recherche » avec le nombre de versets`, !!envoi && /^#\/q\//.test(envoi.href) && /\d+ versets?/.test(envoi.texte), envoi?.texte);
  verifier('pas de niveau « sourate » pour un petit thème', !(await existe(`${noeud(`t:${petit}`)} [data-cle^="s:${petit}/"]`)));
  await capture('table-deux-themes-390');

  // retour : ce qui est déplié est gardé, avec la position
  await evaluer('window.scrollTo(0, 400); return 1;'); await pause(500);
  await toucher(`${noeud(`t:${petit}`)} .tm-envoi`); await pause(800);
  verifier('le lien de recherche ouvre #/q/…', /^#\/q\//.test(await evaluer('return location.hash;')));
  await evaluer('history.back(); return 1;'); await attendre("document.querySelector('.tm-racine .tm-grand')", 30000); await pause(900);
  const etats = { theme: await ouvert('t:jou'), sourate: await ouvert('s:jou/pr/11'), passage: await ouvert(passage.cle), verset: await ouvert(v1), petit: await ouvert(`t:${petit}`) };
  verifier('au retour : le dernier thème ouvert est encore déplié (l’accordéon du 29 déc. a refermé le premier, « jou », et ce qu’il contenait)', etats.petit && !etats.theme, JSON.stringify(etats));
  const y = await evaluer('return window.scrollY;'); verifier('au retour : la position est retrouvée', y > 100, `scrollY = ${y}`);

  // interface allégée (29 déc. 2026) : plus de « Tout replier » ni de compteur ; « Rechercher par thèmes » : thèmes groupés sous leur grand thème
  verifier('table allégée : ni « Tout replier » ni compteur', !(await existe('[data-tm-replier]')) && !(await existe('[data-tm-compte]')));
  await clic('[data-selecteur-ouvrir]'); await attendre("document.querySelector('[data-selecteur-liste] .themes-volet-grand')", 10000);
  verifier('« Rechercher par thèmes » : des groupes reliés à leur intertitre, sans flèche ni lien sur l’intertitre', await evaluer("const g = [...document.querySelectorAll('.themes-volet-groupe')]; return g.length >= 2 && g.every((x) => x.getAttribute('role') === 'group' && x.getAttribute('aria-labelledby') === x.querySelector('.themes-volet-grand').id && !x.querySelector('.themes-volet-grand button, .themes-volet-grand a') && x.querySelectorAll('.puce-theme').length >= 1);"));
  await frapper('[data-selecteur-filtre]', 'jou');
  verifier('le filtre « jou » cache les groupes vides et garde l’intertitre des thèmes trouvés', await evaluer("const g = [...document.querySelectorAll('.themes-volet-groupe')]; return g.length >= 1 && g.every((x) => x.querySelectorAll('.puce-theme').length >= 1) && [...document.querySelectorAll('[data-selecteur-theme=\"jou\"]')].length === 1;"));
  await clic('[data-selecteur-fermer]'); await pause(300);
  // adresse d'un thème
  await aller('#/themes?theme=jou'); await attendre("document.querySelector('[data-themes-resultat] .tr-ligne')", 30000);
  verifier('#/themes?theme=jou ouvre la liste simple du thème, sans la structure', (await existe('[data-themes-resultat]')) && !(await existe('.tm-racine')) && /Le jour, le rassemblement/.test(await texte('[data-themes-resultat] h2')));

  // ---------- Chercher à plusieurs critères (ex-Croiser) sans remplacer le champ (390 px) ----------
  await aller('#/themes?t=jou,ref'); await attendre("document.querySelector('#themes-q') && document.querySelectorAll('.themes-critere').length === 2", 30000);
  await attendre("document.querySelector('[data-themes-zone] [role=\"status\"]') && !/Je croise/.test(document.querySelector('[data-themes-zone]').textContent)", 30000);
  await evaluer("window.__f = document.querySelector('[data-themes-form]'); window.__i = document.querySelector('#themes-q'); return 1;");
  const memes = () => evaluer("return window.__f === document.querySelector('[data-themes-form]') && window.__i === document.querySelector('#themes-q');");
  // Le haut du résultat doit être sous l'en-tête fixe (≈ 125 px à 390 px), pas caché derrière lui.
  const sousEntete = (sel) => evaluer(`const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); const h = document.querySelector('.entete').getBoundingClientRect().bottom; return { haut: Math.round(r.top), entete: Math.round(h), ok: r.top >= h - 1 && r.top < window.innerHeight };`);
  verifier('deux thèmes d\'une adresse : deux étiquettes retirables, le résultat dit « N versets dans »', (await evaluer("return document.querySelectorAll('.themes-critere-x').length;")) === 2 && /\d+ versets? dans/.test(await texte('[data-themes-zone] [role="status"]')));
  verifier('le champ a un nom accessible qui cite « la carte » (comme le champ principal : aria-label, pas d\'étiquette visible)', await evaluer("const i = document.querySelector('#themes-q'); return /carte/.test(i.getAttribute('aria-label') || '') && !document.querySelector('label[for=\"themes-q\"]');"));
  await frapper('#themes-q', 'جرم'); await toucher('[data-themes-form] .bouton-chercher');
  await attendre("document.querySelector('[data-themes-zone] [role=\"status\"]') && !/Je croise/.test(document.querySelector('[data-themes-zone]').textContent)", 30000); await pause(900);
  verifier('deux thèmes + une racine : le formulaire et le champ sont les mêmes éléments (===)', await memes());
  verifier('le champ garde ce qu\'on a tapé, l\'adresse suit (t= et q=), sans recharger la page', (await evaluer("return document.querySelector('#themes-q').value;")) === 'جرم' && /t=jou,ref/.test(await evaluer('return location.hash;')) && /q=/.test(await evaluer('return location.hash;')));
  await pause(800); const e1 = await sousEntete('[data-themes-zone]');
  verifier('le haut du résultat est sous l\'en-tête fixe (première ligne visible)', e1.ok, JSON.stringify(e1));
  await capture('chercher-criteres-390');
  // Une étiquette retirée d'un toucher : le résultat suit, le champ reste le même élément
  await toucher('.themes-critere-x');
  await pause(1500);
  verifier('une étiquette retirée : une seule reste, le champ est le même élément (===)', (await evaluer("return document.querySelectorAll('.themes-critere').length;")) === 1 && await memes());
  // Effacer le champ : « Effacer » commun du champ de recherche
  await toucher('#themes-q + .themes-effacer, [data-themes-form] .bouton-clavier');
  await pause(300);
  verifier('le clavier arabe s\'ouvre sur le champ', await existe('.clavier-ar:not([hidden])'));
  await evaluer("window.__i.value = 'سلم'; window.__i.dispatchEvent(new Event('input', { bubbles: true })); return 1;");
  await toucher('[data-themes-form] .bouton-chercher'); await pause(2500);
  verifier('clavier arabe ouvert : toujours les mêmes éléments (===), le champ garde « سلم »', (await memes()) && (await evaluer("return document.querySelector('#themes-q').value;")) === 'سلم');
  await evaluer("document.querySelector('.clavier-ar [data-action=\"fermer\"]')?.click(); return 1;"); await pause(300);
  // Une sourate avec un thème : on croise (plus de refus)
  await frapper('#themes-q', '2'); await toucher('[data-themes-form] .bouton-chercher'); await pause(2500);
  verifier('une sourate avec un thème : les versets de la sourate qui portent ce thème (pas de refus)', /\d+ versets? dans/.test(await texte('[data-themes-zone] [role="status"]')) && !/ne se croise pas|on ne le croise pas/.test(await texte('[data-themes-zone]')));

  // Une référence avec un mot : « 36 جرم » et « جرم 36 » ne gardent que les versets de la sourate 36 qui contiennent جرم
  const compte = async () => { await attendre("document.querySelector('[data-themes-zone] .themes-carte p') && !/Je cherche/.test(document.querySelector('[data-themes-zone]').textContent)", 30000); return evaluer("return document.querySelector('[data-themes-zone] .themes-carte p').textContent;"); };
  await aller(`#/themes?q=${encodeURIComponent('36 جرم')}`); await attendre("document.querySelector('#themes-q')", 30000);
  const a36 = await compte();
  verifier('« 36 جرم » : un seul verset (le numéro n\'est plus ignoré), de la sourate 36', /^1 verset/.test(a36) && /36[.:]59/.test(await texte('[data-themes-zone]')), a36);
  await aller(`#/themes?q=${encodeURIComponent('جرم 36')}`); await attendre("document.querySelector('#themes-q')", 30000);
  verifier('« جرم 36 » : le même résultat', /^1 verset/.test(await compte()), await compte());
  // Deux envois d'affilée : le dernier gagne, même si la première réponse arrive plus tard
  await aller('#/themes'); await attendre("document.querySelector('#themes-q')", 30000);
  await frapper('#themes-q', '36'); await toucher('[data-themes-form] .bouton-chercher');
  await frapper('#themes-q', '11.89'); await toucher('[data-themes-form] .bouton-chercher'); await pause(3500);
  verifier('deux envois d\'affilée : le résultat affiché est celui du dernier (verset 11.89)', /11\.89/.test(await texte('[data-themes-zone] h2')) && !(await existe('[data-themes-sourate]')), await texte('[data-themes-zone] h2'));
  // Téléphone : le champ prend toute la largeur ; la loupe « … » est dans la rangée du bas, sous le trait
  const forme = await evaluer("const i = document.querySelector('[data-themes-form] .champ').getBoundingClientRect(); const b = document.querySelector('[data-themes-form] .rangee-bas').getBoundingClientRect(); const f = document.querySelector('[data-themes-form]').getBoundingClientRect(); return { pleine: i.width >= f.width - 34, /* la carte a 14 px de marge de chaque côté */ dessous: b.top >= i.bottom - 1, i: Math.round(i.width), f: Math.round(f.width) };");
  verifier('390 px : le champ prend toute la largeur, la rangée du bas (carte, balance) est dessous, et il n’y a plus de loupe dans le champ', forme.pleine && forme.dessous && !(await existe('[data-loupe-carte]')), JSON.stringify(forme));
  await capture('chercher-champ-390');
  // Recherches récentes du champ principal, proposées dans la carte
  await aller('#/q/sabr'); await pause(1500);
  await aller('#/themes'); await attendre("document.querySelector('#themes-q')", 30000);
  await frapper('#themes-q', 'sab'); await pause(900);
  verifier('carte : « sab » propose la recherche récente « sabr » (mêmes règles que le champ principal)', await evaluer("return [...document.querySelectorAll('#themes-liste a[data-genre=\"recente\"]')].some((a) => a.dataset.historique === 'sabr');"));

  // ---------- Carte, balance et Chercher : mêmes éléments après plusieurs envois (29 déc. 2026 : deux boutons, plus d'onglets) ----------
  await aller('#/themes'); await attendre("document.querySelector('#themes-q')", 30000);
  await evaluer("window.__q = document.querySelector('#themes-q'); window.__fq = document.querySelector('[data-themes-form]'); return 1;");
  verifier('plus d\'onglets : deux boutons, carte et balance, sous le champ', await evaluer("return !document.querySelector('.themes .onglets') && !!document.querySelector('[data-themes-form] .rangee-bas [data-themes-vue=\"carte\"]') && !!document.querySelector('[data-themes-form] .rangee-bas [data-themes-vue=\"comparer\"]');"));
  for (const [x, y2] of [['سلم', 'جرم'], ['جرم', 'سلم']]) { await frapper('#themes-q', `${x} ${y2}`); await toucher('[data-themes-vue="comparer"]'); await attendre("document.querySelector('[data-themes-comparer]')", 30000); await pause(1500); }
  await pause(800); const e2 = await sousEntete('[data-themes-zone]');
  verifier('comparer : le haut du résultat est sous l\'en-tête fixe', e2.ok, JSON.stringify(e2));
  verifier('comparer, deux envois : même champ (===), bouton balance appuyé', await evaluer("return window.__q === document.querySelector('#themes-q') && window.__fq === document.querySelector('[data-themes-form]') && document.querySelector('[data-themes-vue=\"comparer\"]').getAttribute('aria-pressed') === 'true' && document.querySelector('[data-themes-vue=\"carte\"]').getAttribute('aria-pressed') === 'false';"));
  verifier('comparer : l\'adresse garde les deux mots', await evaluer("return location.hash.includes('vue=comparer') && decodeURIComponent(location.hash).includes('جرم سلم');"));
  await frapper('#themes-q', 'سلم'); await toucher('[data-themes-vue="comparer"]'); await pause(900);
  verifier('comparer avec un seul mot : le message', await evaluer("return /Pour comparer, écris deux racines ou deux mots dans le champ\\./.test(document.querySelector('[data-themes-zone]').textContent);"));
  await toucher('[data-themes-vue="carte"]'); await attendre("document.querySelector('.tm-racine .tm-grand')", 30000);
  verifier('carte : toute repliée, la saisie est gardée', await evaluer("return !document.querySelector('.tm-contenu:not([hidden])') && document.querySelector('#themes-q').value === 'سلم' && document.querySelector('[data-themes-vue=\"carte\"]').getAttribute('aria-pressed') === 'true';"));
  await toucher('.tm-grand > .tm-ligne .tm-fleche'); await pause(300);
  verifier('table : déplier un grand thème en ouvre un seul à la fois', await evaluer("const g = [...document.querySelectorAll('.tm-racine > .tm-grand')]; if (g.length < 2) return true; g[1].querySelector(':scope > .tm-ligne .tm-fleche').click(); return g.filter((x) => !x.querySelector(':scope > .tm-contenu').hidden).length === 1;"));
  await aller('#/themes?comparer=' + encodeURIComponent('سلم,جرم')); await attendre("document.querySelector('[data-themes-comparer], [data-themes-zone] .message')", 30000);
  verifier('ancienne adresse ?comparer=a,b : lue, les deux mots remplissent le champ', await evaluer("return document.querySelector('#themes-q').value === 'سلم جرم' && document.querySelector('[data-themes-vue=\"comparer\"]').getAttribute('aria-pressed') === 'true';"));
  await aller('#/themes'); await attendre("document.querySelector('#themes-q')", 30000);
  await evaluer("window.__q = document.querySelector('#themes-q'); window.__fq = document.querySelector('[data-themes-form]'); return 1;");
  for (const q of ['11.89', '36']) { await frapper('#themes-q', q); await toucher('[data-themes-form] .bouton-chercher'); await pause(2000); }
  await pause(800); const e3 = await sousEntete('[data-themes-zone]');
  verifier('chercher : le haut du résultat est sous l\'en-tête fixe', e3.ok, JSON.stringify(e3));
  verifier('chercher, deux envois : même formulaire, même champ (===), résultat amené sous les yeux', await evaluer("return window.__q === document.querySelector('#themes-q') && window.__fq === document.querySelector('[data-themes-form]') && document.querySelector('[data-themes-zone]').getBoundingClientRect().top < window.innerHeight;"));

  // ---------- 1440 px ----------
  await taille(1440); await aller('#/themes?theme=jou'); await attendre("document.querySelector('[data-themes-resultat] .tr-ligne')", 30000); await pause(600);
  verifier('1440 px : pas de débordement horizontal', !(await debordement()));
  await capture('table-jour-1440');
  await evaluer("document.documentElement.dataset.theme = 'clair'; return 1;"); await pause(300); await capture('table-jour-1440-clair'); await evaluer("document.documentElement.dataset.theme = 'sombre'; return 1;");
}
