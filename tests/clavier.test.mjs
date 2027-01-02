// Tests du clavier arabe à l'écran (npm test) : champs équipés, frappe, effacement, page chiffres et symboles,
// masquage puis retour du clavier du système (inputmode).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM(`<!DOCTYPE html><body>
  <form id="f" class="recherche"><div class="champ"><input id="requete" type="text" dir="auto"></div></form>
  <input id="fr" type="text">
  <input id="ar" type="text" dir="auto" inputmode="text" maxlength="5">
  <input id="mail" type="email" dir="auto">
  <textarea id="com"></textarea>
  <textarea id="code" spellcheck="false"></textarea>
  <input id="sanstype">
  <input id="case" type="checkbox">
  <div id="ed" contenteditable="true"></div>
  <div class="lecteur"><input id="lect" type="text" dir="auto"></div>
</body>`, { pretendToBeVisual: true });
for (const k of ['window', 'document', 'Event', 'KeyboardEvent', 'HTMLElement']) globalThis[k] = dom.window[k];
const mod = await import('../src/js/clavier.js');
const { accepteClavier, inserer, effacerArriere, equiperClavier, ouvrir, fermer, RANGEES, SYMBOLES, LATIN, VARIANTES } = mod;
const $ = (s) => document.querySelector(s);

test('champs équipés : tous les champs texte, zones de texte et éditeur', () => {
  assert.equal(accepteClavier($('#requete')), true);
  assert.equal(accepteClavier($('#ar')), true);
  assert.equal(accepteClavier($('#com')), true);
  assert.equal(accepteClavier($('#fr')), true, 'champ texte sans dir=auto');
  assert.equal(accepteClavier($('#sanstype')), true, 'input sans type = texte');
  assert.equal(accepteClavier($('#ed')), true, "éditeur d'article");
  assert.equal(accepteClavier($('#case')), false, 'case à cocher');
  assert.equal(accepteClavier($('#mail')), false, 'courriel');
  assert.equal(accepteClavier($('#code')), false, 'code HTML (spellcheck=false)');
  assert.equal(accepteClavier($('#lect')), false, 'lecteur audio');
});

test('frappe à la place de la sélection, maxlength respecté, effacement', () => {
  const c = $('#ar');
  let saisies = 0;
  c.addEventListener('input', () => { saisies++; });
  c.value = 'رحم'; c.setSelectionRange(1, 2);
  assert.equal(inserer(c, 'ك'), true);
  assert.equal(c.value, 'ركم');
  assert.equal(c.selectionStart, 2);
  assert.equal(inserer(c, 'تب'), true);
  assert.equal(inserer(c, 'ب'), false, 'maxlength 5');
  assert.equal(c.value, 'ركتبم');
  c.setSelectionRange(5, 5);
  assert.equal(effacerArriere(c), true);
  assert.equal(c.value, 'ركتب');
  c.setSelectionRange(0, 0);
  assert.equal(effacerArriere(c), false);
  assert.equal(saisies, 3);
});

test('ouvrir masque le clavier du système ; fermer remet l\'inputmode d\'avant', () => {
  for (const el of document.querySelectorAll('input, textarea')) equiperClavier(el);
  const ar = $('#ar'); const req = $('#requete');
  assert.ok(req.parentElement.querySelector('.bouton-clavier'), 'icône dans le champ de recherche');
  assert.ok(ar.parentElement.classList.contains('avec-clavier'), 'icône collée au champ');
  assert.equal($('#case').parentElement, document.body, 'champ non équipé intact');
  assert.ok($('#com').parentElement.classList.contains('zone'), 'zone de texte : icône collée');

  ouvrir(ar);
  assert.equal(ar.getAttribute('inputmode'), 'none');
  assert.equal(document.activeElement, ar);
  assert.equal($('.clavier-ar').hidden, false);
  assert.equal(SYMBOLES.every((r) => r.length === 12), true);
  for (const c of '0123456789:-(){}|[]\\=*') assert.ok(SYMBOLES.flat().includes(c), `symbole ${c}`);

  ouvrir(req); // passage à un autre champ
  assert.equal(ar.getAttribute('inputmode'), 'text', 'inputmode d\'origine remis');
  assert.equal(req.getAttribute('inputmode'), 'none');

  req.value = '';
  $('.clavier-ar [data-touche="ر"]').click();
  $('.clavier-ar [data-touche="ح"]').click();
  $('.clavier-ar [data-action="page"]').click();
  assert.equal($('.clavier-ar [data-page="symboles"]').hidden, false, 'page chiffres et symboles');
  $('.clavier-ar [data-touche="2"]').click();
  $('.clavier-ar [data-touche=":"]').click();
  assert.equal(req.value, 'رح2:');

  $('.clavier-ar [data-action="fermer"]').click();
  assert.equal(req.hasAttribute('inputmode'), false, 'attribut absent avant : retiré');
  assert.equal($('.clavier-ar').hidden, true);
  assert.equal(document.activeElement, req, 'le champ reprend le focus (clavier du système)');
  fermer();
});

test('lettres arabes en ordre alphabétique, trois pages ; fixe (ni poignée, ni bouton d\'ancrage)', () => {
  assert.deepEqual(RANGEES.map((r) => r.join('')), ['\u064Eابتثجحخ', 'دذرزسشصض', 'طظعغفقكل', 'منهوي\u0651']);
  ouvrir($('#ar'));
  const p = $('.clavier-ar');
  assert.deepEqual([...p.querySelectorAll('[data-page]')].map((x) => x.dataset.page), ['arabe', 'latin', 'symboles']);
  assert.equal(p.querySelectorAll('[data-page="symboles"] .clavier-rangee').length, 5);
  assert.equal(p.querySelector('[data-vers="signes"]'), null, 'le bouton des voyelles a disparu');
  assert.equal(p.textContent.includes('◌'), false, 'jamais de cercle pointillé');
  assert.equal(p.querySelector('[data-page="arabe"] [data-touche="\u064E"]').textContent, 'ـ\u064E');
  assert.equal(p.querySelector('[data-page="arabe"] [data-touche="\u0651"]').textContent, 'ـ\u0651');
  assert.equal(p.querySelector('[data-action="ancrer"], [data-poignee], .clavier-poignee'), null, 'plus de déplacement ni d\'ancrage');
  for (const b of p.querySelectorAll('button')) assert.ok(b.getAttribute('aria-label') || b.textContent.trim(), 'chaque touche a un nom');
  fermer(false);
  assert.equal(p.hidden, true);
});

test('aucun caractère perdu : chacun est sur une touche ou dans ses variantes', () => {
  const ici = new Set([...RANGEES, ...SYMBOLES].flat().flatMap((c) => [c, ...(VARIANTES[c] || [])]));
  const avant = [...'ضصثقفغعهخحجدشسيبلاتنمكطذئءؤرىةوزظأإآ', ...'\u064E\u064F\u0650\u064B\u064C\u064D\u0651\u0652\u0670ٱـ', 'لا',
    ...'،؛؟«»…·%٪&~^$`–—’“”°€§×÷', ...'1234567890-=()[]{}<>|\\/*:;.,!?"\'_+@#'];
  assert.deepEqual(avant.filter((c) => !ici.has(c)), []);
  for (const c of Object.keys(VARIANTES)) assert.ok([...RANGEES, ...LATIN].flat().includes(c), `touche ${c}`);
});

const pointeur = (type, cibleEv, extra = {}) => {
  const e = new window.MouseEvent(type, { bubbles: true, cancelable: true, button: 0, ...extra });
  Object.defineProperty(e, 'pointerId', { value: 1 });
  cibleEv.dispatchEvent(e);
  return e;
};
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
const nomsVariantes = () => [...document.querySelectorAll('.clavier-variantes button')].map((b) => b.dataset.touche);

test('appui long : variantes ; toucher en choisit une et ferme ; glisser puis relâcher aussi', async () => {
  const c = $('#com'); c.value = '';
  ouvrir(c);
  const p = $('.clavier-ar');
  const alif = p.querySelector('[data-page="arabe"] [data-touche="ا"]');
  assert.ok(alif.classList.contains('a-variantes'));
  assert.equal(p.querySelector('[data-page="arabe"] [data-touche="ب"]').classList.contains('a-variantes'), false);

  // Toucher bref : la lettre, sans fenêtre.
  pointeur('pointerdown', alif); pointeur('pointerup', alif); alif.click();
  assert.equal(c.value, 'ا');
  assert.equal($('.clavier-variantes'), null);

  // Appui long puis relâchement sur la touche : la fenêtre reste, la lettre de départ n'est pas écrite.
  pointeur('pointerdown', alif); await attendre(450);
  assert.deepEqual(nomsVariantes(), VARIANTES['ا']);
  assert.equal(alif.getAttribute('aria-expanded'), 'true');
  pointeur('pointerup', alif); alif.click();
  assert.equal(c.value, 'ا');
  const hamza = $('.clavier-variantes [data-touche="أ"]');
  pointeur('pointerdown', hamza); hamza.click();
  assert.equal(c.value, 'اأ');
  assert.equal($('.clavier-variantes'), null, 'fermée dès le choix');
  assert.equal(document.activeElement, c, 'le champ garde le focus');

  // Appui long, glisser, relâcher.
  const lam = p.querySelector('[data-page="arabe"] [data-touche="ل"]');
  const vues = [];
  const noter = (e) => vues.push(e.detail.texte);
  c.addEventListener('clavier-touche', noter);
  pointeur('pointerdown', lam); await attendre(450);
  document.elementFromPoint = () => $('.clavier-variantes [data-touche="لا"]');
  pointeur('pointerup', lam); lam.click();
  delete document.elementFromPoint;
  c.removeEventListener('clavier-touche', noter);
  assert.equal(c.value, 'األا');
  assert.deepEqual(vues, ['لا'], 'la variante passe par « clavier-touche »');
  assert.equal($('.clavier-variantes'), null);
  await attendre(320);

  // Toucher ailleurs ferme ; Échap aussi ; le menu contextuel (touche Menu, clic droit) ouvre.
  assert.equal(pointeur('contextmenu', alif).defaultPrevented, true);
  assert.ok($('.clavier-variantes'));
  pointeur('pointerdown', c);
  assert.equal($('.clavier-variantes'), null);
  pointeur('contextmenu', alif);
  document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  assert.equal($('.clavier-variantes'), null);
  assert.equal(p.hidden, false);
  pointeur('contextmenu', alif);
  fermer(false);
  assert.equal($('.clavier-variantes'), null, 'fermée avec le clavier');
  c.value = '';
});

test('variantes latines : formes à plusieurs lettres avec leur lettre arabe, ⇧ compris', () => {
  const c = $('#fr'); c.value = '';
  ouvrir(c);
  const p = $('.clavier-ar');
  if (p.querySelector('[data-page="latin"]').hidden) p.querySelector('[data-action="alphabet"]').click();
  assert.equal(p.querySelector('.clavier-legende'), null);
  const d = p.querySelector('[data-page="latin"] [data-touche="d"]');
  pointeur('contextmenu', d);
  assert.deepEqual([...document.querySelectorAll('.clavier-variantes button')].map((b) => [b.firstChild.data, b.querySelector('small').textContent]), [['dh', 'ذ'], ['ddh', 'ض']]);
  $('.clavier-variantes [data-touche="ddh"]').click();
  assert.equal(c.value, 'ddh');
  p.querySelector('[data-action="maj"]').click();
  pointeur('contextmenu', p.querySelector('[data-page="latin"] [data-touche="t"]'));
  $('.clavier-variantes [data-touche="th"]').click();
  assert.equal(c.value, 'ddhTh');
  assert.equal(p.querySelector('[data-action="maj"]').getAttribute('aria-pressed'), 'false', '⇧ vaut pour une touche');
  c.value = '';
  p.querySelector('[data-action="alphabet"]').click(); // retour à l'arabe pour les essais suivants
  fermer(false);
});

test('clavier latin et bouton de conversion (translittération dans les deux sens)', () => {
  const { convertir } = mod;
  assert.equal(LATIN.every((r) => r.length === 12), true);
  const c = $('#fr');
  ouvrir(c);
  const p = $('.clavier-ar');
  const alpha = p.querySelector('[data-action="alphabet"]');
  const conv = p.querySelector('[data-action="convertir"]');
  assert.equal(alpha.textContent, 'abc');
  assert.equal(conv.textContent, 'ع→a');
  alpha.click();
  assert.equal(p.querySelector('[data-page="latin"]').hidden, false, 'page latine');
  assert.equal(p.querySelector('.clavier-nom').textContent, 'Clavier latin');
  assert.equal(p.querySelector('[data-page="latin"] [data-touche="q"] small').textContent, 'ق', 'rappel de la lettre arabe');
  assert.equal(alpha.textContent, 'أبج');
  assert.equal(conv.textContent, 'a→ع');
  // La page des symboles ramène aux lettres latines.
  const versSymboles = p.querySelector('[data-vers="symboles"]');
  versSymboles.click();
  assert.equal(versSymboles.textContent, 'abc');
  versSymboles.click();
  assert.equal(p.querySelector('[data-page="latin"]').hidden, false);

  c.value = '';
  for (const t of 'ktab') p.querySelector(`[data-page="latin"] [data-touche="${t}"]`).click();
  assert.equal(c.value, 'ktab');
  conv.click();
  assert.equal(c.value, 'كتاب', 'latin → arabe');
  assert.equal(p.querySelector('[data-page="arabe"]').hidden, false, 'le clavier passe en arabe');
  conv.click();
  assert.equal(c.value, 'ktAb', 'arabe → latin');
  assert.equal(p.querySelector('[data-page="latin"]').hidden, false, 'le clavier repasse en latin');

  // La langue du texte visé décide du sens (pas le mode du clavier) ; jamais tout le champ.
  c.value = 'chms wa qmr';
  c.setSelectionRange(0, 4);
  assert.equal(convertir(c), 'arabe', 'sélection latine → arabe');
  assert.equal(c.value, 'شمس wa qmr');
  c.setSelectionRange(0, 3);
  assert.equal(convertir(c), 'latin', 'sélection arabe → latin');
  assert.equal(c.value, 'chms wa qmr');
  // Sans sélection : seulement le mot qui touche le curseur (dedans, au début, à la fin).
  c.value = 'le mot ktab et qlm ici';
  c.setSelectionRange(9, 9); // dans « ktab »
  assert.equal(convertir(c), 'arabe');
  assert.equal(c.value, 'le mot كتاب et qlm ici');
  c.setSelectionRange(15, 15); // au début de « qlm » : marche même si le clavier est passé en arabe entre-temps
  conv.click();
  assert.equal(c.value, 'le mot كتاب et قلم ici');
  c.setSelectionRange(11, 11); // à la fin de « كتاب »
  conv.click();
  assert.equal(c.value, 'le mot ktAb et قلم ici');
  assert.equal(p.querySelector('.clavier-nom').textContent, 'Clavier latin', 'clavier dans la langue du mot converti');
  c.value = 'ab  cd';
  c.setSelectionRange(3, 3); // entre deux espaces : collé à aucun mot
  assert.equal(convertir(c), null);
  assert.equal(c.value, 'ab  cd', 'rien ne bouge');
  assert.deepEqual(mod.bornesMot('ab cd', 2), [0, 2]);
  assert.deepEqual(mod.bornesMot('ab cd', 3), [3, 5]);
  c.value = '2:255';
  c.setSelectionRange(0, 0);
  assert.equal(convertir(c), null, 'pas de lettres : rien à convertir');
  assert.equal(mod.langueTexte('kitāb'), 'latin');
  assert.equal(mod.langueTexte('كتاب'), 'arabe');
  assert.equal(mod.langueTexte('كتاب ab'), 'arabe', 'lettres majoritaires');

  // Le clavier suit la langue du mot visé par le curseur.
  c.value = 'qalam قلم';
  c.setSelectionRange(8, 8);
  mod.suivreLangue();
  assert.equal(p.querySelector('[data-page="arabe"]').hidden, false, 'curseur sur un mot arabe : clavier arabe');
  c.setSelectionRange(2, 2);
  mod.suivreLangue();
  assert.equal(p.querySelector('[data-page="latin"]').hidden, false, 'curseur sur un mot latin : clavier latin');
  p.querySelector('[data-vers="symboles"]').click();
  c.setSelectionRange(8, 8);
  mod.suivreLangue();
  assert.equal(p.querySelector('[data-page="symboles"]').hidden, false, 'page des symboles gardée');
  assert.equal(p.querySelector('.clavier-nom').textContent, 'Clavier arabe');
  p.querySelector('[data-vers="symboles"]').click();
  assert.equal(p.querySelector('[data-page="arabe"]').hidden, false, 'retour aux lettres arabes');
  c.value = '';
  fermer(false);
});

test('champ redessiné à chaque frappe (filtre des Articles) : le clavier reste ouvert et suit le nouveau champ', async () => {
  mod.initClavier();
  const zone = document.createElement('div');
  document.body.append(zone);
  const dessiner = (valeur) => {
    zone.innerHTML = `<input class="art-recherche" type="search" value="${valeur}">`;
    const champ = zone.querySelector('input');
    champ.addEventListener('input', () => { const v = champ.value; const pos = champ.selectionStart; dessiner(v); const c = zone.querySelector('input'); c.focus(); c.setSelectionRange(pos, pos); });
    return champ;
  };
  const premier = dessiner('');
  equiperClavier(premier);
  ouvrir(premier);
  $('.clavier-ar [data-touche="ر"]').click();
  $('.clavier-ar [data-touche="ح"]').click();
  await new Promise((r) => setTimeout(r, 10));
  const actuel = zone.querySelector('input');
  assert.notEqual(actuel, premier, 'le champ a bien été remplacé');
  assert.equal(actuel.value, 'رح', 'les deux lettres sont dans le nouveau champ');
  assert.equal($('.clavier-ar').hidden, false, 'le clavier reste ouvert');
  assert.equal(actuel.getAttribute('inputmode'), 'none', 'clavier du système toujours masqué');
  assert.equal(actuel.parentElement.querySelector('.bouton-clavier')?.getAttribute('aria-pressed'), 'true');
  $('.clavier-ar [data-action="fermer"]').click();
  assert.equal(zone.querySelector('input').hasAttribute('inputmode'), false, 'inputmode rendu à la fermeture');
  zone.remove();
});

test('événement « clavier-touche » : un écran peut prendre une touche à sa charge (clavier parlant)', () => {
  const com = $('#com');
  equiperClavier(com);
  ouvrir(com);
  com.value = '';
  const vues = [];
  const prendre = (e) => { vues.push(e.detail.texte); if (e.detail.texte === 'ب') e.preventDefault(); };
  com.addEventListener('clavier-touche', prendre);
  $('.clavier-ar [data-touche="ب"]').click();
  $('.clavier-ar [data-touche="ت"]').click();
  com.removeEventListener('clavier-touche', prendre);
  assert.deepEqual(vues, ['ب', 'ت']);
  assert.equal(com.value, 'ت', 'ب pris par l\'écran, ت écrit');
  fermer(false);
});

test('champ dans une fenêtre (dialog) : le clavier s\'installe dans la fenêtre, puis revient dans la page à la fermeture', () => {
  const dlg = document.createElement('dialog');
  dlg.setAttribute('open', '');
  dlg.innerHTML = '<input id="dans-fenetre" type="text">';
  document.body.append(dlg);
  const champ = dlg.querySelector('input');
  equiperClavier(champ);
  ouvrir(champ);
  const panneau = document.querySelector('.clavier-ar');
  assert.equal(panneau.parentElement, dlg, 'clavier dans la fenêtre (devant et cliquable)');
  champ.value = '';
  panneau.querySelector('[data-touche="ب"]').click();
  assert.equal(champ.value, 'ب');
  dlg.removeAttribute('open');
  dlg.dispatchEvent(new window.Event('close'));
  assert.equal(panneau.parentElement, document.body, 'revenu dans la page');
  assert.equal(panneau.hidden, true, 'fermé avec la fenêtre');
  dlg.remove();
});

test('« : » et « @ » dans toutes les pages ; plus de chiffres arabes', () => {
  ouvrir($('#fr'));
  const bas = $('.clavier-ar .clavier-bas');
  for (const c of [':', '@']) assert.ok(bas.querySelector(`[data-touche="${c}"]`), `${c} dans la rangée du bas`);
  assert.equal(/[٠-٩]/.test($('.clavier-ar').textContent), false);
  fermer(false);
});

test('barre du haut : annuler, rétablir, effacer tout le champ', () => {
  const c = $('#fr');
  c.value = 'abc';
  ouvrir(c);
  const b = (a) => $(`.clavier-ar [data-action="${a}"]`);
  assert.equal(b('annuler').getAttribute('aria-disabled'), 'true', 'rien à annuler au départ');
  c.setSelectionRange(3, 3);
  $('.clavier-ar .clavier-bas [data-touche="@"]').click();
  assert.equal(c.value, 'abc@');
  b('vider').click();
  assert.equal(c.value, '');
  b('annuler').click();
  assert.equal(c.value, 'abc@');
  b('annuler').click();
  assert.equal(c.value, 'abc');
  assert.equal(b('annuler').getAttribute('aria-disabled'), 'true');
  b('retablir').click();
  assert.equal(c.value, 'abc@');
  assert.equal(document.activeElement, c, 'le champ garde le focus');
  c.value = 'changé par la page';
  b('annuler').click();
  assert.equal(c.value, 'changé par la page', 'pas de retour à un texte d\'avant le changement');
  c.value = '';
  fermer(false);
});

test('champ redessiné à chaque frappe : l\'historique suit', () => {
  const zone = document.createElement('div');
  document.body.append(zone);
  const dessiner = (valeur) => {
    zone.innerHTML = `<input type="search" value="${valeur}">`;
    const champ = zone.querySelector('input');
    champ.addEventListener('input', () => { dessiner(champ.value); const n = zone.querySelector('input'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); });
    return champ;
  };
  const premier = dessiner('');
  equiperClavier(premier);
  ouvrir(premier);
  $('.clavier-ar [data-touche="ر"]').click();
  $('.clavier-ar [data-touche="ح"]').click();
  $('.clavier-ar [data-action="annuler"]').click();
  assert.equal(zone.querySelector('input').value, 'ر');
  $('.clavier-ar [data-action="retablir"]').click();
  assert.equal(zone.querySelector('input').value, 'رح');
  fermer(false);
  zone.remove();
});

test('chiffres arabes et persans convertis en 0-9 (pas dans un mot de passe)', async () => {
  const { chiffresLatins, initChiffres } = await import('../src/js/chiffres.js');
  assert.equal(chiffresLatins('٣:١٤ ۰۹ رحم 5'), '3:14 09 رحم 5');
  initChiffres();
  const c = $('#fr');
  c.focus();
  let vu = '';
  c.addEventListener('input', () => { vu = c.value; });
  c.value = '٢:٢٥٥'; c.setSelectionRange(2, 2);
  c.dispatchEvent(new window.Event('input', { bubbles: true }));
  assert.equal(c.value, '2:255');
  assert.equal(vu, '2:255', 'l\'écran lit le texte déjà converti');
  assert.equal(c.selectionStart, 2, 'curseur gardé');
  const mdp = document.createElement('input');
  mdp.type = 'password';
  document.body.append(mdp);
  mdp.value = '١٢٣';
  mdp.dispatchEvent(new window.Event('input', { bubbles: true }));
  assert.equal(mdp.value, '١٢٣');
  mdp.remove();
  c.value = '';
});

test('flèches : le curseur avance et recule, dans le sens visuel du texte (sans Selection.modify)', () => {
  const c = $('#com'); c.focus();
  c.value = 'abcd'; c.setSelectionRange(2, 2);
  mod.deplacerCurseur(c, 'droite'); assert.equal(c.selectionStart, 3);
  mod.deplacerCurseur(c, 'gauche'); mod.deplacerCurseur(c, 'gauche'); assert.equal(c.selectionStart, 1);
  c.value = 'رَحم'; c.setSelectionRange(0, 0);
  mod.deplacerCurseur(c, 'gauche'); assert.equal(c.selectionStart, 2, 'lettre et sa voyelle ensemble');
  mod.deplacerCurseur(c, 'droite'); assert.equal(c.selectionStart, 0);
  mod.deplacerCurseur(c, 'droite'); assert.equal(c.selectionStart, 0, 'début : ne bouge plus');
  c.value = 'abcd'; c.setSelectionRange(1, 3);
  mod.deplacerCurseur(c, 'droite'); assert.equal(c.selectionStart, 3, 'sélection : va à son bord');
});

test('clavier latin : ⇧ pour une lettre, deux appuis pour verrouiller', () => {
  const c = $('#fr'); c.value = '';
  ouvrir(c);
  const p = $('.clavier-ar');
  if (p.querySelector('[data-page="latin"]').hidden) p.querySelector('[data-action="alphabet"]').click();
  const maj = p.querySelector('[data-action="maj"]');
  const t = (x) => p.querySelector(`[data-page="latin"] [data-touche="${x}"]`).click();
  maj.click(); t('a'); t('b');
  assert.equal(c.value, 'Ab');
  maj.click(); maj.click(); // rapprochés
  t('ç'); t('d');
  assert.equal(c.value, 'AbÇD');
  maj.click(); t('e');
  assert.equal(c.value, 'AbÇDe');
  c.value = ''; fermer(false);
});

test('champ retiré avec sa fenêtre : le clavier se ferme ; champ toujours là : il reste ouvert', () => {
  const zone = document.createElement('div');
  zone.innerHTML = '<input type="text">';
  document.body.append(zone);
  const champ = zone.querySelector('input');
  equiperClavier(champ); ouvrir(champ);
  mod.fermerSiOrphelin();
  assert.equal($('.clavier-ar').hidden, false);
  zone.innerHTML = '';
  mod.fermerSiOrphelin();
  assert.equal($('.clavier-ar').hidden, true);
  assert.equal(document.body.classList.contains('clavier-ouvert'), false, 'la barre du bas revient');
  zone.remove();
});
