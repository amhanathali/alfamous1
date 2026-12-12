// Essai de bout en bout (11 déc. 2026) : œil « Afficher / masquer le mot de passe » dans Se connecter et Créer un compte.
export const titre = 'Mot de passe : œil Afficher / masquer (connexion, inscription)';

export default async function (n) {
  const { evaluer, attendre, capture, verifier, aller } = n;
  await aller('#/');
  await attendre("document.querySelector('#compte [data-compte=\"connexion\"]')", 15000);
  for (const mode of ['connexion', 'inscription']) {
    await evaluer(`document.querySelector('#fenetre[open] [data-fermer]')?.click(); document.querySelector('#compte [data-compte="connexion"]').click(); return 1;`);
    await attendre("document.querySelector('#fenetre[open] input[name=mdp]')", 8000);
    if (mode === 'inscription') {
      await evaluer(`document.querySelector('#fenetre [data-compte="inscription"]').click(); return 1;`);
      await attendre("document.querySelector('#fenetre[open] input[name=nom]')", 8000);
    }
    const oeil = "document.querySelector('#fenetre .mdp-oeil')";
    verifier(`${mode} : œil présent`, await evaluer(`return !!${oeil};`));
    verifier(`${mode} : masqué au départ`, await evaluer(`return document.querySelector('#fenetre input[name=mdp]').type === 'password' && ${oeil}.getAttribute('aria-label') === 'Afficher le mot de passe';`));
    await evaluer(`const i = document.querySelector('#fenetre input[name=mdp]'); i.value = 'secret123'; ${oeil}.click(); return 1;`);
    verifier(`${mode} : affiché après un clic`, await evaluer(`return document.querySelector('#fenetre input[name=mdp]').type === 'text' && ${oeil}.getAttribute('aria-label') === 'Masquer le mot de passe' && document.activeElement?.name === 'mdp';`));
    const geo = await evaluer(`const i = document.querySelector('#fenetre input[name=mdp]').getBoundingClientRect(), o = ${oeil}.getBoundingClientRect();
      return o.left >= i.left && o.right <= i.right && o.top >= i.top && o.bottom <= i.bottom;`);
    verifier(`${mode} : œil dans le champ`, geo);
    await capture(mode);
    await evaluer(`${oeil}.click(); return 1;`);
    verifier(`${mode} : masqué de nouveau`, await evaluer("return document.querySelector('#fenetre input[name=mdp]').type === 'password' && document.querySelector('#fenetre input[name=mdp]').value === 'secret123';"));
  }
}
