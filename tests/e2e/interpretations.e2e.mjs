// Essai de bout en bout : interprétations de versets. Section refaite le 10 déc. 2026 : menu jumeau de celui de
// l'en-tête, interprétation choisie, la vôtre (Publier, puis Modifier), racines, export et import ; plus de
// commentaires de versets. Recherche latine dans l'interprétation choisie.
export const titre = 'Interprétations de versets : menu jumeau, publier, modifier, en-tête, plus de commentaires';

export default async function (n) {
  const { evaluer, attendre, capture, pause, verifier, aller, clic, connecter } = n;
  const zone = (sel = '') => `document.querySelector('.verset[data-cle="112:1"] > .interp${sel ? ` ${sel}` : ''}')`;
  const texte = (sel) => evaluer(`return ${zone(sel)}?.textContent || '';`);
  const choisirDans = (sel, nom) => evaluer(`const s = document.querySelector(${JSON.stringify(sel)}); s.value = ${JSON.stringify(nom)} ? [...s.options].find((o) => o.textContent.startsWith(${JSON.stringify(nom)})).value : ''; s.dispatchEvent(new Event('change', { bubbles: true })); return 1;`);

  // Visiteur.
  await aller('#/q/112%3A1');
  await attendre("document.querySelector('.verset[data-cle=\"112:1\"] .bouton-int .court')?.textContent === '1'", 15000);
  verifier('sous le verset : le seul bouton Interprétations, plus de Commentaires', await evaluer(
    "const p = document.querySelector('.verset[data-cle=\"112:1\"] .pied-boutons'); return p.children.length === 1 && p.firstElementChild.classList.contains('bouton-int') && !document.querySelector('.bouton-com') && getComputedStyle(p.querySelector('.bouton-int .long')).display === 'none';"));
  await clic('.verset[data-cle="112:1"] .bouton-int');
  await attendre(`${zone('.interp-mienne')}`, 15000);
  await attendre(`${zone('.rv-ligne')}`, 15000);
  verifier('ordre : menu, choisie, la vôtre, racines, export et import', await evaluer(
    `const z = ${zone()}; const l = ['.interp-choix', '.interp-choisie', '.interp-mienne', '.racines-verset', '.interp-fichiers'].map((s) => z.querySelector(':scope > ' + s)); return l.every(Boolean) && l.every((e, i) => !i || !!(l[i - 1].compareDocumentPosition(e) & 4));`));
  verifier('menu : mêmes choix que l\'en-tête, ● sur qui a interprété ce verset', await evaluer(
    `const t = (s) => [...s.options].map((o) => o.value).join('|'); const m = ${zone('[data-int-choix]')}; return t(m) === t(document.querySelector('#traduction')) && [...m.options].filter((o) => /●/.test(o.textContent)).map((o) => o.textContent).join() === 'Admin Essai ●';`));
  verifier('rien de choisi : aucune interprétation affichée', (await texte('.interp-choisie')) === '');
  verifier('visiteur : invité à se connecter pour interpréter', /connectez-vous/.test(await texte('.ecrire')));
  await choisirDans('.interp [data-int-choix]', 'Admin Essai');
  await attendre(`/sans semblable/.test(${zone('.interp-choisie')}?.textContent)`, 10000);
  verifier('choisie : affichée, avec son historique (2 versions)', /Historique \(2 versions\)/.test(await texte('.interp-choisie')));
  verifier('menu jumeau : l\'en-tête suit, la section reste ouverte', await evaluer(
    `return document.querySelector('#traduction').selectedOptions[0].textContent === 'Admin Essai' && !!${zone()};`));
  verifier('téléphone : pas de débordement', await evaluer('return document.documentElement.scrollWidth <= document.documentElement.clientWidth;'));
  await capture('interp1-visiteur');
  await choisirDans('#traduction', '');
  await attendre(`${zone('.interp-mienne')} ? ${zone('[data-int-choix]')}.value === '' : true`, 10000);
  if (!(await evaluer(`return !!${zone()};`))) await clic('.verset[data-cle="112:1"] .bouton-int');
  await attendre(`${zone('[data-int-prendre]')}`, 10000);
  await clic('.interp [data-int-prendre]');
  await attendre(`/sans semblable/.test(${zone('.interp-choisie')}?.textContent)`, 10000);
  verifier('un clic sur le nom : même effet que le menu', true);

  // Membre : publie son interprétation (une seule), puis la modifie.
  await connecter('membre@essai.local');
  await attendre(`${zone('form[data-int-form]')}`, 15000);
  verifier('membre sans interprétation : invité à interpréter', await evaluer(`return /^Interprétez le verset 112:1/.test(${zone('form[data-int-form] textarea')}.placeholder) && ${zone('form[data-int-form] .principal')}.textContent === 'Publier';`));
  const ecrire = (t) => evaluer(`const t = ${zone('form[data-int-form] textarea')}; t.value = ${JSON.stringify(t)}; t.dispatchEvent(new Event('input', { bubbles: true })); return 1;`);
  await ecrire('[Essai] Mon interprétation : dis, il est unique.');
  await clic('.verset[data-cle="112:1"] .interp form[data-int-form] .principal');
  await attendre(`${zone('.toi')}`, 15000);
  verifier('publiée : dans le champ, signée « vous », bouton Modifier (grisé tant que rien ne change)', await evaluer(
    `const z = ${zone('form[data-int-form]')}; const b = z.querySelector('.principal'); return /Mon interprétation/.test(z.texte.value) && b.textContent === 'Modifier' && b.disabled;`));
  await attendre("document.querySelector('.verset[data-cle=\"112:1\"] .bouton-int .court')?.textContent === '×'", 5000);
  verifier('menu de l\'en-tête : « Membre Essai (vous) » ajouté au groupe Alfamous', await attendre(
    "[...document.querySelectorAll('#traduction optgroup[label=\"Alfamous\"] option')].map((o) => o.textContent).join('|') === 'Membre Essai (vous)|Admin Essai'", 10000).then(() => true, () => false));
  await ecrire('[Essai] Mon interprétation, version 2.');
  verifier('texte changé : Modifier devient actif', await evaluer(`return !${zone('form[data-int-form] .principal')}.disabled;`));
  await clic('.interp form[data-int-form] .principal');
  await attendre(`/Historique \\(2 versions\\)/.test(${zone('.interp-mienne')}?.textContent)`, 15000);
  verifier('modifiée : nouveau texte, l\'ancien dans l\'historique', await evaluer(`return /version 2/.test(${zone('form[data-int-form] textarea')}.value);`));
  verifier('pas de bouton Supprimer pour l\'auteur (admin seulement)', !(await evaluer(`return !!${zone('[data-int-act="supprimer"]')};`)));
  await evaluer(`${zone()}.scrollIntoView(); return 1;`);
  await capture('interp2-membre');

  // Recherche latine : trouve un mot de l'interprétation choisie (Admin Essai).
  await pause(500);
  await aller('#/q/semblable');
  await attendre("document.querySelector('.verset[data-cle=\"112:1\"] .trad')", 15000);
  verifier('recherche latine : trouvé dans l\'interprétation choisie', await evaluer(
    "const v = document.querySelector('.verset[data-cle=\"112:1\"]'); return v.querySelector('.trad .trad-source').textContent === 'Admin Essai (Alfamous)' && /interprétation Alfamous \\(Admin Essai\\)/.test(v.querySelector('.trouve-dans').textContent) && !!v.querySelector('.trad .surligne');"));
  await clic('.verset[data-cle="112:1"] .bouton-int');
  await attendre(`/sans semblable/.test(${zone('.interp-choisie')}?.textContent)`, 15000);
  verifier('section : l\'interprétation choisie dans l\'en-tête est affichée', true);
  await capture('interp3-entete');
  await evaluer("const s = document.querySelector('#traduction'); s.value = ''; s.dispatchEvent(new Event('change', { bubbles: true })); return 1;");
}
