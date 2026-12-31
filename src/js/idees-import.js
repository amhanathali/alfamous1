// Page « Idées de projets » : l'auteur installe (ou remplace) toute la fiche à partir d'un fichier JSON, après contrôle.
import { ouvrirFenetre, fermerFenetre } from './compte.js';
import { avis, direDans } from './avis.js';
import { messageErreur } from './commentaires-format.js';
import { htmlDepot, brancherDepot } from './depot-fichier.js';
import { racinesConnues } from './recherche-refs.js';
import { lireFiche } from './idees-outils.js';
import { installerIdees } from './idees-donnees.js';

export function depotFichierIdees(ctx) {
  const deja = ctx.etat.fiche ? Object.keys(ctx.etat.fiche.idees).length : 0;
  ouvrirFenetre(`<h2>${deja ? 'Remplacer toutes les idées' : 'Installer les idées'}</h2>
    ${deja ? `<p>Le fichier remplace les ${deja} idées en place, avec tes corrections.</p>` : ''}
    <div data-zone>${htmlDepot({ accept: '.json,application/json' })}</div>
    <p class="form-msg" role="status"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn principal" data-installer disabled>Installer</button></div>`);
  const f = document.getElementById('fenetre'); f.onclick = null; f.oninput = null;
  const bouton = f.querySelector('[data-installer]');
  let fiche = null;
  brancherDepot(f.querySelector('[data-zone]'), async (fichier) => {
    fiche = null; bouton.disabled = true; direDans(f, '');
    if (!fichier) return;
    try {
      const r = lireFiche(JSON.parse(await fichier.text()), { longueurs: ctx.etat.longueurs, racines: await racinesConnues() });
      if (r.erreurs.length) { direDans(f, `Fichier refusé. ${r.erreurs.join(' ')}`); return; }
      fiche = r.fiche; bouton.disabled = false;
      direDans(f, `${Object.keys(fiche.idees).length} idées prêtes à installer.`);
    } catch { direDans(f, 'Ce fichier ne se lit pas. Choisis le fichier des idées (.json).'); }
  });
  bouton.addEventListener('click', async () => {
    bouton.disabled = true; direDans(f, 'Installation…');
    try { await installerIdees(fiche); fermerFenetre(); await ctx.relire(); ctx.redessiner(); avis('Les idées sont installées.'); }
    catch (e) { bouton.disabled = false; direDans(f, `Rien n’est installé : ${messageErreur(e)}. Réessaie.`); }
  });
}
