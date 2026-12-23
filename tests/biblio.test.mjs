// Biblio : fonctions pures (src/js/biblio-outils.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { typeDuFichier } from '../src/js/biblio-outils.js';
import {
  analyserLiens, liensEnTexte, cibleLien, verifierRessource, memeContenu, domaine, LIMITES_BIBLIO,
  usageDe, lienValide, promptIa, urlFichierPublic, typeDuLien, libelleBoutonPartager, idYoutube, TYPES_BIBLIO, TYPES_BIBLIO_CHOIX, NOMS_BIBLIO,
} from '../src/js/biblio-outils.js';

const RESUME = 'x'.repeat(LIMITES_BIBLIO.resumeMin);
const valide = { url: 'https://archive.org/details/x', titre: 'Titre', type: 'livre', langue: 'fr', auteurs: '', annee: '', resume: RESUME, utilite: '' };

test('analyserLiens : versets, racines (mot arabe ou r:), lexique (l:, lexique: ou texte latin), doublons retirés', () => {
  assert.deepEqual(analyserLiens('2:153 · صبر · 103:3, r:رحم ; lexique:sabr\nl:نور · 2:153'),
    ['2:153', 'r:صبر', '103:3', 'r:رحم', 'l:sabr', 'l:نور']);
  assert.deepEqual(analyserLiens('صَبَرَ'), ['r:صبر'], 'voyelles retirées');
  assert.deepEqual(analyserLiens(' 002 : 07 '), ['2:7']);
  assert.deepEqual(analyserLiens(''), []);
  assert.equal(analyserLiens(Array.from({ length: 30 }, (_, i) => `1:${i + 1}`).join(',')).length, LIMITES_BIBLIO.liens);
});

test('liensEnTexte relit ce qu\'analyserLiens a produit', () => {
  const l = ['2:153', 'r:صبر', 'l:sabr'];
  assert.equal(liensEnTexte(l), '2:153 · صبر · lexique:sabr');
  assert.deepEqual(analyserLiens(liensEnTexte(l)), l);
});

test('cibleLien : adresse de recherche ou du lexique', () => {
  assert.equal(cibleLien('2:153').href, '#/q/2%3A153');
  assert.equal(cibleLien('r:صبر').href, `#/q/${encodeURIComponent('r:صبر')}`);
  assert.equal(cibleLien('r:صبر').libelle, 'racine');
  assert.equal(cibleLien('l:sabr').href, '#/lexique/sabr');
});

test('verifierRessource : privé, tout est facultatif sauf titre, type et langue ; fiche créée : fichier ou lien', () => {
  assert.equal(verifierRessource({ ...valide, url: '', resume: '' }, { prive: true }), '');
  assert.match(verifierRessource({ ...valide, url: 'http://x' }, { prive: true }), /https/);
  const creee = { ...valide, origine: 'creee', url: '', resume: '' };
  assert.match(verifierRessource(creee), /fichier/);
  assert.equal(verifierRessource({ ...creee, fichier: {} }), '');
  assert.match(verifierRessource({ ...valide, resume: '' }), /200/);
});

test('verifierRessource : https, type, langue, résumé de 200 caractères au moins', () => {
  assert.equal(verifierRessource(valide), '');
  assert.match(verifierRessource({ ...valide, url: 'http://x.org' }), /https/);
  assert.match(verifierRessource({ ...valide, url: 'https://a b' }), /https/);
  assert.match(verifierRessource({ ...valide, type: 'film' }), /type/);
  assert.match(verifierRessource({ ...valide, langue: '' }), /langue/);
  assert.match(verifierRessource({ ...valide, resume: 'court' }), /5 \/ 200/);
  assert.equal(verifierRessource({ ...valide, resume: 'x'.repeat(199) }), 'Résumé trop court : 199 / 200 caractères au moins.');
  assert.match(verifierRessource({ ...valide, titre: '' }), /titre/i);
});

test('verifierRessource : une proposition vaut avec un fichier seul (sans lien) ; sans lien ni fichier, refusée', () => {
  assert.equal(verifierRessource({ ...valide, url: '', fichier: { chemin: 'x' } }), '');
  assert.match(verifierRessource({ ...valide, url: '', fichier: null }), /fichier/);
});

test('usageDe : « coran » si la fiche a un lien ou une utilité, sinon « autre »', () => {
  assert.equal(usageDe({ liens: ['2:153'], utilite: '' }), 'coran');
  assert.equal(usageDe({ liens: [], utilite: 'Utile' }), 'coran');
  assert.equal(usageDe({ liens: [], utilite: '' }), 'autre');
  assert.equal(usageDe({}), 'autre');
});

test('lienValide : https seulement, sans espace', () => {
  assert.equal(lienValide('https://alfamous.ca/x'), true);
  assert.equal(lienValide('  https://alfamous.ca/x  '), true);
  assert.equal(lienValide('http://alfamous.ca'), false);
  assert.equal(lienValide('https://'), false);
  assert.equal(lienValide('https://a b'), false);
  assert.equal(lienValide(''), false);
});

test('promptIa : contient le lien (et le titre s\'il est saisi) et les quatre réponses attendues', () => {
  const p = promptIa('https://archive.org/details/x', 'Mon livre');
  assert.match(p, /« Mon livre » à cette adresse : https:\/\/archive\.org\/details\/x/);
  assert.match(p, /Titre :/);
  assert.match(p, /Type : Article, Livre, Audio, Vidéo, Image ou Site/); // type inconnu : l'IA le propose
  assert.match(p, /En relation avec l’analyse coranique : oui ou non/);
  assert.match(promptIa('https://x.org'), /la ressource à cette adresse/);
});

test('typeDuFichier : type du navigateur, sinon celui de l\'extension (audio, vidéo, image restent lisibles)', () => {
  assert.equal(typeDuFichier('cours.m4a', ''), 'audio/mp4');
  assert.equal(typeDuFichier('sourate.MP3', 'application/octet-stream'), 'audio/mpeg');
  assert.equal(typeDuFichier('film.mp4', ''), 'video/mp4');
  assert.equal(typeDuFichier('photo.jpg', ''), 'image/jpeg');
  assert.equal(typeDuFichier('livre.epub', ''), 'application/epub+zip');
  assert.equal(typeDuFichier('a.pdf', 'application/pdf'), 'application/pdf');
  assert.equal(typeDuFichier('inconnu.xyz', ''), 'application/octet-stream');
});

test('promptIa avec un fichier joint : pas de lien, le document joint au message', () => {
  const p = promptIa('', 'Mon livre', { fichier: true });
  assert.match(p, /« Mon livre » dans le document joint à ce message/);
  assert.doesNotMatch(p, /https?:\/\//);
});

test('memeContenu et domaine', () => {
  assert.ok(memeContenu({ ...valide, liens: ['2:1'], statut: 'proposee' }, { ...valide, liens: ['2:1'], statut: 'publiee' }));
  assert.ok(!memeContenu({ ...valide, liens: ['2:1'] }, { ...valide, liens: [] }));
  assert.equal(domaine('https://www.archive.org/details/x'), 'archive.org');
  assert.equal(domaine('pas une adresse'), '');
});

test('urlFichierPublic : lien Storage du fichier, chemin encodé', () => {
  assert.equal(urlFichierPublic('essai.appspot.com', 'biblio/u1/f1/a-b.pdf'),
    'https://firebasestorage.googleapis.com/v0/b/essai.appspot.com/o/biblio%2Fu1%2Ff1%2Fa-b.pdf?alt=media');
});

test('typeDuLien : déduit du lien quand il le dit, vide sinon', () => {
  assert.equal(typeDuLien('https://www.youtube.com/watch?v=abc'), 'video');
  assert.equal(typeDuLien('https://youtu.be/abc'), 'video');
  assert.equal(typeDuLien('https://ex.org/cours.MP3?x=1'), 'audio');
  assert.equal(typeDuLien('https://ex.org/texte.pdf'), 'livre');
  assert.equal(typeDuLien('https://archive.org/details/abc'), '');
  assert.equal(typeDuLien(''), '');
});

test('libelleBoutonPartager : un seul bouton, nommé d\'après la page', () => {
  assert.equal(libelleBoutonPartager(''), '+ Nouvelle ressource');
  assert.equal(libelleBoutonPartager('livre'), '+ Nouveau livre');
  assert.equal(libelleBoutonPartager('video'), '+ Nouvelle vidéo');
  assert.equal(libelleBoutonPartager('inconnu'), '+ Nouvelle ressource');
});

test('promptIa : un type connu est donné dans le texte et n\'est plus demandé', () => {
  const p = promptIa('', 'Comment je vois le monde', { fichier: true, type: 'livre' });
  assert.match(p, /Type de la ressource, déjà choisi : Livre\./);
  assert.doesNotMatch(p, /- Type :/);
  assert.match(promptIa('https://x.org', '', { type: 'video' }), /déjà choisi : Vidéo/);
  assert.doesNotMatch(promptIa('https://x.org', '', { type: 'inconnu' }), /déjà choisi/);
});

test('idYoutube : les formes de lien YouTube, rien d\'autre', () => {
  const id = 'aqz-KE-bpKQ';
  for (const u of [`https://www.youtube.com/watch?v=${id}`, `https://youtube.com/watch?v=${id}&t=5`, `https://m.youtube.com/watch?v=${id}`, `https://youtu.be/${id}?si=x`,
    `https://www.youtube.com/embed/${id}`, `https://www.youtube.com/shorts/${id}`, `https://www.youtube.com/live/${id}`]) assert.equal(idYoutube(u), id, u);
  for (const u of ['', 'pas un lien', 'http://www.youtube.com/watch?v=aqz-KE-bpKQ', 'https://www.youtube.com/watch?v=court', 'https://exemple.org/watch?v=aqz-KE-bpKQ',
    'https://youtube.com.exemple.org/watch?v=aqz-KE-bpKQ', 'https://www.youtube.com/channel/UC1234567890']) assert.equal(idYoutube(u), '', u);
});

test('titreAuto : préfixe, date et heure', async () => {
  const { titreAuto } = await import('../src/js/biblio-outils.js');
  assert.equal(titreAuto('Audio', new Date(2026, 11, 9, 4, 5)), 'Audio_2026_12_09_04h05');
});

test('langueSysteme : première langue connue du système', async () => {
  const { langueSysteme, langueDictee } = await import('../src/js/dictee-outils.js');
  assert.equal(langueSysteme(['ar-DZ', 'fr-FR']), 'ar');
  assert.equal(langueSysteme(['de-DE', 'en-CA', 'fr']), 'en');
  assert.equal(langueSysteme(['kab-DZ', 'fr']), 'ber');
  assert.equal(langueSysteme(['de']), '');
  assert.equal(langueDictee('ber'), 'fr-FR');
});

test('sélecteur de langue commun : options, valeur choisie, option vide, code', async () => {
  const { selecteurLangue, optionsLangues, LANGUES_CHOIX } = await import('../src/js/langues-choix.js');
  const h = selecteurLangue({ nom: 'langue', valeur: 'ar', avecAutre: true });
  assert.match(h, /name="langue"/);
  assert.match(h, /<option value="ar" selected>/);
  assert.match(h, /<option value="autre">Autre langue/);
  assert.equal((h.match(/<option/g) || []).length, LANGUES_CHOIX.length + 1);
  assert.match(optionsLangues({ vide: 'Toutes langues' }), /^<option value="" selected>Toutes langues/);
  assert.match(optionsLangues({ langues: [{ code: 'kab', nom: 'Kabyle' }], avecCode: true }), /Kabyle \(kab\)/);
});

test('carrousel (Atelier de posts) : type connu, mais jamais proposé dans le formulaire ni les filtres', () => {
  assert.equal(TYPES_BIBLIO.carrousel, 'Carrousel');
  assert.equal(NOMS_BIBLIO.carrousel.un, 'un carrousel');
  assert.equal(libelleBoutonPartager('carrousel'), '+ Nouveau carrousel');
  assert.equal('carrousel' in TYPES_BIBLIO_CHOIX, false);
  assert.deepEqual(Object.keys(TYPES_BIBLIO_CHOIX), Object.keys(TYPES_BIBLIO).filter((k) => k !== 'carrousel'));
});
