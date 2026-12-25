// Atelier d'interprétation : « Éprouver mon propre sens ». Le membre écrit lui-même la racine et le sens (celui de son article, par
// exemple) et l'éprouve sur tous les versets de la racine, sans passer par une étude. Fenêtre + vérification ; l'assemblage du dépôt est
// dans epreuve.js (comme pour l'épreuve après une étude).
import { ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper } from './commentaires-format.js';
import { ampouleTitre } from './aides-outils.js';
import { racineConnue } from './epreuve.js';

const AIDE = `<p>Tu as déjà un sens pour une racine (dans un de tes articles, par exemple) ? Écris-le ici : Alfamous prépare un dossier avec <b>tous</b> les versets de la racine, et ton IA cherche ceux qui le font tomber.</p>
  <p><b>Une phrase</b>, sans liste de sens. Elle est recopiée telle quelle dans la consigne. Rien n'est enregistré : tu lis le résultat au retour de ton IA.</p>`;

// Ouvre la fenêtre ; auSoumettre({ racine, sens, tous: true, total }) est appelée quand la racine existe et que le sens est écrit.
export function fenetreSensPropre({ racine = '', sens = '' } = {}, auSoumettre) {
  ouvrirFenetre(`<h2>Éprouver mon propre sens${ampouleTitre('Éprouver mon propre sens', AIDE)}</h2>
    <form class="epreuve-propre" data-sens-propre novalidate>
      <label>Racine, en arabe<input name="racine" value="${echapper(racine)}" dir="rtl" lang="ar" autocomplete="off" required></label>
      <label>Ton sens, en une phrase<textarea name="sens" rows="3" maxlength="400" required>${echapper(sens)}</textarea></label>
      <p class="form-msg" role="alert"></p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="submit" class="btn principal">Préparer l’épreuve</button></div>
    </form>`);
  const f = document.getElementById('fenetre'); const form = f.querySelector('[data-sens-propre]'); const m = form.querySelector('.form-msg');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ok = form.querySelector('[type="submit"]');
    const s = form.elements.sens.value.trim();
    if (!s) { m.textContent = 'Écris ton sens en une phrase.'; form.elements.sens.focus(); return; }
    ok.disabled = true; m.textContent = '';
    try {
      const r = await racineConnue(form.elements.racine.value);
      if (!r.total) { m.textContent = r.racine ? `Le Coran ne contient pas la racine « ${r.racine} ». Vérifie l'écriture.` : 'Écris la racine en arabe (trois lettres).'; ok.disabled = false; return; }
      fermerFenetre();
      await auSoumettre({ racine: r.racine, sens: s, tous: true, total: r.total });
    } catch (err) { m.textContent = `Je n'ai pas pu préparer l'épreuve : ${err?.message || err}. Réessaie.`; ok.disabled = false; }
  });
}
