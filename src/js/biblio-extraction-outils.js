// Extraction du titre, de l'auteur, de l'année et du résumé d'un fichier déposé (18 déc. 2026) : fonctions pures
// (testées par npm test, tests/biblio-extraction.test.mjs). Le lien avec pdf.js et le Word est dans biblio-extraction.js.
// Principe : proposer seulement ce que le fichier dit vraiment ; un champ douteux reste vide (la personne le remplit).

const ENTITES_XML = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'' };
const decoderXml = (t) => String(t || '').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] === '#') { const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''; }
  return ENTITES_XML[e.toLowerCase()] ?? m;
});

// Valeurs que les logiciels écrivent faute de mieux : à ne pas proposer.
const TITRE_VIDE = /^(untitled|sans titre|document\d*|microsoft word|nouveau document|titre|title|slide \d+|page \d+)$/i;
const AUTEUR_VIDE = /^(admin|administrator|administrateur|user|utilisateur|unknown|inconnu|owner|microsoft|word|pc|default|\.+|-+)$/i;

export function titreValide(t) {
  let x = String(t || '').replace(/\s+/g, ' ').trim();
  x = x.replace(/^microsoft word\s*-\s*/i, '').replace(/\.(docx?|pdf|odt|rtf|txt|indd|tex)$/i, '').trim();
  if (x.length < 3 || x.length > 200 || TITRE_VIDE.test(x)) return '';
  return x;
}
export function auteurValide(a) {
  const x = String(a || '').replace(/\s+/g, ' ').trim();
  return x.length < 3 || x.length > 200 || AUTEUR_VIDE.test(x) || /\.(docx?|pdf)$/i.test(x) ? '' : x;
}
// « D:20240115103000+01'00' », « 2024-01-15T… », « 2024 » → '2024' ; sinon ''.
export function anneeDe(date) {
  const m = String(date || '').match(/(?:^|\D)(1[5-9]\d\d|20\d\d)(?=\D|$)/) || String(date || '').match(/^D:(1[5-9]\d\d|20\d\d)/);
  return m ? m[1] : '';
}

// docProps/core.xml d'un fichier Word → { titre, auteurs, annee }.
export function champsDuCore(xml) {
  const lire = (nom) => { const m = String(xml || '').match(new RegExp(`<${nom}[^>]*>([\\s\\S]*?)</${nom}>`, 'i')); return m ? decoderXml(m[1]) : ''; };
  return { titre: titreValide(lire('dc:title')), auteurs: auteurValide(lire('dc:creator')), annee: anneeDe(lire('dcterms:created')) };
}

// Morceaux de texte d'une page PDF [{ str, x, y, taille }] → lignes [{ texte, taille, y }] de haut en bas.
export function lignesDePage(items, tolerance = 2.5) {
  const lignes = [];
  for (const it of [...items].filter((i) => i.str?.trim()).sort((a, b) => b.y - a.y || a.x - b.x)) {
    const l = lignes.find((x) => Math.abs(x.y - it.y) <= tolerance);
    if (l) { l.morceaux.push(it); l.taille = Math.max(l.taille, it.taille || 0); } else lignes.push({ y: it.y, taille: it.taille || 0, morceaux: [it] });
  }
  return lignes.sort((a, b) => b.y - a.y).map((l) => ({
    y: l.y, taille: l.taille,
    texte: l.morceaux.sort((a, b) => a.x - b.x).map((m) => m.str).join(' ').replace(/\s+/g, ' ').trim(),
  })).filter((l) => l.texte);
}

// Titre = la ou les plus grandes lignes de la première page, consécutives (un titre sur deux lignes).
export function titreDepuisLignes(lignes) {
  const hautes = lignes.filter((l) => l.texte.length >= 3 && !/^\d+$/.test(l.texte));
  const max = Math.max(0, ...hautes.map((l) => l.taille));
  if (!max) return '';
  const i = hautes.findIndex((l) => l.taille >= max * 0.95);
  const suite = [hautes[i]];
  while (hautes[i + suite.length] && hautes[i + suite.length].taille >= max * 0.9 && suite.length < 3) suite.push(hautes[i + suite.length]);
  return titreValide(suite.map((l) => l.texte).join(' '));
}

const ENTETE_RESUME = /^(r[ée]sum[ée]|abstract|summary|ملخص|الملخص)\s*[:.\-—–]?\s*(.*)$/i;
const FIN_RESUME = /^(mots?[- ]cl[ée]s?|keywords?|key words|introduction|sommaire|table des mati[èe]res|contents|1[.\s]|i[.\s]|chapitre|الكلمات)/i;
// Résumé annoncé par un intitulé (« Résumé », « Abstract »…) : le paragraphe qui suit. '' s'il n'y en a pas (ou trop court).
export function resumeDepuisLignes(lignes) {
  for (let i = 0; i < lignes.length; i++) {
    const m = lignes[i].texte.match(ENTETE_RESUME);
    if (!m || m[1].length > 12 || lignes[i].texte.length > 400) continue;
    const morceaux = m[2] ? [m[2]] : [];
    for (let j = i + 1; j < lignes.length && morceaux.join(' ').length < 1500; j++) {
      const t = lignes[j].texte;
      if (FIN_RESUME.test(t) || (t === t.toUpperCase() && t.length < 60 && /[A-ZÉÈÀ]/.test(t))) break;
      morceaux.push(t);
    }
    const texte = morceaux.join(' ').replace(/(\w)- (\w)/g, '$1$2').replace(/\s+/g, ' ').trim().slice(0, 1500);
    if (texte.length >= 80) return texte;
  }
  return '';
}
