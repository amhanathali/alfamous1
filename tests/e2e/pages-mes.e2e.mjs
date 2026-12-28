// Essai de bout en bout (lot J, étape 3, 14 déc. 2026) : pages « Mes… » au même modèle (icône + titre + 💡, une
// recherche, « ＋ Nouveau », « Les miens / Tout ») ; plus de bandeaux de sous-pages : le fil d'Ariane les remplace.
export const titre = 'Pages à la même tête, fil d\'Ariane à la place des bandeaux, livres en deux onglets';

export default async function (n) {
  const { evaluer, attendre, capture, verifier, aller, clic, cmd, connecter, pause } = n;
  const ariane = () => evaluer("const s = document.querySelector('#ariane'); return s.hidden ? '' : s.textContent.replace(/\\s+/g, ' ').trim();");
  const h1 = () => evaluer("return document.querySelector('#contenu h1')?.textContent.replace(/\\s+/g, ' ').trim() || '';");
  await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await aller('#/');
  await connecter('membre@essai.local');
  await pause(800);

  // Mes notes : 📝 Mes notes + 💡, filtre, ＋ Nouvelle note, Les miennes, lien vers toutes les discussions.
  await aller('#/notes');
  await attendre("document.querySelector('.filtre-notes')", 15000);
  verifier('Mes notes : icône + titre + 💡', (await h1()) === '📝Mes notes' && await evaluer("return !!document.querySelector('#contenu .titre .ampoule-titre');"), await h1());
  verifier('Mes notes : recherche, ＋ Nouvelle note, « Les miennes », « Toutes les discussions »', await evaluer(
    "return !!document.querySelector('.filtre-notes') && !!document.querySelector('a[href=\"#/note/nouvelle\"]') && /Les miennes/.test(document.querySelector('[data-filtre-notes=\"toutes\"]').textContent) && !!document.querySelector('.filtres a[href=\"#/discussions\"]');"));
  verifier('fil d\'Ariane : Accueil › Écrire et échanger › Mes notes', (await ariane()) === 'Accueil › Écrire et échanger › Mes notes', await ariane());
  verifier('plus aucun bandeau de sous-pages', !(await evaluer("return !!document.querySelector('#sous-menu, #sous-menu-2, .sous-menu');")));
  verifier('rien ne dépasse à 390 px', await evaluer('return document.documentElement.scrollWidth <= innerWidth;'));
  await capture('mes1-notes');
  await clic('a[href="#/note/nouvelle"]');
  await attendre("location.hash.startsWith('#/note/')", 10000);
  await pause(500);
  verifier('sous-page (une note) : « Mes notes » devient un lien du fil', await evaluer("return !!document.querySelector('#ariane a[href=\"#/notes\"]');"));

  // Mes livres : deux onglets ; Mes manuscrits d'abord, À lire montre la bibliothèque des livres.
  await aller('#/biblio?type=livre');
  await attendre("document.querySelector('[data-livres-onglet]') && document.querySelector('.mes-livres')", 15000);
  verifier('Livres : 📚 La bibliothèque › Livres', (await h1()) === '📚La bibliothèque › Livres', await h1());
  verifier('Mes livres : Mes manuscrits ouvert, À lire caché', await evaluer("return !document.querySelector('.mes-livres-zone').hidden && document.querySelector('.bib-a-lire').hidden;"));
  await clic('[data-livres-onglet="alire"]');
  verifier('À lire : la liste, « Les miens »', await evaluer("return document.querySelector('.mes-livres-zone').hidden && !document.querySelector('.bib-a-lire').hidden && [...document.querySelectorAll('[data-visible]')].map((b) => b.textContent).join(' ') === 'Les miens';"));
  await capture('mes2-livres');
  await clic('[data-livres-onglet="manuscrits"]');

  // Autres pages : la même tête.
  for (const [h, t] of [['#/lexique', '🌳Lexique : Interprétations et annotations'], ['#/tafsir/versets', '💬Versets : Interprétations'], ['#/sourates', '🗂️Les sourates'], ['#/moi', '👤Mon compte']]) {
    await aller(h);
    await attendre("document.querySelector('#contenu h1')", 15000);
    await pause(300);
    verifier(`${h} : « ${t} »`, (await h1()) === t, await h1());
  }
  // Visiteur : pas de « Mes livres » ; la bibliothèque.
  await evaluer("const m = await import('./js/firebase.js'); const { auth, A } = await m.firebase(); await A.signOut(auth); return 1;");
  await aller('#/biblio?type=livre');
  await attendre("document.querySelector('.filtre-biblio')", 15000);
  await pause(500);
  verifier('visiteur : « Livres », sans onglets, fil vers La bibliothèque', /Livres/.test(await h1()) && !(await evaluer("return !!document.querySelector('[data-livres-onglet]');")) && /La bibliothèque/.test(await ariane()), `${await h1()} / ${await ariane()}`);
}
