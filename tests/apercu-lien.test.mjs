// Aperçu d'un lien web : fonctions pures du serveur (functions/apercu-lien-outils.js). npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adresseInterdite, validerUrl, limiter, apercuDeHtml, decoder, langueDe, typeDeOg, LIMITE_LECTURES, resumeDescription, hoteYoutube, idVideo, apercuDeApiYoutube } from '../functions/apercu-lien-outils.js';

test('adresses interdites : privées, locales, de liaison, réservées, IPv6 locales et IPv4 enveloppées', () => {
  for (const ip of ['127.0.0.1', '10.0.0.5', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0',
    '224.0.0.1', '::1', '::', 'fe80::1', 'fd00::1', 'fc00::1', '::ffff:127.0.0.1', '::ffff:10.1.2.3', '::ffff:7f00:1', 'ff02::1', 'pas une adresse']) {
    assert.equal(adresseInterdite(ip), true, ip);
  }
  for (const ip of ['93.184.216.34', '8.8.8.8', '172.32.0.1', '2606:2800:220:1:248:1893:25c8:1946', '::ffff:8.8.8.8']) {
    assert.equal(adresseInterdite(ip), false, ip);
  }
});

test('validerUrl : https, port 443, sans identifiants', () => {
  assert.equal(validerUrl(' https://exemple.org/page?a=1 ').hostname, 'exemple.org');
  for (const mauvais of ['', 'http://exemple.org', 'ftp://x.org', 'https://u:p@exemple.org', 'https://exemple.org:8443/', 'pas une adresse', `https://x.org/${'a'.repeat(1000)}`]) {
    assert.throws(() => validerUrl(mauvais), (e) => e.code === 'invalid-argument', mauvais);
  }
  assert.equal(validerUrl('https://exemple.org:443/').port, '');
});

test('limiter : 20 lectures par heure, puis la fenêtre repart', () => {
  let etat = null;
  const t0 = 1_000_000;
  for (let i = 0; i < LIMITE_LECTURES.max; i++) { const r = limiter(etat, t0 + i); assert.equal(r.ok, true); etat = r.etat; }
  assert.equal(limiter(etat, t0 + 100).ok, false);
  assert.equal(limiter(etat, t0 + LIMITE_LECTURES.fenetreMs).ok, true);
  assert.deepEqual(limiter(etat, t0 + LIMITE_LECTURES.fenetreMs).etat, { debut: t0 + LIMITE_LECTURES.fenetreMs, n: 1 });
});

test('apercuDeHtml : Open Graph d\'abord, puis les balises ordinaires ; entités décodées', () => {
  const html = `<!doctype html><html lang="fr-CA"><head><title>Titre de la balise</title>
    <meta property="og:title" content="Comment je vois le monde &amp; la science">
    <meta name="description" content="Un essai sur l&#8217;univers.">
    <meta name="author" content="Albert Einstein"><meta property="article:published_time" content="1934-05-01T10:00:00Z">
    <meta property="og:type" content="article"></head><body>texte</body></html>`;
  assert.deepEqual(apercuDeHtml(html), { titre: 'Comment je vois le monde & la science', resume: 'Un essai sur l’univers.', auteurs: 'Albert Einstein', annee: '1934', langue: 'fr', type: 'article' });
});

test('apercuDeHtml : titre de la balise, pas de meta, auteur en adresse écarté, contenu entre apostrophes', () => {
  const p = apercuDeHtml('<html><head><TITLE>\n  Une page  </TITLE><meta name=\'author\' content=\'https://facebook.com/x\'><meta content="vidéo" property="og:type"></head></html>');
  assert.equal(p.titre, 'Une page');
  assert.equal(p.auteurs, '');
  assert.equal(p.type, '');
  assert.deepEqual(apercuDeHtml('<p>rien</p>'), { titre: '', resume: '', auteurs: '', annee: '', langue: '', type: '' });
});

test('langue et type déduits', () => {
  assert.equal(langueDe('ar-SA'), 'ar'); assert.equal(langueDe('kab'), 'ber'); assert.equal(langueDe('de'), ''); assert.equal(langueDe(), '');
  assert.equal(typeDeOg('video.other'), 'video'); assert.equal(typeDeOg('music.song'), 'audio'); assert.equal(typeDeOg('book'), 'livre');
  assert.equal(typeDeOg('website'), 'site'); assert.equal(typeDeOg('profile'), '');
  assert.equal(decoder('&laquo;&nbsp;a&nbsp;&raquo; &#x41;&#66; &inconnue;'), '« a » AB &inconnue;');
});

test('YouTube : titre, description entière, chaîne et année viennent des données de la vidéo (pas de la balise tronquée)', () => {
  const remplissage = '<script>' + 'x'.repeat(900000) + '</script>'; // les balises sont loin dans la page (essai du 18 déc. 2026)
  const html = `<html lang="fr-FR"><head>${remplissage}<title>Big Buck - YouTube</title><meta name="description" content="UHD High Frame rate vers..."></head>
    <script>var ytInitialPlayerResponse = {"videoDetails":{"videoId":"aqz-KE-bpKQ","title":"Big Buck Bunny 4K","shortDescription":"Première ligne \\"citée\\".\\nSuite.\\n\\nhttps://exemple.org/lien\\n\\nDeuxième paragraphe.","author":"Blender"},"microformat":{"playerMicroformatRenderer":{"publishDate":"2014-02-10T00:00:00-08:00"}}};</script></html>`;
  const p = apercuDeHtml(html, 'www.youtube.com');
  assert.deepEqual(p, { titre: 'Big Buck Bunny 4K', resume: 'Première ligne "citée".\nSuite.\n\nDeuxième paragraphe.', auteurs: 'Blender', annee: '2014', langue: '', type: 'video' });
  assert.equal(apercuDeHtml(html, 'exemple.org').titre, 'Big Buck - YouTube'); // ailleurs : comme avant
  assert.equal(hoteYoutube('youtu.be'), true); assert.equal(hoteYoutube('m.youtube.com'), true); assert.equal(hoteYoutube('youtube.com.exemple.org'), false);
});

test('résumé d\'une description : premiers paragraphes, lignes de simples liens ou mots-dièse retirées', () => {
  assert.equal(resumeDescription('A\n#tag\nhttps://x.org\n\n\n\nB'), 'A\n\nB');
  assert.equal(resumeDescription(''), '');
  assert.ok(resumeDescription(('mot '.repeat(100) + '\n\n').repeat(10)).length < 1700);
});

test('YouTube sans données de vidéo : pas de résumé sans rapport', () => {
  const html = '<html><head><title>YouTube</title><meta name="description" content="Profitez des vidéos et de la musique que vous aimez."></head></html>';
  assert.equal(apercuDeHtml(html, 'www.youtube.com').resume, '');
  assert.equal(apercuDeHtml(html, 'exemple.org').resume, 'Profitez des vidéos et de la musique que vous aimez.');
});

test('API YouTube : identifiant de vidéo et réponse de videos.list', () => {
  for (const u of ['https://www.youtube.com/watch?v=aqz-KE-bpKQ', 'https://youtu.be/aqz-KE-bpKQ?si=x', 'https://www.youtube.com/shorts/aqz-KE-bpKQ']) assert.equal(idVideo(u), 'aqz-KE-bpKQ');
  for (const u of ['https://exemple.org/watch?v=aqz-KE-bpKQ', 'https://www.youtube.com/watch?v=court', 'pas un lien']) assert.equal(idVideo(u), '');
  const rep = { items: [{ snippet: { title: 'Big Buck', description: 'Un lapin.\n\nhttps://x.org\n\nSuite.', channelTitle: 'Blender', publishedAt: '2014-02-10T00:00:00Z', defaultAudioLanguage: 'en' } }] };
  assert.deepEqual(apercuDeApiYoutube(rep), { titre: 'Big Buck', resume: 'Un lapin.\n\nSuite.', auteurs: 'Blender', annee: '2014', langue: langueDe('en'), type: 'video' });
  assert.equal(apercuDeApiYoutube({ items: [] }), null);
});
