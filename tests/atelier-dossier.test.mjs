// Atelier d'interprétation, lot 2 : mots de liaison, assemblage du dossier, garde-fous de l'écran.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { estLiaison, separerLiaison, LETTRES_ISOLEES } from '../src/js/mots-liaison.js';
import { assembler, LIMITES_DOSSIER, limitesPour, tailleDossier, phraseTaille, TAILLE_LONGUE } from '../src/js/atelier-dossier-outils.js';

const racines = JSON.parse(readFileSync(new URL('../donnees/racines.json', import.meta.url), 'utf8'));

test('mots de liaison : racines de 1 ou 2 lettres, ربب reste significative (la chedda compte pour une lettre)', () => {
  for (const r of ['من', 'ما', 'في', 'لا', 'هو', 'عن']) assert.ok(estLiaison(r), r);
  assert.ok(!estLiaison('ربب'), 'ربب a 3 lettres');
  assert.ok(!estLiaison('عبد') && !estLiaison('علم') && !estLiaison('الله'));
  assert.ok(estLiaison('رب'), 'la clé à deux lettres est la particule « ربما », pas la racine ربب');
});

test('mots de liaison : exceptions courtes qui portent un sens, lettres isolées, longs mots de liaison', () => {
  for (const r of ['دم', 'كل', 'ذو', 'أي', 'كم', 'بل', 'هل']) assert.ok(!estLiaison(r), r);
  for (const r of LETTRES_ISOLEES) assert.ok(!estLiaison(r), r);
  for (const r of ['إلى', 'إلا', 'على', 'إذا', 'الذي', 'الذين', 'أيها', 'كذلك']) assert.ok(estLiaison(r), r);
  assert.ok(!estLiaison('') && !estLiaison(undefined));
});

test('mots de liaison : sur les vraies données, seules des racines connues, ربب et les mots à 3 lettres de sens jamais classés', () => {
  const liaison = Object.keys(racines).filter(estLiaison);
  assert.ok(liaison.length > 30 && liaison.length < 80, `liaison : ${liaison.length}`);
  // Aucune racine de sens très courante n'est classée par erreur.
  for (const r of ['قول', 'كون', 'علو', 'ربب', 'أمن', 'علم', 'قوم', 'كفر', 'رسل', 'يوم', 'عبد', 'رحم', 'الله', 'موسى', 'فرعون']) assert.ok(!estLiaison(r), r);
  assert.ok(racines['ربب'] && racines['ربب'].length > 900);
});

test('separerLiaison garde l\'ordre et ne perd rien', () => {
  const l = [{ racine: 'من' }, { racine: 'خلص' }, { racine: 'في' }, { racine: 'عبد' }];
  const { significatifs, liaison } = separerLiaison(l);
  assert.deepEqual(significatifs.map((x) => x.racine), ['خلص', 'عبد']);
  assert.deepEqual(liaison.map((x) => x.racine), ['من', 'في']);
});

const ami = (racine, n) => ({ racine, n, moyenne: 2.5, min: 1, lien: n / 2.5, versets: n });
const donnees = (format, plus = {}) => ({
  titre: 'Mon étude', texte: 'Le texte.', format, date: '24/12/2026', reperes: { mots: ['عَبَدَ'], motsCles: ['#sabr'] }, incomplets: [],
  versets: [{ ref: '2:255', ar: 'اللَّهُ لَا إِلَٰهَ', tr: 'Allahu la ilaha', interpretations: { defs: [1, 2, 3, 4, 5].map((i) => ({ auteurNom: `Membre ${i}`, date: '1 déc.', texte: `Texte ${i}` })) } }],
  racines: [{
    racine: 'عبد', total: 275, nbVersets: 229, refs: ['1:5', '2:21'], formes: [{ forme: 'نعبد', tr: 'naʿbudu', n: 3, premier: '1:5' }],
    exemples: Array.from({ length: 8 }, (_, i) => ({ ref: `2:${i + 1}`, ar: `ar${i}`, tr: `tr${i}` })),
    amis: { liste: [ami('من', 90), ami('ربب', 40), ami('خلص', 20), ...Array.from({ length: 30 }, (_, i) => ami(`رك${i}`, 5))] },
    contigus: { liste: [ami('الله', 30), ami('في', 20)] },
    lexique: { defs: [{ auteurNom: 'Amha', date: '2 déc.', texte: 'servir' }] },
  }],
  articles: [{ titre: 'Un article', resume: 'Résumé', adresse: 'adresse mon-article' }],
  commentaires: [{ auteurNom: 'Sam', date: '3 déc.', articleTitre: 'Un article', texte: 'Bien' }],
  mesCommentaires: '', ...plus,
});

test('dossier court : versets copiés, amis significatifs, mots de liaison à part, limites annoncées', () => {
  const t = assembler(donnees('court'));
  assert.match(t, /Format : Court/);
  assert.match(t, /### 2:255\nاللَّهُ لَا إِلَٰهَ\nAllahu la ilaha/);
  assert.match(t, /Racine عبد — 275 occurrences dans 229 versets/);
  const sig = t.indexOf('Amis — significatifs'); const lia = t.indexOf('Amis — mots de liaison');
  assert.ok(sig > 0 && lia > sig);
  assert.ok(!t.slice(sig, lia).includes('- من —'), 'من ne figure pas parmi les significatifs');
  assert.ok(t.slice(lia).includes('- من —'), 'mais il reste consultable');
  assert.match(t, /Amis contigus.*significatifs/);
  assert.match(t, /… \d+ racines? de plus : choisis le format « Complet »/);
  assert.match(t, /… 3 versets de plus/); // 8 exemples, 5 gardés
  assert.match(t, /… 2 interprétations de plus/); // 5 interprétations, 3 gardées
  assert.ok(!t.includes('Tanzil'));
  assert.match(t, /Amha, 2 déc\. : servir/);
});

test('dossier complet : tout est gardé, plus court ne dépasse pas complet', () => {
  const c = assembler(donnees('complet')); const k = assembler(donnees('court'));
  assert.ok(c.length > k.length);
  assert.ok(!/choisis le format « Complet »/.test(c));
  assert.ok(c.includes('ar7'));
  assert.ok(LIMITES_DOSSIER.complet.amis >= LIMITES_DOSSIER.court.amis);
});

test('dossier : articles et commentaires seulement si demandés ; mes commentaires entrent tels quels, après le texte', () => {
  const sans = assembler(donnees('court', { articles: null, commentaires: null }));
  assert.ok(!/Articles liés|Commentaires visibles|Mes commentaires/.test(sans));
  const avec = assembler(donnees('court', { mesCommentaires: '  Compare avec 3.7.  ' }));
  assert.match(avec, /## Mes commentaires \(note de l'auteur pour toi\)\nCompare avec 3\.7\./);
  assert.ok(avec.indexOf('## Texte à étudier') < avec.indexOf('## Mes commentaires'));
});

test('dossier : une source ou une lecture en échec est signalée en tête ; rien à traiter est dit', () => {
  const t = assembler(donnees('court', { incomplets: ['Articles liés indisponibles : réseau'] }));
  assert.ok(t.indexOf('Dossier incomplet') < t.indexOf('## Versets'));
  assert.match(t, /Articles liés indisponibles : réseau/);
  const vide = assembler({ titre: '', texte: '', format: 'court', date: 'x', reperes: {}, versets: [], racines: [], incomplets: [] });
  assert.match(vide, /Rien à traiter/);
});

test('dossier : racine inconnue et verset introuvable sont dits, jamais inventés', () => {
  const t = assembler(donnees('court', { versets: [{ ref: '2:300', introuvable: true }], racines: [{ racine: 'ززز', total: 0, nbVersets: 0, refs: [], formes: [], exemples: [], amis: { liste: [] }, contigus: { liste: [] }, lexique: { defs: [], erreur: 'hors ligne' } }] }));
  assert.match(t, /2:300\n\(introuvable dans les données\)/);
  assert.match(t, /pas une racine du Coran/);
  assert.match(t, /lexique indisponible : hors ligne/);
});

test('taille du dossier : avertissement au-delà du seuil', () => {
  assert.equal(tailleDossier('x'.repeat(10)).long, false);
  const t = tailleDossier('x'.repeat(TAILLE_LONGUE + 1));
  assert.ok(t.long && /très long/.test(phraseTaille(t)));
});

test('écran du dossier : champs nommés, aucune case sans data-aide, module de 400 lignes au plus, lectures dans les briques', () => {
  const src = readFileSync(new URL('../src/js/atelier-dossier.js', import.meta.url), 'utf8');
  assert.ok(src.split('\n').length <= 400);
  for (const m of src.matchAll(/<(input|textarea)\b[^>]*>/g)) assert.match(m[0], /name="/, m[0]);
  assert.ok(!/\b(alert|confirm|prompt)\(/.test(src));
  assert.ok(!/collection\(db,/.test(src), 'les lectures Firestore sont dans dossier-briques.js');
  assert.ok(!/D\.traduction\b|traductions\//.test(src + readFileSync(new URL('../src/js/dossier-briques.js', import.meta.url), 'utf8')), 'jamais de traduction Tanzil dans le dossier');
});

test('beaucoup de racines : le format court résume chacune, le complet ne change pas', () => {
  assert.equal(limitesPour('court', 3).amis, LIMITES_DOSSIER.court.amis);
  assert.ok(limitesPour('court', 20).amis < LIMITES_DOSSIER.court.amis);
  assert.ok(limitesPour('court', 20).exemples < LIMITES_DOSSIER.court.exemples);
  assert.equal(limitesPour('complet', 20).amis, LIMITES_DOSSIER.complet.amis);
});

import { adresseArticle, adresseLexique, adresseVerset, SITE_PUBLIC } from '../src/js/atelier-dossier-outils.js';

test('dossier qui se suffit : adresses complètes de production pour les articles, le lexique et les versets', () => {
  assert.equal(SITE_PUBLIC, 'https://alfamous.ca');
  assert.equal(adresseArticle('mon-article'), 'https://alfamous.ca/articles/mon-article/');
  assert.equal(adresseArticle(''), '', 'sans identifiant public valide, pas d\'adresse inventée');
  assert.equal(adresseArticle('Pas Valide'), '');
  assert.equal(adresseLexique('عبد'), 'https://alfamous.ca/#/lexique/عبد');
  assert.equal(adresseVerset('2:178'), 'https://alfamous.ca/#/tafsir/2:178');
  assert.equal(adresseVerset('2.178'), 'https://alfamous.ca/#/tafsir/2:178');
  const t = assembler(donnees('court', { articles: [{ titre: 'Un article', resume: 'R', adresse: adresseArticle('mon-article') }, { titre: 'Sans page', resume: '', adresse: '' }] }));
  assert.ok(t.includes('https://alfamous.ca/articles/mon-article/') && !t.includes('adresse mon-article'));
  assert.ok(t.includes('Sans page (pas de page publique)'));
  assert.ok(t.includes('Page du verset et de ses interprétations : https://alfamous.ca/#/tafsir/2:255'));
  assert.ok(t.includes('Page de l\'entrée du lexique : https://alfamous.ca/#/lexique/عبد'));
});

test('« Et maintenant ? » et « Comment ça marche » : le texte, sans abonnement obligatoire', () => {
  const dossier = readFileSync(new URL('../src/js/atelier-dossier.js', import.meta.url), 'utf8');
  for (const m of ['Ouvre l’IA de ton choix (Claude, ChatGPT, Gemini ou une autre)', 'Colle le texte dans une nouvelle conversation', 'transformer un long collage en fichier joint : c’est normal, envoie-le', 'écris « rédige »', 'colle ici toute sa réponse, fiche comprise']) assert.ok(dossier.includes(m), m);
  assert.ok(!/abonnement|payant/i.test(dossier.slice(dossier.indexOf('function etMaintenantHtml'), dossier.indexOf('function resultatHtml'))));
  const page = readFileSync(new URL('../src/js/atelier.js', import.meta.url), 'utf8');
  assert.ok(page.includes('Tu copies le texte') && !page.includes('Tu copies le prompt') && page.includes('contient déjà les consignes'));
});
