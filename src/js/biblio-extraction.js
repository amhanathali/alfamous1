// Préremplissage de « Partager une ressource » d'après le fichier déposé (18 déc. 2026) : PDF (propriétés, grande ligne de la
// première page, résumé annoncé par un intitulé) et Word (propriétés du document). Ne renvoie que ce que le fichier dit ;
// toute erreur donne {} : le formulaire reste simplement à remplir. Fonctions pures : biblio-extraction-outils.js.
import { chargerPdfjs, WASM_PDFJS } from './livres-pdf.js';
import { lirePaquet } from './livres-docx.js';
import { champsDuCore, titreValide, auteurValide, anneeDe, lignesDePage, titreDepuisLignes, resumeDepuisLignes } from './biblio-extraction-outils.js';

const PAGES_LUES = 3; // le début suffit : titre, auteur, résumé ; un gros PDF n'est pas lu en entier

async function depuisPdf(fichier) {
  const pdfjs = await chargerPdfjs();
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await fichier.arrayBuffer()), isEvalSupported: false, wasmUrl: WASM_PDFJS }).promise;
  const info = (await pdf.getMetadata().catch(() => null))?.info || {};
  const lignes = [];
  let premiere = [];
  for (let i = 1; i <= Math.min(PAGES_LUES, pdf.numPages); i++) {
    const contenu = await (await pdf.getPage(i)).getTextContent();
    const l = lignesDePage(contenu.items.filter((it) => typeof it.str === 'string').map((it) => ({ str: it.str, x: it.transform[4], y: it.transform[5], taille: Math.hypot(it.transform[2], it.transform[3]) || it.height || 0 })));
    if (i === 1) premiere = l;
    lignes.push(...l);
  }
  return {
    titre: titreValide(info.Title) || titreDepuisLignes(premiere),
    auteurs: auteurValide(info.Author),
    annee: anneeDe(info.CreationDate),
    resume: resumeDepuisLignes(lignes),
  };
}

async function depuisWord(fichier) {
  const xml = (await lirePaquet(fichier)).get('docProps/core.xml');
  return xml ? champsDuCore(new TextDecoder().decode(xml)) : {};
}

// { titre, auteurs, annee, resume } (champs absents ou vides si le fichier n'en dit rien) ; {} pour un autre type de fichier.
export async function extraireDuFichier(fichier, delaiMs = 15000) {
  const pdf = /\.pdf$/i.test(fichier.name) || fichier.type === 'application/pdf';
  const word = /\.docx$/i.test(fichier.name);
  if (!pdf && !word) return {};
  try {
    return await Promise.race([pdf ? depuisPdf(fichier) : depuisWord(fichier), new Promise((ok) => setTimeout(() => ok({}), delaiMs))]);
  } catch { return {}; }
}
