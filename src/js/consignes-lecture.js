// Les consignes : leur lecture, la liste rangée par endroit (page Consignes) et « Lire les consignes » depuis un bouton
// « pour mon IA » : une fenêtre par-dessus la fenêtre ou le formulaire en cours, qui garde donc tout ce qu'on y a saisi.
import { firebase, lireDelai } from './firebase.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { parEndroit, endroitsLus } from './consignes-ia-outils.js';

export async function lireConsignesListe() {
  const { db, F } = await firebase();
  const liste = (await lireDelai(F.getDocs(F.collection(db, 'consignes')))).docs.map((d) => ({ id: d.id, ...d.data() }));
  if (!liste.length) throw new Error('Aucune consigne n’est installée pour l’instant.');
  return liste;
}

// actions(c) : les boutons de l'admin sous le texte (rien en lecture seule).
export function listeHtml(liste, { seuls = null, ouvertes = null, actions = () => '' } = {}) {
  const groupes = parEndroit(liste, seuls);
  if (!groupes.length) return '<p class="aide">Aucune consigne à cet endroit.</p>';
  return groupes.map(([id, nom, l]) => `<section class="csg-endroit" data-endroit="${id}"><h2>${echapper(nom)}</h2>${l.map((c) => `
    <details class="csg" data-consigne="${echapper(c.id)}"${ouvertes === true || ouvertes?.has(c.id) ? ' open' : ''}>
      <summary><span class="csg-titre">${echapper(c.titre)}${c.actif === false ? ' <i>(retirée)</i>' : ''}</span></summary>
      ${c.description ? `<p class="aide">${echapper(c.description)}</p>` : ''}
      <div class="csg-texte" dir="auto">${echapper(c.texte)}</div>
      ${actions(c)}
    </details>`).join('')}</section>`).join('');
}

// Par-dessus tout (× et Échap ferment) ; fermée aussi quand la page change.
export function ouvrirConsignes(endroit) {
  document.querySelector('dialog.csg-lecture')?.remove();
  const f = document.createElement('dialog');
  f.className = 'fenetre large csg-lecture';
  f.setAttribute('aria-label', 'Les consignes');
  f.innerHTML = `<button type="button" class="fermer" data-csg-fermer aria-label="Fermer">×</button><h2>Les consignes</h2>
    <div data-csg-zone></div><div class="fenetre-bas"><button type="button" class="btn" data-csg-fermer>Fermer</button></div>`;
  document.body.append(f);
  const fermer = () => f.close();
  window.addEventListener('hashchange', fermer, { once: true });
  f.addEventListener('close', () => { window.removeEventListener('hashchange', fermer); f.remove(); });
  const zone = f.querySelector('[data-csg-zone]');
  const charger = async () => {
    zone.innerHTML = '<p class="aide" role="status">Chargement des consignes…</p>';
    try { zone.innerHTML = listeHtml(await lireConsignesListe(), { seuls: endroitsLus(endroit), ouvertes: true }); }
    catch (e) { zone.innerHTML = `<p class="message erreur" role="alert">Je n’ai pas pu lire les consignes : ${echapper(messageErreur(e))} <button type="button" class="lien-bouton" data-csg-recharger>Réessayer</button></p>`; }
  };
  f.addEventListener('click', (e) => {
    if (e.target.closest('[data-csg-fermer]')) fermer();
    else if (e.target.closest('[data-csg-recharger]')) charger();
  });
  f.showModal();
  charger();
}
