// Préremplissage de « Partager une ressource » d'après le fichier déposé (18 déc. 2026) : PDF (propriétés, grande ligne de la
// première page, résumé annoncé par un intitulé), Word (propriétés du document) et MP3 (étiquettes ID3). Ne renvoie que ce que le fichier dit ;
// toute erreur donne {} : le formulaire reste simplement à remplir. Fonctions pures : biblio-extraction-outils.js.
import { chargerPdfjs, WASM_PDFJS } from './livres-pdf.js';
import { lirePaquet } from './livres-docx.js';
import { champsDuCore, champsId3v1, champsId3v2, tailleId3v2, titreValide, auteurValide, anneeDe, lignesDePage, titreDepuisLignes, resumeDepuisLignes } from './biblio-extraction-outils.js';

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

const ID3_LU = 2 * 1024 * 1024; // le texte précède la pochette : un début d'étiquette suffit

async function depuisMp3(fichier) {
  const octets = async (debut, fin) => new Uint8Array(await fichier.slice(debut, fin).arrayBuffer());
  const taille = tailleId3v2(await octets(0, 10));
  const v2 = taille ? champsId3v2(await octets(0, Math.min(taille, ID3_LU))) : {};
  if (v2.titre && v2.auteurs && v2.annee) return v2;
  const v1 = champsId3v1(await octets(Math.max(0, fichier.size - 128), fichier.size));
  return { titre: v2.titre || v1.titre, auteurs: v2.auteurs || v1.auteurs, annee: v2.annee || v1.annee };
}

// { titre, auteurs, annee, resume } (champs absents ou vides si le fichier n'en dit rien) ; {} pour un autre type de fichier.
export async function extraireDuFichier(fichier, delaiMs = 15000) {
  const pdf = /\.pdf$/i.test(fichier.name) || fichier.type === 'application/pdf';
  const word = /\.docx$/i.test(fichier.name);
  const mp3 = /\.mp3$/i.test(fichier.name) || fichier.type === 'audio/mpeg';
  if (!pdf && !word && !mp3) return {};
  try {
    return await Promise.race([pdf ? depuisPdf(fichier) : word ? depuisWord(fichier) : depuisMp3(fichier), new Promise((ok) => setTimeout(() => ok({}), delaiMs))]);
  } catch { return {}; }
}
