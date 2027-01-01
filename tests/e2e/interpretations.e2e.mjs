// Essai de bout en bout : interprétations de versets. Lot J, étape 2 (14 déc. 2026) : plus de menu « No Comment » ni de
// menu jumeau ; sous chaque verset, la rangée « Interprétations Alfamous » (la mienne d'office, sinon la plus récente) et
// la rangée « Traductions » (pour comparer). La section complète (bouton Interprétations) : qui a interprété, la vôtre
// (Publier, puis Modifier), racines, export et import. Recherche : le Coran d'abord, puis les interprétations (21 déc. 2026).
export const titre = 'Interprétations de versets : rangées sous le verset, publier, modifier, recherche dans les interprétations';

export default async function (n) {
  const { evaluer, attendre, capture, pause, verifier, aller, clic, connecter } = n;
  const carte = '.verset[data-cle="112:1"]';
  const zone = (sel = '') => `document.querySelector('${carte} > .interp${sel ? ` ${sel}` : ''}')`;
  const texte = (sel) => evaluer(`return ${zone(sel)}?.textContent || '';`);
  const rangee = (sel = '') => evaluer(`return document.querySelector('${carte} .rangee-int ${sel}')?.textContent || '';`);

  // Visiteur : la rangée montre l'interprétation la plus récente (Admin Essai) ; plus de menu « No Comment ».
  await aller('#/q/112%3A1');
  await attendre(`document.querySelector('${carte} .rangee-int .lecture-r')`, 15000);
  verifier('plus de menu « No Comment » dans l\'en-tête', !(await evaluer("return !!document.querySelector('#traduction');")));
  verifier('rangée Interprétations : Admin Essai ouverte d\'office, avec 💡', /Admin Essai/.test(await rangee('.lecture-r')) && /sans semblable/.test(await rangee('.lecture-r'))
    && await evaluer(`return !!document.querySelector('${carte} .rangee-int .ampoule-titre');`), await rangee('.lecture-r'));
  verifier('pastilles dans le fil de la page (pas de chevauchement avec les remarques des Livres)', await evaluer(`return [...document.querySelectorAll('${carte} .rangees button[data-int-lire], ${carte} .rangees button[data-trad-lire]')].every((b) => getComputedStyle(b).position === 'static');`));
  verifier('rangée Traductions : en dessous, fermée', await evaluer(`const r = document.querySelector('${carte} .rangee-trad'); return !!r && !r.querySelector('.lecture-r') && !!(document.querySelector('${carte} .rangee-int').compareDocumentPosition(r) & 4) && !!r.querySelector('a[href="#/tafsir/donnees/traductions"]');`));
  await clic(`${carte} .bouton-int`);
  await attendre(`${zone('.interp-mienne')}`, 15000);
  await attendre(`${zone('.rv-ligne')}`, 15000);
  verifier('section : qui a interprété, la vôtre, racines, export et import (plus de menu)', await evaluer(
    `const z = ${zone()}; const l = ['.interp-noms', '.interp-mienne', '.racines-verset', '.interp-fichiers'].map((s) => z.querySelector(':scope > ' + s)); return l.every(Boolean) && !z.querySelector('select') && l.every((e, i) => !i || !!(l[i - 1].compareDocumentPosition(e) & 4));`));
  verifier('visiteur : invité à se connecter pour interpréter', /connectez-vous/.test(await texte('.ecrire')));
  verifier('téléphone : pas de débordement', await evaluer('return document.documentElement.scrollWidth <= document.documentElement.clientWidth;'));
  await capture('interp1-visiteur');

  // Membre : « ＋ la mienne » ouvre la section ; publie, puis modifie ; la rangée ouvre alors la sienne d'office.
  await connecter('membre@essai.local');
  await attendre(`${zone('form[data-int-form]')}`, 15000);
  verifier('membre sans interprétation : invité à interpréter', await evaluer(`return /^Interprétez le verset 112:1/.test(${zone('form[data-int-form] textarea')}.placeholder) && ${zone('form[data-int-form] .principal')}.textContent === 'Publier';`));
  await attendre(`document.querySelector('${carte} .rangee-int [data-rangee-section].ajout')`, 15000);
  verifier('rangée : « ＋ la mienne » pour un membre qui n\'en a pas', true);
  const ecrire = (t) => evaluer(`const t = ${zone('form[data-int-form] textarea')}; t.value = ${JSON.stringify(t)}; t.dispatchEvent(new Event('input', { bubbles: true })); return 1;`);
  await ecrire('[Essai] Mon interprétation : dis, il est unique.');
  await clic(`${carte} .interp form[data-int-form] .principal`);
  await attendre(`${zone('.toi')}`, 15000);
  verifier('publiée : dans le champ, signée du membre, bouton Modifier (grisé tant que rien ne change)', await evaluer(
    `const z = ${zone('form[data-int-form]')}; const b = z.querySelector('.principal'); return /Mon interprétation/.test(z.texte.value) && b.textContent === 'Modifier' && b.disabled;`));
  await attendre(`/La mienne/.test(document.querySelector('${carte} .rangee-int .lecture-r')?.textContent || '')`, 15000);
  verifier('rangée : « La mienne » ouverte d\'office, puis Admin Essai', /Mon interprétation/.test(await rangee('.lecture-r'))
    && (await evaluer(`return [...document.querySelectorAll('${carte} [data-int-lire]')].map((b) => b.textContent).join('|');`)) === 'La mienne|Admin Essai');
  await clic(`${carte} [data-int-lire]:nth-child(2)`);
  verifier('une autre pastille : son texte', /sans semblable/.test(await rangee('.lecture-r')));
  await ecrire('[Essai] Mon interprétation, version 2.');
  verifier('texte changé : Modifier devient actif', await evaluer(`return !${zone('form[data-int-form] .principal')}.disabled;`));
  await clic('.interp form[data-int-form] .principal');
  await attendre(`/Historique \\(2 versions\\)/.test(${zone('.interp-mienne')}?.textContent)`, 15000);
  verifier('modifiée : nouveau texte, l\'ancien dans l\'historique', await evaluer(`return /version 2/.test(${zone('form[data-int-form] textarea')}.value);`));
  verifier('pas de bouton Supprimer pour l\'auteur (admin seulement)', !(await evaluer(`return !!${zone('[data-int-act="supprimer"]')};`)));
  await evaluer(`document.querySelector('${carte}').scrollIntoView(); return 1;`);
  await capture('interp2-membre');

  // Rien dans le Coran : les interprétations s'affichent seules, l'interprétation qui contient le mot ouverte et surlignée.
  await pause(500);
  await aller('#/q/' + encodeURIComponent('unique, sans semblable')); // texte très précis : la recherche couvre aussi les interprétations Tanzil (liste par verset)
  await attendre(`document.querySelector('${carte} .rangee-int .lecture-r mark')`, 15000);
  verifier('rien dans le Coran : Admin Essai ouverte, « semblable » surligné', /Admin Essai/.test(await rangee('.lecture-r'))
    && await evaluer(`return [...document.querySelectorAll('${carte} .rangee-int .lecture-r mark')].some((m) => /semblable/i.test(m.textContent));`), await rangee('.lecture-r'));
  verifier('bandeau « Rien dans le Coran », avec le lexique en un bouton', await evaluer("const b = document.querySelector('#contenu .bandeau-repli'); return !!b && /Rien dans le Coran/.test(b.textContent) && !!b.querySelector('[data-mode-aller=\"lexique\"]') && !b.querySelector('[data-mode-aller=\"coran\"]');"));
  await capture('interp3-recherche');

  // Page « Les interprétations » : les traductions Tanzil choisies sont dans le sélecteur d'auteur.
  await aller('#/tafsir/versets');
  await attendre("document.querySelector('#tafsir-filtre-auteur optgroup[label^=\"Tanzil\"] option')", 15000);
  await evaluer("const s = document.querySelector('#tafsir-filtre-auteur'); s.value = s.querySelector('optgroup[label^=\"Tanzil\"] option').value; s.dispatchEvent(new Event('change', { bubbles: true })); return 1;");
  await attendre("/6\\s?236 versets/.test(document.querySelector('#tafsir-resume')?.textContent || '')", 20000);
  verifier('une traduction Tanzil : ses 6 236 versets, sans date', await evaluer("const l = document.querySelector('#tafsir-liste .lex-ligne'); return l.dataset.cle === '1:1' && !/19(69|70)/.test(l.textContent);"));
  await capture('interp4-tanzil');
}
