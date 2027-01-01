// Sélection de versets avec statuts (croiser les mots, lot B) : état pur, reprise d'une sélection d'avant la mise à jour.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  etatVide, chargerEtat, exporterEtat, choisis, choisir, decocher, toutChoisir, simulerToutChoisir, toutDeselectionner,
  reajusterAuto, vider, compter, statutDe, estChoisi, cloner, oublierEcartes, phraseVider,
} from '../src/js/selection-etat.js';

const L = ['2:1', '2:2', '2:3', '2:4', '2:5'];

test('une sélection gardée avant la mise à jour (liste seule) est reprise sans perte : tout devient « à la main »', () => {
  const avant = ['112:1', '2:255', '3:18']; // ce que l'ancien code écrivait dans sessionStorage « selection »
  const e = chargerEtat(avant, null);
  assert.deepEqual(choisis(e), ['2:255', '3:18', '112:1']);
  for (const r of avant) assert.equal(statutDe(e, r), 'manuel');
  assert.deepEqual(exporterEtat(e).refs, ['2:255', '3:18', '112:1']);
  // Données abîmées : rien ne casse, rien d'inventé.
  assert.deepEqual(choisis(chargerEtat('pas une liste', 'x')), []);
  assert.deepEqual(choisis(chargerEtat(['2:255', 'zzz', '', null, '1:1:1'], { refs: { 'zzz': { s: 'manuel' } } })), ['2:255']);
  assert.deepEqual(choisis(chargerEtat(null, null)), []);
});

test('aller-retour : ce qu\'on garde en session se relit à l\'identique, statuts et écartés compris', () => {
  const e = etatVide();
  choisir(e, '2:1', '#/q/a'); toutChoisir(e, ['2:2', '2:3'], '#/q/b'); decocher(e, '2:4', '#/q/b');
  const x = JSON.parse(JSON.stringify(exporterEtat(e)));
  const r = chargerEtat(x.refs, x.statuts);
  assert.deepEqual(r, e);
  assert.equal(statutDe(r, '2:2'), 'auto'); assert.equal(statutDe(r, '2:4'), 'ecarte'); assert.equal(statutDe(r, '2:1'), 'manuel');
});

test('la liste de session fait foi : un verset retiré par l\'ancien code ne revient pas', () => {
  const r = chargerEtat(['2:1'], { refs: { '2:1': { s: 'manuel', o: '' }, '2:2': { s: 'auto', o: 'x' } }, autoActif: {} });
  assert.deepEqual(choisis(r), ['2:1']);
});

test('cocher = à la main ; décocher = écarté (et plus choisi)', () => {
  const e = etatVide();
  choisir(e, '2:1'); assert.equal(statutDe(e, '2:1'), 'manuel'); assert.ok(estChoisi(e.refs['2:1']));
  decocher(e, '2:1'); assert.equal(statutDe(e, '2:1'), 'ecarte'); assert.deepEqual(choisis(e), []);
  choisir(e, '2:1'); assert.equal(statutDe(e, '2:1'), 'manuel', 'on peut recocher un écarté');
  choisir(e, 'n’importe quoi'); assert.deepEqual(choisis(e), ['2:1']);
});

test('Tout choisir sans sélection : tout en automatique ; les écartés restent écartés', () => {
  const e = etatVide(); decocher(e, '2:3', 'x');
  const r = toutChoisir(e, L, 'liste');
  assert.deepEqual(r, { ajoutes: 4, retires: 0 });
  assert.deepEqual(choisis(e), ['2:1', '2:2', '2:4', '2:5']);
  assert.equal(statutDe(e, '2:3'), 'ecarte');
});

test('Compléter et Remplacer donnent deux résultats différents avec une sélection venue d\'une autre liste', () => {
  const e = etatVide();
  toutChoisir(e, ['9:1', '9:2', '9:3'], 'autre'); // 3 automatiques d'une autre recherche
  choisir(e, '9:4', 'autre'); // 1 à la main, même liste d'ailleurs
  const completer = cloner(e); const remplacer = cloner(e);
  toutChoisir(completer, L, 'liste', { remplacer: false });
  toutChoisir(remplacer, L, 'liste', { remplacer: true });
  assert.equal(choisis(completer).length, 3 + 1 + 5);
  assert.equal(choisis(remplacer).length, 1 + 5, 'les automatiques de l\'autre liste sont retirés');
  assert.ok(choisis(remplacer).includes('9:4'), 'le choix à la main reste');
  assert.ok(!choisis(remplacer).includes('9:1'));
  assert.notEqual(choisis(completer).length, choisis(remplacer).length);
  // La simulation donne les mêmes totaux sans rien changer.
  assert.equal(simulerToutChoisir(e, L, 'liste', { remplacer: false }), 9);
  assert.equal(simulerToutChoisir(e, L, 'liste', { remplacer: true }), 6);
  assert.equal(choisis(e).length, 4, 'état intact après simulation');
});

test('Remplacer retire aussi les automatiques de la liste qui ne sont plus dans la nouvelle', () => {
  const e = etatVide();
  toutChoisir(e, ['2:1', '2:2', '2:3'], 'liste');
  const r = toutChoisir(e, ['2:3', '2:4'], 'liste', { remplacer: true });
  assert.deepEqual(choisis(e), ['2:3', '2:4']);
  assert.equal(r.retires, 2); assert.equal(r.ajoutes, 1);
});

test('Tout désélectionner ne retire que les automatiques de la liste affichée, jamais ceux d\'une autre recherche', () => {
  const e = etatVide();
  choisir(e, '2:1'); toutChoisir(e, ['2:2', '2:3'], 'A'); toutChoisir(e, ['9:1', '9:2'], 'B'); decocher(e, '2:4');
  const listeA = ['2:1', '2:2', '2:3', '2:4'];
  assert.equal(toutDeselectionner(e, listeA, 'A'), 2);
  assert.deepEqual(choisis(e), ['2:1', '9:1', '9:2'], 'la liste B garde ses automatiques, la liste A garde son choix à la main');
  assert.equal(statutDe(e, '2:4'), 'ecarte', 'un écarté reste écarté');
  assert.equal(e.autoActif.A, undefined); assert.equal(e.autoActif.B, true, 'le « Tout choisir » de B reste actif');
  assert.equal(compter(e, listeA).autoListe, 0);
  assert.equal(compter(e, ['9:1', '9:2']).autoListe, 2);
  // Et dans l'autre sens.
  assert.equal(toutDeselectionner(e, ['9:1', '9:2'], 'B'), 2);
  assert.deepEqual(choisis(e), ['2:1']);
  // Il ne reste dans la liste A que le choix à la main : un second geste le décoche (il n'est pas « écarté »).
  assert.equal(toutDeselectionner(e, listeA, 'A'), 1);
  assert.deepEqual(choisis(e), []);
  assert.equal(statutDe(e, '2:1'), '');
  assert.equal(statutDe(e, '2:4'), 'ecarte');
  assert.equal(toutDeselectionner(e, listeA, 'A'), 0, 'rien de coché : le bouton est désactivé dans l\'écran');
});

test('Oublier les écartés : seulement ceux de la liste, « Tout choisir » peut alors les reprendre', () => {
  const e = etatVide();
  decocher(e, '2:1'); decocher(e, '2:2'); decocher(e, '9:9'); choisir(e, '2:3');
  assert.equal(compter(e, ['2:1', '2:2', '2:3']).ecartesListe, 2);
  assert.equal(oublierEcartes(e, ['2:1', '2:2', '2:3']), 2);
  assert.equal(statutDe(e, '2:1'), ''); assert.equal(statutDe(e, '9:9'), 'ecarte', 'un écarté d\'ailleurs reste');
  assert.equal(statutDe(e, '2:3'), 'manuel');
  toutChoisir(e, ['2:1', '2:2', '2:3'], 'l');
  assert.deepEqual(choisis(e), ['2:1', '2:2', '2:3']);
  // Il ne reste que des écartés : choisis() est vide, mais on peut tout oublier.
  const f = etatVide(); decocher(f, '2:1');
  assert.deepEqual(choisis(f), []);
  assert.equal(oublierEcartes(f, ['2:1']), 1);
  assert.deepEqual(f, etatVide());
});

test('fenêtre « Vider » : la phrase se lit bien quand tout est à la main, quand rien ne l\'est, ou un mélange', () => {
  const c = (manuel, auto) => ({ total: manuel + auto, manuel, auto });
  assert.equal(phraseVider(c(1, 0)), 'Le verset que tu as coché est retiré.');
  assert.equal(phraseVider(c(2, 0)), 'Les 2 versets que tu as cochés sont retirés.');
  assert.equal(phraseVider(c(0, 1)), 'Le verset choisi est retiré.');
  assert.equal(phraseVider(c(0, 125)), 'Les 125 versets choisis sont retirés.');
  assert.equal(phraseVider(c(1, 1)), '2 versets sont retirés, dont 1 que tu as coché toi-même.');
  assert.equal(phraseVider(c(2, 125)), '127 versets sont retirés, dont 2 que tu as cochés toi-même.');
  assert.doesNotMatch(phraseVider(c(1, 0)), /y compris/);
});

test('liste modifiée : seuls les automatiques sont recalculés, jamais un choix à la main ni un écarté', () => {
  const e = etatVide();
  toutChoisir(e, ['2:1', '2:2', '2:3', '2:4'], 'l'); choisir(e, '2:2', 'l'); decocher(e, '2:3', 'l');
  // 2:2 est à la main (il prime sur l'automatique), 2:3 écarté ; la liste devient 2:1, 2:5.
  reajusterAuto(e, 'l', ['2:1', '2:5']);
  assert.deepEqual(choisis(e), ['2:1', '2:2', '2:5']);
  assert.equal(statutDe(e, '2:2'), 'manuel');
  assert.equal(statutDe(e, '2:3'), 'ecarte');
  // Sans « Tout choisir » préalable, une liste qui change n'ajoute rien.
  const f = etatVide(); choisir(f, '2:1', 'l'); reajusterAuto(f, 'l', ['2:1', '2:2']);
  assert.deepEqual(choisis(f), ['2:1']);
});

test('compter : dans la liste, hors liste, écartés, restants', () => {
  const e = etatVide();
  choisir(e, '2:1'); toutChoisir(e, ['2:2', '9:9'], 'x'); decocher(e, '2:3');
  const c = compter(e, L);
  assert.equal(c.total, 3); assert.equal(c.manuel, 1); assert.equal(c.auto, 2);
  assert.equal(c.dansListe, 2); assert.equal(c.horsListe, 1);
  assert.equal(c.ecartesListe, 1); assert.equal(c.restantsListe, 2);
  assert.equal(compter(etatVide(), []).total, 0);
});

test('vider : tout, y compris les écartés', () => {
  const e = etatVide(); choisir(e, '2:1'); decocher(e, '2:2'); toutChoisir(e, ['2:3'], 'l');
  vider(e);
  assert.deepEqual(e, etatVide());
});

test('selection.js : garde l\'ancien format « selection » (lu par articles-liens.js) et la confirmation de « Vider »', () => {
  const src = readFileSync(new URL('../src/js/selection.js', import.meta.url), 'utf8');
  assert.match(src, /sessionStorage\.setItem\('selection', JSON\.stringify\(x\.refs\)\)/);
  assert.match(src, /sessionStorage\.setItem\('selection:statuts'/);
  assert.match(src, /data-copie="vider-confirme"/);
  assert.match(src, /toutDeselectionner\(etat, info\.refs, info\.origine\)/, 'Tout désélectionner vise la liste affichée');
  assert.match(src, /data-sel-oublier/);
  assert.doesNotMatch(src, /\b(alert|confirm|prompt)\(/);
});

test('parcours de l\'auteur : Tout choisir (racine), Remplacer par le croisement, puis changer un mot : pas d\'orphelins', async () => {
  const { indexerTexte, versetsDe, croiserRacine } = await import('../src/js/croiser-outils.js');
  const T = new Map();
  for (let s = 1; s <= 114; s++) T.set(s, JSON.parse(readFileSync(new URL(`../donnees/texte/${String(s).padStart(3, '0')}.json`, import.meta.url), 'utf8')));
  const idx = indexerTexte(T);
  const refsDe = (l) => l.map((x) => x.ref);
  const tous = versetsDe(idx, 'سلم').map((i) => idx.liste[i].ref);
  const e = etatVide();
  toutChoisir(e, tous, 'r:سلم');
  assert.equal(choisis(e).length, 127);
  const o = 'croiser:سلم';
  const avecAmn = refsDe(croiserRacine(idx, 'سلم', ['أمن']).versets);
  assert.equal(avecAmn.length, 31);
  const r = toutChoisir(e, avecAmn, o, { remplacer: true });
  assert.equal(r.retires, 96);
  assert.equal(choisis(e).length, 31);
  // les versets gardés appartiennent à la nouvelle liste, et l'ancienne liste n'est plus « active »
  assert.ok(avecAmn.every((ref) => e.refs[ref].o === o));
  assert.equal(e.autoActif['r:سلم'], undefined);
  // on décoche أمن et on ajoute كفر : la liste change, rien ne reste de l'ancienne
  const avecKfr = refsDe(croiserRacine(idx, 'سلم', ['كفر']).versets);
  reajusterAuto(e, o, avecKfr);
  assert.deepEqual(choisis(e).sort(), [...avecKfr].sort());
  assert.equal(choisis(e).length, avecKfr.length);
});
