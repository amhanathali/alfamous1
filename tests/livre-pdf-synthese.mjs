// PDF de synthèse pour les essais de l'import PDF (Biblio › Livres) : 5 pages, police Helvetica (WinAnsi, accents compris).
// Page 1 : titre du livre ; page 2 : table des matières ; puis Introduction, Partie 1 (Chapitre un, Chapitre deux), Épilogue.
// Chaque page porte un en-tête répété « Un livre d'essai » et un numéro de page en bas : ils doivent disparaître.
// Paragraphes sur plusieurs lignes, avec une césure « specta- / teur », un retrait de première ligne et un blanc.

// Texte → chaîne PDF en WinAnsi (é, è, à… en octal).
const pdfTexte = (t) => `(${[...t].map((c) => {
  const k = c.codePointAt(0);
  if (c === '(' || c === ')' || c === '\\') return `\\${c}`;
  if (k < 128) return c;
  const win = { 0x2019: 0x92, 0x2026: 0x85, 0x2014: 0x97, 0x2013: 0x96 }[k] ?? (k < 256 ? k : 63);
  return `\\${win.toString(8).padStart(3, '0')}`;
}).join('')})`;

// Une page : [[taille, x, y, texte]].
const ligne = (taille, x, y, t) => `BT /F1 ${taille} Tf ${x} ${y} Td ${pdfTexte(t)} Tj ET`;
const ENTETE = (n) => [[9, 72, 760, 'Un livre d’essai'], [9, 300, 40, String(n)]];

// Variante « scannée » (comme une couche OCR Google Books) : une seule taille partout, titres en capitales avec ponctuation
// parasite, titres courants numérotés et déformés, césures sans tiret, une note de bas de page appelée par « * ».
const L = (y, t, x = 72) => [10, x, y, t];
export const PAGES_SCAN = [
  [L(700, 'A propos de ce livre'), L(680, 'Ceci est une copie num\u00e9rique d\u2019un ouvrage conserv\u00e9 depuis des g\u00e9n\u00e9rations.')],
  [L(700, 'INTRODUCTION.', 150), L(670, 'Le mouvement de l\u2019esprit moderne commence ici avec la'), L(658, 'm\u00e9thode qui guide chaque pens\u00e9e vers le vrai et le mouve'),
    L(646, 'ment de la raison sans d\u00e9tour ni retour inutile *.'), L(80, '* Note de l\u2019\u00e9diteur sur ce passage.')],
  [L(760, '2 DISCOURS DE LA M\u00c9THODE.', 90), L(700, 'PREMI\u00c8RE PARTIE.', 150), L(670, 'Le bon sens est la chose du monde la mieux partag\u00e9e; car cha'),
    L(658, 'cun pense en \u00eatre bien pourvu, et chacun le dit ainsi.')],
  [L(760, 'DISCOURS DE LA M\u00c9THOD\u00c8. 3', 90), L(700, 'TROISI\u00c8ME. PARTIE.,', 150), L(670, 'Fin ~ du texte.')],
];

export function pdfSynthese({ scan = false, pages: donnees = null } = {}) {
  const pages = donnees || (scan ? PAGES_SCAN : [
    [[28, 72, 600, 'Un livre d’essai'], [12, 72, 560, 'Copyright 2026 Essai']],
    [[20, 72, 700, 'Table des matières'], [12, 72, 660, 'Introduction ........................ 3'], [12, 72, 640, 'Partie 1 : Chercher ............... 4'],
      [12, 90, 620, 'Chapitre un ......................... 4'], [12, 90, 600, 'Chapitre deux ...................... 4'], [12, 72, 580, 'Épilogue ............................. 5'], ...ENTETE(2)],
    [[20, 72, 700, 'Introduction'], [12, 72, 660, 'Ce livre commence ici, sur une première ligne assez longue pour'], [12, 72, 645, 'continuer sur la suivante sans retour, comme un vrai specta-'],
      [12, 72, 630, 'teur le verrait.'], [12, 90, 615, 'Un deuxième paragraphe commence par un retrait.'], [12, 72, 570, 'Un troisième après un blanc.'], ...ENTETE(3)],
    [[20, 72, 700, 'Partie 1 : Chercher'], [16, 72, 660, 'Chapitre un'], [12, 72, 630, 'Le premier chapitre parle de la question.'],
      [16, 72, 590, 'Chapitre deux'], [12, 72, 560, 'Le second chapitre répond à la question.'], ...ENTETE(4)],
    [[20, 72, 700, 'Épilogue'], [12, 72, 660, 'Fin du livre.'], ...ENTETE(5)],
  ]);
  const objets = [];
  const ajouter = (corps) => { objets.push(corps); return objets.length; };
  const catalogue = ajouter(''); const racinePages = ajouter('');
  const police = ajouter('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const kids = [];
  for (const p of pages) {
    const flux = p.map(([t, x, y, s]) => ligne(t, x, y, s)).join('\n');
    const contenu = ajouter(`<< /Length ${Buffer.byteLength(flux, 'latin1')} >>\nstream\n${flux}\nendstream`);
    kids.push(ajouter(`<< /Type /Page /Parent ${racinePages} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${police} 0 R >> >> /Contents ${contenu} 0 R >>`));
  }
  objets[catalogue - 1] = `<< /Type /Catalog /Pages ${racinePages} 0 R >>`;
  objets[racinePages - 1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;
  let sortie = '%PDF-1.4\n';
  const positions = [];
  objets.forEach((o, i) => { positions.push(Buffer.byteLength(sortie, 'latin1')); sortie += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = Buffer.byteLength(sortie, 'latin1');
  sortie += `xref\n0 ${objets.length + 1}\n0000000000 65535 f \n${positions.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}`;
  sortie += `trailer\n<< /Size ${objets.length + 1} /Root ${catalogue} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(sortie, 'latin1');
}
