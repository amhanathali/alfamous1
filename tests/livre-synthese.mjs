// Petit livre Word de synthèse (aucun manuscrit dans le dépôt) : page de titre, table des matières, deux parties,
// chapitres en Titre 2, répliques (style Dialogue), citation, ligne arabe, séparateur ***, deux notes de fin, épilogue.
// Utilisé par tests/livres-outils.test.mjs, tests/livres-remarques.test.mjs et tests/e2e/livres.e2e.mjs.
// { commentaires: true } : un commentaire Word (avec une réponse en fil) sur « le ciel », dans « Voir les signes ».
import { ecrireZip } from '../src/js/livres-docx.js';

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const x = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const p = (texte, style = '', extra = '') => `<w:p>${style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : ''}<w:r><w:t xml:space="preserve">${x(texte)}</w:t></w:r>${extra}</w:p>`;
const note = (id) => `<w:r><w:rPr><w:rStyle w:val="Appeldenotedefin"/></w:rPr><w:endnoteReference w:id="${id}"/></w:r>`;
const tdm = (texte, n, page) => `<w:p><w:pPr><w:pStyle w:val="TM${n}"/></w:pPr><w:r><w:t xml:space="preserve">${x(texte)}</w:t></w:r><w:r><w:tab/></w:r><w:r><w:t>${page}</w:t></w:r></w:p>`;

export const TITRES_SYNTHESE = ['Introduction', 'Le premier pas', 'Le second pas', 'Voir les signes', 'Épilogue'];

export function livreSynthese({ commentaires = false } = {}) {
  const corps = [
    p('Un livre d\'essai', 'Titre'), p('Copyright © 2026 Essai'), p(''),
    p('Table des matières', 'Titre1'),
    tdm('Introduction', 1, 1), tdm('Partie 1 : Chercher', 1, 2), tdm('Le premier pas', 2, 2), tdm('Le second pas', 2, 4),
    tdm('Partie 2 : Voir', 1, 6), tdm('Voir les signes', 2, 6), tdm('Épilogue', 1, 9),
    p('Introduction', 'Titre1'),
    `<w:p><w:r><w:t xml:space="preserve">Ce livre commence ici</w:t></w:r>${note(1)}<w:r><w:t>.</w:t></w:r></w:p>`,
    p('Partie 1 : Chercher', 'Titre1'),
    p('Le premier pas', 'Titre2'),
    p('— Pourquoi chercher ?', 'Dialogue'), p('— Parce que la question est là.', 'Dialogue'),
    p('Une citation importante.', 'Citation'),
    p('قُلْ هُوَ اللَّهُ أَحَدٌ'),
    p('***'),
    p('Le second pas', 'Titre2'),
    `<w:p><w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">Gras</w:t></w:r><w:r><w:t xml:space="preserve"> puis </w:t></w:r><w:r><w:rPr><w:i/></w:rPr><w:t>italique</w:t></w:r>${note(2)}</w:p>`,
    p('Partie 2 : Voir', 'Titre1'),
    p('Voir les signes', 'Titre2'),
    commentaires
      ? '<w:p><w:r><w:t xml:space="preserve">Regarde </w:t></w:r><w:commentRangeStart w:id="0"/><w:commentRangeStart w:id="1"/><w:r><w:t>le ciel</w:t></w:r><w:commentRangeEnd w:id="0"/><w:commentRangeEnd w:id="1"/><w:r><w:commentReference w:id="0"/></w:r><w:r><w:commentReference w:id="1"/></w:r><w:r><w:t xml:space="preserve"> et la terre.</w:t></w:r></w:p>'
      : p('Regarde le ciel et la terre.'),
    p('Épilogue', 'Titre1'),
    p('Fin du livre.'),
    '<w:sectPr><w:pgSz w:w="12240" w:h="15840"/></w:sectPr>',
  ].join('');
  const style = (id, nom, extra = '') => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${nom}"/>${extra}</w:style>`;
  const fichiers = new Map([
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/endnotes.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.endnotes+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/></Types>`],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
    ['word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/endnotes" Target="endnotes.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/></Relationships>'],
    ['word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${W}><w:body>${corps}</w:body></w:document>`],
    ['word/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${W}>${style('Normal', 'Normal')}${style('Titre', 'Title')}${style('Titre1', 'heading 1', '<w:pPr><w:outlineLvl w:val="0"/></w:pPr>')}${style('Titre2', 'heading 2', '<w:pPr><w:outlineLvl w:val="1"/></w:pPr>')}${style('TM1', 'toc 1')}${style('TM2', 'toc 2')}${style('Dialogue', 'Dialogue')}${style('Citation', 'Quote')}${style('Notedefin', 'endnote text')}<w:style w:type="character" w:styleId="Appeldenotedefin"><w:name w:val="endnote reference"/></w:style></w:styles>`],
    ['word/endnotes.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:endnotes ${W}><w:endnote w:type="separator" w:id="-1"><w:p/></w:endnote><w:endnote w:type="continuationSeparator" w:id="0"><w:p/></w:endnote><w:endnote w:id="1">${p('Première note.', 'Notedefin')}</w:endnote><w:endnote w:id="2">${p('Seconde note.', 'Notedefin')}</w:endnote></w:endnotes>`],
    ['word/settings.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings ${W}></w:settings>`],
  ]);
  if (commentaires) {
    const W14 = 'xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml"';
    fichiers.set('word/comments.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:comments ${W} ${W14}><w:comment w:id="0" w:author="Relecteur" w:date="2026-12-01T10:00:00Z" w:initials="R"><w:p w14:paraId="00000A01"><w:r><w:annotationRef/></w:r><w:r><w:t>Préciser quel ciel.</w:t></w:r></w:p></w:comment><w:comment w:id="1" w:author="Amha Nathali" w:date="2026-12-02T11:00:00Z" w:initials="AN"><w:p w14:paraId="00000A02"><w:r><w:annotationRef/></w:r><w:r><w:t>Le ciel visible.</w:t></w:r></w:p></w:comment></w:comments>`);
    fichiers.set('word/commentsExtended.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w15:commentsEx xmlns:w15="http://schemas.microsoft.com/office/word/2012/wordml"><w15:commentEx w15:paraId="00000A01" w15:done="0"/><w15:commentEx w15:paraId="00000A02" w15:paraIdParent="00000A01" w15:done="0"/></w15:commentsEx>');
    fichiers.set('word/_rels/document.xml.rels', fichiers.get('word/_rels/document.xml.rels').replace('</Relationships>', '<Relationship Id="rId9" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments" Target="comments.xml"/></Relationships>'));
    fichiers.set('[Content_Types].xml', fichiers.get('[Content_Types].xml').replace('</Types>', '<Override PartName="/word/comments.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml"/></Types>'));
  }
  const enc = new TextEncoder();
  return ecrireZip([...fichiers].map(([n, t]) => [n, enc.encode(t)]));
}
