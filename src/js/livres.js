// Biblio › Livres : livres de travail PRIVÉS (maquette docs/maquettes/livres.html, validée le 12 déc. 2026).
//   section « Mes livres » en tête de #/biblio?type=livre ; fenêtre « Nouveau livre » (titre, .docx, Lié au Coran)
//   #/biblio/livre/nouveau          validation du découpage proposé (rien n'est créé avant « Créer les chapitres »)
//   #/biblio/livre/<id>[/<cid>]     livre ouvert : sommaire, chapitre (Travail / Origine / Historique), Contexte,
//                                   Dossier pour IA, export .docx, règles du livre, suppression ; remarques ancrées
//                                   (livres-remarques.js, maquette docs/maquettes/livres-remarques.html)
// Données : livresTravail/{<uid>_<1..3>} + chapitres/{cNNN} (+ versions/, remarques/) ; fichiers : Storage livres/{uid}/{id}/.
// Fonctions pures : livres-outils.js (découpage), livres-docx.js (export) ; règles : firestore.rules, storage.rules.
import { preparerLienLivre, suivreTitreLivre, choixProjetDuLivre } from './projets-resultat.js';
import { avis, direDans } from './avis.js';
import { ampouleTitre } from './aides-outils.js';
import { firebase, avecDelai, stockage, lireDelai } from './firebase.js';
import { session, ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper, dateCourte, messageErreur } from './commentaires-format.js';
import { assainisseur } from './articles-assainir.js';
import { chargerMammoth } from './articles-import.js';
import { barreRiche, creerEditeurRiche, preparerImage } from './editeur-riche.js';
import { ICONE_COPIER } from './editeur.js';
import { creerPanneau, normaliserContexte, fenetreDossier } from './articles-contexte.js';
import {
  LIMITES_LIVRES, TYPES_CHAPITRE, STATUTS_CHAPITRE, stylesDuDocx, styleMap, analyserHtml, niveauPropose, proposerDecoupage,
  controleTdm, fusionnerAvecSuivant, couperAvant, deplacer, compterMots, texteDuChapitre, emplacementLibre, idChapitre, classeStyle,
  estHorsTexte, numerotation, voisinsDe, ficheInitiale, ficheEnTexte, sectionsDeLaFiche, LIMITES_FICHE, FORMATS_ISBN,
} from './livres-outils.js';
import { lirePaquet, exporterLivre } from './livres-docx.js';
import { equiperRemarques } from './livres-remarques.js';
import { equiperDouteux, compterDouteux } from './livres-douteux.js';
import { equiperPageSource, garderCopieLocale } from './livres-page-source.js';
import { lirePdf, modeleDocx } from './livres-pdf.js';
import { blocVersetLivre, classeCitation, citationsSansArabe, doublerCitations, versetsDuChapitre } from './livres-versets.js';
import * as D from './donnees.js';
import { commentairesDuDocx, remarquesDepuisWord, textesDesBlocs, repartirRemarques, ouvertes as nbOuvertes } from './livres-remarques-outils.js';
import {
  LIMITES_OEUVRE, normaliserOeuvre, ligneOeuvre, ORIGINES_NOTE, origineNote, PLACES_NOTE, placeNote, poserPlaceNote, couperChapitre, reprendreOrigine, ordresApresInsertion, ordresApresRetrait, idLibre, visAVis, noteSurEdition,
} from './livres-edition-outils.js';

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
  const docs = await Promise.all(ids.map((id) => lireDelai(F.getDoc(F.doc(db, `livresTravail/${id}`))).catch(() => null)));
  return docs.filter((d) => d?.exists()).map((d) => ({ id: d.id, ...d.data() }));
}
export async function sectionMesLivres(zone) {
  if (!zone) return;
  if (!membre()) {
    zone.innerHTML = session.utilisateur ? '' : '<div class="mes-livres"><h2>📘 Mes manuscrits</h2><p class="aide">Membre ? <button class="lien-bouton" type="button" data-compte="connexion">Connecte-toi</button> pour importer un livre (Word) et le travailler chapitre par chapitre.</p></div>';
    return;
  }
  zone.innerHTML = '<div class="mes-livres"><h2>📘 Mes manuscrits <span class="prive">— privés : toi seul les vois</span></h2><p class="aide">Chargement…</p></div>';
  let livres;
  try { livres = await mesLivres(); } catch (e) { zone.querySelector('.aide').outerHTML = erreurHtml(e); return; }
  const plein = livres.length >= LIMITES_LIVRES.livres;
  zone.innerHTML = `<div class="mes-livres"><h2>📘 Mes manuscrits <span class="prive">— privés : toi seul les vois</span></h2>
    ${livres.map((l) => `<a class="livre-ligne" href="#/biblio/livre/${l.id}"><span class="t">${echapper(l.titre)}</span>
      <span class="puce-livre">${pluriel(l.nbChapitres || 0, 'chapitre')}</span>${l.lieCoran ? '<span class="puce-livre">Lié au Coran</span>' : ''}
      ${l.remarquesOuvertes ? `<span class="compte-remarques" title="Remarques ouvertes">💬 ${pluriel(l.remarquesOuvertes, 'remarque ouverte', 'remarques ouvertes')}</span>` : ''}
      <span class="prive">modifié le ${dateCourte(l.modifieLe)}</span></a>`).join('') || '<p class="aide">Aucun livre pour l\'instant. Importe un manuscrit Word : il est découpé en chapitres, que tu travailles un par un (avec ou sans IA), puis tu ré-exportes le livre en Word.</p>'}
    ${plein ? `<p class="aide">${LIMITES_LIVRES.livres} livres au plus : supprime-en un pour en importer un autre.</p>` : ''}</div>`;
  // « + Nouveau livre » est en haut de la sous-page Livres (biblio.js) ; il ouvre le formulaire unique sur « manuscrit ».
}

// ---------- Nouveau livre ----------
// Appelée par le formulaire « Partager une ressource » quand la personne choisit « le travailler comme manuscrit » :
// ouvre la fenêtre (titre, texte d'un autre auteur, lié au Coran…) avec le fichier déjà choisi. Renvoie un message si c'est impossible.
export async function ouvrirManuscrit(fichier) {
  if (!membre()) return 'Les manuscrits sont réservés aux membres au courriel vérifié.';
  try { if ((await mesLivres()).length >= LIMITES_LIVRES.livres) return `${LIMITES_LIVRES.livres} livres au plus : supprime-en un pour en importer un autre.`; } catch (e) { return messageErreur(e); }
  fenetreNouveau(fichier);
  return '';
}
function fenetreNouveau(fichier = null) {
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
      ${champsOeuvre(null)}
      <label class="case-ligne"><input type="checkbox" name="coran"> <span>Lié au Coran <small>(« Préparer pour mon IA » ajoute les règles coraniques : versets jamais retapés, lexique, aucun commentaire traditionnel)</small></span></label>
      <p class="form-msg" role="alert"></p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn principal">Analyser le fichier</button></div>
    </form>`);
  const form = document.querySelector('#fenetre .form-livre');
  suivreOeuvre(form);
  const aChange = () => {
    const f = form.fichier.files[0];
    if (f && !form.titre.value.trim()) form.titre.value = f.name.replace(/\.(docx|pdf)$/i, '').replace(/\s*\(\d+\)$/, '');
    // Un PDF est toujours gardé (privé, dans ton espace) pour voir la page source de chaque paragraphe.
  };
  form.fichier.addEventListener('change', aChange);
  if (fichier) { // fichier déjà choisi dans « Partager une ressource » : plus de sélecteur, seulement son nom
    const dt = new DataTransfer(); dt.items.add(fichier);
    form.fichier.files = dt.files; aChange();
    const etiquette = form.fichier.closest('label');
    etiquette.hidden = true;
    etiquette.insertAdjacentHTML('afterend', `<p class="fichier-ok">✓ ${echapper(fichier.name)} <small>(${(fichier.size / 1048576).toFixed(1).replace('.', ',')} Mo)</small></p>`);
  }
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
      const o = { titre: form.titre.value.trim() || f.name, lieCoran: form.coran.checked, oeuvre: lireOeuvre(form) };
      if (o.oeuvre && !o.oeuvre.auteur) { msg.style.color = ''; msg.textContent = 'Indique l\'auteur du texte.'; bouton.disabled = false; return; }
      analyse = /\.pdf$/i.test(f.name)
        ? await analyserPdf(f, { ...o, garderPdf: true, avancer: (i, n) => { msg.textContent = `Lecture du PDF… page ${i} sur ${n}`; } })
        : await analyserFichier(f, o);
      fermerFenetre();
      location.hash = '#/biblio/livre/nouveau';
    } catch (err) { console.error(err); msg.style.color = ''; msg.textContent = `Fichier illisible : ${messageErreur(err)}`; bouton.disabled = false; }
  });
}

// ---------- Texte d'un autre auteur (13 déc. 2026) ----------
// Case et champs partagés par « Nouveau livre » et « Titre et auteur » : auteur du texte, édition source, domaine public.
function champsOeuvre(o) {
  return `<label class="case-ligne"><input type="checkbox" name="autre"${o ? ' checked' : ''}> <span>Texte d'un autre auteur <small>(un classique à rendre en français d'aujourd'hui : l'Origine reste le texte ancien, le Travail devient la version moderne)</small></span></label>
    <fieldset class="champs-oeuvre"${o ? '' : ' hidden'}>
      <label>Auteur du texte<input name="auteur" maxlength="${LIMITES_OEUVRE.auteur}" value="${echapper(o?.auteur || '')}" placeholder="René Descartes"></label>
      <label>Édition source<input name="edition" maxlength="${LIMITES_OEUVRE.edition}" value="${echapper(o?.edition || '')}" placeholder="l'édition Hachette de 1856"></label>
      <label class="case-ligne"><input type="checkbox" name="domaine"${o?.domainePublic !== false ? ' checked' : ''}> <span>Domaine public <small>(sinon, les droits sont à vérifier avant de publier)</small></span></label>
    </fieldset>`;
}
function suivreOeuvre(form) {
  const suivre = () => { form.querySelector('.champs-oeuvre').hidden = !form.autre.checked; };
  form.autre.addEventListener('change', suivre); suivre();
}
const lireOeuvre = (form) => (form.autre.checked ? normaliserOeuvre({ auteur: form.auteur.value, edition: form.edition.value, domainePublic: form.domaine.checked }) : null);

// Lit le .docx dans le navigateur : styles, HTML (mammoth), images (rapprochées de leur fichier dans le .docx).
async function analyserFichier(fichier, { titre, lieCoran, oeuvre }) {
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
  return { titre, lieCoran, oeuvre, fichier, paquet, styles, analyseHtml: a, niveau, unites: proposerDecoupage(document, a, niveau), images, commentaires, reprendreCommentaires: true };
}

// PDF : texte remis en titres et paragraphes (livres-pdf.js), puis même découpage que Word. Le fichier « d'origine »
// gardé pour l'export est un modèle Word vierge (styles Titre 1 à 3, Citation) : tout le texte y est réécrit.
async function analyserPdf(fichier, { titre, lieCoran, oeuvre, avancer, garderPdf = false }) {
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
    titre, lieCoran, oeuvre, fichier, paquet, styles, analyseHtml: a, niveau, unites: proposerDecoupage(document, a, niveau), images: new Map(), commentaires: [], reprendreCommentaires: false,
    pdf: { pages: r.pages, titres: r.titres, corps: r.corps, notes: r.notes, motif: r.motif, unique, garder: garderPdf }, source: new Blob([modele], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }),
  };
}

// ---------- Validation du découpage ----------
const libelleCreer = (unites) => { const h = unites.filter((u) => u.type === 'horstexte').length; return h ? `Créer ${pluriel(unites.length - h, 'section')} + ${h} hors texte` : `Créer les ${unites.length} chapitres`; };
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
      return `${entete}<div class="dec-ligne${u.vide ? ' vide' : ''}${u.type === 'horstexte' ? ' hors' : ''}" data-i="${i}">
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
      <div class="bas-livres droite"><button class="btn" type="button" data-dec="annuler">Annuler (rien n'est créé)</button><button class="btn principal" type="button" data-dec="creer">${libelleCreer(a.unites)}</button></div>`;
  };
  dessiner();
  contenu.addEventListener('input', (e) => { const l = e.target.closest('.dec-ligne'); if (l && e.target.matches('.dec-titre')) a.unites[Number(l.dataset.i)].titre = e.target.value; });
  contenu.addEventListener('change', (e) => {
    const l = e.target.closest('.dec-ligne');
    if (l && e.target.matches('.dec-type')) {
      a.unites[Number(l.dataset.i)].type = e.target.value;
      l.classList.toggle('hors', e.target.value === 'horstexte');
      contenu.querySelector('[data-dec="creer"]').textContent = libelleCreer(a.unites);
    }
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
    // PDF gardé (page source) : privé, à côté du modèle Word.
    if (a.pdf?.garder) {
      dire('Envoi du PDF (page source)…');
      await S.uploadBytes(S.ref(st, `${dossier}/source.pdf`), a.fichier, { contentType: 'application/pdf' });
      garderCopieLocale(`${dossier}/source.pdf`, a.fichier); // copie sur cet appareil : la page source s'ouvre sans téléchargement
    }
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
    // PDF : mots douteux comptés dès l'import (compteur du sommaire) ; sans dictionnaire, comptés à l'ouverture.
    if (a.pdf) {
      dire('Recherche des mots douteux…');
      try { (await compterDouteux(document, chapitres)).forEach((n, i) => { if (n) chapitres[i].douteux = Math.min(n, 9999); }); } catch (e) { console.warn('mots douteux', e); }
    }
    dire('Création des chapitres…');
    const lien = await preparerLienLivre(id, a.titre); // le projet du même nom (lot C des types de projet)
    await avecDelai(F.setDoc(F.doc(db, `livresTravail/${id}`), {
      ...(lien ? { projet: lien.id } : {}),
      uid: uid(), titre: a.titre.slice(0, LIMITES_LIVRES.titre), lieCoran: a.lieCoran, regles: '', niveau: a.niveau, nbChapitres: chapitres.length,
      source: { chemin: `${dossier}/source.docx`, nom: a.fichier.name.slice(0, 300), taille: (a.source || a.fichier).size }, creeLe: F.serverTimestamp(), modifieLe: F.serverTimestamp(),
      ...(a.pdf?.garder ? { pdf: { chemin: `${dossier}/source.pdf`, taille: a.fichier.size, pages: a.pdf.pages } } : {}),
      ...(a.oeuvre ? { oeuvre: a.oeuvre } : {}),
    }), 20000);
    await lien?.ecrire().catch((e) => console.warn('Projet du livre non écrit :', e?.code || e)); // le livre reste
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
    lireDelai(F.getDoc(F.doc(db, `livresTravail/${id}`))),
    lireDelai(F.getDocs(F.query(F.collection(db, `livresTravail/${id}/chapitres`), F.orderBy('ordre')))),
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
  const parType = Object.fromEntries(Object.keys(TYPES_CHAPITRE).map((k) => [k, chapitres.filter((x) => x.type === k).length]));
  const { numeros } = numerotation(chapitres);
  let partie = '__';
  // Sections hors texte : à leur place, en italique, sans numéro (maquette docs/maquettes/livres-hors-texte.html).
  const sommaire = chapitres.map((x) => {
    const ent = x.partie !== partie && x.partie ? `<li class="p">${echapper(x.partie)}</li>` : (partie && !x.partie && partie !== '__' ? '<li class="p">—</li>' : '');
    partie = x.partie;
    const hors = estHorsTexte(x);
    return `${ent}<li><a href="#/biblio/livre/${id}/${x.id}" class="${x.id === c?.id ? 'actif' : ''}${hors ? ' hors' : ''}"><span class="n-chap">${numeros.get(x.id) || ''}</span><span>${echapper(x.titre)}</span><span class="compte-remarques" title="Remarques ouvertes"${x.remarquesOuvertes ? '' : ' hidden'}>💬 ${x.remarquesOuvertes || 0}</span><span class="compte-douteux" title="Mots à vérifier"${x.douteux ? '' : ' hidden'}>🔍 ${x.douteux || 0}</span>${hors ? '<span class="puce-livre hors">Hors texte</span>' : `<span class="puce-livre ${x.statut}">${STATUTS_CHAPITRE[x.statut]}</span>`}</a></li>`;
  }).join('');
  const sections = [pluriel(parType.chapitre, 'chapitre'), parType.liminaire && pluriel(parType.liminaire, 'liminaire'), parType.annexe && pluriel(parType.annexe, 'annexe'), parType.horstexte && `${parType.horstexte} hors texte`].filter(Boolean).join(', ');
  const oeuvre = ligneOeuvre(livre.oeuvre);
  contenu.innerHTML = `<div class="titre"><h1>${echapper(livre.titre)}${livre.sousTitre ? ` <small class="sous-titre-livre">${echapper(livre.sousTitre)}</small>` : ''}</h1><span class="resume">${sections} · ${statuts.valide} validé${statuts.valide > 1 ? 's' : ''} · ${statuts.revision} en révision · ${statuts.brut} brut${statuts.brut > 1 ? 's' : ''}</span></div>
    ${oeuvre ? `<p class="ligne-oeuvre">📜 ${echapper(oeuvre)}</p>` : ''}
    <div class="barre-outils livre-outils">
      <a class="btn" href="#/biblio?type=livre">📘 Mes livres</a>
      <button class="btn" type="button" data-livre="infos">✎ Titre et auteur</button>
      <button class="btn" type="button" data-livre="section">+ Section</button>
      <button class="btn" type="button" data-livre="exporter">⬇ Exporter le livre (.docx)</button>
      <button class="btn" type="button" data-livre="fiche">🏷 Fiche de publication</button>
      <button class="btn" type="button" data-livre="regles">Règles du livre</button>
      <button class="btn" type="button" data-livre="supprimer">Supprimer le livre</button>
    </div>
    <details class="sommaire-livre"${c ? '' : ' open'}><summary>Sommaire</summary><ol>${sommaire}</ol></details>
    <div class="chapitre-zone"></div>`;
  contenu.querySelector('[data-livre="exporter"]').addEventListener('click', (e) => fenetreExporter(livre, e.target, chapitres));
  contenu.querySelector('[data-livre="fiche"]').addEventListener('click', () => fenetreFiche(livre, chapitres));
  contenu.querySelector('[data-livre="regles"]').addEventListener('click', () => fenetreRegles(livre));
  contenu.querySelector('[data-livre="infos"]').addEventListener('click', () => fenetreInfos(livre, () => vueLivre(contenu, id, c?.id)));
  contenu.querySelector('[data-livre="section"]').addEventListener('click', () => fenetreSection(livre, chapitres, c ? i + 1 : chapitres.length));
  contenu.querySelector('[data-livre="supprimer"]').addEventListener('click', () => fenetreSupprimer(livre, chapitres));
  if (c) await vueChapitre(contenu.querySelector('.chapitre-zone'), livre, chapitres, i, () => vueLivre(contenu, id, c.id));
}

// ---------- Chapitre ----------
async function vueChapitre(zone, livre, chapitres, i, redessinerLivre) {
  const c = chapitres[i];
  // Précédent / Suivant sautent les sections hors texte ; le Dossier peut les compter (case).
  const [prec, suiv] = voisinsDe(chapitres, i);
  const [precTous, suivTous] = voisinsDe(chapitres, i, true);
  const { numeros, total } = numerotation(chapitres);
  const place = c.type === 'chapitre' ? `Chapitre ${numeros.get(c.id)} sur ${total}` : TYPES_CHAPITRE[c.type];
  const assainir = await assainisseur();
  zone.innerHTML = `<div class="atelier">
    <form class="editeur editeur-chapitre" autocomplete="off">
      <div class="chap-tete">
        <input name="titre" class="chap-titre" maxlength="${LIMITES_LIVRES.titre}" value="${echapper(c.titre)}" aria-label="Titre du chapitre">
        <span class="aide">${c.partie ? `${echapper(c.partie)} · ` : ''}${place} · <span data-mots>≈ ${c.mots.toLocaleString('fr-CA')} mots</span></span>
      </div>
      <div class="outils-chap">
        <label class="aide">Statut <select name="statut">${Object.entries(STATUTS_CHAPITRE).map(([k, l]) => `<option value="${k}"${c.statut === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="aide">Type <select name="type">${Object.entries(TYPES_CHAPITRE).map(([k, l]) => `<option value="${k}"${c.type === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
        ${ampouleTitre('Statut et type', '<p>Le <b>statut</b> (Brut, En révision, Validé) sert à suivre ton avancement ; il ne change pas le livre exporté.</p><p>Le <b>type</b> décide de la place de la section : seuls les chapitres sont numérotés ; une section « Hors texte » reste visible ici, mais n\'est pas dans le livre exporté.</p>')}
        <button type="button" class="btn" data-chap="dossier" title="Claude, GPT, Gemini, etc. : chapitre, contexte et règles du livre">Préparer pour mon IA</button>
        ${prec ? `<a class="btn" href="#/biblio/livre/${livre.id}/${prec.id}" title="${echapper(prec.titre)}">← Précédent</a>` : ''}
        ${suiv ? `<a class="btn" href="#/biblio/livre/${livre.id}/${suiv.id}" title="${echapper(suiv.titre)}">Suivant →</a>` : ''}
        <button type="button" class="btn" data-chap="couper" title="Couper cette section en deux (nouvelle section avant ou après)">✂ Couper</button>
        <button type="button" class="btn" data-chap="notes" title="${livre.oeuvre ? 'De qui est chaque note (auteur du texte, édition source, cette édition), et où elle sort : bas de page ou fin du livre' : 'Où sort chaque note dans le livre exporté : bas de page ou fin du livre'}">📝 Notes</button>
        ${c.origine ? '' : '<button type="button" class="btn" data-chap="retirer" title="Section créée dans l\'atelier : la retirer du livre">🗑 Retirer</button>'}
      </div>
      ${estHorsTexte(c) ? '<div class="bandeau-hors">🏷 <b>Hors texte</b> : visible et modifiable ici, mais absent du livre exporté et de la numérotation. Son contenu peut servir la <button type="button" class="lien-bouton" data-chap="fiche">fiche de publication</button>.</div>' : ''}
      <div class="onglets-chap" role="tablist">
        <button type="button" role="tab" data-onglet="travail" class="actif" aria-selected="true">Travail</button>
        <button type="button" role="tab" data-onglet="origine" aria-selected="false">Origine</button>
        ${livre.oeuvre ? '<button type="button" role="tab" data-onglet="vis" aria-selected="false" title="Texte d\'origine et version d\'aujourd\'hui, paragraphe par paragraphe">Vis-à-vis</button>' : ''}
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
      <div class="pan-chap" data-pan="origine" hidden><p class="aide">${c.origine ? 'Texte importé, intact : il ne change jamais (lecture seule).' : `Section créée dans l'atelier : pas de texte d'origine.${chapitres.some((x) => x.id !== c.id && x.origine) ? ' <button type="button" class="btn" data-chap="relier" title="Reprendre des paragraphes de l\'Origine d\'une autre section (ex. un texte resté à la fin d\'une autre)">🔗 Reprendre une Origine</button>' : ''}`}</p><div class="corps-art corps-livre origine-chap">${assainir(c.origine)}</div></div>
      ${livre.oeuvre ? '<div class="pan-chap" data-pan="vis" hidden></div>' : ''}
      <div class="pan-chap" data-pan="historique" hidden><p class="aide">Chargement…</p></div>
    </form>
    <div class="colonne-chap">
      <div class="onglets-col" role="tablist"><button type="button" role="tab" data-col="remarques" aria-selected="true">💬 Remarques <span class="compte-r" hidden></span></button><button type="button" role="tab" data-col="verifier" aria-selected="false" title="Mots douteux (OCR, fautes de frappe)">🔍 À vérifier <span class="compte-d" hidden></span></button><button type="button" role="tab" data-col="contexte" aria-selected="false">Contexte</button></div>
      <div class="pan-remarques" data-col-pan="remarques"><p class="aide">Chargement des remarques…</p></div>
      <div class="pan-douteux" data-col-pan="verifier" hidden><p class="aide">Ouvre cet onglet pour chercher les mots douteux (dictionnaire français chargé à la demande).</p></div>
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

  // Page source (PDF gardé) : pastille « p. N » au bord de chaque paragraphe, image de la page dans la colonne.
  const editable = form.querySelector('.zone-ed[contenteditable]');
  const pageSource = equiperPageSource({ colonne: zone.querySelector('.colonne-chap'), editable, origine: form.querySelector('.origine-chap'), livre, c, chapitres, redessiner: redessinerLivre });

  // Mots douteux (onglet « 🔍 À vérifier ») : marqués par-dessus le texte, jamais écrits dedans ni exportés.
  equiperDouteux({
    zone: editable, colonne: zone.querySelector('.colonne-chap'), ed, livre, c, chapitres,
    voirPage: pageSource ? (i) => pageSource.voirBloc(i) : null,
    surCompte: async (n) => {
      const p = document.querySelector('.sommaire-livre a.actif .compte-douteux');
      if (p) { p.hidden = !n; p.textContent = `🔍 ${n}`; }
      if (n === (c.douteux || 0)) return;
      c.douteux = n;
      try { const { db, F } = await firebase(); await avecDelai(F.updateDoc(F.doc(db, `livresTravail/${livre.id}/chapitres/${c.id}`), { douteux: n, modifieLe: F.serverTimestamp() })); } catch { /* recompté à la prochaine ouverture */ }
    },
  });

  // ---------- Enregistrement ----------
  let dernier = c.travail; let derniereVersion = 0; let minuterie = null; let enCours = null;
  let copieLocale = null; // copie locale du chapitre (livres-copie-locale.js)
  const lireForm = () => {
    const copie = document.createElement('div');
    copie.innerHTML = ed.contenu();
    copie.querySelectorAll('p').forEach((x) => { if (!x.textContent.trim() && !x.querySelector('img, br + br')) x.remove(); });
    return { travail: copie.innerHTML.trim(), titre: form.titre.value.trim() || c.titre, statut: form.statut.value, type: form.type.value };
  };
  const change = () => { const d = lireForm(); return d.travail !== dernier || d.titre !== c.titre || d.statut !== c.statut || d.type !== c.type || contexteChange; };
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
        await avecDelai(F.updateDoc(ref, { travail: d.travail, titre: d.titre, statut: d.statut, type: d.type, mots, contexte: structuredClone(contexte), modifieLe: F.serverTimestamp() }), 15000);
        const typeChange = d.type !== c.type;
        dernier = d.travail; c.titre = d.titre; c.statut = d.statut; c.type = d.type; c.mots = mots; c.travail = d.travail; contexteChange = false;
        copieLocale?.effacer();
        // Type changé : sommaire, numéros et voisins redessinés.
        if (typeChange) { avis(`Type : ${TYPES_CHAPITRE[d.type]}.`); redessinerLivre?.(); return; }
        form.querySelector('[data-mots]').textContent = `≈ ${mots.toLocaleString('fr-CA')} mots`;
        // Sommaire à jour sans recharger : titre et pastille du chapitre ouvert.
        const lien = document.querySelector('.sommaire-livre a.actif');
        if (lien) { lien.children[1].textContent = c.titre; const p = lien.querySelector('.puce-livre'); p.className = `puce-livre ${c.statut}`; p.textContent = STATUTS_CHAPITRE[c.statut]; }
        etat.textContent = `Enregistré à ${new Date().toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' })}`;
        if (manuel) dire('Enregistré.');
        avecDelai(F.updateDoc(F.doc(db, `livresTravail/${livre.id}`), { ...champsLivre(livre), modifieLe: F.serverTimestamp() })).catch(() => {});
      } catch (e) { dire(`Non enregistré : ${messageErreur(e)}`, true); } finally { enCours = null; }
    })();
    return enCours;
  }
  const programmer = () => { clearTimeout(minuterie); etat.textContent = 'Modifié — enregistrement dans 30 s'; minuterie = setTimeout(() => enregistrer(false), 30000); };
  form.addEventListener('input', (e) => { if (!e.target.closest('[data-pan="historique"]') && e.target.name !== 'type') programmer(); });
  form.type.addEventListener('change', () => enregistrer(false));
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
  import('./livres-copie-locale.js').then((m) => { copieLocale = m.equiperCopieChapitre({ form, ed, livre, c, lireForm, change, modifieLe: c.modifieLe?.toMillis?.() || 0 }); }).catch(() => {});
  window.addEventListener('beforeunload', (e) => { if (form.isConnected && change()) { enregistrer(false); e.preventDefault(); } }, { once: true });

  form.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-chap], [data-onglet], [data-version]');
    if (!b) return;
    if (b.dataset.chap === 'enregistrer') enregistrer(true);
    if (b.dataset.chap === 'couper') { await enregistrer(false); fenetreCouperSection(livre, chapitres, i, lireForm().travail); }
    if (b.dataset.chap === 'retirer') fenetreRetirerSection(livre, chapitres, i);
    if (b.dataset.chap === 'relier') { await enregistrer(false); fenetreRelierOrigine(livre, chapitres, i, redessinerLivre); }
    if (b.dataset.chap === 'notes') fenetreNotes(ed, livre, { dire, programmer: () => programmer() });
    if (b.dataset.chap === 'fiche') fenetreFiche(livre, chapitres);
    if (b.dataset.chap === 'dossier') {
      const d = lireForm();
      // Versets cités dans le chapitre (blocs verset et références « (s.v) ») : arabe, translittération et lexique lié.
      const tmp = document.createElement('template'); tmp.innerHTML = d.travail;
      const versets = await D.sourates().then((so) => versetsDuChapitre(tmp.content, so)).catch(() => []);
      fenetreDossier({ note: true, titre: d.titre, corps: d.travail.replace(/<img\b[^>]*>/gi, '[image]'), contexte, libelles: [],
        livre: { titre: livre.titre, regles: livre.regles, lieCoran: livre.lieCoran, partie: c.partie, voisins: [prec?.titre, suiv?.titre],
          oeuvre: livre.oeuvre || null, origine: livre.oeuvre && c.origine && c.origine !== d.travail ? c.origine.replace(/<img\b[^>]*>/gi, '[image]') : '',
          voisinsTous: precTous !== prec || suivTous !== suiv ? [precTous?.titre, suivTous?.titre] : null, remarques: rem?.sectionDossier(d.travail) || '', versets } }, null);
    }
    if (b.dataset.onglet) {
      form.querySelectorAll('[data-onglet]').forEach((x) => { x.classList.toggle('actif', x === b); x.setAttribute('aria-selected', String(x === b)); });
      form.querySelectorAll('[data-pan]').forEach((p) => { p.hidden = p.dataset.pan !== b.dataset.onglet; });
      if (b.dataset.onglet === 'historique') dessinerHistorique();
      if (b.dataset.onglet === 'vis') dessinerVis(form.querySelector('[data-pan="vis"]'), c.origine, lireForm().travail, assainir);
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
      versions = (await lireDelai(F.getDocs(q))).docs.map((d) => ({ id: d.id, ...d.data() }));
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
const champsLivre = (l) => ({ uid: l.uid, titre: l.titre, lieCoran: l.lieCoran, regles: l.regles || '', niveau: l.niveau, nbChapitres: l.nbChapitres, source: l.source ?? null, creeLe: l.creeLe, ...(l.fiche ? { fiche: l.fiche } : {}), ...(l.pdf ? { pdf: l.pdf } : {}), ...(l.sousTitre ? { sousTitre: l.sousTitre } : {}), oeuvre: l.oeuvre || null });

// + Verset : bloc verset du livre (livres-versets.js), arabe copié des données puis ta traduction suivie de « (s.v) ».
function fenetreVerset(classe, inserer) {
  ouvrirFenetre(`<h2>Insérer un verset</h2><form class="form-verset">
    <label>Référence<input name="ref" placeholder="7:179" required inputmode="decimal"></label>
    <p class="ar apercu-verset" dir="rtl" lang="ar" hidden></p>
    <label>Interprétation <small>(la tienne ; la référence est ajoutée à la fin)</small><textarea name="traduction" rows="4" maxlength="2000"></textarea></label>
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
  // Aperçu de l'arabe dès que la référence est complète : on voit le verset avant d'interpréter.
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
    <p class="aide">${pluriel(trouvees.length, 'citation terminée', 'citations terminées')} par une référence, sans l'arabe. L'arabe est copié des données et placé au-dessus de ton texte, dans un seul bloc. Décoche ce qui n'est pas un verset.</p>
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

// ---------- Vis-à-vis (texte d'un autre auteur) ----------
// Lecture seule : à gauche le texte d'origine, à droite la version d'aujourd'hui (Travail), paragraphe par paragraphe.
function dessinerVis(pan, origine, travail, assainir) {
  if (!origine) { pan.innerHTML = '<p class="aide">Section créée dans l\'atelier : pas de texte d\'origine à mettre en regard.</p>'; return; }
  const v = visAVis(document, assainir(origine), assainir(travail));
  const cellule = (el) => (el ? el.outerHTML : '<p class="aide">—</p>');
  const notes = (liste) => (liste.length ? `<ol class="notes-chapitre">${liste.map((x) => x.outerHTML).join('')}</ol>` : '');
  pan.innerHTML = `<p class="aide">À gauche le texte d'origine, à droite la version d'aujourd'hui (onglet Travail), paragraphe par paragraphe. Un tiret marque un paragraphe ajouté ou retiré.</p>
    <div class="vis-a-vis corps-livre"><div class="vis-tete">Texte d'origine</div><div class="vis-tete">Version d'aujourd'hui</div>
    ${v.lignes.map((l) => `<div class="vis-o">${cellule(l.o)}</div><div class="vis-t">${cellule(l.t)}</div>`).join('')}
    <div class="vis-o">${notes(v.notesO)}</div><div class="vis-t">${notes(v.notesT)}</div></div>`;
}

// 📝 Notes : de qui est chaque note du chapitre (auteur du texte, édition source, cette édition). La mention « (N.d.É.) »
// s'affiche après la note et entre dans l'export Word ; ↶ annule.
function fenetreNotes(ed, livre, { dire, programmer }) {
  const zone = document.createElement('div');
  zone.innerHTML = ed.contenu();
  const lis = [...zone.querySelectorAll(':scope > ol.notes-chapitre > li')];
  if (!lis.length) { dire('Ce chapitre n\'a pas de notes.'); return; }
  const origine = !!livre.oeuvre; // de qui est la note : seulement pour un texte d'un autre auteur
  const choix = (li, k) => `<select data-note-k="${k}" aria-label="Origine de la note ${echapper(li.getAttribute('data-note') || '')}">${Object.entries(ORIGINES_NOTE).map(([v, o]) => `<option value="${v}"${origineNote(li) === v ? ' selected' : ''}>${o.nom}</option>`).join('')}</select>`;
  const place = (li, k) => `<select data-genre-k="${k}" aria-label="Place de la note ${echapper(li.getAttribute('data-note') || '')}">${Object.entries(PLACES_NOTE).map(([v, nom]) => `<option value="${v}"${placeNote(li) === v ? ' selected' : ''}>${nom}</option>`).join('')}</select>`;
  ouvrirFenetre(`<h2>Notes du chapitre</h2>
    <p class="aide">${origine ? 'Indique de qui est chaque note (celles de la présente édition sont suivies de « (N.d.É.) ») et où elle sort dans le livre exporté.' : 'Indique où chaque note sort dans le livre exporté.'}</p>
    <div class="liste-notes">${lis.map((li, k) => `<div class="ligne-note"><b>${echapper(li.getAttribute('data-note') || String(k + 1))}.</b> <span>${echapper(li.textContent.trim().slice(0, 160))}</span>${origine ? choix(li, k) : ''}${place(li, k)}</div>`).join('')}</div>
    ${origine ? `<p class="aide">Toutes : ${Object.entries(ORIGINES_NOTE).map(([v, o]) => `<button type="button" class="lien-bouton" data-toutes="${v}">${o.nom}</button>`).join(' · ')}</p>` : ''}
    <p class="aide">Toutes : ${Object.entries(PLACES_NOTE).map(([v, nom]) => `<button type="button" class="lien-bouton" data-toutes-genre="${v}">${nom}</button>`).join(' · ')}</p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn principal" data-notes-ok>Appliquer</button></div>`);
  const f = document.querySelector('#fenetre');
  f.addEventListener('click', (e) => {
    const t = e.target.closest('[data-toutes]');
    if (t) f.querySelectorAll('[data-note-k]').forEach((x) => { x.value = t.dataset.toutes; });
    const g = e.target.closest('[data-toutes-genre]');
    if (g) f.querySelectorAll('[data-genre-k]').forEach((x) => { x.value = g.dataset.toutesGenre; });
  });
  f.querySelector('[data-notes-ok]').addEventListener('click', () => {
    const changees = new Set();
    f.querySelectorAll('[data-note-k]').forEach((x) => {
      const li = lis[Number(x.dataset.noteK)];
      if (origineNote(li) === x.value) return;
      if (x.value === 'auteur') li.removeAttribute('data-source'); else li.setAttribute('data-source', x.value);
      changees.add(li);
    });
    f.querySelectorAll('[data-genre-k]').forEach((x) => {
      const li = lis[Number(x.dataset.genreK)];
      if (placeNote(li) === x.value && li.hasAttribute('data-genre')) return;
      poserPlaceNote(zone, li, x.value);
      changees.add(li);
    });
    fermerFenetre();
    if (!changees.size) return;
    ed.poser(zone.innerHTML, { etape: true });
    programmer();
    dire(`${pluriel(changees.size, 'note mise à jour', 'notes mises à jour')} (↶ pour annuler).`);
  });
}

// ---------- Règles du livre ----------
function fenetreRegles(livre) {
  ouvrirFenetre(`<h2>Règles du livre</h2><form class="form-regles">
    <p class="aide">Ajoutées à « Préparer pour mon IA » pour chaque chapitre : voix, personnages, arbitrages (lexique), ce qu'il ne faut pas toucher…</p>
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
    } catch (err) { direDans(form, messageErreur(err)); }
  });
}

// ---------- Titre et auteur (13 déc. 2026) ----------
function fenetreInfos(livre, redessiner) {
  ouvrirFenetre(`<h2>Titre et auteur</h2><form class="form-infos">
    <label>Titre du livre<input name="titre" required maxlength="${LIMITES_LIVRES.titre}" value="${echapper(livre.titre)}"></label>
    <label>Sous-titre <small>(facultatif)</small><input name="sousTitre" maxlength="${LIMITES_OEUVRE.sousTitre}" value="${echapper(livre.sousTitre || '')}"></label>
    ${champsOeuvre(livre.oeuvre)}
    <p class="aide">Le titre, le sous-titre et l'auteur font la page de titre du livre exporté quand le fichier d'origine n'en a pas (livre importé d'un PDF).</p>
    <p class="form-msg" role="alert"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn principal">Enregistrer</button></div></form>`);
  const form = document.querySelector('#fenetre .form-infos');
  suivreOeuvre(form);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = form.querySelector('.form-msg');
    const titre = form.titre.value.trim().slice(0, LIMITES_LIVRES.titre);
    const oeuvre = lireOeuvre(form);
    if (!titre) { msg.textContent = 'Le titre est obligatoire.'; return; }
    if (oeuvre && !oeuvre.auteur) { msg.textContent = 'Indique l\'auteur du texte.'; return; }
    try {
      const { db, F } = await firebase();
      const l = { ...livre, titre, sousTitre: form.sousTitre.value.trim().slice(0, LIMITES_OEUVRE.sousTitre), oeuvre };
      // Sous-titre effacé : le champ disparaît (deleteField), sinon il serait gardé par la fusion.
      await avecDelai(F.updateDoc(F.doc(db, `livresTravail/${livre.id}`), { ...champsLivre(l), ...(l.sousTitre ? {} : { sousTitre: F.deleteField() }), modifieLe: F.serverTimestamp() }));
      Object.assign(livre, { titre: l.titre, sousTitre: l.sousTitre, oeuvre: l.oeuvre });
      suivreTitreLivre(livre); // le projet porte le même titre
      fermerFenetre(); avis('Titre et auteur enregistrés.'); redessiner();
    } catch (err) { msg.textContent = messageErreur(err); }
  });
}

// ---------- Sections ajoutées, coupées ou retirées après l'import (13 déc. 2026) ----------
// Une nouvelle section prend la place p (0 = en tête) ; les suivantes sont décalées. Rien n'est créé avant « Créer ».
// Tout passe en une seule écriture groupée : refusée, elle ne laisse rien à moitié fait (coupe du 13 déc. 2026).
async function ecrireSections(livre, chapitres, { p, nouvelle, garder = null, retirer = null, remarques = null }) {
  const { db, F } = await firebase();
  const base = `livresTravail/${livre.id}/chapitres`;
  // Section retirée : ses versions et remarques sont lues d'abord, puis effacées dans la même écriture.
  const aEffacer = [];
  if (retirer) {
    const ref = F.doc(db, `${base}/${retirer}`);
    const [vs, rs] = await Promise.all([F.getDocs(F.collection(ref, 'versions')), F.getDocs(F.collection(ref, 'remarques'))]);
    aEffacer.push(...vs.docs.map((d) => d.ref), ...rs.docs.map((d) => d.ref), ref);
  }
  const lot = F.writeBatch(db);
  const ordres = retirer ? ordresApresRetrait(chapitres, retirer) : ordresApresInsertion(chapitres, p);
  // Remarques dont le passage part avec la nouvelle section : recréées chez elle (même numéro, même date), effacées ici.
  const compteurs = remarques?.liste.length
    ? { neuve: { remarquesN: remarques.nNouvelle, remarquesOuvertes: remarques.oNouvelle }, garde: { remarquesOuvertes: remarques.oGarde } }
    : { neuve: {}, garde: {} };
  if (nouvelle) lot.set(F.doc(db, `${base}/${nouvelle.id}`), { ...nouvelle.data, ...compteurs.neuve, ordre: p, modifieLe: F.serverTimestamp() });
  if (garder) lot.update(F.doc(db, `${base}/${garder.id}`), { ...garder.data, ...compteurs.garde, ...(ordres.has(garder.id) ? { ordre: ordres.get(garder.id) } : {}), modifieLe: F.serverTimestamp() });
  for (const [cid, ordre] of ordres) if (cid !== garder?.id && cid !== retirer) lot.update(F.doc(db, `${base}/${cid}`), { ordre, modifieLe: F.serverTimestamp() });
  for (const r of remarques?.liste || []) {
    lot.set(F.doc(F.collection(db, `${base}/${nouvelle.id}/remarques`)), { ...r.data, ancre: { ...r.data.ancre, bloc: r.bloc }, modifieLe: F.serverTimestamp() });
    lot.delete(F.doc(db, `${base}/${garder.id}/remarques/${r.id}`));
  }
  // Remarques gardées : leur numéro de bloc suit la coupe (la section a perdu son début).
  for (const r of remarques?.restent || []) {
    if (r.bloc !== r.data.ancre?.bloc) lot.update(F.doc(db, `${base}/${garder.id}/remarques/${r.id}`), { ancre: { ...r.data.ancre, bloc: r.bloc }, modifieLe: F.serverTimestamp() });
  }
  for (const ref of aEffacer) lot.delete(ref);
  const nb = chapitres.length + (nouvelle ? 1 : 0) - (retirer ? 1 : 0);
  lot.update(F.doc(db, `livresTravail/${livre.id}`), { ...champsLivre({ ...livre, nbChapitres: nb }), modifieLe: F.serverTimestamp() });
  await avecDelai(lot.commit(), 30000);
  livre.nbChapitres = nb;
}

// + Section : vide, ou « Note sur cette édition » (texte d'un autre auteur), à la place choisie.
function fenetreSection(livre, chapitres, placeParDefaut) {
  const modele = livre.oeuvre ? noteSurEdition(livre) : '';
  const places = chapitres.slice(1).map((x, k) => `<option value="${k + 1}"${k + 1 === placeParDefaut ? ' selected' : ''}>avant « ${echapper(x.titre)} »</option>`).join('');
  ouvrirFenetre(`<h2>Nouvelle section</h2><form class="form-section">
    <label>Titre<input name="titre" required maxlength="${LIMITES_LIVRES.titre}" value="${livre.oeuvre ? 'Note sur cette édition' : ''}"></label>
    <label>Type <select name="type">${Object.entries(TYPES_CHAPITRE).map(([k, l]) => `<option value="${k}"${k === (livre.oeuvre ? 'liminaire' : 'chapitre') ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
    <label>Place <select name="place"><option value="0"${placeParDefaut === 0 ? ' selected' : ''}>en tête du livre</option>${places}<option value="${chapitres.length}"${placeParDefaut >= chapitres.length ? ' selected' : ''}>à la fin du livre</option></select></label>
    ${modele ? `<label class="case-ligne"><input type="checkbox" name="modele" checked> <span>Commencer par le modèle « Note sur cette édition » <small>(à relire et adapter ; la section est exportée avec le livre)</small></span></label>` : ''}
    <p class="aide">Une section créée ici n'a pas de texte d'origine : son onglet Origine reste vide.</p>
    <p class="form-msg" role="alert"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn principal">Créer la section</button></div></form>`);
  const form = document.querySelector('#fenetre .form-section');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = form.querySelector('.form-msg');
    const id = idLibre(chapitres, LIMITES_LIVRES.chapitres);
    if (!id) { msg.textContent = `${LIMITES_LIVRES.chapitres} sections au plus.`; return; }
    const titre = form.titre.value.trim().slice(0, LIMITES_LIVRES.titre);
    if (!titre) { msg.textContent = 'Le titre est obligatoire.'; return; }
    const p = Number(form.place.value);
    const travail = form.modele?.checked ? modele : '<p></p>';
    const voisin = chapitres[Math.min(p, chapitres.length - 1)];
    form.querySelector('.principal').disabled = true;
    try {
      await quitter?.();
      await ecrireSections(livre, chapitres, { p, nouvelle: { id, data: { uid: uid(), titre, titreOrigine: '', type: form.type.value, partie: voisin?.partie ?? null, origine: '', travail, statut: 'brut', mots: compterMots(texteDuChapitre(document, travail)), contexte: {} } } });
      fermerFenetre(); avis(`Section « ${titre} » créée.`);
      location.hash = `#/biblio/livre/${livre.id}/${id}`;
    } catch (err) { msg.textContent = messageErreur(err); form.querySelector('.principal').disabled = false; }
  });
}

// ✂ Couper : la section est coupée au paragraphe choisi ; la nouvelle prend le début (placée avant) ou la suite.
function fenetreCouperSection(livre, chapitres, i, html, avant) {
  const c = chapitres[i];
  const z = document.createElement('div'); z.innerHTML = html;
  const blocs = [...z.children].filter((x) => !x.matches('ol.notes-chapitre'));
  if (blocs.length < 2) { avis('Il faut au moins deux paragraphes pour couper une section.'); return; }
  ouvrirFenetre(`<h2>Couper « ${echapper(c.titre)} »</h2><form class="form-couper">
    <fieldset class="choix-couper"><legend>La nouvelle section prend</legend>
      <label class="case-ligne"><input type="radio" name="sens" value="suite" checked> <span>la <b>suite</b> (placée après) — à partir du paragraphe choisi</span></label>
      <label class="case-ligne"><input type="radio" name="sens" value="debut"> <span>le <b>début</b> (placée avant) — jusqu'au paragraphe choisi, exclu</span></label></fieldset>
    <label>Titre de la nouvelle section<input name="titre" required maxlength="${LIMITES_LIVRES.titre}" value="${echapper(c.titre)} (suite)"></label>
    <label>Type <select name="type">${Object.entries(TYPES_CHAPITRE).map(([k, l]) => `<option value="${k}"${k === c.type ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
    <p class="aide">Choisis le paragraphe où passe la coupe. L'Origine est coupée au même endroit quand le paragraphe y est retrouvé ; les remarques suivent leur passage.</p>
    <ol class="liste-coupe">${blocs.map((el, k) => (k ? `<li><button type="button" class="lien-bouton" data-k="${k}">${echapper(el.textContent.trim().slice(0, 90) || '(image ou ligne vide)')}</button></li>` : '')).join('')}</ol>
    <p class="form-msg" role="alert"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button></div></form>`);
  const form = document.querySelector('#fenetre .form-couper');
  form.addEventListener('change', (e) => {
    if (e.target.name !== 'sens') return;
    if (/ \(suite\)$|^$/.test(form.titre.value) || form.titre.value === c.titre) form.titre.value = e.target.value === 'debut' ? '' : `${c.titre} (suite)`;
    if (e.target.value === 'debut') form.titre.placeholder = 'Avertissement';
  });
  form.querySelector('.liste-coupe').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-k]'); if (!b) return;
    const msg = form.querySelector('.form-msg');
    const titre = form.titre.value.trim().slice(0, LIMITES_LIVRES.titre);
    if (!titre) { msg.textContent = 'Donne un titre à la nouvelle section.'; form.titre.focus(); return; }
    const id = idLibre(chapitres, LIMITES_LIVRES.chapitres);
    if (!id) { msg.textContent = `${LIMITES_LIVRES.chapitres} sections au plus.`; return; }
    const debut = form.sens.value === 'debut';
    const r = couperChapitre(document, { origine: c.origine, travail: html, sources: c.sources }, Number(b.dataset.k), debut);
    if (!r) return;
    form.querySelectorAll('button').forEach((x) => { x.disabled = true; });
    msg.style.color = 'var(--discret)'; msg.textContent = 'Coupe en cours…';
    try {
      const [neuve, garde] = debut ? [r.premier, r.second] : [r.second, r.premier];
      const mots = (h) => compterMots(texteDuChapitre(document, h));
      const donnees = (x) => ({ origine: x.origine, travail: x.travail, sources: x.sources, mots: mots(x.travail) });
      // Remarques dont le passage est dans la moitié qui part.
      const { db, F } = await firebase();
      const rs = (await lireDelai(F.getDocs(F.collection(db, `livresTravail/${livre.id}/chapitres/${c.id}/remarques`)))).docs;
      // Chaque remarque est retrouvée dans le texte d'avant la coupe et suit son paragraphe (repartirRemarques).
      const { partent: liste, restent } = repartirRemarques(textesDesBlocs(document, html), Number(b.dataset.k), rs.map((d) => ({ id: d.id, data: d.data() })), debut);
      const ouvertesDe = (l) => l.filter((x) => x.data.statut !== 'resolue').length;
      const remarques = { liste, restent, nNouvelle: Math.max(0, ...liste.map((x) => x.data.numero)), oNouvelle: ouvertesDe(liste), oGarde: ouvertesDe(restent) };
      const p = debut ? i : i + 1;
      await ecrireSections(livre, chapitres, {
        p, garder: { id: c.id, data: donnees(garde) }, remarques,
        nouvelle: { id, data: { uid: uid(), titre, titreOrigine: neuve.origine ? titre : '', type: form.type.value, partie: c.partie ?? null, ...donnees(neuve), statut: 'brut', contexte: {} } },
      });
      quitter = null;
      fermerFenetre();
      avis(`Section coupée : « ${titre} » créée${r.origineCoupee ? ', Origine coupée au même endroit' : ' (Origine introuvable à cet endroit : elle reste entière dans la section gardée)'}${liste.length ? `, ${pluriel(liste.length, 'remarque déplacée', 'remarques déplacées')}` : ''}.`);
      location.hash = `#/biblio/livre/${livre.id}/${id}`;
    } catch (err) { msg.style.color = ''; msg.textContent = messageErreur(err); form.querySelectorAll('button').forEach((x) => { x.disabled = false; }); }
  });
}

// 🔗 Reprendre une Origine (13 déc. 2026) : une section créée dans l'atelier (ex. Avertissement) reçoit des paragraphes
// de l'Origine d'une autre section (ex. resté à la fin de l'Introduction), retirés de celle-ci ou non. Une seule écriture.
function fenetreRelierOrigine(livre, chapitres, i, redessiner) {
  const c = chapitres[i];
  const avec = chapitres.map((x, k) => ({ x, k })).filter(({ x }) => x.id !== c.id && x.origine);
  if (!avec.length) return;
  // Par défaut : la section avec Origine la plus proche avant celle-ci, sinon après.
  const defaut = [...avec].reverse().find(({ k }) => k < i) || avec[0];
  ouvrirFenetre(`<h2>Reprendre une Origine pour « ${echapper(c.titre)} »</h2><form class="form-relier">
    <label>Origine de la section <select name="source">${avec.map(({ x, k }) => `<option value="${k}"${k === defaut.k ? ' selected' : ''}>${echapper(x.titre)}</option>`).join('')}</select></label>
    <p class="aide">Coche les paragraphes du texte d'origine qui appartiennent à cette section.</p>
    <div class="liste-relier"></div>
    <label class="case-ligne"><input type="checkbox" name="retirer" checked> <span>Les retirer de l'Origine de la section choisie <small>(ils n'en font pas partie)</small></span></label>
    <p class="form-msg" role="alert"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn principal">Reprendre</button></div></form>`);
  const form = document.querySelector('#fenetre .form-relier');
  const liste = form.querySelector('.liste-relier');
  const dessiner = () => {
    const z = document.createElement('div'); z.innerHTML = chapitres[Number(form.source.value)].origine;
    const bl = [...z.children].filter((x) => !x.matches('ol.notes-chapitre'));
    liste.innerHTML = bl.map((el, k) => `<label class="case-ligne"><input type="checkbox" value="${k}"> <span>${echapper(el.textContent.trim().slice(0, 140) || '(image ou ligne vide)')}</span></label>`).join('');
    liste.lastElementChild?.scrollIntoView?.({ block: 'nearest' });
  };
  dessiner();
  form.source.addEventListener('change', dessiner);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = form.querySelector('.form-msg');
    const src = chapitres[Number(form.source.value)];
    const k = [...liste.querySelectorAll('input:checked')].map((x) => Number(x.value));
    const r = reprendreOrigine(document, src, k, form.retirer.checked);
    if (!r) { msg.textContent = 'Coche au moins un paragraphe.'; return; }
    if (r.reste && !r.reste.origine) { msg.textContent = 'Tout le texte d\'origine de cette section serait retiré : décoche « Les retirer » ou garde au moins un paragraphe.'; return; }
    form.querySelector('.principal').disabled = true;
    try {
      const { db, F } = await firebase();
      const base = `livresTravail/${livre.id}/chapitres`;
      const lot = F.writeBatch(db);
      lot.update(F.doc(db, `${base}/${c.id}`), { origine: r.pris.origine, sources: r.pris.sources, modifieLe: F.serverTimestamp() });
      if (r.reste) lot.update(F.doc(db, `${base}/${src.id}`), { origine: r.reste.origine, sources: r.reste.sources, modifieLe: F.serverTimestamp() });
      await avecDelai(lot.commit(), 30000);
      c.origine = r.pris.origine; c.sources = r.pris.sources;
      if (r.reste) { src.origine = r.reste.origine; src.sources = r.reste.sources; }
      quitter = null;
      fermerFenetre();
      avis(`${pluriel(k.length, 'paragraphe repris', 'paragraphes repris')} de l'Origine de « ${src.titre} »${r.reste ? ' (retirés de celle-ci)' : ''}.`);
      redessiner();
    } catch (err) { msg.textContent = messageErreur(err); form.querySelector('.principal').disabled = false; }
  });
}

// 🗑 Retirer une section créée dans l'atelier (sans texte d'origine) : ses versions et remarques partent avec elle.
function fenetreRetirerSection(livre, chapitres, i) {
  const c = chapitres[i];
  ouvrirFenetre(`<h2>Retirer « ${echapper(c.titre)} » ?</h2><p>Cette section a été créée dans l'atelier (elle n'a pas de texte d'origine). Son texte, son historique et ses remarques seront effacés.</p>
    <p class="form-msg" role="alert"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn danger" data-retirer>Retirer la section</button></div>`);
  document.querySelector('#fenetre [data-retirer]').addEventListener('click', async (e) => {
    e.target.disabled = true;
    try {
      quitter = null;
      await ecrireSections(livre, chapitres, { retirer: c.id });
      fermerFenetre(); avis('Section retirée.');
      const suiv = chapitres[i + 1] || chapitres[i - 1];
      location.hash = `#/biblio/livre/${livre.id}${suiv ? `/${suiv.id}` : ''}`;
    } catch (err) { direDans(document.querySelector('#fenetre'), messageErreur(err)); e.target.disabled = false; }
  });
}

// ---------- Fiche de publication (maquette docs/maquettes/livres-hors-texte.html, vue 4) ----------
// Enregistrée avec le livre (champ « fiche », privé comme lui). Première ouverture : remplie par les sections hors texte
// « Mots clés » et « Résumé ». Limites réglables, jamais imposées : un dépassement est signalé en rouge.
function fenetreFiche(livre, chapitres) {
  const f = ficheInitiale(document, livre.fiche, chapitres);
  const sec = sectionsDeLaFiche(chapitres);
  const caseMc = (v, i) => `<div class="case-mc"><span class="num">${i + 1}</span><input name="mc" value="${echapper(v)}" aria-label="Mot clé ${i + 1}"><span class="cpt"></span></div>`;
  ouvrirFenetre(`<h2>Fiche de publication <small>— ${echapper(livre.titre)}</small></h2><form class="form-fiche fiche-livre">
    <p class="aide">Ce qu'il faut pour publier (Amazon KDP ou autre) : mots clés, présentation, catégories, ISBN. Rien n'entre dans le livre exporté.</p>
    <h3>Mots clés <small data-lim="mc"></small></h3>
    <div class="cases-mc">${f.motsCles.map(caseMc).join('')}</div>
    ${sec.motsCles ? `<p class="repris">Section hors texte <b>${echapper(sec.motsCles.titre)}</b> (mots séparés par « ; », virgule ou ligne). <button type="button" class="lien-bouton" data-fiche="reprendre-mc">Reprendre de la section</button></p>` : ''}
    <h3>Présentation <small data-lim="pres"></small></h3>
    <textarea name="presentation" rows="7">${echapper(f.presentation)}</textarea>
    ${sec.presentation ? `<p class="repris">Section hors texte <b>${echapper(sec.presentation.titre)}</b>. <button type="button" class="lien-bouton" data-fiche="reprendre-pres">Reprendre de la section</button></p>` : ''}
    <h3>Catégories <small data-lim="cat"></small></h3>
    <div class="cats-fiche">${f.categories.map((v, i) => `<input name="cat" value="${echapper(v)}" placeholder="Catégorie ${i + 1}" aria-label="Catégorie ${i + 1}">`).join('')}</div>
    <h3>ISBN par format</h3>
    <div class="isbn-fiche">${Object.entries(FORMATS_ISBN).map(([k, l]) => `<label>${l}<input name="isbn-${k}" value="${echapper(f.isbn[k] || '')}" placeholder="${k === 'numerique' ? '(facultatif pour Kindle)' : '978-…'}" inputmode="numeric" maxlength="30"></label>`).join('')}</div>
    <details class="limites-fiche"><summary>Régler les limites ${ampouleTitre('Limites', '<p>Valeurs par défaut prises pour KDP au 12 décembre 2026 : 7 cases de 50 caractères, présentation de 4 000 caractères, 3 catégories. Aucune règle n\'est codée en dur : change-les si la plateforme change. Une limite dépassée est signalée en rouge, le texte n\'est jamais coupé.</p>')}</summary>
      <div class="ligne-fiche">
        <label>Cases de mots clés <input type="number" name="l-cases" min="1" max="20" value="${f.limites.cases}"></label>
        <label>Caractères par case <input type="number" name="l-caracteres" min="1" max="500" value="${f.limites.caracteres}"></label>
        <label>Présentation <input type="number" name="l-presentation" min="1" max="10000" value="${f.limites.presentation}"></label>
        <label>Catégories <input type="number" name="l-categories" min="1" max="10" value="${f.limites.categories}"></label>
      </div></details>
    <p class="form-msg" role="alert"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fiche="copier">${ICONE_COPIER} Copier la fiche</button><button type="button" class="btn" data-fermer>Annuler</button><button class="btn principal">Enregistrer</button></div></form>`);
  const fen = document.querySelector('#fenetre'); fen.classList.add('large');
  const form = fen.querySelector('.form-fiche');
  const lim = () => ({ cases: Number(form['l-cases'].value) || LIMITES_FICHE.cases, caracteres: Number(form['l-caracteres'].value) || LIMITES_FICHE.caracteres, presentation: Number(form['l-presentation'].value) || LIMITES_FICHE.presentation, categories: Number(form['l-categories'].value) || LIMITES_FICHE.categories });
  const lire = () => ({
    motsCles: [...form.querySelectorAll('[name="mc"]')].map((x) => x.value.trim().slice(0, 500)).slice(0, 20),
    presentation: form.presentation.value.slice(0, 10000),
    categories: [...form.querySelectorAll('[name="cat"]')].map((x) => x.value.trim().slice(0, 300)).slice(0, 10),
    isbn: Object.fromEntries(Object.keys(FORMATS_ISBN).map((k) => [k, form[`isbn-${k}`].value.trim().slice(0, 30)])),
    limites: lim(),
  });
  // Cases et compteurs ajustés aux limites ; dépassement en rouge.
  const ajuster = () => {
    const l = lim();
    const zc = form.querySelector('.cases-mc'); let cases = zc.querySelectorAll('.case-mc');
    while (cases.length < l.cases) { zc.insertAdjacentHTML('beforeend', caseMc('', cases.length)); cases = zc.querySelectorAll('.case-mc'); }
    for (let k = cases.length - 1; k >= l.cases && !cases[k].querySelector('input').value; k--) cases[k].remove();
    const zcat = form.querySelector('.cats-fiche'); let cats = zcat.querySelectorAll('input');
    while (cats.length < l.categories) { zcat.insertAdjacentHTML('beforeend', `<input name="cat" placeholder="Catégorie ${cats.length + 1}" aria-label="Catégorie ${cats.length + 1}">`); cats = zcat.querySelectorAll('input'); }
    for (let k = cats.length - 1; k >= l.categories && !cats[k].value; k--) cats[k].remove();
    const remplis = [...form.querySelectorAll('[name="mc"]')].filter((x) => x.value.trim()).length;
    form.querySelectorAll('.case-mc').forEach((c, k) => { const v = c.querySelector('input').value; const cpt = c.querySelector('.cpt'); const trop = v.length > l.caracteres || (k >= l.cases && !!v); cpt.textContent = `${v.length}/${l.caracteres}`; cpt.classList.toggle('trop', trop); c.querySelector('input').classList.toggle('trop', trop); });
    form.querySelector('[data-lim="mc"]').textContent = `${remplis} / ${l.cases} cases, ${l.caracteres} caractères chacune`;
    const np = form.presentation.value.length; const sp = form.querySelector('[data-lim="pres"]');
    sp.textContent = `${np.toLocaleString('fr-CA')} / ${l.presentation.toLocaleString('fr-CA')} caractères`; sp.classList.toggle('trop', np > l.presentation); form.presentation.classList.toggle('trop', np > l.presentation);
    const nc = [...form.querySelectorAll('[name="cat"]')].filter((x) => x.value.trim()).length; const sc = form.querySelector('[data-lim="cat"]');
    sc.textContent = `${nc} / ${l.categories} au plus`; sc.classList.toggle('trop', nc > l.categories);
  };
  form.addEventListener('input', ajuster); ajuster();
  form.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-fiche]'); if (!b) return;
    if (b.dataset.fiche === 'reprendre-mc') {
      const mc = ficheInitiale(document, null, chapitres).motsCles.filter(Boolean);
      while (form.querySelectorAll('[name="mc"]').length < mc.length) form.querySelector('.cases-mc').insertAdjacentHTML('beforeend', caseMc('', form.querySelectorAll('[name="mc"]').length));
      form.querySelectorAll('[name="mc"]').forEach((x, k) => { x.value = mc[k] || ''; });
      ajuster();
    } else if (b.dataset.fiche === 'reprendre-pres') { form.presentation.value = ficheInitiale(document, null, chapitres).presentation; ajuster(); } else if (b.dataset.fiche === 'copier') {
      const t = ficheEnTexte(livre.titre, lire());
      try { await navigator.clipboard.writeText(t); direDans(form, 'Fiche copiée.'); } catch { direDans(form, 'Copie refusée par le navigateur.'); }
    }
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const bouton = form.querySelector('.principal'); bouton.disabled = true;
    try {
      const { db, F } = await firebase();
      const fiche = lire();
      await avecDelai(F.updateDoc(F.doc(db, `livresTravail/${livre.id}`), { ...champsLivre({ ...livre, fiche }), modifieLe: F.serverTimestamp() }));
      livre.fiche = fiche;
      fermerFenetre(); avis('Fiche de publication enregistrée.');
    } catch (err) { direDans(form, messageErreur(err)); bouton.disabled = false; }
  });
}

// ---------- Export .docx ----------
// Deux choix (maquette docs/maquettes/livres-remarques.html) : livre propre (par défaut) ou version de relecture.
function fenetreExporter(livre, bouton, chapitres = []) {
  const hors = chapitres.filter(estHorsTexte);
  ouvrirFenetre(`<h2>Exporter « ${echapper(livre.titre)} »</h2><form class="form-export">
    <label class="choix-export"><input type="radio" name="sorte" value="propre" checked> <span><b>Livre propre</b> — le texte seul, sans aucune remarque
      <small>pour la publication (KDP) ou l'envoi à un lecteur</small></span></label>
    <label class="choix-export"><input type="radio" name="sorte" value="relecture"> <span><b>Version de relecture</b> — les remarques en commentaires Word
      <small>ancrées sur leur passage, avec auteur, date et réponses</small></span></label>
    ${livre.oeuvre ? `<label class="choix-export"><input type="radio" name="sorte" value="vis"> <span><b>Vis-à-vis</b> — texte d'origine et version d'aujourd'hui côte à côte
      <small>un tableau de deux colonnes par section, paragraphe par paragraphe</small></span></label>` : ''}
    <label class="case-ligne"><input type="checkbox" name="ouvertes" checked> <span>Remarques ouvertes seulement <small>(sinon toutes ; les résolues sont marquées « résolues » dans Word)</small></span></label>
    <p class="aide">Dans les deux cas, le texte exporté est le même : aucune remarque n'y entre. Une remarque orpheline va sur le titre de son chapitre.</p>
    ${hors.length ? `<p class="aide">🏷 ${hors.length > 1 ? `${hors.length} sections hors texte` : '1 section hors texte'} (${hors.map((x) => echapper(x.titre)).join(', ')}) ${hors.length > 1 ? 'ne sont pas exportées' : 'n\'est pas exportée'} : ${hors.length > 1 ? 'elles servent' : 'elle sert'} la fiche de publication.</p>` : ''}
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn principal">⬇ Exporter</button></div></form>`);
  const form = document.querySelector('#fenetre .form-export');
  const suivre = () => { form.ouvertes.disabled = form.sorte.value !== 'relecture'; };
  form.addEventListener('change', suivre); suivre();
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const relecture = form.sorte.value === 'relecture'; const ouvertesSeules = form.ouvertes.checked;
    fermerFenetre();
    exporter(livre, bouton, { relecture, ouvertesSeules, visAVis: form.sorte.value === 'vis' });
  });
}
async function exporter(livre, bouton, { relecture = false, ouvertesSeules = true, visAVis: vis = false } = {}) {
  await quitter?.(); // chapitre ouvert : enregistré d'abord
  bouton.disabled = true;
  const texte = bouton.textContent;
  bouton.textContent = 'Préparation…';
  try {
    const d = await chargerLivre(livre.id);
    if (relecture) {
      const { db, F } = await firebase();
      await Promise.all(d.chapitres.filter((c) => c.remarquesN).map(async (c) => {
        const s = await lireDelai(F.getDocs(F.collection(db, `livresTravail/${livre.id}/chapitres/${c.id}/remarques`)));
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
      // Sections hors texte : jamais exportées ; la page de garde se cale quand même sur la 1re section du livre.
      doc: document, paquet, niveau: livre.niveau, chapitres: d.chapitres.filter((c) => !estHorsTexte(c)), premier: d.chapitres[0], commentaires: relecture, policeArabe, visAVis: vis,
      // Page de titre quand le fichier d'origine n'en a pas (livre importé d'un PDF).
      pageTitre: { titre: d.livre.titre, sousTitre: d.livre.sousTitre || '', auteur: d.livre.oeuvre?.auteur || '' },
      image: async (src) => {
        const blob = await (await fetch(src, { mode: 'cors' })).blob();
        const b = await createImageBitmap(blob); const l = b.width; const h = b.height; b.close?.();
        return { octets: new Uint8Array(await blob.arrayBuffer()), type: blob.type, largeur: l, hauteur: h };
      },
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([octets], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
    a.download = `${livre.titre.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'livre'}${relecture ? ' (relecture)' : vis ? ' (vis-à-vis)' : ''}.docx`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    avis(`Livre exporté : ${pluriel(bilan.repris, 'paragraphe')} repris tel quel${bilan.repris > 1 ? 's' : ''}, ${pluriel(bilan.reecrits, 'réécrit', 'réécrits')}${relecture ? `, ${pluriel(bilan.commentaires, 'remarque')} en commentaires Word` : ''}. Word met la table des matières à jour à l'ouverture.`);
  } catch (e) { console.error(e); avis(`Export impossible : ${messageErreur(e)}`); } finally { bouton.disabled = false; bouton.textContent = texte; }
}

// ---------- Suppression ----------
function fenetreSupprimer(livre, chapitres) {
  ouvrirFenetre(`<h2>Supprimer « ${echapper(livre.titre)} » ?</h2>
    <p>Les ${chapitres.length} chapitres, leur historique, leurs remarques, le fichier d'origine et les images seront effacés. <b>C'est définitif.</b> Exporte d'abord le livre en Word si tu veux en garder une copie.</p>
    <div data-suppr-projet></div>
    <p class="form-msg" role="alert"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn danger" data-confirmer>Supprimer définitivement</button></div>`);
  const f = document.querySelector('#fenetre');
  const projet = choixProjetDuLivre(f, livre);
  f.querySelector('[data-confirmer]').addEventListener('click', async (e) => {
    e.target.disabled = true;
    try {
      quitter = null;
      const { db, F } = await firebase();
      for (const c of chapitres) {
        const ref = F.doc(db, `livresTravail/${livre.id}/chapitres/${c.id}`);
        const vs = await lireDelai(F.getDocs(F.collection(ref, 'versions')));
        const rs = await lireDelai(F.getDocs(F.collection(ref, 'remarques')));
        await Promise.all([...vs.docs, ...rs.docs].map((d) => F.deleteDoc(d.ref)));
        await avecDelai(F.deleteDoc(ref));
      }
      await avecDelai(F.deleteDoc(F.doc(db, `livresTravail/${livre.id}`)));
      await (await projet)();
      try {
        const { st, S } = await stockage();
        const dossier = `livres/${uid()}/${livre.id}`;
        const imgs = await S.listAll(S.ref(st, `${dossier}/images`)).catch(() => ({ items: [] }));
        await Promise.all([...imgs.items.map((r) => S.deleteObject(r).catch(() => null)), S.deleteObject(S.ref(st, `${dossier}/source.docx`)).catch(() => null), S.deleteObject(S.ref(st, `${dossier}/source.pdf`)).catch(() => null)]);
      } catch { /* fichiers orphelins : sans effet */ }
      fermerFenetre(); avis('Livre supprimé.');
      location.hash = '#/biblio?type=livre';
    } catch (err) { direDans(f, messageErreur(err)); e.target.disabled = false; }
  });
}
