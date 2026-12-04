// Essai de bout en bout : interprétations « Claude IA » (chantier Tafsir 5, 4 déc. 2026). L'admin importe un fichier au
// nom de Claude IA (« Signer comme ») ; un membre ne voit pas ce choix ; sous le verset, catégorie Claude IA à part, avec
// la mention « texte produit par une IA, non vérifié », signature sans lien de profil ; l'admin peut la modifier, le
// membre peut la signaler ; Claude IA dans le menu de l'en-tête et dans le filtre Auteur de la liste Tafsir.
export const titre = 'Tafsir : interprétations Claude IA importées par l\'admin';

let essai = 0;

export default async function (n) {
  const S = [109, 110][essai++ % 2];
  const { evaluer, attendre, capture, verifier, aller, clic, connecter } = n;
  const choisir = (nom, texte) => evaluer(`const i = document.querySelector('#tafsir-fichier'); const dt = new DataTransfer();
    dt.items.add(new File([${JSON.stringify(texte)}], ${JSON.stringify(nom)}, { type: 'text/plain' })); i.files = dt.files;
    i.dispatchEvent(new Event('change', { bubbles: true })); return 1;`);
  const texteDe = (sel) => evaluer(`return document.querySelector(${JSON.stringify(sel)})?.textContent || '';`);

  // Un membre n'a pas le choix « Signer comme ».
  await aller('#/tafsir');
  await connecter('membre@essai.local');
  await aller('#/tafsir');
  await attendre("document.querySelector('#tafsir-fichier')", 15000);
  verifier('membre : pas de choix « Signer comme »', !(await evaluer("return !!document.querySelector('#tafsir-signataire');")));

  // Admin : Signer comme Claude IA, aperçu, import.
  await connecter('admin@essai.local');
  await aller('#/tafsir');
  await attendre("document.querySelector('#tafsir-signataire')", 15000);
  await evaluer("const s = document.querySelector('#tafsir-signataire'); s.value = 'claude'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1;");
  await attendre("/signées « Claude IA »/.test(document.querySelector('#contenu').textContent) && document.querySelector('#tafsir-fichier')", 15000);
  verifier('admin : « Signer comme Claude IA » annoncé', true);
  await choisir('claude.txt', [`${S}|1|[Claude] Dis : ô vous qui refusez !`, `${S}|2|[Claude] Je n'adore pas ce que vous adorez.`].join('\n'));
  await attendre("document.querySelector('[data-tafsir=\"importer\"]')", 15000);
  verifier('aperçu : signature Claude IA, 2 nouvelles', /Signature : Claude IA/.test(await texteDe('#contenu')) && /2\s*nouvelles/.test(await texteDe('.chiffres')));
  await capture('claude1-apercu');
  await clic('[data-tafsir="importer"]');
  await attendre("/Import terminé/.test(document.querySelector('#contenu').textContent)", 20000);
  verifier('import : 2 nouvelles, au nom de Claude IA', /2 nouvelles interprétations publiées/.test(await texteDe('#contenu')) && /au nom de Claude IA/.test(await texteDe('#contenu')));

  // Sous le verset (admin) : catégorie Claude IA, « Modifier » offert.
  await aller(`#/tafsir/${S}:1`);
  await attendre(`document.querySelector('.fiche-tafsir .interp-claude .com-texte')`, 15000);
  const bloc = await texteDe('.fiche-tafsir .interp-claude');
  verifier('fiche : catégorie Claude IA avec la mention', /Claude IA/.test(bloc) && /texte produit par une IA, non vérifié/.test(bloc) && /ô vous qui refusez/.test(bloc));
  verifier('admin : Modifier sur Claude IA', await evaluer("return !!document.querySelector('.fiche-tafsir .interp-claude [data-int-act=\"modifier\"]');"));
  verifier('signature sans lien de profil', !(await evaluer("return !!document.querySelector('.fiche-tafsir .interp-claude a.lien-profil');")));
  verifier('pas dans la catégorie Alfamous', !/ô vous qui refusez/.test(await evaluer("return [...document.querySelectorAll('.fiche-tafsir .interp-cat:not(.interp-claude)')].map((x) => x.textContent).join(' ');")));
  await capture('claude2-fiche-admin');

  // Membre : pas de Modifier, Signaler offert ; Claude IA dans l'en-tête et le filtre Auteur.
  await connecter('membre@essai.local');
  await aller(`#/tafsir/${S}:2`);
  await attendre(`document.querySelector('.fiche-tafsir .interp-claude .com-texte')`, 15000);
  verifier('membre : pas de Modifier, Signaler offert', await evaluer("const b = document.querySelector('.fiche-tafsir .interp-claude'); return !b.querySelector('[data-int-act=\"modifier\"]') && !!b.querySelector('[data-int-act=\"signaler\"]');"));
  await attendre("document.querySelector('#traduction optgroup[label=\"Claude IA\"]')", 15000);
  verifier('en-tête : groupe Claude IA', true);
  await aller('#/tafsir');
  await attendre("document.querySelector('#tafsir-filtre-auteur optgroup[label=\"Claude IA\"]')", 15000);
  verifier('liste Tafsir : Claude IA dans le filtre Auteur', true);
  await capture('claude3-liste');
}
