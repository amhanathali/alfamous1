// Bibliothèques tierces servies par l'application (vendor/), copiées de node_modules (versions figées par
// package-lock.json) : aucun script chargé depuis un autre domaine.
//   - DOMPurify (MPL-2.0 ou Apache-2.0) : assainit le HTML des articles (affichage, enregistrement).
//   - mammoth.js (BSD-2-Clause) : convertit un fichier Word (.docx) en HTML dans l'éditeur d'articles.
//   - pdf.js (Mozilla, Apache-2.0) : lit le texte d'un PDF importé comme livre (Biblio › Livres), avec son worker ;
//     ses décodeurs WebAssembly (JBIG2 : Apache-2.0, OpenJPEG : BSD-2-Clause) dessinent les pages scannées.
//   - Dictionnaire français de Grammalecte / Dicollecte (paquet dictionary-fr, MPL 2.0) : mots douteux des livres. Ses formes
//     sont développées une fois (scripts/lib/dico-fr.mjs) en une liste de mots, chargée à la demande.
import { join } from 'node:path';
import { fichierDicoFr } from './dico-fr.mjs';

export const VENDOR = {
  // Module ES, servi en .js (type MIME sûr sur Firebase Hosting).
  'dompurify/purify.es.js': 'node_modules/dompurify/dist/purify.es.mjs',
  'mammoth/mammoth.browser.min.js': 'node_modules/mammoth/mammoth.browser.min.js',
  // Modules ES servis en .js (comme DOMPurify).
  'pdfjs/pdf.min.js': 'node_modules/pdfjs-dist/build/pdf.min.mjs',
  'pdfjs/pdf.worker.min.js': 'node_modules/pdfjs-dist/build/pdf.worker.min.mjs',
  // Décodeurs des images des PDF scannés (JBIG2, JPEG 2000), chargés par le worker à la demande (wasmUrl) ; sans eux,
  // la page source d'un scan ne se dessine pas (13 déc. 2026). Repli en JavaScript si WebAssembly est refusé.
  ...Object.fromEntries(['jbig2.wasm', 'openjpeg.wasm', 'jbig2_nowasm_fallback.js', 'openjpeg_nowasm_fallback.js',
    'LICENSE_JBIG2', 'LICENSE_OPENJPEG', 'LICENSE_PDFJS_JBIG2', 'LICENSE_PDFJS_OPENJPEG']
    .map((f) => [`pdfjs/wasm/${f}`, `node_modules/pdfjs-dist/wasm/${f}`])),
  'dico-fr/mots.txt': fichierDicoFr,
  'dico-fr/licence.txt': 'node_modules/dictionary-fr/license',
};
export const cheminVendor = (racine, nom) => {
  const v = VENDOR[nom];
  if (!v) return null;
  return typeof v === 'function' ? v(racine) : join(racine, v);
};
