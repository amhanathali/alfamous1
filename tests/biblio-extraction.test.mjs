// Extraction du titre, de l'auteur, de l'année et du résumé d'un fichier (src/js/biblio-extraction-outils.js). npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { titreValide, auteurValide, anneeDe, champsDuCore, lignesDePage, titreDepuisLignes, resumeDepuisLignes, champsId3v1, champsId3v2, tailleId3v2 } from '../src/js/biblio-extraction-outils.js';

test('titre et auteur : les valeurs « de remplissage » des logiciels ne sont pas proposées', () => {
  assert.equal(titreValide('Microsoft Word - Einstein_1934.docx'), 'Einstein_1934');
  assert.equal(titreValide('Untitled'), '');
  assert.equal(titreValide('Document1'), '');
  assert.equal(titreValide('  Comment je vois le monde '), 'Comment je vois le monde');
  assert.equal(titreValide('ab'), '');
  assert.equal(auteurValide('Administrator'), '');
  assert.equal(auteurValide('Albert Einstein'), 'Albert Einstein');
  assert.equal(auteurValide('livre.docx'), '');
});

test('année : date PDF, ISO ou année seule', () => {
  assert.equal(anneeDe("D:20240115103000+01'00'"), '2024');
  assert.equal(anneeDe('1934-05-01T10:00:00Z'), '1934');
  assert.equal(anneeDe('1934'), '1934');
  assert.equal(anneeDe(''), '');
  assert.equal(anneeDe('D:00010101'), '');
});

test('Word : docProps/core.xml', () => {
  const xml = '<cp:coreProperties><dc:title>Le Discours &amp; la méthode</dc:title><dc:creator>René Descartes</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">1637-06-08T00:00:00Z</dcterms:created></cp:coreProperties>';
  assert.deepEqual(champsDuCore(xml), { titre: 'Le Discours & la méthode', auteurs: 'René Descartes', annee: '1637' });
  assert.deepEqual(champsDuCore('<cp:coreProperties><dc:title></dc:title><dc:creator>user</dc:creator></cp:coreProperties>'), { titre: '', auteurs: '', annee: '' });
  assert.deepEqual(champsDuCore(''), { titre: '', auteurs: '', annee: '' });
});

const item = (str, x, y, taille) => ({ str, x, y, taille });
test('lignes d\'une page : morceaux regroupés par hauteur, de haut en bas', () => {
  const l = lignesDePage([item('monde', 120, 700, 24), item('Comment je vois le', 50, 701, 24), item('Albert Einstein', 50, 600, 12)]);
  assert.deepEqual(l.map((x) => x.texte), ['Comment je vois le monde', 'Albert Einstein']);
  assert.equal(l[0].taille, 24);
});

test('titre : les plus grandes lignes de la première page (jusqu\'à 3 consécutives)', () => {
  const l = [{ texte: 'Cours de physique', taille: 10, y: 800 }, { texte: 'COMMENT JE VOIS', taille: 26, y: 700 }, { texte: 'LE MONDE', taille: 26, y: 660 },
    { texte: 'Albert Einstein', taille: 14, y: 600 }, { texte: '1934', taille: 12, y: 100 }];
  assert.equal(titreDepuisLignes(l), 'COMMENT JE VOIS LE MONDE');
  assert.equal(titreDepuisLignes([]), '');
  assert.equal(titreDepuisLignes([{ texte: '12', taille: 30, y: 1 }]), '');
});

test('résumé : seulement s\'il est annoncé par un intitulé ; fin aux mots-clés ou à l\'introduction', () => {
  const corps = 'Cet article étudie la racine arabe de la lumière dans le Coran, ses emplois et ses sens, et montre comment ils se répondent entre eux.';
  const l = [{ texte: 'Titre de l’article', taille: 20 }, { texte: 'Résumé', taille: 12 }, { texte: corps.slice(0, corps.indexOf('ses emplois')).trim(), taille: 10 }, { texte: corps.slice(corps.indexOf('ses emplois')), taille: 10 },
    { texte: 'Mots-clés : lumière, racine', taille: 10 }, { texte: 'Introduction', taille: 14 }];
  assert.equal(resumeDepuisLignes(l), corps);
  assert.equal(resumeDepuisLignes([{ texte: 'Résumé : trop court', taille: 10 }]), '');
  assert.equal(resumeDepuisLignes([{ texte: 'Un livre sans résumé annoncé', taille: 10 }, { texte: corps, taille: 10 }]), '');
  assert.equal(resumeDepuisLignes([{ texte: `Abstract: ${corps}`, taille: 10 }]), corps);
  assert.equal(resumeDepuisLignes([{ texte: 'Résumé', taille: 10 }, { texte: 'exem-', taille: 10 }, { texte: `ple ${corps}`, taille: 10 }]).startsWith('exemple'), true);
});

// Étiquettes ID3 fabriquées : trame = identifiant, taille, drapeaux, code du jeu de caractères, texte.
const quatre = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const trame = (id, code, texte) => { const d = [code, ...texte]; return [...Buffer.from(id), ...quatre(d.length), 0, 0, ...d]; };
const id3 = (version, ...trames) => { const corps = trames.flat(); return new Uint8Array([...Buffer.from('ID3'), version, 0, 0, ...quatre(corps.length), ...corps, 0xff, 0xfb]); };

test('MP3 : ID3v2 (UTF-8, UTF-16 en arabe) ; les noms de remplissage sont écartés', () => {
  const o = id3(3, trame('TIT2', 3, Buffer.from('La prière')), trame('TPE1', 1, [0xff, 0xfe, ...Buffer.from('محمد', 'utf16le')]), trame('TYER', 0, Buffer.from('2024')));
  assert.equal(tailleId3v2(o), o.length - 2);
  assert.deepEqual(champsId3v2(o), { titre: 'La prière', auteurs: 'محمد', annee: '2024' });
  assert.deepEqual(champsId3v2(id3(4, trame('TIT2', 3, Buffer.from('Track 01')), trame('TPE1', 3, Buffer.from('Unknown Artist')))), { titre: '', auteurs: '', annee: '' });
  assert.deepEqual(champsId3v2(new Uint8Array([0xff, 0xfb, 0, 0, 0, 0, 0, 0, 0, 0])), {});
});

test('MP3 : ID3v1 en fin de fichier', () => {
  const o = Buffer.alloc(200);
  o.write('TAG', 72, 'latin1'); o.write('Vieux cours', 75, 'latin1'); o.write('Amha', 105, 'latin1'); o.write('1999', 165, 'latin1');
  assert.deepEqual(champsId3v1(new Uint8Array(o)), { titre: 'Vieux cours', auteurs: 'Amha', annee: '1999' });
  assert.deepEqual(champsId3v1(new Uint8Array(100)), {});
});
