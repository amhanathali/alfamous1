// Page source d'un paragraphe (maquette docs/maquettes/livres-pdf-suite.html, vue 3 ; alerte de la boîte de dépôt du
// 13 déc. 2026 : l'image de la page doit être visible dans Origine, aussi pour un livre importé avant que le PDF soit gardé).
// Fonctions pures (tests/livres-page-source.test.mjs).
//
// Une source s'écrit « page|gauche,haut,droite,bas » (cadre en fraction de la page, 0 à 1) ; « page » seule si le cadre
// manque ; « » si la page est introuvable. À l'import, elle est posée sur chaque paragraphe (data-page, data-cadre) ;
// pour un livre importé avant, elle est retrouvée en cherchant le texte de chaque paragraphe dans le PDF (champ
// « sources » du chapitre, aligné sur les blocs de l'Origine, qui reste intacte).

// Texte réduit aux lettres et chiffres, sans accents ni casse : insensible aux espaces, césures et ponctuation.
export const reduire = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');

export const ecrireSource = (page, cadre) => (page ? `${page}${cadre ? `|${cadre.map((v) => Math.min(1, Math.max(0, v)).toFixed(3).replace(/\.?0+$/, '') || '0').join(',')}` : ''}` : '');
export function lireSource(s) {
  const m = /^(\d+)(?:\|([\d.]+),([\d.]+),([\d.]+),([\d.]+))?$/.exec(String(s || ''));
  if (!m) return null;
  return { page: Number(m[1]), cadre: m[2] ? [m[2], m[3], m[4], m[5]].map(Number) : null };
}

// lignes : lignes du PDF (livres-pdf.js, lignesDesPages : { page (0 = première), texte, x, droite, y, taille, pw, ph }) ;
// textes : textes des blocs, dans l'ordre du livre (tous chapitres à la suite). Renvoie une source par bloc.
// La recherche avance dans le PDF (les paragraphes se suivent) ; un bloc introuvable ne fait pas reculer la suite.
export function localiser(lignes, textes) {
  // Tout le PDF en une chaîne réduite, avec pour chaque caractère sa ligne.
  let tout = ''; const ligneDe = [];
  lignes.forEach((l, i) => { const r = reduire(l.texte); tout += r; for (let k = 0; k < r.length; k++) ligneDe.push(i); });
  let pos = 0;
  return textes.map((t) => {
    const r = reduire(t);
    if (r.length < 4) return '';
    // Début du paragraphe : 40 caractères, sinon 20 (une faute d'OCR corrigée plus loin ne gêne pas).
    // Sinon 40 caractères pris plus loin (début abîmé : appel de note, lettrine).
    let i = -1;
    for (const [de, n] of [[0, 40], [0, 20], [12, 40]]) {
      const cle = r.slice(de, de + n);
      if (cle.length < Math.min(12, r.length) || (de && r.length < de + 30)) continue; // titre court : cherché tel quel
      i = tout.indexOf(cle, pos);
      if (i < 0) i = tout.indexOf(cle); // hors d'ordre (bloc déplacé) : cherché partout
      if (i >= 0) { i = Math.max(0, i - de); break; }
    }
    if (i < 0) return '';
    const fin = Math.min(tout.length, i + r.length) - 1;
    pos = fin + 1;
    const l0 = lignes[ligneDe[i]];
    // Cadre : lignes du paragraphe sur sa première page.
    let g = l0.x; let d = l0.droite; let h = l0.y + l0.taille; let b = l0.y - l0.taille * 0.3;
    for (let k = ligneDe[i]; k <= ligneDe[fin]; k++) {
      const l = lignes[k]; if (l.page !== l0.page) break;
      if (k > ligneDe[i] && lignes[k - 1].y - l.y > l.taille * 3) break; // grand blanc : note de bas de page, pied de page
      g = Math.min(g, l.x); d = Math.max(d, l.droite); h = Math.max(h, l.y + l.taille); b = Math.min(b, l.y - l.taille * 0.3);
    }
    const pw = l0.pw || 612; const ph = l0.ph || 792;
    return ecrireSource(l0.page + 1, [g / pw, 1 - h / ph, d / pw, 1 - b / ph]);
  });
}

// Source de chaque bloc affiché : la sienne (data-page), sinon celle du bloc de l'Origine au même texte (début réduit),
// sinon rien. origine : textes des blocs de l'Origine ; sources : champ « sources » du chapitre.
export function sourcesAffichees(blocs, origine = [], sources = []) {
  const parCle = new Map();
  origine.forEach((t, i) => { const k = reduire(t).slice(0, 30); if (k.length >= 4 && sources[i] && !parCle.has(k)) parCle.set(k, sources[i]); });
  return blocs.map((b, i) => {
    if (b.page) return ecrireSource(Number(b.page), b.cadre ? b.cadre.split(',').map(Number) : null);
    const k = reduire(b.texte).slice(0, 30);
    return (k.length >= 4 && parCle.get(k)) || (sources[i] && reduire(origine[i]).slice(0, 30) === k ? sources[i] : '');
  });
}
