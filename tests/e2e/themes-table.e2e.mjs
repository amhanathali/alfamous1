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
  verifier('la sourate déplie ses passages, avec « Tout envoyer à la recherche » et son nombre de versets', await evaluer("const z = document.querySelector('.tm-noeud[data-cle=\"s:jou/pr/11\"] .tm-contenu'); return !!z.querySelector('.tm-envoi') && /\\d+ versets?/.test(z.querySelector('.tm-envoi').textContent);"));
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

  // un deuxième thème, petit : « Tout envoyer à la recherche »
  const petit = await evaluer("const m = await import('/js/themes-donnees.js'); const c = (await m.lireCarte()).carte; const O = await import('/js/themes-table-outils.js'); return Object.keys(c.themes).find((k) => (c.parTheme.get(k) || []).length > 3 && (c.parTheme.get(k) || []).length <= 20 && O.requeteEnvoi([...c.refsTheme.get(k)]));");
  const gPetit = await evaluer(`const m = await import('/js/themes-donnees.js'); return (await m.lireCarte()).carte.themes[${JSON.stringify(petit)}].grand;`);
  if (!(await ouvert(`g:${gPetit}`))) await toucher(fleche(`g:${gPetit}`));
  await toucher(fleche(`t:${petit}`));
  const envoi = await evaluer(`const a = document.querySelector(${JSON.stringify(noeud(`t:${petit}`))} + ' .tm-envoi'); return a && { href: a.getAttribute('href'), texte: a.textContent };`);
  verifier(`thème de 20 passages au plus (${petit}) : « Tout envoyer à la recherche » avec le nombre de versets`, !!envoi && /^#\/q\//.test(envoi.href) && /\d+ versets?/.test(envoi.texte), envoi?.texte);
  verifier('pas de niveau « sourate » pour un petit thème', !(await existe(`${noeud(`t:${petit}`)} [data-cle^="s:${petit}/"]`)));
  await capture('table-deux-themes-390');

  // retour : ce qui est déplié est gardé, avec la position
  await evaluer('window.scrollTo(0, 400); return 1;'); await pause(500);
  await toucher(`${noeud(`t:${petit}`)} .tm-envoi`); await pause(800);
  verifier('le lien de recherche ouvre #/q/…', /^#\/q\//.test(await evaluer('return location.hash;')));
  await evaluer('history.back(); return 1;'); await attendre("document.querySelector('.tm-racine .tm-grand')", 30000); await pause(900);
  verifier('au retour : le thème ouvert, la sourate, le passage et le verset sont encore dépliés', (await ouvert('t:jou')) && (await ouvert('s:jou/pr/11')) && (await ouvert(passage.cle)) && (await ouvert(v1)) && (await ouvert(`t:${petit}`)));
  const y = await evaluer('return window.scrollY;'); verifier('au retour : la position est retrouvée', y > 100, `scrollY = ${y}`);

  // filtre, « Tout replier »
  await frapper('#tm-filtre', 'rassemblement'); await pause(400);
  verifier('le filtre par nom garde « Le jour, le rassemblement » et compte', (await texte('[data-tm-compte]')).startsWith('1 affichés / 59') && await existe(noeud('t:jou')) && !(await existe(noeud(`t:${petit}`))), await texte('[data-tm-compte]'));
  await clic('[data-tm-replier]'); await pause(300);
  verifier('« Tout replier » : tout est replié, le filtre est vidé', !(await ouvert(`g:${GRAND}`)) && (await evaluer("return document.querySelector('#tm-filtre').value;")) === '' && (await texte('[data-tm-compte]')).startsWith('59 affichés'));
  // adresse d'un thème
  await aller('#/themes?theme=jou'); await attendre("document.querySelector('.tm-noeud[data-cle=\"t:jou\"] .tm-titre')", 30000);
  verifier('#/themes?theme=jou ouvre la table dépliée sur ce thème', (await ouvert(`g:${GRAND}`)) && (await ouvert('t:jou')));

  // ---------- Croiser sans remplacer le champ (390 px) ----------
  await aller('#/themes?vue=croiser'); await attendre("document.querySelector('#cr-racine')", 30000);
  await evaluer("window.__f = document.querySelector('form[data-themes-croiser]'); window.__i = document.querySelector('#cr-racine'); window.__a = document.querySelector('#cr-a'); return 1;");
  const memes = () => evaluer("return window.__f === document.querySelector('form[data-themes-croiser]') && window.__i === document.querySelector('#cr-racine') && window.__a === document.querySelector('#cr-a');");
  // Le haut du résultat doit être sous l'en-tête fixe (≈ 125 px à 390 px), pas caché derrière lui.
  const sousEntete = (sel) => evaluer(`const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); const h = document.querySelector('.entete').getBoundingClientRect().bottom; return { haut: Math.round(r.top), entete: Math.round(h), ok: r.top >= h - 1 && r.top < window.innerHeight };`);
  const enVue = () => evaluer("const r = document.querySelector('[data-themes-res]').getBoundingClientRect(); return r.top < window.innerHeight && r.bottom > 0;");
  verifier('le libellé dit « et une racine ou un mot (facultatif) », relié au champ par for/id', await evaluer("const l = document.querySelector('label[for=\"cr-racine\"]'); return !!l && /et une racine ou un mot \\(facultatif\\)/.test(l.textContent) && !l.contains(document.querySelector('#cr-racine'));"));
  const croiser = async (a, b, racine) => {
    await evaluer(`const f = document.querySelector('form[data-themes-croiser]'); f.a.value = ${JSON.stringify(a)}; f.b.value = ${JSON.stringify(b)}; return 1;`);
    await frapper('#cr-racine', racine); await toucher('form[data-themes-croiser] .btn.principal'); await attendre("document.querySelector('[data-themes-res] [role=\"status\"]') && !/Je croise/.test(document.querySelector('[data-themes-res]').textContent)", 30000); await pause(900);
  };
  await croiser('jou', 'ref', '');
  verifier('croiser 1 : le formulaire, le champ et la liste sont les mêmes éléments (===)', await memes());
  verifier('croiser 1 : le résultat est sous les yeux et annoncé (role="status")', (await enVue()) && /\d+ versets? dans/.test(await texte('[data-themes-res] [role="status"]')));
  await pause(800); const e1 = await sousEntete('[data-themes-res]');
  verifier('croiser 1 : le haut du résultat est sous l\'en-tête fixe (première ligne visible)', e1.ok, JSON.stringify(e1));
  await capture('croiser-resultat-390');
  await croiser('jou', '', 'جرم');
  verifier('croiser 2 (thème + racine, champ modifié) : toujours les mêmes éléments (===)', await memes());
  verifier('croiser 2 : le champ garde ce qu\'on a tapé', (await evaluer("return document.querySelector('#cr-racine').value;")) === 'جرم');
  verifier('croiser 2 : l\'adresse suit, sans recharger la page', /croiser=jou/.test(await evaluer('return location.hash;')) && /racine=/.test(await evaluer('return location.hash;')));
  // clavier arabe ouvert
  await toucher('#cr-racine + .themes-effacer, form[data-themes-croiser] .bouton-clavier');
  await pause(300);
  const clavier = await existe('.clavier-ar:not([hidden])');
  verifier('le clavier arabe s\'ouvre sur le champ', clavier);
  await evaluer("window.__i.value = 'سلم'; window.__i.dispatchEvent(new Event('input', { bubbles: true })); return 1;");
  await toucher('form[data-themes-croiser] .btn.principal'); await attendre("!/Je croise/.test(document.querySelector('[data-themes-res]').textContent)", 30000); await pause(900);
  verifier('croiser 3, clavier arabe ouvert : toujours les mêmes éléments (===), le champ garde « سلم »', (await memes()) && (await evaluer("return document.querySelector('#cr-racine').value;")) === 'سلم');
  await evaluer("document.querySelector('.clavier-ar [data-action=\"fermer\"]')?.click(); return 1;"); await pause(300);
  // Effacer, Tout effacer
  await toucher('[data-effacer="cr-racine"]');
  verifier('« Effacer » vide le champ sans clavier, et le champ reste le même élément', (await evaluer("return document.querySelector('#cr-racine').value;")) === '' && await memes());
  await frapper('#cr-racine', '11.89'); await toucher('form[data-themes-croiser] .btn.principal'); await pause(800);
  verifier('un verset dans le champ : on ne croise pas, on propose « Voir ce verset dans la carte »', await evaluer("const a = [...document.querySelectorAll('[data-themes-res] a')].find((x) => /Voir ce verset dans la carte/.test(x.textContent)); return !!a && /q=11\\.89/.test(a.getAttribute('href'));"));
  await toucher('[data-tout-effacer]');
  verifier('« Tout effacer » vide thèmes, champ et résultat, sans remplacer le formulaire', (await evaluer("const f = document.querySelector('form[data-themes-croiser]'); return !f.a.value && !f.b.value && !f.racine.value && !document.querySelector('[data-themes-res]').innerHTML.trim();")) && await memes());

  // ---------- Comparer et Chercher : mêmes éléments après deux envois ----------
  await aller('#/themes?vue=comparer'); await attendre("document.querySelector('#cp-a')", 30000);
  await attendre("document.querySelector('[data-themes-res] [role=\"status\"]')", 30000);
  await evaluer("window.__f = document.querySelector('form[data-themes-comparer]'); window.__ia = document.querySelector('#cp-a'); return 1;");
  for (const [x, y2] of [['سلم', 'جرم'], ['جرم', 'سلم']]) { await frapper('#cp-a', x); await frapper('#cp-b', y2); await toucher('form[data-themes-comparer] .btn.principal'); await pause(2500); }
  await pause(800); const e2 = await sousEntete('[data-themes-res]');
  verifier('comparer : le haut du résultat est sous l\'en-tête fixe', e2.ok, JSON.stringify(e2));
  verifier('comparer, deux envois : même formulaire, même champ (===)', await evaluer("return window.__f === document.querySelector('form[data-themes-comparer]') && window.__ia === document.querySelector('#cp-a');"));
  await aller('#/themes'); await attendre("document.querySelector('#themes-q')", 30000);
  await evaluer("window.__q = document.querySelector('#themes-q'); window.__fq = document.querySelector('[data-themes-form]'); return 1;");
  for (const q of ['11.89', '36']) { await frapper('#themes-q', q); await toucher('[data-themes-form] .btn.principal'); await pause(2000); }
  await pause(800); const e3 = await sousEntete('[data-themes-zone]');
  verifier('chercher : le haut du résultat est sous l\'en-tête fixe', e3.ok, JSON.stringify(e3));
  verifier('chercher, deux envois : même formulaire, même champ (===), résultat amené sous les yeux', await evaluer("return window.__q === document.querySelector('#themes-q') && window.__fq === document.querySelector('[data-themes-form]') && document.querySelector('[data-themes-zone]').getBoundingClientRect().top < window.innerHeight;"));

  // ---------- 1440 px ----------
  await taille(1440); await aller('#/themes?theme=jou'); await attendre("document.querySelector('.tm-noeud[data-cle=\"t:jou\"] .tm-titre')", 30000); await pause(600);
  verifier('1440 px : pas de débordement horizontal', !(await debordement()));
  await capture('table-jour-1440');
  await evaluer("document.documentElement.dataset.theme = 'clair'; return 1;"); await pause(300); await capture('table-jour-1440-clair'); await evaluer("document.documentElement.dataset.theme = 'sombre'; return 1;");
}
