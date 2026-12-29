// Liste de suggestions sous un champ de texte : composant commun au champ de recherche principal (historique.js) et au champ de la
// carte des thèmes (themes-champ.js). Il gère l'affichage, les flèches, Entrée, Échap, Suppr, le × de fermeture et le remplissage
// du champ ; les données viennent de `fournir`. Toucher une ligne (ou ↓ puis Entrée) REMPLIT le champ : aucune recherche lancée,
// aucune page ouverte, adresse inchangée, clavier ouvert (28 déc. 2026). Thème inverse et défilement : classe .historique (app.css).
//
// fournir({ brute, curseur }) → null ou { titre, effacer, groupes: [{ titre, genre, classe (facultative : apparence du texte de la ligne, ex. une puce), lignes: [{ texte, href, note, debut, fin, retirable, arabe }] }] }
//   (curseur = null : rien n'a été tapé depuis l'arrivée dans le champ). debut/fin absents : la ligne s'ajoute à la fin.
// surChoix(ligne) → true si l'appelant a pris la ligne en charge (étiquette de thème) ; sinon le texte remplit le champ.
// surRetirer(texte), surEffacer() : le × d'une ligne et « Effacer » du titre.
import { echapper } from './commentaires-format.js';
import { estArabe } from './arabe.js';
import { insererTexte } from './suggestions-outils.js';

export function creerListeChamp({ champ, zone, fournir, surChoix, surRetirer, surEffacer, avantAffichage }) {
  let actif = -1;
  let tape = false; // à l'arrivée dans un champ déjà rempli : toutes les propositions ; ensuite, celles du terme en cours
  let ferme = false; // fermée à la demande (× ou Échap) : pas rouverte avant une nouvelle saisie ou un nouveau toucher du champ
  let inseree = false; // l'événement « input » vient d'une ligne remplie par la liste : pas de nouvelle liste
  const lignes = () => [...zone.querySelectorAll('a')];

  const fermer = () => { zone.hidden = true; actif = -1; };
  const congedier = () => { ferme = true; fermer(); };

  async function dessiner() {
    if (ferme) return;
    if (!champ.value) { zone.hidden = true; actif = -1; return; } // champ vide : aucune liste ; elle s'ouvre dès un caractère
    const brute = champ.value;
    await avantAffichage?.();
    const curseur = tape ? (champ.selectionStart ?? brute.length) : null;
    const rep = await fournir({ brute, curseur });
    if (ferme || (tape && champ.value !== brute) || document.activeElement !== champ) return; // saisie changée entre-temps
    const attr = (l) => (l.debut == null ? '' : ` data-debut="${l.debut}" data-fin="${l.fin}"`);
    const ligne = (l, genre, classe = '') => `<div class="historique-ligne"><a href="${l.href || '#'}" data-historique="${echapper(l.texte)}" data-genre="${genre}"${attr(l)} role="option"><span dir="ltr" class="${classe || (l.arabe ?? estArabe(l.texte) ? 'police-ar' : '')}">${echapper(l.libelle ?? l.texte)}</span><small>${echapper(l.note || '')}</small></a>${l.retirable
      ? `<button type="button" class="historique-retirer" data-historique-retirer="${echapper(l.texte)}" aria-label="Retirer « ${echapper(l.texte)} » des recherches récentes" title="Retirer de la liste">×</button>` : ''}</div>`;
    const groupes = (rep?.groupes || []).filter((g) => g.lignes.length);
    const corps = groupes.map((g, i) => `${i ? `<h4>${g.titre}</h4>` : ''}${g.lignes.map((l) => ligne(l, g.genre, g.classe)).join('')}`).join('');
    zone.innerHTML = corps ? `<div class="historique-tete"><h4>${rep.titre || groupes[0].titre}${rep.effacer ? ' <button type="button" data-historique-effacer>Effacer</button>' : ''}</h4><button type="button" class="historique-fermer" data-historique-fermer aria-label="Fermer la liste" title="Fermer">×</button></div>
      <div class="historique-defile">${corps}</div>` : '';
    zone.hidden = !zone.innerHTML;
    actif = -1;
  }
  const rouvrir = () => { ferme = false; return dessiner(); };

  function remplir(lien) {
    const debut = lien.dataset.debut === undefined ? null : Number(lien.dataset.debut);
    const fin = lien.dataset.fin === undefined ? null : Number(lien.dataset.fin);
    const ligne = { genre: lien.dataset.genre, texte: lien.dataset.historique, debut, fin };
    inseree = true;
    if (!surChoix?.(ligne)) {
      const { valeur, curseur } = insererTexte(champ.value, debut, fin, ligne.texte);
      champ.value = valeur;
      champ.focus();
      champ.setSelectionRange(curseur, curseur);
      champ.dispatchEvent(new Event('input', { bubbles: true }));
    }
    inseree = false;
    congedier();
  }

  function deplacer(sens) {
    const items = lignes();
    if (!items.length) return;
    actif = (actif + sens + items.length) % items.length;
    items.forEach((a, i) => a.classList.toggle('actif', i === actif));
    items[actif].scrollIntoView({ block: 'nearest' });
  }

  zone.setAttribute('role', 'listbox');
  champ.setAttribute('aria-controls', zone.id);
  champ.addEventListener('focus', () => { tape = false; ferme = false; dessiner(); });
  champ.addEventListener('input', () => { if (inseree) return; tape = true; rouvrir(); });
  champ.addEventListener('click', () => { if (zone.hidden) rouvrir(); });
  champ.addEventListener('blur', () => setTimeout(fermer, 150));
  champ.addEventListener('keydown', (e) => {
    if (zone.hidden) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); deplacer(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); deplacer(-1); }
    else if (e.key === 'Escape') { congedier(); }
    else if (e.key === 'Delete' && actif >= 0) {
      // Suppr sur une recherche récente surlignée : la retirer (comme ×)
      const b = lignes()[actif]?.parentElement.querySelector('[data-historique-retirer]');
      if (b) { e.preventDefault(); const garde = actif; surRetirer?.(b.dataset.historiqueRetirer); dessiner().then(() => { const n = lignes().length; if (n) deplacer(Math.min(garde, n - 1) + 1); }); }
    } else if (e.key === 'Enter' && actif >= 0) { e.preventDefault(); remplir(lignes()[actif]); }
  });
  zone.addEventListener('mousedown', (e) => e.preventDefault()); // garder le champ actif
  zone.addEventListener('click', (e) => {
    if (e.target.closest('[data-historique-effacer]')) { surEffacer?.(); dessiner(); return; }
    if (e.target.closest('[data-historique-fermer]')) { congedier(); return; }
    const r = e.target.closest('[data-historique-retirer]');
    if (r) { e.preventDefault(); surRetirer?.(r.dataset.historiqueRetirer); dessiner(); return; }
    const lien = e.target.closest('a');
    if (lien) { e.preventDefault(); remplir(lien); }
  });
  return { dessiner, fermer, rouvrir };
}
