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

// Étiquettes ID3 d'un MP3 (21 déc. 2026) → { titre, auteurs, annee }. Version 2 en tête du fichier (2.2, 2.3, 2.4),
// version 1 dans les 128 derniers octets. Pas d'album, de pochette ni de commentaire.
const PISTE_VIDE = /^(track|piste|audio|titre|recording|enregistrement|nouvel enregistrement|new recording|voice \d+)[\s_-]*\d*$/i;
const ARTISTE_VIDE = /^(unknown artist|artiste inconnu|various artists|artistes divers)$/i;
const synchsafe = (o, i) => ((o[i] & 0x7f) << 21) | ((o[i + 1] & 0x7f) << 14) | ((o[i + 2] & 0x7f) << 7) | (o[i + 3] & 0x7f);
const entier = (o, i, n) => { let v = 0; for (let k = 0; k < n; k++) v = v * 256 + o[i + k]; return v; };

// Taille (en octets) de l'étiquette ID3v2 annoncée par les 10 premiers octets ; 0 s'il n'y en a pas.
export const tailleId3v2 = (o) => (o.length >= 10 && o[0] === 0x49 && o[1] === 0x44 && o[2] === 0x33 && o[3] >= 2 && o[3] <= 4 ? 10 + synchsafe(o, 6) : 0);

function texteTrame(o) {
  const code = o[0]; let d = o.subarray(1);
  let jeu = ['windows-1252', 'utf-16le', 'utf-16be', 'utf-8'][code];
  if (!jeu) return '';
  if (code === 1 && d.length >= 2) { if (d[0] === 0xfe && d[1] === 0xff) jeu = 'utf-16be'; if (d[0] + d[1] === 0x1fd) d = d.subarray(2); }
  return new TextDecoder(jeu).decode(d).split('\0')[0].trim(); // plusieurs valeurs : la première
}

const champsAudio = (titre, artiste, date) => {
  const a = auteurValide(artiste); const x = titreValide(titre);
  return { titre: PISTE_VIDE.test(x) ? '' : x, auteurs: ARTISTE_VIDE.test(a) ? '' : a, annee: anneeDe(date) };
};

export function champsId3v2(octets) {
  const fin = Math.min(tailleId3v2(octets), octets.length);
  if (!fin) return {};
  const version = octets[3]; const drapeaux = octets[5];
  let o = octets.subarray(0, fin);
  if (drapeaux & 0x80 && version < 4) o = o.filter((v, i) => !(i > 10 && v === 0 && o[i - 1] === 0xff)); // désynchronisation
  const n = version === 2 ? 3 : 4; const entete = version === 2 ? 6 : 10;
  let i = 10;
  if (drapeaux & 0x40 && version > 2) i += version === 4 ? synchsafe(o, i) : entier(o, i, 4) + 4; // en-tête étendu
  const trames = {};
  while (i + entete <= o.length && o[i]) {
    const id = String.fromCharCode(...o.subarray(i, i + n));
    const taille = version === 4 ? synchsafe(o, i + n) : entier(o, i + n, n);
    if (!taille || i + entete + taille > o.length) break;
    if (id[0] === 'T') trames[id] = texteTrame(o.subarray(i + entete, i + entete + taille));
    i += entete + taille;
  }
  return champsAudio(trames.TIT2 || trames.TT2, trames.TPE1 || trames.TP1, trames.TDRC || trames.TYER || trames.TYE);
}

export function champsId3v1(octets) {
  const o = octets.subarray(Math.max(0, octets.length - 128));
  if (o.length < 128 || o[0] !== 0x54 || o[1] !== 0x41 || o[2] !== 0x47) return {};
  const lire = (a, b) => new TextDecoder('windows-1252').decode(o.subarray(a, b)).split('\0')[0].trim();
  return champsAudio(lire(3, 33), lire(33, 63), lire(93, 97));
}
