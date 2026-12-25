// Croiser les mots (lot A) : calculs purs vérifiés sur les vraies données du Coran (donnees/texte).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { amisRacine } from '../src/js/recherche.js';
import {
  indexerTexte, versetsDe, motsSignificatifs, versetsAutour, candidats, chiffresMot, croiserRacine, croiserMots,
  caracteresVersets, tropLong, AVERTISSEMENT_TAILLE, SEUIL_RARE, refPoint, normaliserRef, clePaire, resumerAvis, phraseAvis, dateCourte, marqueValide,
} from '../src/js/croiser-outils.js';

const T = new Map();
for (let s = 1; s <= 114; s++) T.set(s, JSON.parse(readFileSync(new URL(`../donnees/texte/${String(s).padStart(3, '0')}.json`, import.meta.url), 'utf8')));
const idx = indexerTexte(T);

test('index : 6236 versets, retrouvés par référence, racines indexées', () => {
  assert.equal(idx.total, 6236);
  assert.equal(idx.liste[idx.pos.get('68:35')].ref, '68:35');
  assert.equal(versetsDe(idx, 'سلم').length, 127);
  assert.deepEqual(versetsDe(idx, 'xyz'), []);
});

test('références : « 2:178 » en interne, « 2.178 » dans le dépôt, les deux acceptés au retour', () => {
  assert.equal(refPoint('2:178'), '2.178');
  assert.equal(normaliserRef('2.178'), '2:178');
  assert.equal(normaliserRef(' 2:178 '), '2:178');
  assert.equal(normaliserRef('02.005'), '2:5');
  assert.equal(normaliserRef('2'), null);
  assert.equal(normaliserRef('abc'), null);
});

test('candidats de سلم : 127 versets, 433 amis dont 399 significatifs, comme sur la page de l\'auteur', () => {
  const c = candidats(idx, 'سلم');
  assert.equal(c.versets, 127);
  assert.equal(c.nbAmis, 433);
  assert.equal(c.nbSignificatifs, 399);
  assert.equal(c.nbLiaison, 34);
});

test('candidats : même nombre de versets communs que amisRacine (recherche.js)', () => {
  const ref = new Map(amisRacine(T, 'سلم').liste.map((x) => [x.racine, x.versets]));
  const c = candidats(idx, 'سلم', { limite: 400 });
  for (const x of c.liste) assert.equal(x.communs, ref.get(x.racine), x.racine);
});

test('candidats, premier tri : les plus fréquents d\'abord, sans mots de liaison', () => {
  const c = candidats(idx, 'سلم', { tri: 'frequents', limite: 10 });
  assert.equal(c.liste.length, 10);
  assert.equal(c.liste[0].racine, 'الله'); assert.equal(c.liste[0].communs, 53);
  assert.equal(c.liste[1].racine, 'قول'); assert.equal(c.liste[1].communs, 45);
  for (let i = 1; i < c.liste.length; i++) assert.ok(c.liste[i - 1].communs >= c.liste[i].communs);
  assert.ok(!c.liste.some((x) => ['من', 'ما', 'في'].includes(x.racine)));
});

test('candidats, second tri : plus liés que dans le reste du Coran, au moins 4 versets, noms propres gardés', () => {
  const c = candidats(idx, 'سلم', { tri: 'lies', limite: 10 });
  const noms = c.liste.map((x) => x.racine);
  for (const r of ['حرج', 'جهل', 'دخل', 'دين', 'بغي']) assert.ok(noms.includes(r), r);
  assert.ok(noms.includes('إبراهيم'), 'les noms propres sont gardés (réponse de l\'auteur)');
  for (const x of c.liste) assert.ok(x.communs >= 4);
  for (let i = 1; i < c.liste.length; i++) assert.ok(c.liste[i - 1].lift >= c.liste[i].lift);
  // La fréquence seule ne propose pas جرم : il n'est pas dans le premier tri.
  assert.ok(!candidats(idx, 'سلم', { tri: 'frequents', limite: 10 }).liste.some((x) => x.racine === 'جرم'));
});

test('mot ajouté à la main : chiffres réels, null si la racine n\'existe pas', () => {
  const j = chiffresMot(idx, 'سلم', 'جرم');
  assert.equal(j.communs, 1); assert.equal(j.total, 65);
  assert.equal(chiffresMot(idx, 'سلم', 'نونو'), null);
});

test('croiser سلم avec أمن كفر شرك ظلم جرم : 31, 7, 7, 5 et 1 versets, 48 réunis', () => {
  const r = croiserRacine(idx, 'سلم', ['أمن', 'كفر', 'شرك', 'ظلم', 'جرم']);
  assert.deepEqual(r.parMot, { أمن: 31, كفر: 7, شرك: 7, ظلم: 5, جرم: 1 });
  assert.equal(r.versets.length, 48);
  assert.equal(r.total, 127);
  assert.equal(r.nbVoisins, 0);
  // Dans l'ordre du Coran, sans doublon.
  const refs = r.versets.map((x) => x.ref);
  assert.equal(new Set(refs).size, 48);
  assert.deepEqual(refs, [...refs].sort((a, b) => idx.pos.get(a) - idx.pos.get(b)));
  assert.ok(caracteresVersets(r.versets) > 9000 && caracteresVersets(r.versets) < 11000);
});

test('versets voisins : dans la même sourate, le voisin qui contient le mot est joint et n\'est pas compté', () => {
  const r0 = croiserRacine(idx, 'سلم', ['جرم'], { voisins: 0 });
  const r5 = croiserRacine(idx, 'سلم', ['جرم'], { voisins: 5 });
  assert.equal(r0.versets.length, 1);
  assert.equal(r5.versets.length, 14, 'à ±5, جرم touche 14 versets de سلم (page de l\'auteur)');
  const contenantJarm = new Set(versetsDe(idx, 'جرم').map((i) => idx.liste[i].ref));
  for (const e of r5.versets) {
    const sourate = e.ref.split(':')[0];
    const direct = contenantJarm.has(e.ref);
    if (!direct) {
      assert.equal(e.voisins.length, 1, e.ref);
      assert.ok(contenantJarm.has(e.voisins[0].ref), `${e.ref} : le voisin ${e.voisins[0].ref} contient جرم`);
      assert.equal(e.voisins[0].ref.split(':')[0], sourate, 'même sourate seulement');
      assert.ok(e.voisins[0].distance >= 1 && e.voisins[0].distance <= 5);
    } else assert.equal(e.voisins.length, 0);
  }
  assert.ok(r5.nbVoisins >= 10);
  // 36:58 est retenu et son voisin 36:59 contient جرم.
  const e36 = r5.versets.find((x) => x.ref === '36:58');
  assert.ok(e36, '36:58 retenu');
  assert.equal(e36.voisins[0].ref, '36:59');
});

test('versets voisins : jamais au-delà de la sourate, bornés à 0..5', () => {
  const r = croiserRacine(idx, 'سلم', ['أمن'], { voisins: 99 });
  const r5 = croiserRacine(idx, 'سلم', ['أمن'], { voisins: 5 });
  assert.equal(r.versets.length, r5.versets.length);
  assert.equal(croiserRacine(idx, 'سلم', ['أمن'], { voisins: -3 }).versets.length, 31);
  assert.equal(croiserRacine(idx, 'سلم', [], {}).versets.length, 0);
});

test('verset 68.35 : mots significatifs, paires 8, 5 et 1, 12 versets réunis', () => {
  const m = motsSignificatifs(idx, '68:35').map((x) => x.racine);
  assert.deepEqual(new Set(m), new Set(['جعل', 'سلم', 'جرم']));
  const tot = Object.fromEntries(motsSignificatifs(idx, '68:35').map((x) => [x.racine, x.total]));
  assert.deepEqual(tot, { جعل: 311, سلم: 127, جرم: 65 });
  const r = croiserMots(idx, m);
  assert.deepEqual(r.paires.map((p) => p.n).sort((a, b) => b - a), [8, 5, 1]);
  assert.equal(r.versets.length, 12);
  assert.deepEqual(r.rares, []);
  assert.ok(r.versets.some((x) => x.ref === '68:35'));
});

test('verset 3.14 : toutes les paires donnent 669 versets ; seuil de 50 avec زين شهو حبب : 55 versets', () => {
  const sig = motsSignificatifs(idx, '3:14').map((x) => x.racine);
  assert.equal(new Set(sig).size, 20);
  assert.equal(croiserMots(idx, sig, { rareTous: false }).versets.length, 669);
  const r = croiserMots(idx, ['زين', 'شهو', 'حبب']);
  assert.equal(r.versets.length, 55);
  assert.deepEqual(new Set(r.rares), new Set(['زين', 'شهو']));
  assert.equal(SEUIL_RARE, 50);
  assert.ok(versetsDe(idx, 'زين').length <= 50 && versetsDe(idx, 'زين').length > 20);
  // La case « mot rare » décochée : seules les paires comptent.
  const sans = croiserMots(idx, ['زين', 'شهو', 'حبب'], { rareTous: false });
  assert.ok(sans.versets.length < 20 && sans.rares.length === 0);
});

test('versets autour : deux avant et deux après dans la même sourate, le centre est marqué', () => {
  const a = versetsAutour(idx, '68:35', 2);
  assert.deepEqual(a.map((x) => x.ref), ['68:33', '68:34', '68:35', '68:36', '68:37']);
  assert.deepEqual(a.map((x) => x.centre), [false, false, true, false, false]);
  assert.deepEqual(versetsAutour(idx, '1:1', 2).map((x) => x.ref), ['1:1', '1:2', '1:3'], 'pas de verset d\'une autre sourate');
  assert.deepEqual(versetsAutour(idx, '99:999', 2), []);
});

test('taille : avertissement à 40 000 caractères, consignes comprises', () => {
  assert.equal(AVERTISSEMENT_TAILLE, 40000);
  assert.ok(!tropLong(39999) && tropLong(40000));
});

test('hypothèses : la paire est la même dans les deux sens, marques connues seulement', () => {
  assert.equal(clePaire('سلم', 'جرم'), clePaire('جرم', 'سلم'));
  assert.equal(clePaire('جرم', 'سلم'), 'جرم|سلم');
  assert.ok(marqueValide('proche') && marqueValide('opposé') && marqueValide('à voir'));
  assert.ok(!marqueValide('synonyme') && !marqueValide('antonyme') && !marqueValide(''));
});

test('avis des autres membres : « 3 proche, 1 opposé », dernier avec son nom, unanimité', () => {
  const d = (m, j) => new Date(2026, m - 1, j, 12);
  const avis = [{ nom: 'Samir', marque: 'opposé', date: d(12, 12) }, { nom: 'Leïla', marque: 'proche', date: d(12, 14) }, { nom: 'Nora', marque: 'proche', date: d(12, 20) }, { nom: 'Yanis', marque: 'proche', date: d(12, 23) }];
  const r = resumerAvis(avis);
  assert.equal(r.texte, '3 proche, 1 opposé');
  assert.equal(r.unanime, false);
  assert.equal(phraseAvis(r), '3 proche, 1 opposé · dernier : proche, Yanis, le 23 déc.');
  const un = resumerAvis([{ nom: 'Nora', marque: 'opposé', date: d(12, 20) }]);
  assert.equal(phraseAvis(un), 'opposé, selon Nora, le 20 déc.');
  assert.equal(phraseAvis(resumerAvis([{ nom: 'A', marque: 'proche', date: d(12, 1) }, { nom: 'B', marque: 'proche', date: d(12, 2) }])), 'proche, selon B, le 2 déc. (2 avis identiques)');
  assert.equal(resumerAvis([]), null);
  assert.equal(resumerAvis([{ nom: 'X', marque: 'synonyme', date: d(12, 1) }]), null, 'une marque inconnue est ignorée');
  assert.equal(phraseAvis(null), '');
  assert.equal(dateCourte('pas une date'), '');
});

// ---------- Lot C : saisie d'un mot, racine étudiée refusée, état gardé en session ----------
import { verifierAjout, nettoyerRacine, normaliserEtat } from '../src/js/croiser-outils.js';

test('la racine étudiée ne se croise pas avec elle-même : refusée à la saisie, ignorée par le calcul', () => {
  const v = verifierAjout(idx, 'سلم', 'سلم');
  assert.equal(v.ok, false);
  assert.match(v.raison, /racine que tu étudies/);
  assert.match(v.raison, /127 versets/);
  assert.match(v.raison, /Choisis un autre mot/);
  // Avec voyelles et espaces autour : refusée aussi.
  assert.equal(verifierAjout(idx, 'سلم', ' سَلْم ').ok, false);
  // Le calcul ne donne jamais les 127 versets.
  const r = croiserRacine(idx, 'سلم', ['سلم']);
  assert.equal(r.versets.length, 0);
  assert.deepEqual(r.ecartes, ['سلم']);
  const avec = croiserRacine(idx, 'سلم', ['سلم', 'جرم']);
  assert.equal(avec.versets.length, 1);
  assert.deepEqual(avec.parMot, { جرم: 1 });
});

test('saisie d\'un mot : voyelles retirées, racine inconnue refusée avec un message qui dit quoi faire', () => {
  assert.equal(nettoyerRacine(' جَرْم '), 'جرم');
  assert.equal(nettoyerRacine('ـج ر م'), 'جرم');
  const bon = verifierAjout(idx, 'سلم', 'جَرْم');
  assert.equal(bon.ok, true); assert.equal(bon.mot, 'جرم'); assert.equal(bon.chiffres.communs, 1); assert.equal(bon.chiffres.total, 65);
  const vide = verifierAjout(idx, 'سلم', '  ');
  assert.equal(vide.ok, false); assert.match(vide.raison, /Écris une racine/);
  const inconnu = verifierAjout(idx, 'سلم', 'نونو');
  assert.equal(inconnu.ok, false); assert.match(inconnu.raison, /n'est pas une racine du Coran/); assert.match(inconnu.raison, /sans voyelles/);
  assert.equal(verifierAjout(idx, 'سلم', 'من').ok, true);
  assert.match(verifierAjout(idx, 'سلم', 'من').note, /très fréquent, il réduira peu la liste/);
});

test('état du panneau : toujours valide, même abîmé ; la racine étudiée n\'y entre jamais', () => {
  assert.deepEqual(normaliserEtat(null, 'سلم'), { tri: 'frequents', voisins: 0, mots: [], extra: [], marques: {}, resultats: false });
  const e = normaliserEtat({ tri: 'x', voisins: 99, mots: ['جرم', 'جرم', 'سلم', 5, ''], extra: ['حرج'], marques: { جرم: 'opposé', سلم: 'proche', أمن: 'synonyme' }, resultats: 'oui' }, 'سلم');
  assert.deepEqual(e, { tri: 'frequents', voisins: 5, mots: ['جرم'], extra: ['حرج'], marques: { جرم: 'opposé' }, resultats: false });
  assert.equal(normaliserEtat({ voisins: -2, tri: 'lies', resultats: true }, 'سلم').voisins, 0);
  assert.equal(normaliserEtat({ tri: 'lies', resultats: true }, 'سلم').tri, 'lies');
  assert.equal(normaliserEtat({ voisins: 'abc' }, 'سلم').voisins, 0);
  assert.equal(normaliserEtat({ mots: Array.from({ length: 100 }, (_, i) => `م${i}`) }, 'سلم').mots.length, 40);
});

test('croiser.js : pas de alert/confirm/prompt, branché sous « Amis » de la page d\'une racine, champs nommés', () => {
  const src = readFileSync(new URL('../src/js/croiser.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /\b(alert|confirm|prompt)\(/);
  assert.match(src, /name="mot"/); assert.match(src, /name="voisins"/);
  assert.match(src, /type="submit"/, 'le champ s\'envoie aussi avec la touche Entrée');
  const app = readFileSync(new URL('../src/js/app.js', import.meta.url), 'utf8');
  assert.match(app, /id="o-amis"[^\n]*croiser-zone/);
  assert.match(app, /initCroiser\(\$\('#o-amis \.croiser-zone'\), R\)/);
  const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
  assert.match(html, /css\/croiser\.css/);
  const css = readFileSync(new URL('../src/css/croiser.css', import.meta.url), 'utf8');
  const sans = css.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(sans, /\.croiser-alerte \{ color: var\(--msg-erreur\)/, 'message d\'alerte lisible dans les deux thèmes');
  assert.match(sans, /\.croiser-puce\.ecarte \{ color: var\(--msg-erreur\)/);
  assert.doesNotMatch(sans, /!important/);
});

test('saisie : un mot devient sa racine proposée, deux mots sont ajoutés séparément, la racine étudiée est refusée', async () => {
  const { lireSaisie, racineCourte } = await import('../src/js/croiser-outils.js');
  const { indexerFormes } = await import('../src/js/mots-racines.js');
  const formes = indexerFormes(T);
  const un = lireSaisie(idx, formes, 'سلم', 'مجرم');
  assert.equal(un.length, 1); assert.equal(un[0].type, 'mot'); assert.ok(un[0].propositions.includes('جرم'));
  const deux = lireSaisie(idx, formes, 'سلم', 'شرك ظلم');
  assert.deepEqual(deux.map((x) => [x.type, x.mot]), [['racine', 'شرك'], ['racine', 'ظلم']]);
  assert.deepEqual(lireSaisie(idx, formes, 'سلم', 'شرك، ظلم').map((x) => x.mot), ['شرك', 'ظلم']);
  const isl = lireSaisie(idx, formes, 'سلم', 'إسلام');
  assert.ok(isl.every((x) => !(x.type === 'mot' && x.propositions.includes('سلم'))), 'jamais la racine étudiée proposée');
  assert.equal(lireSaisie(idx, formes, 'سلم', 'سلم')[0].type, 'refus');
  assert.equal(lireSaisie(idx, formes, 'سلم', 'سَلْم')[0].type, 'refus');
  assert.equal(lireSaisie(idx, formes, 'سلم', '')[0].type, 'refus');
  assert.equal(lireSaisie(idx, formes, 'سلم', 'xyz')[0].type, 'refus');
  assert.equal(lireSaisie(idx, formes, 'سلم', 'شرك شرك').length, 1);
  assert.equal(racineCourte(idx, 'سلم'), false);
  assert.equal(racineCourte(idx, 'جرم'), false); // 65 versets
  assert.equal(racineCourte(idx, 'وزر'), true); // 14 versets
});

test('textes : « sans devoir lire », et un mot très fréquent « réduira peu la liste »', async () => {
  const { verifierAjout } = await import('../src/js/croiser-outils.js');
  const n = verifierAjout(idx, 'سلم', 'من');
  assert.ok(n.ok); assert.match(n.note, /très fréquent, il réduira peu la liste/);
  const src = readFileSync(new URL('../src/js/croiser.js', import.meta.url), 'utf8');
  assert.match(src, /sans devoir lire ses/);
  assert.match(src, /Cette racine n'a que/);
  assert.match(src, /data-cr-aller/);
});
