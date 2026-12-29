// Essai de bout en bout : la recherche principale croise les termes (lot 2 bis, 28 déc. 2026). « 36 جرم » et « جرم 36 » : les versets de la
// sourate 36 qui contiennent la racine جرم (36.59) ; titre « … dans la sourate 36 » ; rien trouvé : le dire et proposer tout le Coran ;
// référence impossible : message ; « 2.87 5.46 » et « سلم جرم » inchangés. Captures : .e2e-captures/recherche-croisee/.
export const titre = 'Recherche principale croisée : références + mots ou racines (390 px)';
export const options = { largeur: 390, hauteur: 900 };

export default async function (n) {
  const { aller, attendre, evaluer, verifier, pause, texte, capture } = n;
  const ouvrir = async (q) => { await aller(`#/q/${encodeURIComponent(q)}`); await pause(2500); await attendre("document.querySelector('#contenu .titre, #contenu .message')", 30000); await pause(500); };
  const refs = () => evaluer("return [...document.querySelectorAll('#contenu .verset')].map((e) => e.dataset.cle).join(',');");

  await ouvrir('36 جرم');
  const a = await refs();
  verifier('« 36 جرم » : seulement des versets de la sourate 36 (le numéro n\'est plus un mot)', a !== '' && a.split(',').every((c) => c.startsWith('36:')), a);
  verifier('« 36 جرم » : le titre dit « dans la sourate 36 »', /dans la sourate 36/.test(await texte('#contenu .titre')), await texte('#contenu .titre'));
  await capture('croisee-390');
  await ouvrir('جرم 36');
  verifier('« جرم 36 » : le même résultat', (await refs()) === a, await refs());
  await ouvrir('36 r:جرم');
  verifier('« 36 r:جرم » : le préfixe est respecté après une référence', (await refs()) === a, await refs());
  await ouvrir('p 50 جرم');
  verifier('« p 50 جرم » : une page croisée avec un mot (résultat ou message clair, jamais une erreur)', !/Erreur/.test(await texte('#contenu')), (await texte('#contenu')).slice(0, 120));
  await ouvrir('1 جرم'); // la sourate 5 contient la racine جرم (5.2, 5.8) : la 1 n'en a aucun mot
  const vide = await texte('#contenu');
  verifier('rien trouvé : « Aucun verset ne contient » et « Chercher جرم dans tout le Coran »', /Aucun verset ne contient/.test(vide) && /dans tout le Coran/.test(vide), vide.slice(0, 160));
  await ouvrir('300 جرم');
  verifier('sourate 300 : un message clair', /La sourate 300 n'existe pas/.test(await texte('#contenu')), (await texte('#contenu')).slice(0, 120));
  await ouvrir('2.999 جرم');
  verifier('verset 2.999 : un message clair', /compte 286 versets/.test(await texte('#contenu')), (await texte('#contenu')).slice(0, 120));
  await ouvrir('2.87 5.46');
  verifier('« 2.87 5.46 » : inchangé (série de versets)', /Série de versets/.test(await texte('#contenu .titre')) && (await refs()) === '2:87,5:46', await refs());
  await ouvrir('سلم جرم');
  verifier('« سلم جرم » : inchangé (deux racines, pas de « dans »)', !/ dans /.test(await texte('#contenu .titre')), await texte('#contenu .titre'));
  await ouvrir('p 50');
  verifier('« p 50 » seul : inchangé (la page 50)', /Page 50/.test(await texte('#contenu .titre')), await texte('#contenu .titre'));
}
