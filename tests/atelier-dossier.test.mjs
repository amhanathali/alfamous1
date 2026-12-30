// Atelier d'interprétation, lot 2 : mots de liaison, assemblage du dossier, garde-fous de l'écran.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { estLiaison, separerLiaison, LETTRES_ISOLEES } from '../src/js/mots-liaison.js';
import { assembler, assemblerAllege, ETAPES_ALLEGEMENT, signatureDossier, LIMITES_DOSSIER, MAX_VERSETS_DOSSIER, OBJECTIF_TAILLE, tailleDossier, phraseTaille } from '../src/js/atelier-dossier-outils.js';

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
const donnees = (plus = {}) => ({
  titre: 'Mon étude', texte: 'Le texte.', date: '24/12/2026', reperes: { mots: ['عَبَدَ'], motsCles: ['#sabr'] }, incomplets: [],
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

test('dossier : versets copiés, amis significatifs, mots de liaison à part, tout gardé', () => {
  const t = assembler(donnees());
  assert.ok(!/Format : /.test(t), 'plus de choix Court / Complet');
  assert.match(t, /### 2:255\nاللَّهُ لَا إِلَٰهَ\nAllahu la ilaha/);
  assert.match(t, /Racine عبد — 275 occurrences dans 229 versets/);
  const sig = t.indexOf('Amis — significatifs'); const lia = t.indexOf('Amis — mots de liaison');
  assert.ok(sig > 0 && lia > sig);
  assert.ok(!t.slice(sig, lia).includes('- من —'), 'من ne figure pas parmi les significatifs');
  assert.ok(t.slice(lia).includes('- من —'), 'mais il reste consultable');
  assert.match(t, /Amis contigus.*significatifs/);
  assert.ok(t.includes('ar7'), 'les 8 versets d\'exemple sont tous là');
  assert.ok(t.includes('Texte 5'), 'les 5 interprétations sont toutes là');
  assert.ok(t.includes('رك29'), 'les 30 amis sont tous là');
  assert.ok(!t.includes('Tanzil'));
  assert.match(t, /Amha, 2 déc\. : servir/);
});

test('dossier : articles et commentaires seulement si demandés ; mes commentaires entrent tels quels, tout en haut', () => {
  const sans = assembler(donnees({ articles: null, commentaires: null }));
  assert.ok(!/Articles liés|Commentaires visibles|Mes commentaires/.test(sans));
  const avec = assembler(donnees({ mesCommentaires: '  Compare avec 3.7.  ' }));
  assert.match(avec, /## Mes commentaires \(note de l'auteur pour toi\)\nCompare avec 3\.7\./);
  assert.ok(avec.indexOf('## Mes commentaires') < avec.indexOf('## Texte à étudier'), 'avant le texte et les données');
  assert.ok(avec.indexOf('## Mes commentaires') < avec.indexOf('## Versets'));
});

test('dossier : une source ou une lecture en échec est signalée en tête ; rien à traiter est dit', () => {
  const t = assembler(donnees({ incomplets: ['Articles liés indisponibles : réseau'] }));
  assert.ok(t.indexOf('Dossier incomplet') < t.indexOf('## Versets'));
  assert.match(t, /Articles liés indisponibles : réseau/);
  const vide = assembler({ titre: '', texte: '', date: 'x', reperes: {}, versets: [], racines: [], incomplets: [] });
  assert.match(vide, /Rien à traiter/);
});

test('dossier : racine inconnue et verset introuvable sont dits, jamais inventés', () => {
  const t = assembler(donnees({ versets: [{ ref: '2:300', introuvable: true }], racines: [{ racine: 'ززز', total: 0, nbVersets: 0, refs: [], formes: [], exemples: [], amis: { liste: [] }, contigus: { liste: [] }, lexique: { defs: [], erreur: 'hors ligne' } }] }));
  assert.match(t, /2:300\n\(introuvable dans les données\)/);
  assert.match(t, /pas une racine du Coran/);
  assert.match(t, /lexique indisponible : hors ligne/);
});

test('taille du dossier : avertissement au-delà du seuil', () => {
  assert.equal(tailleDossier('x'.repeat(10)).long, false);
  const t = tailleDossier('x'.repeat(OBJECTIF_TAILLE + 1));
  assert.ok(t.long && /Dossier long : 40\s000 caractères/.test(phraseTaille({ ...t, n: 40000 })) && /envoie-le alors en fichier/.test(phraseTaille(t)));
});

test('écran du dossier : champs nommés, aucune case sans data-aide, module de 400 lignes au plus, lectures dans les briques', () => {
  const src = readFileSync(new URL('../src/js/atelier-dossier.js', import.meta.url), 'utf8');
  assert.ok(src.split('\n').length <= 400);
  for (const m of src.matchAll(/<(input|textarea)\b[^>]*>/g)) assert.match(m[0], /name="/, m[0]);
  assert.ok(!/\b(alert|confirm|prompt)\(/.test(src));
  assert.ok(!/collection\(db,/.test(src), 'les lectures Firestore sont dans dossier-briques.js');
  assert.ok(!/D\.traduction\b|traductions\//.test(src + readFileSync(new URL('../src/js/dossier-briques.js', import.meta.url), 'utf8')), 'jamais de traduction Tanzil dans le dossier');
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
  const t = assembler(donnees({ articles: [{ titre: 'Un article', resume: 'R', adresse: adresseArticle('mon-article') }, { titre: 'Sans page', resume: '', adresse: '' }] }));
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

// ---------- 27 déc. 2026 : le dossier est toujours complet, « Mes commentaires » en tête, allègement dans l'ordre ----------
const grosDossier = (plus = {}) => donnees({
  articles: Array.from({ length: 20 }, (_, i) => ({ titre: `Article ${i}`, resume: 'Un résumé assez long pour peser dans le dossier. '.repeat(8), adresse: `https://alfamous.ca/articles/a-${i}/` })),
  commentaires: Array.from({ length: 30 }, (_, i) => ({ auteurNom: 'Sam', date: '3 déc.', articleTitre: 'Un article', texte: `Commentaire ${i} `.repeat(20) })),
  mesCommentaires: 'MA NOTE : cherche le sens de la patience.', ...plus,
});

test('projet de 83 versets : tous sont dans le dossier (plus de coupe à 40)', () => {
  const versets = Array.from({ length: 83 }, (_, i) => ({ ref: `36:${i + 1}`, ar: `ar${i}`, tr: `tr${i}` }));
  const t = assembler(donnees({ versets, racines: [] }));
  for (let i = 1; i <= 83; i++) assert.ok(t.includes(`### 36:${i}\n`), `36:${i}`);
  assert.ok(MAX_VERSETS_DOSSIER >= 286, 'plus que la plus longue sourate');
  const src = readFileSync(new URL('../src/js/atelier-dossier.js', import.meta.url), 'utf8');
  assert.ok(!/\? 40 :|'court'|FORMATS|data-format/.test(src), 'ni coupe à 40, ni choix de format');
});

test('allègement : seulement au-delà de la cible, dans l\'ordre, en le disant dans le dossier', () => {
  const plein = assembler(grosDossier());
  const sans = assemblerAllege(grosDossier(), plein.length + 10);
  assert.deepEqual(sans.retires, []); assert.equal(sans.texte, plein); assert.ok(!sans.texte.includes('## Dossier allégé'));
  const un = assemblerAllege(grosDossier(), plein.length - 100);
  assert.equal(un.retires.length, 1); assert.match(un.retires[0], /résumés des articles/);
  assert.match(un.texte, /## Dossier allégé\nPour tenir en environ 40\s000 caractères, Alfamous a retiré, dans cet ordre : les résumés des articles/);
  assert.match(un.texte, /Jamais retirés : les consignes, « Mes commentaires » et les versets gardés/);
  assert.ok(un.texte.includes('Article 19') && un.texte.includes('https://alfamous.ca/articles/a-19/'), 'titre et adresse restent');
  const deux = assemblerAllege(grosDossier(), assemblerAllege(grosDossier(), plein.length - 100).texte.length - 100);
  assert.match(deux.retires[1], /commentaires des articles/); assert.ok(!deux.texte.includes('Commentaire 0'));
});

test('allègement : l\'ordre est thèmes (facultatif), résumés, commentaires des articles, amis faibles, interprétations anciennes', () => {
  const ordre = ETAPES_ALLEGEMENT.map((e) => e.quoi).filter((q, i, l) => l.indexOf(q) === i);
  assert.match(ordre[0], /Thèmes des passages/); assert.match(ordre[1], /textes des articles/); assert.match(ordre[2], /résumés/); assert.match(ordre[3], /commentaires des articles/); assert.match(ordre[4], /amis/); assert.match(ordre[5], /interprétations/);
  const r = assemblerAllege(grosDossier(), 1000); // impossible : tout est retiré, rien d'autre
  assert.deepEqual(r.retires, ordre.slice(2)); // ce dossier n'a pas de bloc de thèmes : rien à en retirer, et le dossier ne dit rien de faux
  assert.ok(r.long, 'il reste long : l\'appelant prévient');
  assert.ok(r.texte.includes('Texte 1') && !r.texte.includes('Texte 2'), 'la plus récente (la première) reste, les anciennes partent');
  assert.ok(r.texte.includes('- من —') || r.texte.includes('ربب'), 'les amis les plus forts restent');
  assert.ok(!r.texte.includes('رك29'), 'les amis les plus faibles partent');
});

test('allègement : « Mes commentaires » et les versets gardés ne sont jamais retirés ni coupés', () => {
  const longue = 'Ma longue note. '.repeat(300);
  const versets = Array.from({ length: 83 }, (_, i) => ({ ref: `36:${i + 1}`, ar: `ar${i}`, tr: `tr${i}` }));
  const r = assemblerAllege(grosDossier({ versets, mesCommentaires: longue }), 500);
  assert.ok(r.texte.includes(longue.trim()), 'la note entière');
  for (let i = 1; i <= 83; i++) assert.ok(r.texte.includes(`### 36:${i}\n`), `36:${i}`);
  assert.ok(r.texte.indexOf('## Mes commentaires') < r.texte.indexOf('## Versets'));
});

test('commentaire changé juste avant de copier : il entre dans le dossier, et l\'ancien dossier se voit', () => {
  const etat = (c) => ({ texte: 'a', source: { type: 'texte' }, dossier: { options: { lexique: true }, mesCommentaires: c } });
  assert.notEqual(signatureDossier(etat('avant'), 'etudier'), signatureDossier(etat('après'), 'etudier'), 'un dossier d\'avant est signalé');
  assert.ok(assembler(donnees({ mesCommentaires: 'après' })).includes('après'));
  assert.ok(!assembler(donnees({ mesCommentaires: 'après' })).includes('avant'));
});

test('copier pour mon IA : un seul geste, la copie part dans le clic (promesse), repli avec un bouton « Copier »', () => {
  const src = readFileSync(new URL('../src/js/atelier-dossier.js', import.meta.url), 'utf8');
  assert.match(src, /Copier pour mon IA/); assert.match(src, /new ClipboardItem\(\{ 'text\/plain': blob \}\)/);
  assert.match(src, /data-copier-pret/); assert.match(src, /Voir le dossier/); assert.match(src, /data-telecharger-dossier/);
  assert.match(src, /Tu as corrigé le dossier/); assert.match(src, /garderCommentaires\(etat\);\r?\n\s+if \(d\.etat === 'pret' && d\.modifie\)/);
});

test('bloc « Thèmes des passages » : facultatif, le premier retiré par l\'allègement, et seulement s\'il est dans le dossier', () => {
  const bloc = '## Thèmes des passages (carte d\'Alfamous)\nLes thèmes rangent les versets ; ils ne prouvent pas le sens d\'un mot.\n- Le jour : 2 versets (2.1, 2.2)';
  const avec = { ...grosDossier(), themes: bloc };
  const plein = assembler(avec); assert.ok(plein.includes('- Le jour : 2 versets'));
  assert.ok(!assembler(grosDossier()).includes('Thèmes des passages'), 'décoché : aucune trace');
  assert.deepEqual(assemblerAllege(avec, plein.length + 10).retires, []);
  const un = assemblerAllege(avec, plein.length - 20);
  assert.match(un.retires[0], /Thèmes des passages/); assert.ok(!un.texte.includes('- Le jour : 2 versets')); assert.match(un.texte, /Dossier allégé/);
  assert.match(un.texte, /Alfamous a retiré, dans cet ordre : le bloc « Thèmes des passages »/);
});
