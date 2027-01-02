// Deuxième essai réel (25 déc. 2026) : les cinq corrections de l'Atelier.
import { CONSIGNES_V59 } from '../scripts/lib/consignes-depart-v59.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { indexerTexte, croiserRacine } from '../src/js/croiser-outils.js';
import { assemblerCroise, repartirArticles, choisirPreuves, LIMITE_ARTICLES } from '../src/js/depot-croise-outils.js';
import { controlesDepot, resumeEpreuve, demandeRenvoi } from '../src/js/retour-controle-outils.js';
import { depotPourControle } from '../src/js/depot-croise-outils.js';

const lire = (f) => readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8');
const T = new Map();
for (let s = 1; s <= 114; s++) T.set(s, JSON.parse(readFileSync(new URL(`../donnees/texte/${String(s).padStart(3, '0')}.json`, import.meta.url), 'utf8')));
const idx = indexerTexte(T);
const versets = croiserRacine(idx, 'سلم', ['أمن', 'كفر']).versets;
const depot = depotPourControle('epreuve', { code: 'ABC-1234', preuves: choisirPreuves(versets.length), versets, racine: 'سلم', etudies: 10 });
const pt = (r) => r.replace(':', '.');

// ---------- 1 et 2 : versets inventés, comptes ----------
test('renvoi : les absents, les versets inventés à retirer et les doubles, en un seul message', () => {
  const m = demandeRenvoi(['3:85', '6:127'], 'ÉPREUVE', { hors: ['64:73', '71:79'], doubles: ['2:208'] });
  assert.match(m, /Il manque 2 versets dans TIENT, RÉSISTE ou NE SAIS PAS : 3:85, 6:127\./);
  assert.match(m, /Retire 64:73, 71:79 : ces versets ne sont pas dans le dossier/);
  assert.match(m, /Classe une seule fois 2:208/);
  assert.match(m, /Redonne le bloc entier, corrigé\.$/);
  assert.match(demandeRenvoi(['4:92'], 'LEXIQUE'), /Il manque 1 verset dans FAMILLES ou NON CLASSÉS : 4:92\. Redonne le bloc entier, avec chacun/);
});

test('épreuve : un verset inventé n\'est ni compté « tient » ni oublié dans le renvoi ; le total est juste', () => {
  const refs = depot.refs; const [a, b, c, d, ...reste] = refs;
  const inv = ['64.73', '71.79'];
  const corps = `SENS ÉPROUVÉ : s\nTIENT : ${[a, b, c, ...reste.slice(0, 5), ...inv].map(pt).join(', ')}\nRÉSISTE :\n- ${pt(d)} : raison\nNE SAIS PAS : rien\nLES PLUS FAIBLES : rien\nAVIS : garder\nSENS PRÉCISÉ : rien`;
  const r = resumeEpreuve(corps, refs);
  assert.equal(r.tient, 3 + 5, 'les deux inventés ne comptent pas'); assert.equal(r.resiste, 1);
  assert.equal(resumeEpreuve(corps).tient, 10, 'sans la liste du dossier, on compte tout (ancien comportement)');
  const notes = controlesDepot({ type: 'ÉPREUVE', cle: 'سلم', corps }, depot);
  const texte = notes.map((n) => n.texte).join('\n');
  const total = r.tient + r.resiste + r.nesaispas;
  assert.match(texte, new RegExp(`${total} versets éprouvés sur ${refs.length} : 8 tiennent, 1 résistent`));
  assert.match(texte, /Versets cités qui ne sont pas dans le dossier \(non comptés\) : 64:73, 71:79/);
  const renvois = notes.filter((n) => n.renvoi);
  assert.equal(renvois.length, 1, 'un seul message à renvoyer');
  assert.match(renvois[0].renvoi, /Retire 64:73, 71:79/); assert.match(renvois[0].renvoi, /Il manque/);
});

test('épreuve complète sans erreur : tout est « ok », aucun renvoi', () => {
  const corps = `SENS ÉPROUVÉ : s\nTIENT : ${depot.refs.map(pt).join(', ')}\nRÉSISTE : rien\nNE SAIS PAS : rien\nLES PLUS FAIBLES : rien\nAVIS : garder\nSENS PRÉCISÉ : rien`;
  const notes = controlesDepot({ type: 'ÉPREUVE', cle: 'سلم', corps }, depot);
  assert.ok(notes.every((n) => !n.renvoi));
  assert.match(notes[0].texte, new RegExp(`${depot.refs.length} versets éprouvés sur ${depot.refs.length} : ${depot.refs.length} tiennent`));
});

test('étude (LEXIQUE) : un verset hors dépôt donne aussi le message à renvoyer', () => {
  const corps = `SENS : s\nBASE : x\nCROISEMENTS :\n- rien\nFAMILLES :\n- f : ${depot.refs.map(pt).join(', ')}, 64.73\nRÉSISTE : rien\nNON CLASSÉS : rien\nÉCARTS : rien\nDONNÉES MANQUANTES : rien\nSTATUT : provisoire`;
  const n = controlesDepot({ type: 'LEXIQUE', cle: 'سلم', corps }, depot).find((x) => x.renvoi && /pas dans le dépôt/.test(x.texte));
  assert.ok(n); assert.match(n.renvoi, /Retire 64:73/);
});

// ---------- 3 : articles ----------
const art = (titre, racines, texte) => ({ titre, resume: 'Un résumé qui donne la conclusion.', adresse: `https://alfamous.ca/articles/${titre}/`, racines, texte });
test('articles : texte entier pour ceux qui étudient la racine ; les autres sont seulement comptés', () => {
  const r = repartirArticles([art('a', ['سلم', 'جرم'], 'TEXTE ENTIER A'), art('b', ['كفر'], 'TEXTE B'), art('c', [], 'TEXTE C')], 'سلم');
  assert.deepEqual(r.etudient.map((x) => x.titre), ['a']); assert.equal(r.autres, 2);
  const b = croiserRacine(idx, 'سلم', ['أمن']);
  const t = assemblerCroise({ date: 'x', racine: 'سلم', totalRacine: 127, mots: [], voisins: 0, versets: b.versets.slice(0, 3), nbCroisement: 3, horsListe: 0, lexiques: [], articles: [art('a', ['سلم'], 'TEXTE ENTIER A'), art('b', ['كفر'], 'TEXTE B')], mesCommentaires: '', code: 'AAA-1111', preuves: [1, 2, 3], incomplets: [] });
  assert.match(t, /1 article qui étudie la racine سلم, texte entier joint, et 1 autre cite seulement un ou des versets choisis \(non joint, non exigé\)/);
  assert.match(t, /## Articles qui étudient la racine سلم[^\n]*\n\n### a — https:\/\/alfamous\.ca\/articles\/a\/\nTEXTE ENTIER A/);
  assert.ok(!t.includes('TEXTE B') && !t.includes('Un résumé qui donne la conclusion'), 'aucun résumé, aucun texte des autres');
  assert.ok(!/Articles liés \(déjà publiés\)/.test(t));
});
test('articles : au-delà de 40 000 caractères, l\'adresse seulement, dit clairement', () => {
  const long = 'x'.repeat(25000);
  const r = repartirArticles([art('a', ['سلم'], long), art('b', ['سلم'], long)], 'سلم');
  assert.equal(r.coupes, 1); assert.equal(r.etudient[1].texte, ''); assert.ok(r.caracteres <= LIMITE_ARTICLES);
  const t = assemblerCroise({ date: 'x', racine: 'سلم', totalRacine: 127, mots: [], voisins: 0, versets: versets.slice(0, 2), nbCroisement: 2, horsListe: 0, lexiques: [], articles: [art('a', ['سلم'], long), art('b', ['سلم'], long)], mesCommentaires: '', code: 'AAA-1111', preuves: [1, 2], incomplets: [] });
  assert.match(t, /1 article sans texte joint : dossier trop long, adresse seulement/);
});
test('articles : sans racine étudiée dans aucun article, le dossier le dit', () => {
  const t = assemblerCroise({ date: 'x', racine: 'سلم', totalRacine: 127, mots: [], voisins: 0, versets: versets.slice(0, 2), nbCroisement: 2, horsListe: 0, lexiques: [], articles: [], mesCommentaires: '', code: 'AAA-1111', preuves: [1, 2], incomplets: [] });
  assert.match(t, /aucun article relié à ces racines, et aucun ne cite ces versets/);
});
test('articles : articlesLies rend les racines et le texte de chaque article', () => {
  const s = lire('dossier-briques.js');
  assert.match(s, /racines: \[\.\.\.\(a\.racines \|\| \[\]\), \.\.\.\(a\.lexique \|\| \[\]\)\], versets: Array\.isArray\(a\.versets\) \? a\.versets : \[\], texte: texteDuCorps\(a\.corps\)/);
});

// ---------- 4 et 5 : câblage ----------
test('éprouver son propre sens : fenêtre, vérification de la racine, un seul bouton principal, sortie', () => {
  const f = lire('epreuve-propre.js');
  assert.equal((f.match(/btn principal/g) || []).length, 1);
  assert.match(f, /data-fermer>Annuler/); assert.match(f, /racineConnue/); assert.match(f, /ampouleTitre/);
  assert.ok(!f.includes('form-compte'), 'form-compte est la classe du formulaire de connexion (compte.js l\'intercepte)');
  assert.match(f, /name="racine"/); assert.match(f, /name="sens"/);
  const a = lire('atelier-dossier.js');
  assert.match(a, /tache === 'eprouver' && !etat\.epreuve\) \{ sensPropre/);
  assert.match(a, /tous: true/);
});
test('nouvelle version : le bandeau la note, « Rassembler » la dit avant de partir', () => {
  assert.match(lire('hors-ligne.js'), /marquerNouvelleVersion\(\)/);
  const a = lire('atelier-dossier.js');
  assert.match(a, /nouvelleVersionAttend\(\) && !etat\.versionIgnoree/);
  const v = lire('atelier-croisement.js'); assert.match(v, /Recharger la page/); assert.match(v, /Rassembler quand même/);
});

// ---------- 2 : consignes version 5.2 ----------
import { CONSIGNES_DEPART } from '../scripts/lib/consignes-depart.mjs';
import { CONSIGNES_V51 } from '../scripts/lib/consignes-depart-v51.mjs';
import { planifier } from '../scripts/lib/consignes-miseajour.mjs';
test('consignes 5.2 : décision INCOMPLET limitée, négation 6.125 / 3.64, articles non exigés, épreuve ligne par ligne', () => {
  const par = (id) => CONSIGNES_V59.find((c) => c.id === id).texte;
  assert.match(par('commune'), /INCOMPLET dans deux cas seulement[^\n]*Tout autre manque \(lexique, interprétations ou articles non exigés\) va dans MANQUE et ne t'arrête pas\./);
  for (const x of ['(6.125)', '(« nous n\'associons rien, nous sommes muslimūn », 3.64)', 'Les articles sans texte joint ne sont pas exigés', 'sans étiquette comme « F1 »']) assert.ok(par('etudier').includes(x), x);
  for (const x of ['Rien d\'autre : ni lexique, ni articles, ni interprétations', 'une ligne par verset', 'le total doit être celui de l\'inventaire', 'Toute référence absente du dossier est une faute', 'jamais une liste de sens', 'donne l\'avis « abandonner »']) assert.ok(par('eprouver').includes(x), x);
  assert.equal(CONSIGNES_V59.length, 9);
});
test('consignes 5.2 : la version 5.1 intacte passe à la 5.2 ; une consigne modifiée, ou à note Skill_ modifiée, est gardée', () => {
  const nouveau = CONSIGNES_DEPART.find((c) => c.id === 'etudier').texte; const v51 = CONSIGNES_V51.find((c) => c.id === 'etudier').texte;
  assert.notEqual(nouveau, v51);
  const precedents = [{ texte: v51, versionMax: 6 }];
  assert.equal(planifier({ existante: { texte: v51, version: 5 }, noteTexte: v51, precedents, nouveau }).action, 'mettre');
  assert.equal(planifier({ existante: { texte: v51 + ' ajout', version: 5 }, precedents, nouveau }).action, 'garder');
  const g = planifier({ existante: { texte: v51, version: 5 }, noteTexte: v51 + ' ma note', precedents, nouveau });
  assert.equal(g.action, 'garder'); assert.match(g.pourquoi, /note Skill_/);
  assert.equal(planifier({ existante: { texte: nouveau, version: 6 }, precedents, nouveau }).action, 'a-jour');
});

// ---------- 3 : racines des articles (tableau validé par l'auteur) ----------
import { lireListe } from '../scripts/lib/racines-articles-liste.mjs';
import { planRacines, cleTitre } from '../scripts/lib/racines-articles-outils.mjs';
const racinesCoran = new Set(Object.keys(JSON.parse(readFileSync(new URL('../donnees/racines.json', import.meta.url), 'utf8'))));
test('racines des articles : 88 lignes, titres uniques, chaque racine existe dans racines.json', () => {
  const l = lireListe();
  assert.equal(l.length, 88);
  assert.equal(new Set(l.map((x) => cleTitre(x.titre))).size, 88);
  for (const x of l) { assert.ok(x.racines.length >= 1 && x.racines.length <= 5, x.titre); for (const r of x.racines) assert.ok(racinesCoran.has(r), `${r} (${x.titre})`); }
  assert.deepEqual(l.find((x) => x.titre.includes('Le sens des déclinaisons de la racine سلم')).racines, ['سلم', 'جرم']);
});
test('racines des articles : titre retrouvé sans casse ni emoji ; ne change que le champ racines ; refuse l\'ambigu et l\'inconnu', () => {
  const liste = [{ titre: '🕌 مسلم (muslim) VS مجرم (mujrim)', racines: ['سلم', 'جرم'] }, { titre: 'Qui est ton rassoul (رسل)', racines: ['رسل'] }, { titre: 'Absent', racines: ['سلم'] }, { titre: 'Double', racines: ['سلم'] }, { titre: 'Bruit', racines: ['xyz'] }];
  const arts = [{ id: 'a', titre: 'مسلم (Muslim) vs مجرم (Mujrim)', statut: 'publie', racines: [] }, { id: 'b', titre: 'QUI EST TON RASSOUL (رسل)', statut: 'publie', racines: ['رسل'] },
    { id: 'c', titre: 'double', statut: 'publie', racines: [] }, { id: 'd', titre: 'Double', statut: 'publie', racines: [] }, { id: 'e', titre: 'bruit', statut: 'brouillon', racines: [] }];
  const p = planRacines(liste, arts, racinesCoran);
  assert.deepEqual(p.aEcrire, [{ id: 'a', racines: ['سلم', 'جرم'] }, { id: 'e', racines: ['xyz'] }]);
  assert.equal(p.dejaAJour, 1); assert.deepEqual(p.introuvables, ['Absent']); assert.deepEqual(p.ambigus, ['Double']); assert.equal(p.inconnues.length, 1);
  assert.ok(p.aEcrire.every((x) => Object.keys(x).sort().join() === 'id,racines'), 'seul le champ racines');
  const r = planRacines([{ titre: 'T', racines: ['سلم'] }], [{ id: 'z', titre: 'T', statut: 'publie', racines: ['جرم'] }], racinesCoran);
  assert.equal(r.remplaces, 1); assert.equal(r.lignes[0].etat, 'REMPLACE');
});
test('racines des articles : le script sauvegarde avant, n\'écrit que sur --ecrire, confirme en production', () => {
  const s = readFileSync(new URL('../scripts/remplir-racines-articles.mjs', import.meta.url), 'utf8');
  assert.ok(s.indexOf('writeFileSync') < s.indexOf('batch()'), 'sauvegarde avant toute écriture');
  assert.match(s, /if \(!ecrire\) \{[^}]*process\.exit\(0\)/);
  assert.match(s, /alias === 'prod'[\s\S]*\(oui\/non\)/);
  assert.match(s, /update\(db\.collection\('articles'\)\.doc\(x\.id\), \{ racines: x\.racines \}\)/);
});
