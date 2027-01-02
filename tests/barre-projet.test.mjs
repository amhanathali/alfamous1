// Barre du bas (30 déc. 2026, maquette docs/maquettes/barre-projet.html) : calculs purs, liste de la loupe, projet sans recherche, câblage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { verifierTitre, filtrerProjets, trierProjets, libelleProjet, libelleApercu, titreApercu, clavierOuvert, SEUIL_FILTRE } from '../src/js/barre-projet-outils.js';
import { pagesLoupe, groupesLoupe, LOUPE_RUBRIQUES, LOUPE_SANS, RUBRIQUES, SERVICES } from '../src/js/services.js';
import { projetVide, normaliserProjet, chiffres, LIMITES } from '../src/js/projets-outils.js';
import { tacheAffichee } from '../src/js/projets-depart-outils.js';

const src = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('barre : libellés (« Aucun projet », « Aperçu · n », n versets choisis)', () => {
  assert.equal(libelleProjet(null), 'aucun projet'); assert.equal(libelleProjet({ titre: 'La prière' }), 'La prière'); assert.equal(libelleProjet({ titre: '  ' }), 'Sans titre');
  assert.equal(libelleApercu(3), 'Aperçu · 3'); assert.equal(titreApercu(1), '1 verset choisi'); assert.equal(titreApercu(2), '2 versets choisis');
});
test('nouveau projet : un titre suffit, jamais une recherche ; titre vide refusé avec ce qu’il faut faire ; limite de 120', () => {
  assert.deepEqual(verifierTitre('  La   prière '), { titre: 'La prière' });
  assert.match(verifierTitre('   ').erreur, /Écris un titre/); assert.match(verifierTitre(undefined).erreur, /Écris un titre/);
  assert.equal(verifierTitre('x'.repeat(300)).titre.length, LIMITES.titre);
});
test('un projet sans recherche est un projet valide : question libre, rien à copier, tâche « à choisir », aucune recherche de départ', () => {
  const p = projetVide({ titre: 'La prière', uid: 'u', t: 5 });
  assert.equal(p.titre, 'La prière'); assert.deepEqual(p.recherches, []); assert.deepEqual(p.refs, {}); assert.equal(p.question.type, 'libre');
  const c = chiffres(p); assert.equal(c.recherches, 0); assert.equal(c.gardes, 0);
  assert.equal(tacheAffichee(normaliserProjet(p)).id, 'choisir', 'la tâche n’est pas devinée : le membre la choisit');
});
test('sélecteur : filtre (accents ignorés) ; seuil ; plus récent d’abord', () => {
  const l = [{ id: 'a', projet: { titre: 'Mūsā', cree: 1 } }, { id: 'b', projet: { titre: 'La prière', cree: 3 } }, { id: 'c', projet: { titre: 'Racine جرم', cree: 2, metaT: 9 } }];
  assert.deepEqual(filtrerProjets(l, 'musa').map((x) => x.id), ['a']); assert.deepEqual(filtrerProjets(l, 'جرم').map((x) => x.id), ['c']); assert.equal(filtrerProjets(l, '').length, 3);
  assert.deepEqual(trierProjets(l).map((x) => x.id), ['c', 'b', 'a']); assert.ok(SEUIL_FILTRE >= 5);
});
test('clavier : la barre se cache quand la vue visible perd plus de 150 px', () => {
  assert.equal(clavierOuvert(800, 790), false); assert.equal(clavierOuvert(800, 480), true);
});

test('loupe : les rubriques du menu, la page ouverte marquée et à sa place', () => {
  for (const h of ['#/', '#/q/36', '#/lexique', '#/sourates', '#/tafsir/versets', '#/themes', '#/themes?q=36', '#/biblio', '#/notes', '#/biblio/livre/abc', '#/articles', '#/idees', '#/aide', '#/moi']) {
    assert.deepEqual(pagesLoupe(h, 1).map((s) => s.adr), pagesLoupe('#/aide', 1).map((s) => s.adr), `${h} : la même liste partout`);
    assert.ok(pagesLoupe(h, 1).filter((s) => s.ouverte).length <= 1, h);
  }
  assert.deepEqual(pagesLoupe('#/lexique', 1).filter((s) => s.ouverte).map((s) => s.adr), ['#/lexique']);
  assert.deepEqual(groupesLoupe('#/aide', 1).map((g) => g.nom), ['Chercher et lire', 'Interpréter', 'Écrire et créer']);
  assert.deepEqual(groupesLoupe('#/aide', 1).map((g) => g.pages.map((s) => s.adr)), [
    ['#/', '#/sourates', '#/biblio', '#/articles'], ['#/atelier', '#/lexique', '#/themes', '#/tafsir/versets'], ['#/notes', '#/atelier?projets', '#/idees']]);
  // La liste vient des rubriques du menu : une commande qui y entre est proposée ici, sauf exception nommée.
  const attendues = RUBRIQUES.filter((r) => LOUPE_RUBRIQUES.includes(r.id)).flatMap((r) => r.cmds).filter((a) => !LOUPE_SANS.includes(a));
  assert.deepEqual(pagesLoupe('#/aide', 1).map((s) => s.adr), attendues);
});
test('loupe : un visiteur ne voit pas « Mes notes » (page de membre) ; la liste n’est écrite qu’à un seul endroit', () => {
  for (const h of ['#/biblio/livre/x', '#/lexique']) {
    const l = pagesLoupe(h, 0).map((s) => s.adr);
    assert.ok(!l.includes('#/notes') && l.includes('#/idees'), `${h} : un visiteur a les idées de projets, pas Mes notes`);
  }
  for (const f of ['src/js/barre-projet.js', 'src/js/autres-recherche.js']) assert.doesNotMatch(src(f), /'#\/sourates'.*'#\/lexique'|PAGES_AVEC_FILTRE/s, `${f} ne redéfinit pas la liste des pages`);
  assert.match(src('src/js/barre-projet.js'), /groupesLoupe\(location\.hash/);
});

test('barre : trois boutons, Aperçu seulement s’il y a des versets, projet réservé aux membres, loupe pour tous', () => {
  const b = src('src/js/barre-projet.js');
  assert.match(b, /data-bp="projets"[^>]*hidden/); assert.match(b, /data-bp="apercu"[^>]*hidden/); assert.match(b, /data-bp="loupe"/);
  assert.match(b, /barre\.querySelector\('\[data-bp=\"projets\"\]'\)\.hidden = !m/); assert.match(b, /a\.hidden = !nbChoisis\(\)/);
  assert.match(b, /Aucun projet/); assert.match(b, /document\.body\.classList\.add\('avec-barre'\)/);
  // La barre écoute la sélection et le projet : plus de copie de l'ancienne barre dans selection.js.
  assert.match(b, /addEventListener\('selection-changee'/); assert.match(b, /addEventListener\('projet-change'/);
  assert.doesNotMatch(src('src/js/selection.js'), /barre-copie|data-copie="vider"\">|insertAdjacentHTML/);
});
test('sélecteur : + Nouveau projet (un titre), les projets avec filtre, « Aucun projet », page du projet ; quatre états ; pas de recherche obligatoire', () => {
  const b = src('src/js/barre-projet.js');
  assert.match(b, /\+ Nouveau projet/); assert.match(b, /data-bp-filtre/); assert.match(b, /data-bp-aucun/); assert.match(b, /Ouvrir la page du projet/);
  assert.match(b, /Je cherche tes projets/); assert.match(b, /Je n’ai pas pu lire tes projets/); assert.match(b, /Réessayer/); assert.match(b, /Aucun projet pour l’instant/);
  const f = src('src/js/projet-nouveau.js'); // le formulaire commun avec « Mes projets » (lot D)
  assert.match(b, /monterNouveauProjet/); assert.match(f, /creerProjet\(\{ titre: r\.titre, type: /, 'le titre seul crée le projet'); assert.doesNotMatch(b, /resoudreRequete|type="search" name="q"/, 'aucune recherche demandée');
  assert.match(f, /bouton\.disabled = true/, 'bouton désactivé pendant l’envoi'); assert.match(b, /role="alert"/);
});
test('aperçu : les versets exacts, chacun retirable, puis Copier (principal), ouvrir ou choisir un projet, Vider confirmé ; ces boutons ne sont pas dans la barre', () => {
  const b = src('src/js/barre-projet.js'); const bar = b.slice(b.indexOf('export function initBarreProjet'));
  assert.match(b, /data-bp-retirer/); assert.match(b, /Retirer le verset/); assert.match(b, /Écarter le verset \$\{ref\} du projet/);
  assert.match(b, /class="btn principal" data-bp-copier>Copier/); assert.match(b, /Ouvrir le projet/); assert.match(b, /Ajouter à un projet…/); assert.match(b, /data-bp-vider/); assert.match(b, /demanderVider()/);
  assert.ok(b.indexOf('data-bp-copier') < b.indexOf('data-bp-ajouter') && b.indexOf('data-bp-ajouter') < b.indexOf('data-bp-vider'), 'ordre : Copier, projet, Vider');
  assert.doesNotMatch(bar.slice(0, bar.indexOf('</nav>')), /Copier|Vider/, 'la barre elle-même ne porte pas ces boutons');
  assert.match(src('src/js/selection.js'), /Retirer du projet/); assert.match(src('src/js/selection.js'), /Vider la sélection ?/);
  assert.match(b, /Options de copie/);
});
test('barre : libellé « Projet » lié au sélecteur ; « n versets du projet »', () => {
  const b = src('src/js/barre-projet.js');
  assert.match(b, /class="bp-label" id="bp-label" hidden>Ajouts vers :</); assert.match(b, /aria-labelledby="bp-label bp-nom"/);
  assert.equal(titreApercu(65, 'سلم'), '65 versets de « سلم »'); assert.equal(titreApercu(1, 'سلم'), '1 verset de « سلم »');
});
test('plus aucun accès à « contexte d’un article » ; l’écriture reste, pour le lot des types', () => {
  for (const f of ['articles-liens.js', 'lexique.js', 'articles-contexte.js']) assert.doesNotMatch(src(`src/js/${f}`), /Ajouter au contexte|data-contexte-(selection|entree)/, f);
  assert.match(src('src/js/barre-projet.js'), /articleDe\(c\?\.projet\) \? '<button[^']*data-bp-contexte/, 'la barre : seulement dans un projet de type Article');
  assert.match(src('src/js/articles-liens.js'), /export async function ecrireContexte/);
});
test('versets choisis sans recherche : ils entrent dans un projet, nouveau ou existant, avec leur statut', () => {
  const p = src('src/js/projets.js'); const f = src('src/js/projets-fenetres.js');
  assert.match(p, /export function ajouterChoisisAProjet/); assert.match(p, /Object\.assign\(e\.refs, choisis\); remplacerSelection\(e\)/);
  assert.match(f, /export function fenetreAjouterVersets/); assert.match(f, /Créer le projet/); assert.match(f, /data-proj-id/);
});
test('surfaces temporaires : thème inverse (.historique), ×, Échap, clic ailleurs, 44 px ; barre cachée au clavier ; rien ne passe sous la barre', () => {
  const b = src('src/js/barre-projet.js'); const css = src('src/css/barre-projet.css');
  assert.match(b, /class="historique barre-volet"/); assert.match(b, /data-bp-fermer aria-label="Fermer"/); assert.match(b, /e\.key === 'Escape'/); assert.match(b, /premierPlan\(volet, barre\)/);
  assert.match(b, /!e\.target\.closest\('#volet-projet, #barre-projet, dialog, \.infobulle, \.clavier-ar'\)\)/, 'clic ailleurs ferme ; une touche du clavier à l’écran n’est pas « ailleurs »');
  assert.equal((b.match(/^\s*fermerSiOrphelin\(\);$/gm) || []).length, 2, 'le clavier se ferme avec la vue qui portait son champ (ouverture et fermeture du volet)');
  assert.match(b, /if \(ouvert !== 'nouveau'\) fermer\(false\); return;/, '« Nouveau projet » reste ouvert au clic ailleurs');
  assert.match(css, /body\.clavier-natif \.barre-volet \{[^}]*\}[^{]*body\.clavier-ouvert \.barre-volet \{[^}]*bottom: calc\(var\(--hauteur-clavier/, 'le volet passe au-dessus de notre clavier (règle placée après celle du clavier de l’appareil)');
  assert.match(css, /\.bp-btn \{[^}]*min-width: 44px; min-height: 44px/); assert.match(css, /\.barre-volet \.historique-fermer \{ width: 44px; height: 44px; \}/);
  assert.match(css, /\.bp-ligne \{[^}]*min-height: 44px/); assert.match(css, /\.bp-retirer \{[^}]*min-width: 44px; min-height: 44px/); assert.match(css, /\.bp-champ[^{]*\{[^}]*font-size: var\(--champ\)/);
  assert.match(css, /body\.clavier-ouvert \.barre-projet, body\.clavier-natif \.barre-projet \{ display: none; \}/);
  assert.match(b, /clavier-natif/); assert.match(b, /visualViewport/);
  assert.match(css, /body\.avec-barre \.pied \{ padding-bottom: calc\(40px \+ var\(--barre-bas\)\); \}/);
  for (const c of ['.avis', '.fiche-mot', '.lecteur', '.bandeau-app', '.bouton-sel-remarque.bas-ecran']) assert.match(css, new RegExp(`${c.replace(/\./g, '\\.')}[^{]*\\{ bottom: calc\\(`), `${c} reste au-dessus de la barre`);
  assert.doesNotMatch(css, /#[0-9a-f]{3,6}\b/i, 'couleurs par variables seulement'); assert.doesNotMatch(css, /!important/);
});
test('la loupe n’est plus dans les champs : ni le champ principal ni la carte ; la roue des réglages reste', () => {
  const idx = src('src/index.html');
  assert.doesNotMatch(idx, /id="bouton-autres"|id="autres-recherche"|autres-zone/); assert.match(idx, /id="bouton-reglages"/);
  assert.doesNotMatch(src('src/js/themes-champ.js'), /data-loupe-carte|autres-zone/);
  assert.match(src('src/index.html'), /css\/barre-projet\.css/); assert.match(src('src/js/app.js'), /initBarreProjet\(\)/);
});
test('la saisie du champ passe au filtre de la page ouverte et à la carte ; depuis la carte « Recherche principale » reste proposée', () => {
  const a = src('src/js/autres-recherche.js');
  assert.match(a, /'#\/lexique': '#filtre-lexique'/); assert.match(a, /'#\/sourates': '\.filtre-sourates'/); assert.match(a, /'#\/tafsir\/versets': '#filtre-tafsir'/);
  assert.match(a, /adresse === '#\/themes'\) \{ versCarte\(valeur\)/); assert.match(a, /adresse === 'principale'/); assert.match(a, /window\.addEventListener\('hashchange', reporterSaisie\)/);
  assert.match(src('src/js/barre-projet.js'), /data-bp-vers="principale"/);
});

test('projet sans recherche : « Ce projet réunit plusieurs racines » ne s’affiche que s’il y a vraiment plusieurs racines', async () => {
  const { phraseChoisir, PHRASE_PROJET_VIDE, tacheAffichee, tacheDeProjet } = await import('../src/js/projets-depart-outils.js');
  const { TEXTE_CHOISIR_TACHE, ajouterRecherche } = await import('../src/js/projets-outils.js');
  const vide = projetVide({ titre: 'La prière', uid: 'u', t: 5 });
  const t = tacheAffichee(vide); assert.equal(t.id, 'choisir'); assert.equal(t.genre, 'vide'); assert.equal(t.nbRacines, 0);
  assert.equal(phraseChoisir(t.genre, t.nbRacines), PHRASE_PROJET_VIDE); assert.doesNotMatch(PHRASE_PROJET_VIDE, /racines/);
  const a = tacheDeProjet(vide); assert.equal(a.tache, 'choisir'); assert.equal(phraseChoisir(a.genre, a.nbRacines), PHRASE_PROJET_VIDE, 'l’Atelier dit la même chose');
  const r = (cle, racine) => ({ type: 'racine', cle, racine, titre: `Racine ${racine}`, nb: 3 });
  let deux = vide; for (const x of [r('a', 'سلم'), r('b', 'جرم')]) deux = ajouterRecherche(deux, x, 9).projet;
  deux = { ...deux, question: { type: 'libre', texte: '' } };
  assert.equal(phraseChoisir('liste', 2), TEXTE_CHOISIR_TACHE, 'avec deux racines, le message d’origine reste');
  assert.doesNotMatch(phraseChoisir('liste', 0), /racines/); assert.doesNotMatch(phraseChoisir('liste', 1), /racines/);
  assert.match(src('src/js/projet-page.js'), /phraseChoisir\(tache\.genre, tache\.nbRacines, p\.recherches\.length\)/); assert.match(src('src/js/atelier-sources.js'), /phraseChoisir\(genre, nbRacines, projet\.recherches\.length\)/);
  assert.ok(deux.recherches.length === 2);
});

test('la barre du bas reste en thème inverse (30 déc. 2026) : dans les trois listes, pas de couleur écrasée, contrastes d’au moins 4,5', () => {
  const css = src('src/css/app.css');
  assert.match(css, /\n\.barre-projet, \.fiche-mot, \.fenetre[^{]*\{\n\s+--fond: #15171a;/, 'thème clair : la barre est sombre');
  assert.match(css, /:root\[data-theme='sombre'\] :is\(\.barre-projet, \.fiche-mot[^)]*\) \{\n\s+--fond: #f7f4ee;/, 'thème sombre : la barre est claire');
  assert.match(css, /:root:not\(\[data-theme='clair'\]\) :is\(\.barre-projet, \.fiche-mot[^)]*\) \{\n\s+--fond: #f7f4ee;/, 'thème de l’appareil sombre : la barre est claire');
  assert.doesNotMatch(css, /barre-copie/, 'plus de classe morte dans les listes');
  assert.match(src('src/css/puces-themes.css'), /\.barre-projet, \.fiche-mot/);
  const b = src('src/css/barre-projet.css');
  assert.doesNotMatch(b, /\.barre-projet\s*\{[^}]*(--fond|--surface|--texte|--lien|--accent)\s*:/, 'barre-projet.css ne redéfinit aucune couleur du thème inverse');
  assert.doesNotMatch(b, /#[0-9a-f]{3,6}\b/i, 'couleurs par variables seulement');
  const lum = (h) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const rapport = (a, c) => { const [x, y] = [lum(a), lum(c)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  // Barre sombre (page claire) puis barre claire (page sombre) : texte sur surface, lien sur surface, lien sur accent-doux (Aperçu, loupe), discret sur surface.
  for (const [nom, p] of [['sombre', { surface: '#1d2024', texte: '#e8e6e1', lien: '#e8b27d', doux: '#3a2b1d', discret: '#a3a8b0' }], ['claire', { surface: '#ffffff', texte: '#1f2328', lien: '#8a4b16', doux: '#f3e5d6', discret: '#5f6670' }]]) {
    for (const [a, c] of [[p.texte, p.surface], [p.lien, p.surface], [p.lien, p.doux], [p.texte, p.doux], [p.discret, p.surface]]) assert.ok(rapport(a, c) >= 4.5, `barre ${nom} : ${a} sur ${c} = ${rapport(a, c).toFixed(2)}`);
  }
  assert.match(b, /\.bp-btn:focus-visible \{ outline: 2px solid var\(--lien\)/, 'le focus se voit sur les deux fonds');
  assert.match(b, /\.barre-projet \{[^}]*border-top: 2px solid var\(--lien\)/, 'un trait la sépare du volet ouvert au-dessus');
});
test('« Aller vers » : la page du projet en cours en tête ; Atelier et sourates ont leur propre icône', () => {
  const b = src('src/js/barre-projet.js');
  assert.match(b, /Mon projet : \$\{bdiArabe\(echapper\(titreProjet/); assert.match(b, /const monProjet = c \?/, 'sans projet : rien de plus');
  for (const [adr, ico] of [['#/atelier', '🔬'], ['#/sourates', '📗']]) assert.deepEqual(SERVICES.filter((s) => s.ico === ico).map((s) => s.adr), [adr]);
});
test('créer depuis le projet : le projet voyage dans l’adresse ; joint à l’enregistrement, sans changer de projet en cours', () => {
  const b = src('src/js/barre-projet.js');
  for (const a of ['#/note/nouvelle?joindre=', '#/biblio/proposer?joindre=']) assert.ok(b.includes(a), a);
  assert.match(src('src/js/notes.js'), /params\.get\('joindre'\)[^\n]*\n\s*if \(projet\) joindreCreation\(projet, \{ g: 'note'[^\n]*prive: !publier/);
  assert.match(src('src/js/biblio.js'), /if \(joindre\) joindreCreation\(joindre, \{ g: 'ressource'/);
  const j = src('src/js/projets-joindre.js'); const f = j.slice(j.indexOf('export async function joindreCreation'), j.indexOf('function choisirProjet'));
  assert.match(f, /modifierProjet\(id,/); assert.doesNotMatch(f, /entrerProjet/); assert.match(f, /annoncer\(id, x, nom\)/);
});
