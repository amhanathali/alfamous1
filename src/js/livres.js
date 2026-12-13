// Biblio › Livres : livres de travail PRIVÉS (maquette docs/maquettes/livres.html, validée le 12 déc. 2026).
//   section « Mes livres » en tête de #/biblio?type=livre ; fenêtre « Nouveau livre » (titre, .docx, Lié au Coran)
//   #/biblio/livre/nouveau          validation du découpage proposé (rien n'est créé avant « Créer les chapitres »)
//   #/biblio/livre/<id>[/<cid>]     livre ouvert : sommaire, chapitre (Travail / Origine / Historique), Contexte,
//                                   Dossier pour IA, export .docx, règles du livre, suppression ; remarques ancrées
//                                   (livres-remarques.js, maquette docs/maquettes/livres-remarques.html)
// Données : livresTravail/{<uid>_<1..3>} + chapitres/{cNNN} (+ versions/, remarques/) ; fichiers : Storage livres/{uid}/{id}/.
// Fonctions pures : livres-outils.js (découpage), livres-docx.js (export) ; règles : firestore.rules, storage.rules.
import { avis } from './avis.js';
import { ampouleTitre } from './aides-outils.js';
import { firebase, avecDelai, stockage } from './firebase.js';
import { session, ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper, dateCourte, messageErreur } from './commentaires-format.js';
import { assainisseur } from './articles-assainir.js';
import { chargerMammoth } from './articles-import.js';
import { barreRiche, creerEditeurRiche, preparerImage } from './editeur-riche.js';
import { creerPanneau, normaliserContexte, fenetreDossier } from './articles-contexte.js';
import {
  LIMITES_LIVRES, TYPES_CHAPITRE, STATUTS_CHAPITRE, stylesDuDocx, styleMap, analyserHtml, niveauPropose, proposerDecoupage,
  controleTdm, fusionnerAvecSuivant, couperAvant, deplacer, compterMots, texteDuChapitre, emplacementLibre, idChapitre, classeStyle,
} from './livres-outils.js';
import { lirePaquet, exporterLivre } from './livres-docx.js';
import { equiperRemarques } from './livres-remarques.js';
import { lirePdf, modeleDocx } from './livres-pdf.js';
import { blocVersetLivre, classeCitation, citationsSansArabe, doublerCitations, versetsDuChapitre } from './livres-versets.js';
import * as D from './donnees.js';
import { commentairesDuDocx, remarquesDepuisWord, textesDesBlocs, ouvertes as nbOuvertes } from './livres-remarques-outils.js';

const pluriel = (n, mot, pl = `${mot}s`) => `${n.toLocaleString('fr-CA')} ${n > 1 ? pl : mot}`;
const erreurHtml = (e) => `<p class="message erreur">${echapper(messageErreur(e))}</p>`;
const ARABE = /[؀-ۿ]/;
const uid = () => session.utilisateur?.uid;
const membre = () => !!uid() && session.niveau >= 1;
let analyse = null;       // import en cours (écran de validation) : { titre, lieCoran, fichier, paquet, styles, analyseHtml, niveau, unites, images }
let quitter = null;       // enregistrement du chapitre ouvert avant de changer de page

// ---------- Routes ----------
export async function routeLivres(contenu) {
  const chemin = location.hash.split('?')[0];
  if (quitter) { const q = quitter; quitter = null; q(); }
  if (!membre()) {
    contenu.innerHTML = '<div class="titre"><h1>Mes livres</h1></div><p class="message">Les livres de travail sont réservés aux membres au courriel vérifié. <button class="lien-bouton" type="button" data-compte="connexion">Se connecter</button></p>';
    return true;
  }
  if (chemin === '#/biblio/livre/nouveau') { document.title = 'Découpage proposé — Alfamous'; vueValidation(contenu); return true; }
  const m = chemin.match(/^#\/biblio\/livre\/([\w-]+_[1-3])(?:\/(c\d{3}))?$/);
  if (m) { await vueLivre(contenu, m[1], m[2]); return true; }
  return false;
}

// ---------- Mes livres (en tête de Biblio › Livres) ----------
async function mesLivres() {
  const { db, F } = await firebase();
  const ids = Array.from({ length: LIMITES_LIVRES.livres }, (_, i) => `${uid()}_${i + 1}`);
  const docs = await Promise.all(ids.map((id) => avecDelai(F.getDoc(F.doc(db, `livresTravail/${id}`))).catch(() => null)));
  return docs.filter((d) => d?.exists()).map((d) => ({ id: d.id, ...d.data() }));
}
export async function sectionMesLivres(zone) {
  if (!zone) return;
  if (!membre()) {
    zone.innerHTML = session.utilisateur ? '' : '<div class="mes-livres"><h2>📘 Mes livres</h2><p class="aide">Membre ? <button class="lien-bouton" type="button" data-compte="connexion">Connecte-toi</button> pour importer un livre (Word) et le travailler chapitre par chapitre.</p></div>';
    return;
  }
  zone.innerHTML = '<div class="mes-livres"><h2>📘 Mes livres <span class="prive">— privés : toi seul les vois</span></h2><p class="aide">Chargement…</p></div>';
  let livres;
  try { livres = await mesLivres(); } catch (e) { zone.querySelector('.aide').outerHTML = erreurHtml(e); return; }
  const plein = livres.length >= LIMITES_LIVRES.livres;
  zone.innerHTML = `<div class="mes-livres"><h2>📘 Mes livres <span class="prive">— privés : toi seul les vois</span></h2>
    ${livres.map((l) => `<a class="livre-ligne" href="#/biblio/livre/${l.id}"><span class="t">${echapper(l.titre)}</span>
      <span class="puce-livre">${pluriel(l.nbChapitres || 0, 'chapitre')}</span>${l.lieCoran ? '<span class="puce-livre">Lié au Coran</span>' : ''}
      ${l.remarquesOuvertes ? `<span class="compte-remarques" title="Remarques ouvertes">💬 ${pluriel(l.remarquesOuvertes, 'remarque ouverte', 'remarques ouvertes')}</span>` : ''}
      <span class="prive">modifié le ${dateCourte(l.modifieLe)}</span></a>`).join('') || '<p class="aide">Aucun livre pour l\'instant. Importe un manuscrit Word : il est découpé en chapitres, que tu travailles un par un (avec ou sans IA), puis tu ré-exportes le livre en Word.</p>'}
    <div class="bas-livres"><button class="btn principal" type="button" data-livre="nouveau" ${plein ? 'disabled' : ''}>+ Nouveau livre</button>
      ${plein ? `<span class="aide">${LIMITES_LIVRES.livres} livres au plus : supprime-en un pour en importer un autre.</span>` : ''}</div></div>`;
  zone.querySelector('[data-livre="nouveau"]')?.addEventListener('click', fenetreNouveau);
}

// ---------- Nouveau livre ----------
function fenetreNouveau() {
  ouvrirFenetre(`<h2>Nouveau livre</h2>
    <form class="form-livre">
      <label>Titre<input name="titre" required maxlength="${LIMITES_LIVRES.titre}"></label>
      <label>Fichier Word (.docx) ou PDF<input name="fichier" type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.pdf,application/pdf" required></label>
      <p class="aide">Le fichier reste privé (gardé dans ton espace, jamais publié). Les titres (Titre 1, Titre 2) servent au découpage ;
        la table des matières sert à le contrôler. ${Math.round(LIMITES_LIVRES.fichier / 1048576)} Mo au plus.
        ${ampouleTitre('PDF', `<p>Un PDF ne garde que le texte posé sur les pages : les titres sont reconnus à la <b>taille</b> des lettres,
          les paragraphes recousus, les en-têtes, pieds de page et numéros de page retirés. Les images, les notes et l'italique ne sont pas
          repris. Vérifie le découpage proposé. Le fichier Word du livre est préférable quand tu l'as.</p>
          <p>Un PDF scanné (des images de pages, sans texte) ne peut pas être lu.</p>`)}</p>
      <label class="case-ligne"><input type="checkbox" name="coran" checked> <span>Lié au Coran <small>(le Dossier pour IA ajoute les règles coraniques : versets jamais retapés, lexique, aucun commentaire traditionnel)</small></span></label>
      <p class="form-msg" role="alert"></p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn principal">Analyser le fichier</button></div>
    </form>`);
  const form = document.querySelector('#fenetre .form-livre');
  form.fichier.addEventListener('change', () => {
    const f = form.fichier.files[0];
    if (f && !form.titre.value.trim()) form.titre.value = f.name.replace(/\.(docx|pdf)$/i, '').replace(/\s*\(\d+\)$/, '');
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = form.querySelector('.form-msg');
    const f = form.fichier.files[0];
    if (!f) return;
    if (!/\.(docx|pdf)$/i.test(f.name)) { msg.textContent = 'Seuls les fichiers Word (.docx) et PDF sont pris en charge.'; return; }
    // Un PDF n'est pas envoyé (seul son texte est gardé) : il peut être plus lourd qu'un fichier Word.
    const max = /\.pdf$/i.test(f.name) ? LIMITES_LIVRES.pdf : LIMITES_LIVRES.fichier;
    if (f.size > max) { msg.textContent = `Fichier trop lourd (${(f.size / 1048576).toFixed(1)} Mo ; ${max / 1048576} Mo au plus).`; return; }
    const bouton = form.querySelector('.principal');
    bouton.disabled = true; msg.style.color = 'var(--discret)'; msg.textContent = 'Lecture du fichier…';
    try {
      const o = { titre: form.titre.value.trim() || f.name, lieCoran: form.coran.checked };
      analyse = /\.pdf$/i.test(f.name)
        ? await analyserPdf(f, { ...o, avancer: (i, n) => { msg.textContent = `Lecture du PDF… page ${i} sur ${n}`; } })
        : await analyserFichier(f, o);
      fermerFenetre();
      location.hash = '#/biblio/livre/nouveau';
    } catch (err) { console.error(err); msg.style.color = ''; msg.textContent = `Fichier illisible : ${messageErreur(err)}`; bouton.disabled = false; }
  });
}

// Lit le .docx dans le navigateur : styles, HTML (mammoth), images (rapprochées de leur fichier dans le .docx).
async function analyserFichier(fichier, { titre, lieCoran }) {
  const paquet = await lirePaquet(fichier);
  if (!paquet.has('word/document.xml')) throw new Error('ce n\'est pas un document Word');
  const styles = stylesDuDocx(new TextDecoder().decode(paquet.get('word/styles.xml') || new Uint8Array()));
  const medias = [...paquet.keys()].filter((k) => k.startsWith('word/media/'));
  const pris = new Set();
  const images = new Map(); // adresse provisoire (blob:) → { blob, media }
  const mammoth = await chargerMammoth();
  const r = await mammoth.convertToHtml({ arrayBuffer: await fichier.arrayBuffer() }, {
    styleMap: styleMap(styles),
    convertImage: mammoth.images.imgElement(async (image) => {
      const brut = await image.read();
      const octets = brut instanceof Uint8Array ? brut : new Uint8Array(brut);
      const media = medias.find((m) => !pris.has(m) && paquet.get(m).length === octets.length && paquet.get(m).slice(0, 32).every((x, i) => x === octets[i])) || '';
      if (media) pris.add(media);
      const type = image.contentType || 'application/octet-stream';
      let largeur = 0; let hauteur = 0;
      if (/^image\/(png|jpeg|gif|webp)$/.test(type)) {
        const blob = new Blob([octets], { type });
        try { const b = await createImageBitmap(blob); largeur = b.width; hauteur = b.height; b.close?.(); } catch { /* dimensions inconnues */ }
        const src = URL.createObjectURL(blob);
        images.set(src, { blob, media });
        return { src, alt: image.altText || '', 'data-media': media, 'data-l': String(largeur), 'data-h': String(hauteur) };
      }
      // TIFF, EMF… : gardée pour l'export, non affichable dans le navigateur.
      return { src: '', alt: `Image ${type.replace('image/', '').toUpperCase()} (gardée pour l'export Word)`, 'data-media': media };
    }),
  });
  const a = analyserHtml(document, r.value);
  const niveau = niveauPropose(a);
  // Commentaires Word du manuscrit : proposés comme remarques (case de l'écran de validation, cochée par défaut).
  const txt = (k) => (paquet.has(k) ? new TextDecoder().decode(paquet.get(k)) : '');
  let commentaires = [];
  try { commentaires = commentairesDuDocx(txt('word/document.xml'), txt('word/comments.xml'), txt('word/commentsExtended.xml')); } catch (e) { console.warn('commentaires Word illisibles', e); }
  return { titre, lieCoran, fichier, paquet, styles, analyseHtml: a, niveau, unites: proposerDecoupage(document, a, niveau), images, commentaires, reprendreCommentaires: true };
}

// PDF : texte remis en titres et paragraphes (livres-pdf.js), puis même découpage que Word. Le fichier « d'origine »
// gardé pour l'export est un modèle Word vierge (styles Titre 1 à 3, Citation) : tout le texte y est réécrit.
async function analyserPdf(fichier, { titre, lieCoran, avancer }) {
  const r = await lirePdf(fichier, avancer);
  const modele = modeleDocx();
  const paquet = await lirePaquet(new Blob([modele]));
  const styles = stylesDuDocx(new TextDecoder().decode(paquet.get('word/styles.xml')));
  let a = analyserHtml(document, r.html);
  // Aucun titre reconnu : un seul chapitre (titre du livre), à couper à la main (✂) dans l'écran de découpage.
  const unique = !a.titres.length;
  if (unique) a = analyserHtml(document, `<h1>${echapper(titre)}</h1>\n${r.html}`);
  const niveau = niveauPropose(a);
  return {
    titre, lieCoran, fichier, paquet, styles, analyseHtml: a, niveau, unites: proposerDecoupage(document, a, niveau), images: new Map(), commentaires: [], reprendreCommentaires: false,
    pdf: { pages: r.pages, titres: r.titres, corps: r.corps, notes: r.notes, motif: r.motif, unique }, source: new Blob([modele], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }),
  };
}

// ---------- Validation du découpage ----------
function vueValidation(page) {
  if (!analyse) { location.hash = '#/biblio?type=livre'; return; }
  // Conteneur propre à cette page : ses écouteurs disparaissent avec lui (#contenu, lui, reste d'une page à l'autre).
  page.innerHTML = '<div class="validation-livre"></div>';
  const contenu = page.querySelector('.validation-livre');
  const a = analyse;
  const ctl = controleTdm(a.analyseHtml.tdm, a.analyseHtml.titres.map((t) => t.texte));
  const n1 = a.analyseHtml.titres.filter((t) => t.niveau === 1).length;
  const n2 = a.analyseHtml.titres.filter((t) => t.niveau === 2).length;
  const nomStyle = new Map(a.styles.map((s) => [classeStyle(s.id), s.nom]));
  const dessiner = () => {
    const tout = a.unites.map((u) => u.html).join('');
    const notes = (tout.match(/<li data-note=/g) || []).length;
    const imgs = (tout.match(/<img\b/g) || []).length;
    const nonAffichables = (tout.match(/<img(?![^>]*\bsrc="(?:blob|https?):)[^>]*>/g) || []).length;
    const arabe = a.unites.reduce((s, u) => { const z = document.createElement('div'); z.innerHTML = u.html; return s + [...z.querySelectorAll('p, li, h1, h2, h3, h4')].filter((p) => ARABE.test(p.textContent)).length; }, 0);
    const parStyle = {};
    for (const m of tout.matchAll(/class="(ws-[\w-]+)"/g)) parStyle[m[1]] = (parStyle[m[1]] || 0) + 1;
    const etoiles = (tout.match(/<p[^>]*>\s*\*\s*\*\s*\*\s*<\/p>/g) || []).length;
    let partie = '__';
    const lignes = a.unites.map((u, i) => {
      const entete = u.partie !== partie && u.partie ? `<div class="dec-partie">${echapper(u.partie)}</div>` : '';
      partie = u.partie;
      return `${entete}<div class="dec-ligne${u.vide ? ' vide' : ''}" data-i="${i}">
        <span class="dec-n">${i + 1}</span>
        <input class="dec-titre" value="${echapper(u.titre)}" maxlength="${LIMITES_LIVRES.titre}" aria-label="Titre du chapitre ${i + 1}">
        <select class="dec-type" aria-label="Type">${Object.entries(TYPES_CHAPITRE).map(([k, l]) => `<option value="${k}"${u.type === k ? ' selected' : ''}>${l}</option>`).join('')}</select>
        <span class="dec-mots">${u.vide ? 'vide' : `≈ ${u.mots.toLocaleString('fr-CA')}`}</span>
        <span class="dec-debut">${u.vide ? (/^notes?$/i.test(u.titre.trim()) ? 'les notes sont rangées dans leur chapitre' : 'aucun texte') : echapper(u.debut)}</span>
        <span class="act-dec"><button type="button" data-dec="fusion" title="Fusionner avec le suivant" ${i === a.unites.length - 1 ? 'disabled' : ''}>⤓</button><button type="button" data-dec="couper" title="Couper ce chapitre en deux">✂</button><button type="button" data-dec="haut" title="Monter" ${i ? '' : 'disabled'}>↑</button><button type="button" data-dec="bas" title="Descendre" ${i === a.unites.length - 1 ? 'disabled' : ''}>↓</button><button type="button" data-dec="retirer" title="Ne pas importer cette entrée">✕</button></span>
      </div>`;
    }).join('');
    contenu.innerHTML = `<div class="titre"><h1>Découpage proposé — ${echapper(a.titre)}</h1></div>
      ${a.pdf ? `<div class="controle ecart">📄 <b>Importé d'un PDF</b> (${pluriel(a.pdf.pages, 'page')}) : ${a.pdf.unique ? '<b>aucun titre reconnu</b> : le texte forme un seul chapitre, coupe-le avec ✂' : `${pluriel(a.pdf.titres, 'titre reconnu', 'titres reconnus')} ${a.pdf.motif ? 'par leur forme (lignes en capitales : INTRODUCTION, PREMIÈRE PARTIE…)' : 'à la taille des lettres'}`} ;
        paragraphes recousus, césures recollées, en-têtes et numéros de page retirés${a.pdf.notes ? `, ${pluriel(a.pdf.notes, 'note de bas de page', 'notes de bas de page')} rattachée${a.pdf.notes > 1 ? 's' : ''} à leur appel` : ''}. Images et italique non repris ; les pages avant le premier titre ne sont pas importées. Vérifie le découpage.</div>` : ''}
      ${ctl.sansTdm ? '<div class="controle ecart">⚠ Pas de table des matières dans le fichier : le découpage suit seulement les titres (Titre 1, Titre 2). Vérifie-le.</div>'
        : ctl.ok ? `<div class="controle ok">✔ <b>Conforme à la table des matières</b> : ses ${ctl.entrees} entrées ont un titre correspondant dans le texte (${n1} Titre 1, ${n2} Titre 2). La table des matières n'est pas importée comme contenu.</div>`
          : `<div class="controle ecart">⚠ <b>Écarts avec la table des matières</b>.${ctl.manquants.length ? ` Dans la table mais sans titre dans le texte : ${ctl.manquants.map((t) => `« ${echapper(t)} »`).join(', ')}.` : ''}${ctl.enTrop.length ? ` Titres absents de la table : ${ctl.enTrop.map((t) => `« ${echapper(t)} »`).join(', ')}.` : ''} Vérifie le découpage.</div>`}
      ${n1 && n2 ? `<div class="niveaux"><b>Le livre a des parties et des chapitres. Un chapitre =</b>
        <label><input type="radio" name="niv" value="2"${a.niveau === 2 ? ' checked' : ''}> Titre 2 (${n2} chapitres, regroupés par partie)</label>
        <label><input type="radio" name="niv" value="1"${a.niveau === 1 ? ' checked' : ''}> Titre 1 (les parties entières)</label></div>` : ''}
      <div class="garde-livre">
        <div>📝 ${pluriel(notes, 'note')} <small>rangées avec leur chapitre</small></div>
        <div>🖼 ${pluriel(imgs, 'image')}${nonAffichables ? ` <small>dont ${nonAffichables} non affichable${nonAffichables > 1 ? 's' : ''} ici (gardée${nonAffichables > 1 ? 's' : ''} pour l'export)</small>` : ''}</div>
        <div><span lang="ar">ع</span> ${pluriel(arabe, 'paragraphe')} en arabe <small>gardés tels quels</small></div>
        ${Object.entries(parStyle).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([c, n]) => `<div>¶ ${n.toLocaleString('fr-CA')} × ${echapper(nomStyle.get(c) || c.slice(3))} <small>style gardé</small></div>`).join('')}
        ${etoiles ? `<div>✳ ${pluriel(etoiles, 'séparateur')} « *** »</div>` : ''}
      </div>
      ${a.commentaires.length ? `<label class="case-ligne"><input type="checkbox" data-dec-commentaires${a.reprendreCommentaires ? ' checked' : ''}> <span>Reprendre les ${pluriel(a.commentaires.length, 'commentaire Word', 'commentaires Word')} comme remarques
        <small>(bulles à côté du texte, avec leurs auteurs et leurs réponses ; jamais dans le texte)</small></span></label>` : ''}
      <div class="dec-liste">${lignes}</div>
      <p class="aide">⤓ réunit avec le chapitre suivant · ✂ coupe en deux (tu choisis le paragraphe) · ↑ ↓ déplacent · ✕ n'importe pas l'entrée. ${a.pdf ? 'Les pages avant le premier titre (page de titre, avertissement du numériseur) ne sont pas importées.' : 'Les pages de garde (titre, copyright, ISBN) restent dans le fichier d\'origine et reviennent à l\'export Word.'}</p>
      <p class="form-msg" role="alert"></p>
      <div class="bas-livres droite"><button class="btn" type="button" data-dec="annuler">Annuler (rien n'est créé)</button><button class="btn principal" type="button" data-dec="creer">Créer les ${a.unites.length} chapitres</button></div>`;
  };
  dessiner();
  contenu.addEventListener('input', (e) => { const l = e.target.closest('.dec-ligne'); if (l && e.target.matches('.dec-titre')) a.unites[Number(l.dataset.i)].titre = e.target.value; });
  contenu.addEventListener('change', (e) => {
    const l = e.target.closest('.dec-ligne');
    if (l && e.target.matches('.dec-type')) a.unites[Number(l.dataset.i)].type = e.target.value;
    if (e.target.matches('[data-dec-commentaires]')) a.reprendreCommentaires = e.target.checked;
    if (e.target.name === 'niv') { a.niveau = Number(e.target.value); a.unites = proposerDecoupage(document, a.analyseHtml, a.niveau); dessiner(); }
  });
  contenu.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-dec]');
    if (!b) return;
    const i = Number(b.closest('.dec-ligne')?.dataset.i);
    const action = b.dataset.dec;
    if (action === 'fusion') a.unites = fusionnerAvecSuivant(a.unites, i);
    else if (action === 'haut') a.unites = deplacer(a.unites, i, -1);
    else if (action === 'bas') a.unites = deplacer(a.unites, i, 1);
    else if (action === 'retirer') a.unites = a.unites.filter((_, k) => k !== i);
    else if (action === 'couper') { fenetreCouper(i, dessiner); return; } else if (action === 'annuler') { liberer(); location.hash = '#/biblio?type=livre'; return; } else if (action === 'creer') { await creer(contenu, b); return; }
    dessiner();
  });
}
function fenetreCouper(i, apres) {
  const u = analyse.unites[i];
  const z = document.createElement('div');
  z.innerHTML = u.html.replace(/<ol class="notes-chapitre">[\s\S]*<\/ol>$/, '');
  const blocs = [...z.children];
  ouvrirFenetre(`<h2>Couper « ${echapper(u.titre)} »</h2>
    <p class="aide">Choisis le paragraphe où commence le nouveau chapitre.</p>
    <label>Titre du nouveau chapitre<input name="titre-coupe" maxlength="${LIMITES_LIVRES.titre}" value="${echapper(u.titre)} (suite)"></label>
    <ol class="liste-coupe">${blocs.map((el, k) => (k ? `<li><button type="button" class="lien-bouton" data-k="${k}">${echapper(el.textContent.trim().slice(0, 90) || '(image ou ligne vide)')}</button></li>` : '')).join('')}</ol>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button></div>`);
  const f = document.querySelector('#fenetre');
  f.querySelector('.liste-coupe').addEventListener('click', (e) => {
    const b = e.target.closest('[data-k]');
    if (!b) return;
    analyse.unites = couperAvant(document, analyse.unites, i, Number(b.dataset.k), f.querySelector('[name="titre-coupe"]').value.trim());
    fermerFenetre(); apres();
  });
}
function liberer() { for (const src of analyse?.images.keys() ?? []) URL.revokeObjectURL(src); analyse = null; }

// « Créer les chapitres » : place libre, fichier d'origine et images dans Storage, livre et chapitres dans Firestore.
async function creer(contenu, bouton) {
  const a = analyse;
  const msg = contenu.querySelector('.form-msg');
  const dire = (t, erreur = false) => { msg.style.color = erreur ? '' : 'var(--discret)'; msg.textContent = t; };
  const unites = a.unites.filter((u) => u.titre.trim());
  if (!unites.length) { dire('Aucun chapitre à créer.', true); return; }
  if (unites.length > LIMITES_LIVRES.chapitres) { dire(`${LIMITES_LIVRES.chapitres} chapitres au plus.`, true); return; }
  bouton.disabled = true;
  try {
    const { db, F } = await firebase();
    const { st, S } = await stockage();
    const ids = (await mesLivres()).map((l) => l.id);
    const id = emplacementLibre(uid(), ids);
    if (!id) throw new Error(`${LIMITES_LIVRES.livres} livres au plus : supprime-en un d'abord.`);
    const dossier = `livres/${uid()}/${id}`;
    dire('Envoi du fichier d\'origine…');
    // PDF : le modèle Word vierge tient lieu de fichier d'origine (l'export Word en a besoin).
    await S.uploadBytes(S.ref(st, `${dossier}/source.docx`), a.source || a.fichier, { contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    // Images : rangées dans Storage (privées), adresses remplacées dans les chapitres.
    const adresses = new Map();
    let n = 0;
    for (const [src, { blob }] of a.images) {
      if (!unites.some((u) => u.html.includes(src))) continue;
      dire(`Envoi des images (${++n})…`);
      let fichier = blob;
      if (blob.size > 5 * 1024 * 1024) fichier = await preparerImage(new File([blob], 'image', { type: blob.type }));
      const ext = (fichier.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
      const r = S.ref(st, `${dossier}/images/i${n}.${ext}`);
      await S.uploadBytes(r, fichier, { contentType: fichier.type });
      adresses.set(src, await S.getDownloadURL(r));
    }
    const assainir = await assainisseur();
    const chapitres = unites.map((u, i) => {
      let html = u.html;
      for (const [src, url] of adresses) html = html.split(src).join(url);
      html = assainir(html);
      if (html.length > LIMITES_LIVRES.chapitre) throw new Error(`Le chapitre « ${u.titre} » est trop long (${html.length.toLocaleString('fr-CA')} caractères de HTML) : coupe-le en deux.`);
      return { uid: uid(), ordre: i, titre: u.titre.trim().slice(0, LIMITES_LIVRES.titre), titreOrigine: u.titre.trim().slice(0, LIMITES_LIVRES.titre), type: u.type, partie: u.partie || null, origine: html, travail: html, statut: 'brut', mots: u.mots, contexte: {}, modifieLe: F.serverTimestamp() };
    });
    dire('Création des chapitres…');
    await avecDelai(F.setDoc(F.doc(db, `livresTravail/${id}`), {
      uid: uid(), titre: a.titre.slice(0, LIMITES_LIVRES.titre), lieCoran: a.lieCoran, regles: '', niveau: a.niveau, nbChapitres: chapitres.length,
      source: { chemin: `${dossier}/source.docx`, nom: a.fichier.name.slice(0, 300), taille: (a.source || a.fichier).size }, creeLe: F.serverTimestamp(), modifieLe: F.serverTimestamp(),
    }), 20000);
    // Commentaires Word repris comme remarques : rangés dans le chapitre où leur passage se trouve.
    const parChapitre = a.reprendreCommentaires && a.commentaires.length ? remarquesDepuisWord(a.commentaires, chapitres.map((c) => textesDesBlocs(document, c.travail))) : new Map();
    let total = 0;
    for (const [i, liste] of parChapitre) { chapitres[i].remarquesN = liste.length; chapitres[i].remarquesOuvertes = nbOuvertes(liste); total += chapitres[i].remarquesOuvertes; }
    if (total) await avecDelai(F.updateDoc(F.doc(db, `livresTravail/${id}`), { remarquesOuvertes: total, modifieLe: F.serverTimestamp() }), 20000);
    for (let i = 0; i < chapitres.length; i += 10) {
      const lot = F.writeBatch(db);
      chapitres.slice(i, i + 10).forEach((c, k) => lot.set(F.doc(db, `livresTravail/${id}/chapitres/${idChapitre(i + k + 1)}`), c));
      await avecDelai(lot.commit(), 30000);
    }
    if (parChapitre.size) {
      dire('Commentaires Word repris comme remarques…');
      const ecrites = [...parChapitre].flatMap(([i, liste]) => liste.map((r) => [i, r]));
      for (let k = 0; k < ecrites.length; k += 50) {
        const lot = F.writeBatch(db);
        for (const [i, r] of ecrites.slice(k, k + 50)) {
          lot.set(F.doc(F.collection(db, `livresTravail/${id}/chapitres/${idChapitre(i + 1)}/remarques`)), {
            uid: uid(), numero: r.numero, ancre: r.ancre, texte: r.texte, par: r.par, nom: r.nom.slice(0, 100), statut: r.statut,
            reponses: r.reponses.map((x) => ({ ...x, nom: x.nom.slice(0, 100), quand: x.quand ? F.Timestamp.fromMillis(x.quand) : null })),
            dateOrigine: r.quand || null, resoluLe: null, creeLe: F.serverTimestamp(), modifieLe: F.serverTimestamp(),
          });
        }
        await avecDelai(lot.commit(), 30000);
      }
    }
    liberer();
    avis(`Livre créé : ${chapitres.length} chapitres.`);
    location.hash = `#/biblio/livre/${id}`;
  } catch (e) { console.error(e); dire(messageErreur(e), true); bouton.disabled = false; }
}

// ---------- Livre ouvert ----------
async function chargerLivre(id) {
  const { db, F } = await firebase();
  const [l, cs] = await Promise.all([
    avecDelai(F.getDoc(F.doc(db, `livresTravail/${id}`))),
    avecDelai(F.getDocs(F.query(F.collection(db, `livresTravail/${id}/chapitres`), F.orderBy('ordre')))),
  ]);
  if (!l.exists()) return null;
  return { livre: { id, ...l.data() }, chapitres: cs.docs.map((d) => ({ id: d.id, ...d.data() })) };
}

async function vueLivre(contenu, id, cid) {
  contenu.innerHTML = '<p class="message">Chargement du livre…</p>';
  let donnees;
  try { donnees = await chargerLivre(id); } catch (e) { contenu.innerHTML = erreurHtml(e); return; }
  if (!donnees) { contenu.innerHTML = '<p class="message">Livre introuvable. <a href="#/biblio?type=livre">Mes livres</a></p>'; return; }
  const { livre, chapitres } = donnees;
  const i = Math.max(0, chapitres.findIndex((c) => c.id === cid));
  const c = chapitres[i];
  document.title = `${c ? `${c.titre} — ` : ''}${livre.titre} — Alfamous`;
  const statuts = Object.fromEntries(Object.keys(STATUTS_CHAPITRE).map((k) => [k, chapitres.filter((x) => x.statut === k).length]));
  let partie = '__';
  const sommaire = chapitres.map((x) => {
    const ent = x.partie !== partie && x.partie ? `<li class="p">${echapper(x.partie)}</li>` : (partie && !x.partie && partie !== '__' ? '<li class="p">—</li>' : '');
    partie = x.partie;
    return `${ent}<li><a href="#/biblio/livre/${id}/${x.id}" class="${x.id === c?.id ? 'actif' : ''}"><span>${echapper(x.titre)}</span><span class="compte-remarques" title="Remarques ouvertes"${x.remarquesOuvertes ? '' : ' hidden'}>💬 ${x.remarquesOuvertes || 0}</span><span class="puce-livre ${x.statut}">${STATUTS_CHAPITRE[x.statut]}</span></a></li>`;
  }).join('');
  contenu.innerHTML = `<div class="titre"><h1>${echapper(livre.titre)}</h1><span class="resume">${pluriel(chapitres.length, 'chapitre')} · ${statuts.valide} validé${statuts.valide > 1 ? 's' : ''} · ${statuts.revision} en révision · ${statuts.brut} brut${statuts.brut > 1 ? 's' : ''}</span></div>
    <div class="barre-outils livre-outils">
      <a class="btn" href="#/biblio?type=livre">📘 Mes livres</a>
      <button class="btn" type="button" data-livre="exporter">⬇ Exporter le livre (.docx)</button>
      <button class="btn" type="button" data-livre="regles">Règles du livre</button>
      <button class="btn" type="button" data-livre="supprimer">Supprimer le livre</button>
    </div>
    <details class="sommaire-livre"${c ? '' : ' open'}><summary>Sommaire</summary><ol>${sommaire}</ol></details>
    <div class="chapitre-zone"></div>`;
  contenu.querySelector('[data-livre="exporter"]').addEventListener('click', (e) => fenetreExporter(livre, e.target));
  contenu.querySelector('[data-livre="regles"]').addEventListener('click', () => fenetreRegles(livre));
  contenu.querySelector('[data-livre="supprimer"]').addEventListener('click', () => fenetreSupprimer(livre, chapitres));
  if (c) await vueChapitre(contenu.querySelector('.chapitre-zone'), livre, chapitres, i);
}

// ---------- Chapitre ----------
async function vueChapitre(zone, livre, chapitres, i) {
  const c = chapitres[i];
  const prec = chapitres[i - 1]; const suiv = chapitres[i + 1];
  const assainir = await assainisseur();
  zone.innerHTML = `<div class="atelier">
    <form class="editeur editeur-chapitre" autocomplete="off">
      <div class="chap-tete">
        <input name="titre" class="chap-titre" maxlength="${LIMITES_LIVRES.titre}" value="${echapper(c.titre)}" aria-label="Titre du chapitre">
        <span class="aide">${c.partie ? `${echapper(c.partie)} · ` : ''}${TYPES_CHAPITRE[c.type]} ${i + 1} sur ${chapitres.length} · <span data-mots>≈ ${c.mots.toLocaleString('fr-CA')} mots</span></span>
      </div>
      <div class="outils-chap">
        <label class="aide">Statut <select name="statut">${Object.entries(STATUTS_CHAPITRE).map(([k, l]) => `<option value="${k}"${c.statut === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
        <button type="button" class="btn" data-chap="dossier" title="Claude, GPT, Gemini, etc. : chapitre, contexte et règles du livre">Dossier pour IA</button>
        ${prec ? `<a class="btn" href="#/biblio/livre/${livre.id}/${prec.id}" title="${echapper(prec.titre)}">← Précédent</a>` : ''}
        ${suiv ? `<a class="btn" href="#/biblio/livre/${livre.id}/${suiv.id}" title="${echapper(suiv.titre)}">Suivant →</a>` : ''}
      </div>
      <div class="onglets-chap" role="tablist">
        <button type="button" role="tab" data-onglet="travail" class="actif" aria-selected="true">Travail</button>
        <button type="button" role="tab" data-onglet="origine" aria-selected="false">Origine</button>
        <button type="button" role="tab" data-onglet="historique" aria-selected="false">Historique</button>
      </div>
      <div class="pan-chap" data-pan="travail">
        ${barreRiche('livre')}
        <div class="zone-ed corps-art corps-livre" contenteditable="true" spellcheck="true" role="textbox" aria-multiline="true" aria-label="Texte du chapitre" data-aide="article"></div>
        <textarea class="zone-ed zone-html" spellcheck="false" hidden data-sans-outils aria-label="Code HTML du chapitre"></textarea>
        <input type="file" name="image-fichier" accept="image/png,image/jpeg,image/gif,image/webp" hidden>
        <div class="ed-etat"><span data-etat>Enregistré${c.modifieLe ? ` le ${dateCourte(c.modifieLe)}` : ''}</span><span>Enregistrement automatique (30 s après la dernière frappe)</span></div>
        <p class="form-msg" role="alert"></p>
        <div class="actions-ed"><div class="gauche"><button type="button" class="btn principal" data-chap="enregistrer">Enregistrer</button></div></div>
      </div>
      <div class="pan-chap" data-pan="origine" hidden><p class="aide">Texte importé, intact : il ne change jamais (lecture seule).</p><div class="corps-art corps-livre origine-chap">${assainir(c.origine)}</div></div>
      <div class="pan-chap" data-pan="historique" hidden><p class="aide">Chargement…</p></div>
    </form>
    <div class="colonne-chap">
      <div class="onglets-col" role="tablist"><button type="button" role="tab" data-col="remarques" aria-selected="true">💬 Remarques <span class="compte-r" hidden></span></button><button type="button" role="tab" data-col="contexte" aria-selected="false">Contexte</button></div>
      <div class="pan-remarques" data-col-pan="remarques"><p class="aide">Chargement des remarques…</p></div>
      <aside class="contexte" data-col-pan="contexte" aria-label="Contexte" hidden></aside>
    </div>
  </div>`;
  const form = zone.querySelector('.editeur-chapitre');
  const msg = form.querySelector('.form-msg');
  const etat = form.querySelector('[data-etat]');
  const dire = (t, erreur = false) => { msg.style.color = erreur ? '' : 'var(--discret)'; msg.textContent = t; };
  const dossier = `livres/${uid()}/${livre.id}`;

  const ed = creerEditeurRiche({
    form, zone: form.querySelector('.zone-ed[contenteditable]'), zoneHtml: form.querySelector('.zone-html'), assainir, dire,
    envoyerImage: async (f) => {
      const { st, S } = await stockage();
      const r = S.ref(st, `${dossier}/images/e${Date.now().toString(36)}.${(f.type.split('/')[1] || 'png').replace('jpeg', 'jpg')}`);
      await S.uploadBytes(r, f, { contentType: f.type });
      return S.getDownloadURL(r);
    },
    joindre: async (f, refuses) => { refuses.push(`« ${f.name} » : seules les images vont dans un chapitre.`); return false; },
    dejaIci: (src) => /firebasestorage|\/v0\/b\//.test(src),
    actions: {
      tableau: () => ed.inserer('<table><tbody><tr><th>Colonne 1</th><th>Colonne 2</th></tr><tr><td>…</td><td>…</td></tr></tbody></table><p></p>'),
      encadre: () => ed.inserer('<div class="encadre"><p>Texte de l\'encadré</p></div><p></p>'),
      verset: () => fenetreVerset(classeCitation(form.querySelector('.zone-ed[contenteditable]')), (html, ref) => { ed.inserer(html); panneau?.ajouterVerset(ref, true); }),
      doubler: () => fenetreDoubler(ed, { dire, programmer: () => programmer() }),
      importer: () => dire('Pour remplacer le chapitre par une version révisée : colle-la en mode HTML (l\'avant / après arrive à l\'étape 2).'),
      image: () => form['image-fichier'].click(),
    },
  });
  form['image-fichier'].addEventListener('change', async () => {
    const fichiers = [...form['image-fichier'].files]; form['image-fichier'].value = '';
    if (fichiers.length) ed.direBilan(await ed.traiterFichiers(fichiers));
  });
  ed.poser(c.travail);

  // Contexte du chapitre (réglage Note : versets, racines, lexique, sources, vérification, recherches).
  let contexte = normaliserContexte(c.contexte || {});
  let contexteChange = false;
  const panneau = creerPanneau({
    panneau: zone.querySelector('aside.contexte'), note: true, ctx: () => contexte, article: () => null, msg, inserer: ed.inserer,
    blocVerset: async (ref) => (await import('./articles.js')).blocVerset(ref),
    sauver: () => { contexteChange = true; programmer(); },
  });

  // Remarques ancrées (bulles), à côté du texte : jamais dans « travail ».
  let rem = null;
  equiperRemarques({
    atelier: zone.querySelector('.atelier'), form, ed, zone: form.querySelector('.zone-ed[contenteditable]'), colonne: zone.querySelector('.colonne-chap'),
    livre, c, chapitres,
    surCompte: (n) => {
      const p = document.querySelector('.sommaire-livre a.actif .compte-remarques');
      if (p) { p.hidden = !n; p.textContent = `💬 ${n}`; }
    },
  }).then((api) => { rem = api; }).catch((e) => console.error('remarques', e));

  // ---------- Enregistrement ----------
  let dernier = c.travail; let derniereVersion = 0; let minuterie = null; let enCours = null;
  const lireForm = () => {
    const copie = document.createElement('div');
    copie.innerHTML = ed.contenu();
    copie.querySelectorAll('p').forEach((x) => { if (!x.textContent.trim() && !x.querySelector('img, br + br')) x.remove(); });
    return { travail: copie.innerHTML.trim(), titre: form.titre.value.trim() || c.titre, statut: form.statut.value };
  };
  const change = () => { const d = lireForm(); return d.travail !== dernier || d.titre !== c.titre || d.statut !== c.statut || contexteChange; };
  async function enregistrer(manuel = false) {
    clearTimeout(minuterie);
    if (ed.contientEnvoi()) { if (manuel) dire('Envoi d\'une image en cours : attends la fin.', true); return; }
    if (!change()) { if (manuel) dire('Rien de nouveau à enregistrer.'); return; }
    if (enCours) return enCours;
    const d = lireForm();
    if (d.travail.length > LIMITES_LIVRES.chapitre) { dire(`Chapitre trop long (${d.travail.length.toLocaleString('fr-CA')} caractères de HTML ; ${LIMITES_LIVRES.chapitre.toLocaleString('fr-CA')} au plus).`, true); return; }
    enCours = (async () => {
      try {
        const { db, F } = await firebase();
        const mots = compterMots(texteDuChapitre(document, d.travail));
        const ref = F.doc(db, `livresTravail/${livre.id}/chapitres/${c.id}`);
        // Historique : l'état précédent est gardé à la 1re modification de la séance, puis au plus toutes les 10 minutes.
        if (d.travail !== dernier && Date.now() - derniereVersion > 10 * 60000) {
          await avecDelai(F.setDoc(F.doc(F.collection(ref, 'versions')), { travail: dernier, mots: c.mots, quand: F.serverTimestamp() }));
          derniereVersion = Date.now();
          elaguer(ref).catch(() => {});
        }
        await avecDelai(F.updateDoc(ref, { travail: d.travail, titre: d.titre, statut: d.statut, mots, contexte: structuredClone(contexte), modifieLe: F.serverTimestamp() }), 15000);
        dernier = d.travail; c.titre = d.titre; c.statut = d.statut; c.mots = mots; c.travail = d.travail; contexteChange = false;
        form.querySelector('[data-mots]').textContent = `≈ ${mots.toLocaleString('fr-CA')} mots`;
        // Sommaire à jour sans recharger : titre et pastille du chapitre ouvert.
        const lien = document.querySelector('.sommaire-livre a.actif');
        if (lien) { lien.firstElementChild.textContent = c.titre; const p = lien.querySelector('.puce-livre'); p.className = `puce-livre ${c.statut}`; p.textContent = STATUTS_CHAPITRE[c.statut]; }
        etat.textContent = `Enregistré à ${new Date().toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' })}`;
        if (manuel) dire('Enregistré.');
        avecDelai(F.updateDoc(F.doc(db, `livresTravail/${livre.id}`), { ...champsLivre(livre), modifieLe: F.serverTimestamp() })).catch(() => {});
      } catch (e) { dire(`Non enregistré : ${messageErreur(e)}`, true); } finally { enCours = null; }
    })();
    return enCours;
  }
  const programmer = () => { clearTimeout(minuterie); etat.textContent = 'Modifié — enregistrement dans 30 s'; minuterie = setTimeout(() => enregistrer(false), 30000); };
  form.addEventListener('input', (e) => { if (!e.target.closest('[data-pan="historique"]')) programmer(); });
  form.statut.addEventListener('change', () => {
    const n = rem?.ouvertes() || 0;
    if (form.statut.value !== 'valide' || !n) { enregistrer(false); return; }
    ouvrirFenetre(`<h2>Valider ce chapitre ?</h2><p>${pluriel(n, 'remarque encore ouverte', 'remarques encore ouvertes')} dans ce chapitre.</p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn principal" data-valider>Valider quand même</button></div>`);
    const f = document.querySelector('#fenetre');
    let valide = false;
    f.querySelector('[data-valider]').addEventListener('click', () => { valide = true; fermerFenetre(); enregistrer(false); });
    f.addEventListener('close', () => { if (!valide) form.statut.value = c.statut; }, { once: true });
  });
  quitter = () => (change() ? enregistrer(false) : null);
  window.addEventListener('beforeunload', (e) => { if (form.isConnected && change()) { enregistrer(false); e.preventDefault(); } }, { once: true });

  form.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-chap], [data-onglet], [data-version]');
    if (!b) return;
    if (b.dataset.chap === 'enregistrer') enregistrer(true);
    if (b.dataset.chap === 'dossier') {
      const d = lireForm();
      // Versets cités dans le chapitre (blocs verset et références « (s.v) ») : arabe, translittération et lexique lié.
      const tmp = document.createElement('template'); tmp.innerHTML = d.travail;
      const versets = await D.sourates().then((so) => versetsDuChapitre(tmp.content, so)).catch(() => []);
      fenetreDossier({ note: true, titre: d.titre, corps: d.travail.replace(/<img\b[^>]*>/gi, '[image]'), contexte, libelles: [],
        livre: { titre: livre.titre, regles: livre.regles, lieCoran: livre.lieCoran, partie: c.partie, voisins: [prec?.titre, suiv?.titre], remarques: rem?.sectionDossier(d.travail) || '', versets } }, null);
    }
    if (b.dataset.onglet) {
      form.querySelectorAll('[data-onglet]').forEach((x) => { x.classList.toggle('actif', x === b); x.setAttribute('aria-selected', String(x === b)); });
      form.querySelectorAll('[data-pan]').forEach((p) => { p.hidden = p.dataset.pan !== b.dataset.onglet; });
      if (b.dataset.onglet === 'historique') dessinerHistorique();
    }
    if (b.dataset.version) {
      const v = versions.find((x) => x.id === b.dataset.version);
      if (!v) return;
      if (b.dataset.action === 'remettre') {
        ed.poser(v.travail, { etape: true });
        form.querySelector('[data-onglet="travail"]').click();
        programmer();
        dire(`Version du ${dateCourte(v.quand)} remise dans l'éditeur (↶ pour annuler) : enregistre pour la garder.`);
      } else {
        ouvrirFenetre(`<h2>Version du ${dateCourte(v.quand)}</h2><div class="corps-art corps-livre">${assainir(v.travail)}</div><div class="fenetre-bas"><button class="btn" type="button" data-fermer>Fermer</button></div>`);
        document.querySelector('#fenetre').classList.add('large');
      }
    }
  });
  let versions = [];
  async function dessinerHistorique() {
    const pan = form.querySelector('[data-pan="historique"]');
    try {
      const { db, F } = await firebase();
      const q = F.query(F.collection(db, `livresTravail/${livre.id}/chapitres/${c.id}/versions`), F.orderBy('quand', 'desc'));
      versions = (await avecDelai(F.getDocs(q))).docs.map((d) => ({ id: d.id, ...d.data() }));
      pan.innerHTML = versions.length ? `<p class="aide">États précédents du texte de travail (${LIMITES_LIVRES.versions} au plus).</p><ul class="versions-chap">${versions.map((v) => `<li><span>${dateCourte(v.quand)} ${v.quand?.toDate ? v.quand.toDate().toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' }) : ''} · ≈ ${(v.mots || 0).toLocaleString('fr-CA')} mots</span>
        <span><button type="button" class="lien-bouton" data-version="${v.id}" data-action="voir">Voir</button> · <button type="button" class="lien-bouton" data-version="${v.id}" data-action="remettre">Remettre</button></span></li>`).join('')}</ul>`
        : '<p class="aide">Aucune version précédente : l\'historique commence à la première modification enregistrée.</p>';
    } catch (e) { pan.innerHTML = erreurHtml(e); }
  }
}
async function elaguer(ref) {
  const { F } = await firebase();
  const vs = await F.getDocs(F.query(F.collection(ref, 'versions'), F.orderBy('quand', 'desc')));
  await Promise.all(vs.docs.slice(LIMITES_LIVRES.versions).map((d) => F.deleteDoc(d.ref)));
}
const champsLivre = (l) => ({ uid: l.uid, titre: l.titre, lieCoran: l.lieCoran, regles: l.regles || '', niveau: l.niveau, nbChapitres: l.nbChapitres, source: l.source ?? null, creeLe: l.creeLe });

// + Verset : bloc verset du livre (livres-versets.js), arabe copié des données puis ta traduction suivie de « (s.v) ».
function fenetreVerset(classe, inserer) {
  ouvrirFenetre(`<h2>Insérer un verset</h2><form class="form-verset">
    <label>Référence<input name="ref" placeholder="7:179" required inputmode="decimal"></label>
    <p class="ar apercu-verset" dir="rtl" lang="ar" hidden></p>
    <label>Traduction <small>(la tienne ; la référence est ajoutée à la fin)</small><textarea name="traduction" rows="4" maxlength="2000"></textarea></label>
    <p class="form-msg" role="alert"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn principal">Insérer</button></div></form>`);
  const form = document.querySelector('#fenetre .form-verset');
  const apercu = form.querySelector('.apercu-verset');
  const msg = form.querySelector('.form-msg');
  const refDe = () => form.ref.value.trim().replace(/\s+/g, '').replace(/[.,]/, ':');
  const lire = async () => {
    const ref = refDe();
    if (!/^\d{1,3}:\d{1,3}$/.test(ref)) throw new Error('Référence attendue sous la forme 7:179.');
    return { ref, ar: (await (await import('./articles-contexte.js')).verset(ref)).ar };
  };
  // Aperçu de l'arabe dès que la référence est complète : on voit le verset avant de traduire.
  form.ref.addEventListener('change', async () => {
    try { const { ar } = await lire(); apercu.textContent = ar; apercu.hidden = false; msg.textContent = ''; } catch (err) { apercu.hidden = true; msg.textContent = messageErreur(err); }
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try { const { ref, ar } = await lire(); fermerFenetre(); inserer(blocVersetLivre(ref, ar, form.traduction.value, classe), ref); } catch (err) { msg.textContent = messageErreur(err); }
  });
}

// « Doubler les versets » : citations terminées par (s.v) sans arabe → l'auteur coche celles à doubler de l'arabe des
// données ; chaque citation cochée est rangée dans un bloc verset (↶ annule). Le texte de la traduction ne change pas.
async function fenetreDoubler(ed, { dire, programmer }) {
  const zone = document.createElement('div');
  zone.innerHTML = ed.contenu();
  let trouvees;
  try {
    trouvees = citationsSansArabe(zone, await D.sourates());
    const { verset } = await import('./articles-contexte.js');
    for (const t of trouvees) t.ar = (await verset(t.ref)).ar;
  } catch (e) { dire(`Versets indisponibles : ${messageErreur(e)}`, true); return; }
  if (!trouvees.length) { dire('Aucune citation « … (s.v) » sans son arabe dans ce chapitre.'); return; }
  ouvrirFenetre(`<h2>Doubler les versets</h2>
    <p class="aide">${pluriel(trouvees.length, 'citation terminée', 'citations terminées')} par une référence, sans l'arabe. L'arabe est copié des données et placé au-dessus de la traduction, dans un seul bloc. Décoche ce qui n'est pas un verset.</p>
    <div class="liste-doubler">${trouvees.map((t, i) => `<label class="case-ligne doubler"><input type="checkbox" data-doubler="${i}" checked>
      <span><b>${t.ref}</b><span class="ar" dir="rtl" lang="ar">${echapper(t.ar)}</span><span class="petit">${echapper(t.p.textContent.trim().slice(0, 160))}</span></span></label>`).join('')}</div>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn principal" data-doubler-ok>Doubler</button></div>`);
  document.querySelector('#fenetre [data-doubler-ok]').addEventListener('click', () => {
    const choix = [...document.querySelectorAll('#fenetre [data-doubler]:checked')].map((c) => trouvees[Number(c.dataset.doubler)]);
    fermerFenetre();
    const n = doublerCitations(document, choix);
    if (!n) return;
    ed.poser(zone.innerHTML, { etape: true });
    programmer();
    dire(`${pluriel(n, 'verset doublé', 'versets doublés')} de son arabe (↶ pour annuler).`);
  });
}

// ---------- Règles du livre ----------
function fenetreRegles(livre) {
  ouvrirFenetre(`<h2>Règles du livre</h2><form class="form-regles">
    <p class="aide">Ajoutées au Dossier pour IA de chaque chapitre : voix, personnages, arbitrages (lexique), ce qu'il ne faut pas toucher…</p>
    <label class="case-ligne"><input type="checkbox" name="coran"${livre.lieCoran ? ' checked' : ''}> <span>Lié au Coran</span></label>
    <textarea name="regles" rows="10" maxlength="${LIMITES_LIVRES.regles}">${echapper(livre.regles || '')}</textarea>
    <p class="form-msg" role="alert"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn principal">Enregistrer</button></div></form>`);
  const form = document.querySelector('#fenetre .form-regles');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const { db, F } = await firebase();
      const l = { ...livre, regles: form.regles.value.slice(0, LIMITES_LIVRES.regles), lieCoran: form.coran.checked };
      await avecDelai(F.updateDoc(F.doc(db, `livresTravail/${livre.id}`), { ...champsLivre(l), modifieLe: F.serverTimestamp() }));
      livre.regles = l.regles; livre.lieCoran = l.lieCoran;
      fermerFenetre(); avis('Règles du livre enregistrées.');
    } catch (err) { form.querySelector('.form-msg').textContent = messageErreur(err); }
  });
}

// ---------- Export .docx ----------
// Deux choix (maquette docs/maquettes/livres-remarques.html) : livre propre (par défaut) ou version de relecture.
function fenetreExporter(livre, bouton) {
  ouvrirFenetre(`<h2>Exporter « ${echapper(livre.titre)} »</h2><form class="form-export">
    <label class="choix-export"><input type="radio" name="sorte" value="propre" checked> <span><b>Livre propre</b> — le texte seul, sans aucune remarque
      <small>pour la publication (KDP) ou l'envoi à un lecteur</small></span></label>
    <label class="choix-export"><input type="radio" name="sorte" value="relecture"> <span><b>Version de relecture</b> — les remarques en commentaires Word
      <small>ancrées sur leur passage, avec auteur, date et réponses</small></span></label>
    <label class="case-ligne"><input type="checkbox" name="ouvertes" checked> <span>Remarques ouvertes seulement <small>(sinon toutes ; les résolues sont marquées « résolues » dans Word)</small></span></label>
    <p class="aide">Dans les deux cas, le texte exporté est le même : aucune remarque n'y entre. Une remarque orpheline va sur le titre de son chapitre.</p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn principal">⬇ Exporter</button></div></form>`);
  const form = document.querySelector('#fenetre .form-export');
  const suivre = () => { form.ouvertes.disabled = form.sorte.value !== 'relecture'; };
  form.addEventListener('change', suivre); suivre();
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const relecture = form.sorte.value === 'relecture'; const ouvertesSeules = form.ouvertes.checked;
    fermerFenetre();
    exporter(livre, bouton, { relecture, ouvertesSeules });
  });
}
async function exporter(livre, bouton, { relecture = false, ouvertesSeules = true } = {}) {
  await quitter?.(); // chapitre ouvert : enregistré d'abord
  bouton.disabled = true;
  const texte = bouton.textContent;
  bouton.textContent = 'Préparation…';
  try {
    const d = await chargerLivre(livre.id);
    if (relecture) {
      const { db, F } = await firebase();
      await Promise.all(d.chapitres.filter((c) => c.remarquesN).map(async (c) => {
        const s = await avecDelai(F.getDocs(F.collection(db, `livresTravail/${livre.id}/chapitres/${c.id}/remarques`)));
        const ms = (q) => (q?.toMillis ? q.toMillis() : typeof q === 'number' ? q : null);
        c.remarques = s.docs.map((x) => x.data()).filter((r) => !ouvertesSeules || r.statut !== 'resolue')
          .map((r) => ({ ...r, quand: r.dateOrigine ?? ms(r.creeLe), reponses: (r.reponses || []).map((x) => ({ ...x, quand: ms(x.quand) })) }));
      }));
    }
    const { st, S } = await stockage();
    const url = await S.getDownloadURL(S.ref(st, livre.source.chemin));
    const paquet = await lirePaquet(await (await fetch(url)).blob());
    // Police arabe (Amiri, licence OFL) incorporée au .docx dès qu'un chapitre contient un bloc verset.
    const policeArabe = d.chapitres.some((c) => String(c.travail ?? c.origine).includes('verset-bloc'))
      ? await fetch('polices/Amiri-Regular.ttf').then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => (b ? new Uint8Array(b) : null)).catch(() => null) : null;
    const { octets, bilan } = await exporterLivre({
      doc: document, paquet, niveau: livre.niveau, chapitres: d.chapitres, commentaires: relecture, policeArabe,
      image: async (src) => {
        const blob = await (await fetch(src, { mode: 'cors' })).blob();
        const b = await createImageBitmap(blob); const l = b.width; const h = b.height; b.close?.();
        return { octets: new Uint8Array(await blob.arrayBuffer()), type: blob.type, largeur: l, hauteur: h };
      },
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([octets], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
    a.download = `${livre.titre.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'livre'}${relecture ? ' (relecture)' : ''}.docx`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    avis(`Livre exporté : ${pluriel(bilan.repris, 'paragraphe')} repris tel quel${bilan.repris > 1 ? 's' : ''}, ${pluriel(bilan.reecrits, 'réécrit', 'réécrits')}${relecture ? `, ${pluriel(bilan.commentaires, 'remarque')} en commentaires Word` : ''}. Word met la table des matières à jour à l'ouverture.`);
  } catch (e) { console.error(e); avis(`Export impossible : ${messageErreur(e)}`); } finally { bouton.disabled = false; bouton.textContent = texte; }
}

// ---------- Suppression ----------
function fenetreSupprimer(livre, chapitres) {
  ouvrirFenetre(`<h2>Supprimer « ${echapper(livre.titre)} » ?</h2>
    <p>Les ${chapitres.length} chapitres, leur historique, leurs remarques, le fichier d'origine et les images seront effacés. <b>C'est définitif.</b> Exporte d'abord le livre en Word si tu veux en garder une copie.</p>
    <p class="form-msg" role="alert"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn danger" data-confirmer>Supprimer définitivement</button></div>`);
  const f = document.querySelector('#fenetre');
  f.querySelector('[data-confirmer]').addEventListener('click', async (e) => {
    e.target.disabled = true;
    try {
      quitter = null;
      const { db, F } = await firebase();
      for (const c of chapitres) {
        const ref = F.doc(db, `livresTravail/${livre.id}/chapitres/${c.id}`);
        const vs = await avecDelai(F.getDocs(F.collection(ref, 'versions')));
        const rs = await avecDelai(F.getDocs(F.collection(ref, 'remarques')));
        await Promise.all([...vs.docs, ...rs.docs].map((d) => F.deleteDoc(d.ref)));
        await avecDelai(F.deleteDoc(ref));
      }
      await avecDelai(F.deleteDoc(F.doc(db, `livresTravail/${livre.id}`)));
      try {
        const { st, S } = await stockage();
        const dossier = `livres/${uid()}/${livre.id}`;
        const imgs = await S.listAll(S.ref(st, `${dossier}/images`)).catch(() => ({ items: [] }));
        await Promise.all([...imgs.items.map((r) => S.deleteObject(r).catch(() => null)), S.deleteObject(S.ref(st, `${dossier}/source.docx`)).catch(() => null)]);
      } catch { /* fichiers orphelins : sans effet */ }
      fermerFenetre(); avis('Livre supprimé.');
      location.hash = '#/biblio?type=livre';
    } catch (err) { f.querySelector('.form-msg').textContent = messageErreur(err); e.target.disabled = false; }
  });
}
