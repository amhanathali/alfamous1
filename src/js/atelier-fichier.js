// Atelier de posts, étape 1 : lire le texte d'un fichier déposé (Word, PDF, texte, Markdown).
// Les contrôles (format, poids, texte vide, limite) sont des fonctions pures, testées sans navigateur ; la lecture réutilise
// celle des Articles (Word : versDocx) et des Livres (PDF : lirePdf), chargées seulement quand un fichier est déposé.
import { texteDeHtml } from './notes-riches-outils.js';

export const FORMATS_ATELIER = '.docx,.pdf,.txt,.md';
export const POIDS_MAX_ATELIER = 20 * 1048576;
const LISIBLES = ['docx', 'pdf', 'txt', 'md'];

export const extensionDe = (nom) => String(nom || '').toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] || '';

// Un fichier peut-il être lu ? null si oui, sinon la phrase à montrer (jamais d'échec silencieux).
export function verifierFichier(f) {
  const ext = extensionDe(f?.name);
  if (ext === 'doc') return 'Ce vieux format Word (.doc) n’est pas lu. Dans Word : Fichier › Enregistrer sous › .docx, puis dépose-le de nouveau.';
  if (!LISIBLES.includes(ext)) return 'Ce format n’est pas lu. Dépose un fichier Word (.docx), un PDF, un fichier texte (.txt) ou Markdown (.md).';
  if (!f.size) return 'Ce fichier est vide.';
  if (f.size > POIDS_MAX_ATELIER) return `Ce fichier est trop lourd (${(f.size / 1048576).toFixed(1).replace('.', ',')} Mo ; ${POIDS_MAX_ATELIER / 1048576} Mo au plus).`;
  return null;
}

// Le texte lu convient-il ? { texte } ou { erreur }. Jamais coupé : s'il dépasse la limite, rien n'est repris.
export function verifierTexte(texte, limite) {
  const t = String(texte ?? '').replace(/\r\n?/g, '\n').trim();
  if (!t) return { erreur: 'Je ne trouve aucun texte dans ce fichier. Un PDF scanné (une photo de page) ne se lit pas : il faut un fichier dont le texte se sélectionne.' };
  if (t.length > limite) {
    return { erreur: `Ce fichier contient ${t.length.toLocaleString('fr-CA')} caractères ; la limite est de ${limite.toLocaleString('fr-CA')}. Rien n’a été repris : raccourcis le fichier, ou colle seulement le passage à mettre en post.` };
  }
  return { texte: t };
}

// Titre proposé d'après le nom du fichier : « mon-article_v2.docx » → « mon article v2 ».
export function titreDuFichier(nom, max = 200) {
  return String(nom || '').replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

// Lit le fichier : { texte, titre }. surAvancer(page, total) pour un PDF. Lève une Error au message lisible.
export async function lireFichier(f, surAvancer) {
  const ext = extensionDe(f.name);
  let brut = '';
  if (ext === 'txt' || ext === 'md') brut = await f.text();
  else if (ext === 'docx') {
    const { versDocx } = await import('./articles-import.js');
    // Les images d'un Word ne servent pas ici : le texte seul est repris.
    brut = texteDeHtml((await versDocx(await f.arrayBuffer(), async () => '')).html);
  } else {
    const { lirePdf } = await import('./livres-pdf.js');
    brut = texteDeHtml((await lirePdf(f, surAvancer)).html);
  }
  return { texte: brut, titre: titreDuFichier(f.name) };
}
