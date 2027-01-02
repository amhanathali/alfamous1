// Un projet part d'une recherche (27 déc. 2026) : genre, titre, empreinte, question, tâche, projets qui contiennent la recherche. npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  genreDeRequete, titreDeRequete, empreinteDeRequete, empreinteDeRecherche, questionDeDepart, questionDeRecherche, titreDeDepart, tacheDeGenre, tacheAffichee,
  phraseChoisir, sourateTropLongue, questionApresRetrait, projetsContenant, projetsDeDepart, motProjets, rechercheDeDepart, tacheDeProjet,
} from '../src/js/projets-depart-outils.js';
import { projetVide, ajouterRecherche, retirerRecherche, appliquerEtat, versetsGardes, versetsMax, TEXTE_CHOISIR_TACHE } from '../src/js/projets-outils.js';
import { fusionnerHistoriques, sansRetirees } from '../src/js/historique-outils.js';

const src = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const R = new Set(Object.keys(JSON.parse(src('donnees/racines.json'))));
const projet = (qs, question = { type: 'libre', texte: '' }) => qs.reduce((p, q, i) => ajouterRecherche(p, { type: 'texte', q, cle: `#/q/${q}`, nb: 3 }, 10 + i).projet, projetVide({ question, uid: 'u', t: 1 }));

// ---------- 3. Le titre automatique, lisible ----------
test('point 3 : titres lisibles — verset, versets, racine, racines, expression, sourate', () => {
  assert.equal(titreDeRequete('68.35', R), 'Verset 68.35');
  assert.equal(titreDeRequete('68:35', R), 'Verset 68.35');
  assert.equal(titreDeRequete('2.87 5.46 1.2-5', R), 'Versets 2.87, 5.46…');
  assert.equal(titreDeRequete('2.87 5.46', R), 'Versets 2.87, 5.46');
  assert.equal(titreDeRequete('r:ظلل', R), 'Racine ظلل');
  assert.equal(titreDeRequete('ظلل', R), 'Racine ظلل', 'une racine connue, sans « r: »');
  assert.equal(titreDeRequete('r:سلم + r:جرم', R), 'Racines سلم et جرم');
  assert.equal(titreDeRequete('m:رحم علم', R), 'Expression « رحم علم »');
  assert.equal(titreDeRequete('36', R), 'Sourate 36');
  assert.equal(titreDeRequete('m:مسلمين', R), 'Mot « مسلمين »');
  assert.ok(titreDeRequete('x'.repeat(500)).length <= 120);
});

// ---------- 6. La même recherche, écrite autrement ----------
test('point 6 : « 68.35 » = « 68:35 », voyelles ignorées pour une racine, « r: » devant chaque terme', () => {
  assert.equal(empreinteDeRequete('68.35', R), empreinteDeRequete('68:35', R));
  assert.equal(empreinteDeRequete('r:سَلْم', R), empreinteDeRequete('r:سلم', R));
  assert.equal(empreinteDeRequete('r:سلم + r:جرم', R), empreinteDeRequete('r:جرم سلم', R), 'l\'ordre des racines ne compte pas');
  assert.notEqual(empreinteDeRequete('r:سلم', R), empreinteDeRequete('m:سلم', R), 'une racine n\'est pas un mot');
  assert.notEqual(empreinteDeRequete('68.35', R), empreinteDeRequete('68.36', R));
  assert.equal(empreinteDeRecherche({ type: 'texte', q: '68:35' }, R), empreinteDeRequete('68.35', R));
});

// ---------- 5. La recherche de départ décide du type ----------
test('point 5 : un verset -> interpréter ; une racine -> étudier ; un mot ou une expression -> étudier un mot ; le reste -> le membre choisit', () => {
  assert.deepEqual(questionDeDepart('68.35', R), { type: 'verset', texte: '', ref: '68:35' });
  assert.deepEqual(questionDeDepart('r:ظلل', R), { type: 'racine', texte: '', racine: 'ظلل' });
  assert.equal(questionDeDepart('2.87 5.46', R).type, 'libre'); assert.equal(questionDeDepart('36', R).type, 'libre');
  assert.equal(questionDeDepart('r:سلم جرم', R).type, 'libre');
  assert.deepEqual([tacheDeGenre('verset'), tacheDeGenre('racine'), tacheDeGenre('mot'), tacheDeGenre('expression'), tacheDeGenre('versets'), tacheDeGenre('racines'), tacheDeGenre('sourate')], ['verset', 'etudier', 'etudier-mot', 'etudier-mot', 'choisir', 'choisir', 'choisir']);
  assert.equal(tacheDeProjet(projet(['m:رحم علم'])).tache, 'etudier-mot');
  assert.equal(tacheDeProjet(projet(['36'])).tache, 'choisir'); assert.equal(tacheDeProjet(projet(['2.87 5.46'])).genre, 'versets');
  assert.match(phraseChoisir('versets'), /plusieurs versets : choisis ce que ton IA doit faire/);
  assert.match(phraseChoisir('racines'), /plusieurs racines/); assert.match(phraseChoisir('sourate'), /part d'une sourate/);
  assert.equal(phraseChoisir('liste', 3), TEXTE_CHOISIR_TACHE, 'plusieurs racines : la phrase le dit');
  assert.doesNotMatch(phraseChoisir('autre', 0), /racines/, 'jamais « plusieurs racines » sans plusieurs racines');
  assert.doesNotMatch(phraseChoisir('liste', 1), /racines/);
  // la carte de la page : « Ton IA fera : … »
  assert.equal(tacheAffichee(projet(['r:ظلل'], { type: 'racine', texte: '', racine: 'ظلل' }), R).libelle, 'Étudier une racine');
  assert.equal(tacheAffichee(projet(['68.35'], { type: 'verset', texte: '', ref: '68:35' }), R).libelle, 'Interpréter un verset');
  assert.equal(tacheAffichee(projet(['36']), R).id, 'choisir');
});
test('point 5 : en ajouter d\'autres ne change pas la recherche de départ ; la retirer fait passer la suivante, et la question suit', () => {
  const p = projet(['68.35', 'r:سلم', 'r:جرم'], { type: 'verset', texte: '', ref: '68:35' });
  assert.equal(rechercheDeDepart(p).q, '68.35');
  const retiree = rechercheDeDepart(p); const apres = retirerRecherche(p, retiree.id);
  assert.equal(rechercheDeDepart(apres).q, 'r:سلم', 'la suivante prend sa place');
  assert.deepEqual(questionApresRetrait(p, retiree, rechercheDeDepart(apres), R), { type: 'racine', texte: '', racine: 'سلم' });
  // un ancien projet dont la question a été choisie à la main garde son type et sa cible (phrase comprise)
  const ancien = projet(['68.35', 'r:سلم'], { type: 'verset', texte: 'Interpréter le verset 68.35.', ref: '68:35' });
  assert.deepEqual(questionApresRetrait(ancien, rechercheDeDepart(ancien), ancien.recherches[1], R), ancien.question);
  const choisie = projet(['m:مسلمين', 'r:سلم'], { type: 'racine', texte: '', racine: 'جرم' });
  assert.deepEqual(questionApresRetrait(choisie, rechercheDeDepart(choisie), choisie.recherches[1], R), choisie.question, 'cible choisie à la main : inchangée');
  assert.equal(questionApresRetrait(p, retiree, null, R).type, 'libre', 'plus aucune recherche : question libre');
  const s = src('src/js/projets.js'); assert.match(s, /questionApresRetrait\(courant\.projet, r, suivante/); assert.match(s, /titreApresRetrait\(courant\.projet, r, suivante/);
  assert.match(src('src/js/projet-page.js'), /devient la recherche de départ/);
});

// ---------- 6 et 12. Les projets qui contiennent une recherche ----------
test('points 6 et 12 : un ou plusieurs projets contiennent la même recherche ; chacun garde ses propres choix', () => {
  const a = { id: 'a', projet: projet(['68.35']) }; const b = { id: 'b', projet: projet(['68:35', 'r:سلم']) }; const c = { id: 'c', projet: projet(['r:سلم', '68.35']) };
  const e = empreinteDeRequete('68.35', R);
  assert.deepEqual(projetsContenant([a, b, c], e, R).map((x) => x.id), ['a', 'b', 'c'], '« Dans 3 projets »');
  assert.deepEqual(projetsDeDepart([a, b, c], e, R).map((x) => x.id), ['a', 'b'], 'la fiche : ceux qui PARTENT de cette recherche');
  assert.equal(motProjets(1), 'Dans 1 projet'); assert.equal(motProjets(2), 'Dans 2 projets');
  assert.deepEqual(projetsContenant([a], empreinteDeRequete('36', R), R), [], 'recherche libre : aucune mention');
  // chaque projet a sa propre copie : garder un verset dans A ne change pas B
  const etatA = { refs: { '68:35': { s: 'manuel', o: '#/q/68.35' } }, autoActif: {} };
  const a2 = appliquerEtat(a.projet, etatA, 50);
  assert.deepEqual(versetsGardes(a2), ['68:35']); assert.deepEqual(versetsGardes(b.projet), []);
  assert.deepEqual(versetsGardes(c.projet), [], 'et le troisième non plus');
});
test('point 12 : effacer une recherche de l\'historique ne touche à aucun projet, supprimer un projet ne retire rien de l\'historique', () => {
  const hist = fusionnerHistoriques([{ q: '68.35', t: 5 }, { q: 'r:سلم', t: 4 }]);
  const projets = [{ id: 'a', projet: projet(['68.35']) }];
  const retirees = [{ q: '68.35', t: 9 }];
  assert.deepEqual(sansRetirees(hist, retirees).map((x) => x.q), ['r:سلم'], 'l\'historique perd la recherche…');
  assert.equal(projetsContenant(projets, empreinteDeRequete('68.35', R), R).length, 1, '…et le projet la garde');
  // supprimer un projet : l'historique et les autres projets restent ; le code de suppression ne touche qu'à ce projet
  const reste = projets.filter((x) => x.id !== 'a');
  assert.equal(reste.length, 0); assert.equal(hist.length, 2);
  const p = src('src/js/projets.js'); const suppr = p.slice(p.indexOf('function oublierLocal'), p.indexOf('// Ce qui part à Firebase'));
  assert.doesNotMatch(suppr, /historique/, 'oublierLocal ne touche pas à l\'historique');
  assert.match(suppr, /cleCache\(id\)/);
  const h = src('src/js/historique.js'); assert.doesNotMatch(h, /projets/, 'l\'historique ne sait rien des projets');
});

// ---------- 7. Sourate trop longue ----------
test('point 7 : une sourate de plus de ~133 versets prévient avant la création', () => {
  assert.equal(versetsMax(), 133); // consignes harmonisées : réserve de 13 000 caractères
  assert.equal(sourateTropLongue(133), false); assert.equal(sourateTropLongue(134), true);
  assert.equal(genreDeRequete('2', R).genre, 'sourate');
  const f = src('src/js/projets-fenetres.js'); assert.match(f, /function prevenirSourate/); assert.match(f, /sourateTropLongue\(info\.refs\.length\)/);
});

// ---------- 1, 2, 4, 6, 8. Les fenêtres ----------
test('point 1 : « Nouveau projet » = un seul champ « Recherche de départ », des suggestions tirées de l\'historique, sinon « Ouvrir la recherche »', () => {
  const f = src('src/js/projets-fenetres.js');
  assert.match(f, /Recherche de départ<input type="search" name="q"/);
  assert.match(f, /toutesLesRecherches\(\)/); assert.match(src('src/js/historique.js'), /export const toutesLesRecherches = \(\) => liste\.map/);
  assert.match(f, /Ouvrir la recherche/); assert.match(f, /location\.hash = `#\/q\/\$\{encodeURIComponent\(texte\)\}`/);
  assert.match(f, /resoudreRequete\(x\.q\)/, 'les versets viennent des mêmes règles que la page des résultats');
  assert.doesNotMatch(f, /name="cible"|name="texte"|Ta question|En une phrase/);
  const r = src('src/js/recherche-refs.js'); assert.match(r, /analyserRequete\(q, R/); assert.match(r, /origine: `#\/q\/\$\{encodeURIComponent\(q\)\}`/);
  assert.match(src('src/js/projets.js'), /export const nouveauProjetFenetre = \(apres\) => fenetreNouveauProjet\(API, apres\)/);
  assert.match(f, /await api\.ajouterOuDemander\(id, info\) !== false\) await apres/, 'plus de 50 versets : on demande, puis l\'Atelier choisit le projet');
});
test('point 2 : « Ajouter à un projet » = « Nouveau projet « titre » », puis la liste, avec ✓ ; plus de formulaire', () => {
  const f = src('src/js/projets-fenetres.js'); const i = f.indexOf('export async function fenetreAjouter');
  const corps = f.slice(i, f.indexOf('// ---------- « Ajouter à un projet » depuis l’aperçu'.replace('’', '\'')));
  assert.match(corps, /Nouveau projet « \$\{bdiArabe\(echapper/); assert.match(corps, /✓ /); assert.doesNotMatch(corps, /<form|name="titre"/);
  assert.match(src('src/js/projets.js'), /fenetreAjouter\(API, info, d\)/);
});
test('point 6 : le projet existant montre sa fiche (recherches, versets, articles, tâche, activité) ; « Ouvrir le projet » ou « En créer un autre »', () => {
  const f = src('src/js/projets-fenetres.js');
  for (const mot of ['Ce projet existe déjà', 'Dernière activité', 'Ton IA fera', 'Ouvrir le projet', 'En créer un autre', 'projets partent de cette recherche']) assert.ok(f.includes(mot), mot);
  assert.match(f, /projetsDeDepart\(await api\.tousLesProjets\(\)/);
  assert.match(src('src/js/projets.js'), /contient déjà cette recherche/, 'depuis les résultats : le dire au lieu de l\'ajouter deux fois');
});
test('point 12 : « Dans N projets » au-dessus des résultats (copies locales), ✓ dans la fenêtre, l\'ampoule le dit', () => {
  const p = src('src/js/projets.js');
  assert.match(p, /data-proj-dans/); assert.match(p, /function projetsLocaux\(\)/); assert.match(p, /lireCache\(id\)/);
  assert.match(src('src/js/selection.js'), /\[data-proj-dans\]/); assert.match(src('src/js/projets-fenetres.js'), /export function fenetreDans/);
  const f = src('src/js/projets-fenetres.js');
  assert.match(f, /Une recherche peut rester libre, ou aller dans plusieurs projets : chacun garde ses propres choix de versets\./);
  assert.match(f, /motProjets\(dans\)/, 'même mention, discrète, dans les suggestions');
});
test('point 8 : les deux ampoules, une par titre, avec le texte de l\'auteur', () => {
  const f = src('src/js/projets-fenetres.js');
  assert.match(f, /Ici, le projet part d\\'une recherche : un verset \(68:35\), plusieurs versets, un mot, une racine ou une sourate \(36\)\. Choisis-la parmi tes recherches récentes\./);
  assert.match(f, /au-dessus des résultats, touche « Ajouter à un projet »\. Alfamous donne le titre et propose ce que ton IA fera ; tu pourras changer les deux\./);
  assert.match(f, /Crée un projet à partir de cette recherche, ou ajoute-la à un projet que tu as déjà\. Ses versets sont choisis ; décoche ensuite ceux qui ne servent pas\./);
  assert.match(f, /ampouleTitre\('Nouveau projet', AIDE_NOUVEAU\)/); assert.match(f, /ampouleTitre\('Ajouter à un projet', AIDE_AJOUTER\)/);
});

// ---------- 4. Ce qui disparaît, ce qui reste ----------
test('point 4 : plus de « Ta question », de cible ni de phrase ; le champ question du document reste rempli automatiquement', () => {
  for (const f of ['src/js/projets.js', 'src/js/projet-page.js', 'src/js/projets-fenetres.js']) assert.doesNotMatch(src(f), /Ta question|En une phrase|name="cible"|champQuestionHtml/, f);
  assert.match(src('src/js/projet-page.js'), /Recherche de départ/); assert.match(src('src/js/projet-page.js'), /Ton IA fera/); assert.match(src('src/js/projet-page.js'), /aria-label="Renommer"/);
  assert.deepEqual(questionDeRecherche({ type: 'texte', q: '68.35' }, R), { type: 'verset', texte: '', ref: '68:35' });
  assert.deepEqual(questionDeRecherche({ type: 'racine', racine: 'سلم' }, R), { type: 'racine', texte: '', racine: 'سلم' });
  assert.deepEqual(questionDeRecherche({ type: 'liste', titre: 'x' }, R, '2:5'), { type: 'verset', texte: '', ref: '2:5' });
  assert.equal(titreDeDepart({ type: 'texte', q: 'r:ظلل' }, R), 'Racine ظلل'); assert.equal(titreDeDepart({ type: 'racine', titre: 'Racine سلم' }, R), 'Racine سلم');
  // règles Firestore et anciens projets inchangés : la phrase d'un ancien projet part encore dans le dossier
  const rg = src('firestore.rules'); assert.match(rg, /hasOnly\(\['type', 'texte', 'ref', 'racine'\]\)/);
  assert.match(src('src/js/projets-outils.js'), /commentairesDuProjet = \(p\) => .*question\?\.texte/); // la phrase d'un ancien projet devient « Mes commentaires », une seule fois
});

// ---------- 10. Deux textes d'ampoules en attente ----------
test('point 10 : Livres (statut et type, une ampoule) et Atelier (Mes projets)', () => {
  const l = src('src/js/livres.js');
  assert.match(l, /ampouleTitre\('Statut et type'/); assert.match(l, /Le <b>statut<\/b> \(Brut, En révision, Validé\) sert à suivre ton avancement ; il ne change pas le livre exporté\./);
  assert.match(l, /seuls les chapitres sont numérotés ; une section « Hors texte » reste visible ici, mais n\\'est pas dans le livre exporté\./);
  assert.match(src('src/js/atelier-projets.js'), /La recherche de départ du projet propose aussi la tâche de ton IA/);
});

// ---------- 27 déc. 2026 : corrections de l'essai (points 7 à 12) ----------
import { bdiArabe, isolerArabe } from '../src/js/arabe-isole.js';
import { titreApresRetrait, titreDeDepart as titreDepart27 } from '../src/js/projets-depart-outils.js';
import { titreRecherche as titreRech27, commentairesDuProjet, normaliserProjet as normaliser27, fusionnerProjets as fusionner27 } from '../src/js/projets-outils.js';

test('point 7 : chaque suite arabe est isolée (bdi en HTML, FSI … PDI sans balise), chiffres et français restent hors de l\'isolat', () => {
  assert.equal(bdiArabe('Racine جرم · 65 versets'), 'Racine <bdi class="police-ar">جرم</bdi> · 65 versets');
  assert.equal(bdiArabe('Mot « مسلمين »'), 'Mot « <bdi class="police-ar">مسلمين</bdi> »');
  assert.equal(bdiArabe('Racines سلم et جرم'), 'Racines <bdi class="police-ar">سلم</bdi> et <bdi class="police-ar">جرم</bdi>');
  assert.equal(isolerArabe('Racine جرم · 65 versets'), 'Racine \u2068جرم\u2069 · 65 versets');
  assert.equal(bdiArabe('Sans arabe 65'), 'Sans arabe 65');
});
test('point 7 : partout où un titre ou une recherche est écrit, l\'arabe est isolé (suggestions, ajouter, avis, barre, page du projet)', () => {
  const f = src('src/js/projets-fenetres.js');
  assert.doesNotMatch(f, /\$\{echapper\((x\.)?(projet\.titre|titre)[^}]*\}(?!\))/, 'aucun titre échappé sans bdiArabe dans les fenêtres');
  assert.match(f, /bdiArabe\(echapper\(x\.titre\)\)/);
  assert.match(src('src/js/avis.js'), /isolerArabe\(message\)/);
  assert.match(src('src/js/barre-projet.js'), /bdiArabe\(echapper\(titreProjet\(projet\)/, 'la barre du bas isole l\'arabe d\'un titre');
  assert.match(src('src/js/projets.js'), /bdiArabe\(echapper\(titreProjet\(courant\.projet\)/);
  assert.match(src('src/js/projet-page.js'), /<h1>\$\{bdiArabe\(echapper\(titreProjet\(p\)/);
});
test('point 8 : l\'ampoule d\'un titre de fenêtre est collée au titre (une règle pour toutes les fenêtres)', () => {
  assert.match(src('src/css/app.css'), /\.fenetre h2 \.ampoule-titre \{ position: static; transform: none; display: inline-grid;/);
});
test('point 9 : la page du projet écrit le titre lisible (« Racine ظلل », « Mot « مسلمين » »), jamais « r:ظلل »', () => {
  assert.equal(titreRech27({ type: 'texte', q: 'r:ظلل', titre: 'r:ظلل', cle: '#/q/r%3A' }, R), 'Racine ظلل');
  assert.equal(titreRech27({ type: 'texte', q: 'm:مسلمين' }, R), 'Mot « مسلمين »');
  assert.doesNotMatch(titreRech27({ type: 'texte', q: 'r:ظلل' }, R), /r:/);
  assert.match(src('src/js/projet-page.js'), /titreAffiche\(depart, racinesDejaLues\(\)\)/);
});
test('point 10 : retirer la recherche de départ ne donne qu\'un seul avis, avec les deux informations', () => {
  const s = src('src/js/projets.js'); const i = s.indexOf('export function retirerRechercheDuProjet'); const corps = s.slice(i, s.indexOf('export function noterCommentaires'));
  assert.doesNotMatch(corps, /avis\(/, 'la fonction ne dit rien : la page écrit l\'avis unique');
  const page = src('src/js/projet-page.js'); assert.equal((page.match(/Recherche retirée/g) || []).length, 2); // les deux variantes du même avis
  assert.match(page, /devient la recherche de départ/);
});
test('point 11 : un titre automatique suit la recherche de départ ; un titre choisi reste', () => {
  const auto = projet(['m:مسلمين', 'r:ظلل']); auto.titre = titreDepart27(auto.recherches[0], R);
  assert.equal(auto.titre, 'Mot « مسلمين »');
  assert.equal(titreApresRetrait(auto, auto.recherches[0], auto.recherches[1], R), 'Racine ظلل');
  const choisi = projet(['m:مسلمين', 'r:ظلل']); choisi.titre = 'Mon étude sur les soumis';
  assert.equal(titreApresRetrait(choisi, choisi.recherches[0], choisi.recherches[1], R), 'Mon étude sur les soumis');
  assert.equal(titreApresRetrait(auto, auto.recherches[0], null, R), auto.titre, 'plus de départ : le titre reste');
});
test('point 12 : « Dans N projets » compte aussi un projet lu dans Firebase sans copie sur cet appareil', () => {
  const s = src('src/js/projets.js');
  assert.match(s, /const connus = new Map\(\)/); assert.match(s, /const par = new Map\(connus\)/);
  assert.match(s, /connus\.clear\(\); par\.forEach\(\(p, id\) => connus\.set\(id, p\)\)/);
  assert.match(s, /await listerProjets\(\)/, 'une lecture par visite, après la connexion');
});

// ---------- 27 déc. 2026 : « Mes commentaires » gardés avec le projet ----------
test('mes commentaires : champ du projet, 5 000 caractères, le plus récemment écrit l\'emporte, l\'ancienne phrase reprise une seule fois', () => {
  const vide = normaliser27({}); assert.equal(vide.mesCommentaires, ''); assert.equal(vide.commentairesT, 0);
  assert.equal(normaliser27({ mesCommentaires: 'x'.repeat(6000) }).mesCommentaires.length, 5000);
  assert.equal(normaliser27({ mesCommentaires: 'a  ' }).mesCommentaires, 'a  ', 'sans trim : on tape encore');
  const l = normaliser27({ mesCommentaires: 'local', commentairesT: 20 }); const d = normaliser27({ mesCommentaires: 'distant', commentairesT: 10 });
  assert.equal(fusionner27(l, d).mesCommentaires, 'local'); assert.equal(fusionner27(d, l).mesCommentaires, 'local');
  assert.equal(fusionner27(normaliser27({ mesCommentaires: 'a', commentairesT: 5 }), normaliser27({ mesCommentaires: 'b', commentairesT: 5 })).mesCommentaires, 'a', 'à égalité : cet appareil');
  const ancien = normaliser27({ question: { type: 'libre', texte: 'Ma vieille phrase' } });
  assert.equal(commentairesDuProjet(ancien), 'Ma vieille phrase', 'reprise une fois');
  assert.equal(commentairesDuProjet({ ...ancien, mesCommentaires: '', commentairesT: 9 }), '', 'un champ vidé reste vide : la phrase ne revient pas');
  assert.match(src('src/js/projets.js'), /mesCommentaires: p\.mesCommentaires \|\| '', commentairesT: p\.commentairesT \|\| 0/);
  assert.doesNotMatch(src('src/js/atelier-sources.js'), /\$\{q\}|\+ q;/, 'la phrase n\'est plus aussi dans le texte à étudier');
  const rg = src('firestore.rules'); assert.match(rg, /'mesCommentaires', 'commentairesT', 'type'/); assert.match(rg, /d\.mesCommentaires\.size\(\) <= 5000/);
});
