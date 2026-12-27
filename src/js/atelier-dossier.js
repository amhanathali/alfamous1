// Atelier d'interprétation, lot 2 : repérer ce que contient le texte, puis rassembler le dossier (sans IA, gratuit).
// L'assemblage du texte est dans atelier-dossier-outils.js (pur, testé) ; les lectures Firestore dans dossier-briques.js.
// Ici : l'écran (pastilles, format, cases, résultat) et la lecture des données de l'application.
import { ampouleTitre } from './aides-outils.js';
import { TEXTE_CHOISIR_TACHE } from './projets-outils.js';
import { echapper, messageErreur } from './commentaires-format.js';
import * as D from './donnees.js';
import { reperer } from './references.js';
import { titreDuTexte } from './atelier-outils.js';
import { indexerFormes, enrichirReperes } from './mots-racines.js';
import { amisRacine, declinaisons } from './recherche.js';
import { lexiqueDe, interpretationsDe, articlesLies, commentairesDe } from './dossier-briques.js';
import { assembler, FORMATS, LIMITES_DOSSIER, tailleDossier, phraseTaille, elementsActifs, signatureDossier, limiteDossier } from './atelier-dossier-outils.js';
import { consignesHtml, texteConsignes, attendreConsignes, tacheEffective, rafraichirConsignes, majTaille } from './consignes.js';
import { joindre } from './consignes-outils.js';
import { lireDepotCroise } from './depot-croise.js';
import { preparerEpreuve } from './epreuve.js';
import { fenetreSensPropre } from './epreuve-propre.js';
import { nouvelleVersionAttend } from './version-attente.js';
import { ouvrirFenetre, fermerFenetre } from './compte.js';
import { genererCode, garderDepot } from './depot-croise-outils.js';

export const dossierInitial = () => ({ reperes: null, format: 'court', options: { lexique: true, articles: true, commentaires: true, textesArticles: false }, mesCommentaires: '', texte: '', etat: 'repos', erreur: '' });

const AIDE_REPERAGE = `<p>Alfamous lit ton texte et repère ce qu'il peut rassembler : des <b>versets</b> (<code>2.255</code>, <code>3:2-5</code>), des <b>racines</b> écrites en arabe sans voyelles, des <b>mots-clés</b> avec #.</p>
  <p><b>À quoi ça sert :</b> chaque mot arabe de ton texte est ramené à sa <b>racine</b> (يَعْبُدُونَ → عبد), car c'est la racine qui permet de rassembler ses occurrences, ses amis et son lexique. Seules les racines significatives sont retenues : un mot dont la racine n'a que 1 ou 2 lettres (« qui », « dans »…) est un mot de liaison, il est ignoré.</p>
  <p>Clique une pastille pour la retirer du dossier (re-clique pour la remettre). Une référence qui n'existe pas, ou un mot que le Coran ne contient pas, est marqué et n'est pas utilisé.</p>`;
const AIDE_DOSSIER = `<p>Le dossier est un texte que tu copies dans ton IA. Alfamous le construit sans IA, avec ce que l'application sait déjà : versets, occurrences, amis des racines, lexique, interprétations, articles liés.</p>
  <p><b>Court</b> (conseillé) : l'essentiel, il tient dans une conversation. <b>Complet</b> : tout, mais il peut être très long. Les mots de liaison (« qui », « dans »…) sont dans un bloc à part.</p>
  <p><b>Mes commentaires</b> : ta propre note pour ton IA (ce que tu cherches, ce que tu as déjà compris, une consigne). Elle est ajoutée au dossier telle que tu l'écris. Les traductions de Tanzil ne sont jamais incluses.</p>`;

const CASES = [['lexique', 'Le lexique et les interprétations'], ['articles', 'Les articles liés'], ['commentaires', 'Les commentaires visibles']];
const CASE_TEXTES = ['textesArticles', 'Joindre le texte des articles']; // seulement pour un croisement : le texte est long, les adresses suffisent
let indexFormes = null; // formes du Coran → racines, construit une fois (114 fichiers déjà en mémoire pour les amis)
const NOM_TYPE = { verset: 'Verset', racine: 'Racine', mot: 'Mot', 'mot-cle': 'Mot-clé' };

export function dossierHtml(etat) {
  const d = etat.dossier;
  return `<div class="carte atelier-dossier">
    <h2>Ce que ton texte contient${ampouleTitre('Repérage du texte', AIDE_REPERAGE)}</h2>
    <p><button type="button" class="btn" data-reperer>Repérer</button></p>
    <div data-zone-reperes>${reperesHtml(d)}</div>
    ${consignesHtml(etat)}
    <h3 class="atelier-sous-titre">Le dossier à copier${ampouleTitre('Le dossier', AIDE_DOSSIER)}</h3>
    <div class="filtres atelier-choix" role="radiogroup" aria-label="Taille du dossier">${Object.entries(FORMATS).map(([k, n]) => `<button type="button" class="${d.format === k ? 'actif' : ''}" role="radio" aria-checked="${d.format === k}" data-format="${k}">${n}</button>`).join('')}</div>
    <div class="atelier-cases">${[...CASES, ...(etat.source?.depot ? [CASE_TEXTES] : [])].map(([k, n]) => `<label class="case-ligne"><input type="checkbox" name="dossier-${k}" data-aide="non" data-option="${k}"${d.options[k] ? ' checked' : ''}> <span>${n}</span></label>`).join('')}</div>
    <label>Mes commentaires <small>(note supplémentaire pour ton IA)</small><textarea name="dossier-mes-commentaires" data-aide="atelier-commentaires" data-mes-commentaires rows="3" maxlength="5000">${echapper(d.mesCommentaires)}</textarea></label>
    <p><button type="button" class="btn principal" data-rassembler>Rassembler le dossier</button></p>
    <div data-zone-dossier>${resultatHtml(etat)}</div>
  </div>`;
}

function reperesHtml(d) {
  if (!d.reperes) return '<p class="aide">Clique « Repérer » pour voir ce qu\'Alfamous trouve dans ton texte.</p>';
  if (!d.reperes.length) return '<p class="aide">Rien de repéré : écris un verset (<code>2.255</code>), une racine en arabe (<code>عبد</code>) ou un #mot-clé, puis repère à nouveau.</p>';
  const sens = (x) => (!x.ok ? 'introuvable' : x.type === 'mot' ? (x.inconnu ? 'racine introuvable' : x.liaison ? `mot de liaison (${x.racine})` : `→ racine ${x.racine}`) : x.liaison ? 'mot de liaison' : '');
  const titre = (x) => (!x.ok ? 'Introuvable dans le Coran' : x.liaison ? 'Mot de liaison, mis de côté : clique pour l’ajouter quand même' : x.inconnu ? 'Ce mot n’est pas dans le Coran : sa racine est inconnue' : x.retire ? 'Retiré du dossier : clique pour le remettre' : 'Dans le dossier : clique pour le retirer');
  return `<div class="atelier-reperes">${d.reperes.map((x) => `<button type="button" class="atelier-repere${x.retire ? ' retire' : ''}${x.ok && !x.inconnu ? '' : ' refuse'}" data-repere="${echapper(x.cle)}" aria-pressed="${!x.retire && x.ok}"${x.ok && !x.inconnu ? '' : ' disabled'} title="${echapper(titre(x))}"><small>${NOM_TYPE[x.type]}</small> <span dir="auto">${echapper(x.cle)}</span> <small>${echapper(sens(x))}</small></button>`).join('')}</div>${compteReperes(d.reperes)}`;
}

// « N repérés, dont M dans le dossier » : la liste défile dans son cadre quand elle est longue.
function compteReperes(l) {
  const dedans = l.filter((x) => x.ok && !x.inconnu && !x.retire).length;
  return `<p class="aide" role="status">${l.length} repérés, dont ${dedans} dans le dossier.</p>`;
}

// Après « Copier » ou « Télécharger » : la suite, sans nommer d'abonnement obligatoire.
function etMaintenantHtml() {
  return `<div class="atelier-suite" data-et-maintenant role="region" aria-label="Et maintenant ?">
    <h3>Et maintenant ?</h3>
    <ol>
      <li>Ouvre l’IA de ton choix (Claude, ChatGPT, Gemini ou une autre).</li>
      <li>Colle le texte dans une nouvelle conversation et envoie-le. Ton IA peut transformer un long collage en fichier joint : c’est normal, envoie-le.</li>
      <li>Elle répond d’abord par une fiche de contrôle. Lis-la, puis laisse-la continuer ; discute avec elle et écris « rédige » quand tu es prêt.</li>
      <li>Reviens dans Alfamous et colle ici toute sa réponse, fiche comprise : Alfamous la compare au dossier avant que tu publies.</li>
    </ol>
    <button type="button" class="lien-bouton" data-masquer-suite>Masquer</button>
  </div>`;
}

const marquer = (etat) => { etat.dossier.signature = signatureDossier(etat, tacheEffective(etat)); };

function resultatHtml(etat) {
  const d = etat.dossier;
  if (d.etat === 'charge') return '<p class="aide" role="status">Rassemblement du dossier…</p>';
  if (d.etat === 'erreur') return `<p class="message erreur" role="alert">${echapper(d.erreur)} <button type="button" class="lien-bouton" data-rassembler>Réessayer</button></p>`;
  if (d.etat !== 'pret') return '<p class="aide">Le dossier apparaîtra ici : tu pourras le relire et le corriger avant de le copier.</p>';
  return `<p class="croiser-alerte" data-dossier-ancien role="status" hidden>Dossier d’avant : tu as changé la source, la tâche ou le texte depuis. Rassemble de nouveau avant de copier.</p>
    <label>Texte à copier-coller dans ton IA<textarea name="dossier" data-aide="non" class="dossier" rows="14" spellcheck="false">${echapper(d.texte)}</textarea></label>
    <p class="aide" data-taille-dossier aria-live="polite">${echapper(phraseTaille(tailleDossier(d.texte, limiteDossier(d))))}</p>
    <p class="aide">Les consignes sont en haut, avant la ligne <code>=== DOSSIER ===</code>. Le bouton « Copier » sous le champ copie tout.</p>
    <p><button type="button" class="btn principal" data-telecharger-dossier>Télécharger (.md)</button></p>
    ${d.copie ? etMaintenantHtml() : ''}`;
}

// ---------- Lecture ----------
async function repererTexte(etat) {
  const [sourates, R] = await Promise.all([D.sourates(), D.racines()]);
  const liste = reperer(etat.texte, { sourates, racines: new Set(Object.keys(R)) });
  if (!indexFormes) indexFormes = indexerFormes(await D.toutLeTexte());
  const reperes = enrichirReperes(liste, indexFormes);
  const avant = new Map((etat.dossier.reperes || []).map((x) => [x.cle, x.retire]));
  etat.dossier.reperes = reperes.map((x) => ({ ...x, retire: avant.has(x.cle) ? avant.get(x.cle) : !!x.retireParDefaut }));
}

async function lireVersets(refs, textesDe) {
  const sortie = [];
  for (const ref of refs) {
    const [s, v] = ref.split(':').map(Number);
    const x = (await textesDe(s)).versets.find((e) => e.v === v);
    sortie.push(x ? { ref, ar: x.ar, tr: x.tr } : { ref, introuvable: true });
  }
  return sortie;
}

// Chaque lecture qui échoue est signalée en tête du dossier et ne bloque pas le reste.
async function essayer(incomplets, quoi, f, defaut = null) {
  try { return await f(); } catch (e) { incomplets.push(`${quoi} : ${messageErreur(e)}`); return defaut; }
}

async function lire(etat) {
  const d = etat.dossier; const lim = LIMITES_DOSSIER[d.format]; const incomplets = [];
  if (etat.source?.erreur) incomplets.push(`La source choisie n'a pas pu être lue (${etat.source.erreur}) : seul le texte présent est utilisé.`);
  if (etat.epreuve && tacheEffective(etat) === 'eprouver') { const r = await preparerEpreuve(etat, etat.epreuve); if (!r.vide) { d.depot = r.depot; return r.texte; } }
  if (etat.source?.depot) { d.depot = null; return lireDepotCroise(etat, incomplets); } // dépôt version 4 d'un croisement
  await repererTexte(etat); // le texte a pu changer depuis le dernier repérage ; les pastilles retirées le restent
  const el = elementsActifs(d.reperes);
  const refs = el.versets;
  const maxVersets = d.format === 'court' ? 40 : 200;
  if (refs.length > maxVersets) incomplets.push(`Trop de versets (${refs.length}) : les ${maxVersets} premiers seulement.`);
  const gardes = refs.slice(0, maxVersets);
  // Racines du dossier : celles écrites telles quelles et celles trouvées derrière les mots (une seule fois chacune).
  const racines = el.racines;
  const rep = { mots: el.mots, motsCles: el.motsCles };

  const textes = racines.length ? await D.toutLeTexte() : null; // 114 fichiers, gardés en mémoire
  const R = racines.length ? await D.racines() : {};
  const versets = await lireVersets(gardes, D.texte);
  if (d.options.lexique) {
    await Promise.all(versets.filter((v) => !v.introuvable).slice(0, lim.versetsInterprets).map(async (v) => {
      v.interpretations = await interpretationsDe(v.ref).then((defs) => ({ defs }), (e) => ({ defs: [], erreur: messageErreur(e) }));
    }));
  }
  const blocs = [];
  for (const r of racines) {
    const occ = R[r] || [];
    const rs = [...new Set(occ.map((z) => z.split(':').slice(0, 2).join(':')))];
    const dec = occ.length ? declinaisons(textes, r) : { formes: [] };
    const exemples = await lireVersets(rs.slice(0, lim.exemples), D.texte);
    blocs.push({
      racine: r, total: occ.length, nbVersets: rs.length, refs: rs, formes: dec.formes, exemples,
      amis: occ.length ? amisRacine(textes, r) : { liste: [] }, contigus: occ.length ? amisRacine(textes, r, { distanceMax: 1 }) : { liste: [] },
      lexique: d.options.lexique ? await lexiqueDe(r).then((defs) => ({ defs }), (e) => ({ defs: [], erreur: messageErreur(e) })) : null,
    });
  }
  let articles = null; let commentaires = null;
  if (d.options.articles || d.options.commentaires) {
    const liste = await essayer(incomplets, 'Articles liés indisponibles', () => articlesLies({ racines, refs: gardes }), []);
    if (d.options.articles) articles = liste;
    if (d.options.commentaires) commentaires = await essayer(incomplets, 'Commentaires indisponibles', () => commentairesDe(liste, 5), []);
  }
  const texte = assembler({ texteEntier: tacheEffective(etat) === 'reviser', titre: titreDuTexte(etat.texte), texte: etat.texte, format: d.format, date: new Date().toLocaleString('fr-CA'), reperes: rep, versets, racines: blocs, articles, commentaires, mesCommentaires: d.mesCommentaires, incomplets });
  // Fin du dossier : le code que l'IA doit recopier (consignes version 4). Ce dossier ne numérote pas ses versets : pas de preuve.
  const code = genererCode();
  d.depot = { genre: 'classique', code, preuves: [], nbVersets: versets.length, refs: [], racine: '', communs: {}, le: Date.now() };
  garderDepot(localStorage, d.depot);
  return `${texte}\n\nPREUVES DEMANDÉES : aucune (ce dossier ne numérote pas ses versets).\nFIN DU DOSSIER. Code : ${code}`;
}

// Lot F : met dans le texte à copier le dépôt de l'épreuve (consignes « Éprouver un sens » + versets restants).
// Rend le résultat de preparerEpreuve ({ vide } quand rien ne reste : l'appelant propose alors tous les versets).
export async function lancerEpreuve(contenu, etat, ep) {
  const c = etat.consignes; const d = etat.dossier;
  const r = await preparerEpreuve(etat, ep);
  if (r.vide) return r;
  await attendreConsignes(etat);
  etat.epreuve = ep; c.tache = 'eprouver'; c.choisi = true;
  d.haut = texteConsignes(etat); d.texte = joindre(d.haut, r.texte); d.depot = r.depot; d.etat = 'pret'; d.copie = false; marquer(etat);
  const z = contenu.querySelector('[data-zone-dossier]'); if (z) z.innerHTML = resultatHtml(etat);
  await rafraichirConsignes(contenu, etat);
  z?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return r;
}

// ---------- Écran ----------
let lie = null;
export function brancherDossier(contenu, etat) {
  if (lie === contenu) return;
  lie = contenu;
  const dans = (e) => e.target.closest?.('.atelier-dossier');
  const zoneR = () => contenu.querySelector('[data-zone-reperes]');
  const zoneD = () => contenu.querySelector('[data-zone-dossier]');
  const dessinerR = () => { const z = zoneR(); if (z) z.innerHTML = reperesHtml(etat.dossier); };
  const dessinerD = () => { const z = zoneD(); if (z) z.innerHTML = resultatHtml(etat); };
  const dessinerSuite = () => { const z = zoneD(); if (z && !z.querySelector('[data-et-maintenant]')) z.insertAdjacentHTML('beforeend', etMaintenantHtml()); };
  const msg = (t) => { const m = contenu.querySelector('[data-msg]'); if (m) m.textContent = t; };
  // Dossier d'avant (26 déc. 2026) : le champ garde l'ancien dossier quand on change de source ou de tâche ; on le dit au-dessus.
  const veiller = setInterval(() => {
    if (!contenu.isConnected) { clearInterval(veiller); return; }
    const a = contenu.querySelector('[data-dossier-ancien]'); const d = etat.dossier;
    if (a && d.etat === 'pret' && d.signature) a.hidden = d.signature === signatureDossier(etat, tacheEffective(etat));
  }, 400);

  contenu.addEventListener('click', async (e) => {
    if (!dans(e)) return;
    const b = e.target.closest('button'); if (!b) return;
    const d = etat.dossier;
    // « Copier » est l'outil commun sous le champ (champs.js) : on y ajoute « Et maintenant ? ».
    if (b.dataset.outil === 'copier' && b.closest('.outils-champ')?.previousElementSibling?.matches?.('textarea.dossier')) { d.copie = true; dessinerSuite(); return; }
    if ('masquerSuite' in b.dataset) { d.copie = false; zoneD()?.querySelector('[data-et-maintenant]')?.remove(); return; }
    if ('reperer' in b.dataset) {
      b.disabled = true;
      try { await repererTexte(etat); } catch (err) { msg(messageErreur(err)); } finally { b.disabled = false; }
      dessinerR();
    } else if (b.dataset.repere !== undefined) {
      const x = d.reperes?.find((y) => y.cle === b.dataset.repere); if (x) { x.retire = !x.retire; dessinerR(); }
    } else if (b.dataset.format) {
      d.format = b.dataset.format;
      contenu.querySelectorAll('[data-format]').forEach((x) => { const on = x.dataset.format === d.format; x.classList.toggle('actif', on); x.setAttribute('aria-checked', String(on)); });
    } else if ('rassembler' in b.dataset) {
      if (!etat.texte.trim() && !(etat.consignes.tache === 'eprouver' && !etat.epreuve)) { msg('Écris ou choisis d’abord un texte à étudier.'); return; }
      msg('');
      if (nouvelleVersionAttend() && !etat.versionIgnoree) { avertirVersion(etat, b); return; }
      if (etat.consignes.tache === 'eprouver' && !etat.epreuve) { sensPropre(contenu, etat, msg, dessinerD); return; }
      if (etat.consignes.etat === 'charge') { msg('Je lis encore les consignes…'); b.disabled = true; await attendreConsignes(etat); b.disabled = false; msg(''); }
      if (etat.consignes.etat === 'erreur') { msg('Les consignes n’ont pas pu être lues : clique « Réessayer », ou « Continuer sans consigne » pour que le dossier parte seul.'); contenu.querySelector('[data-consignes]')?.scrollIntoView({ block: 'nearest' }); return; }
      if (etat.consignes.etat === 'pret' && !etat.consignes.choisi) {
        try { await repererTexte(etat); } catch { /* le dossier le redira */ }
        dessinerR(); await rafraichirConsignes(contenu, etat);
        if (!tacheEffective(etat) || etat.source?.tacheProjet === 'choisir') { msg(etat.source?.tacheProjet === 'choisir' ? `${etat.source.phraseTache || TEXTE_CHOISIR_TACHE} Sans choix, le dossier partirait sans consigne : choisis une tâche, ou « Aucune consigne ».` : 'Choisis d’abord ce que doit faire ton IA (ou « Aucune consigne »), dans « Que doit faire ton IA ? ».'); contenu.querySelector('[data-consigne-tache]')?.focus(); return; }
      }
      d.copie = false; d.etat = 'charge'; dessinerD();
      const bouton = contenu.querySelector('button.principal[data-rassembler]'); if (bouton) bouton.disabled = true;
      try { const seul = await lire(etat); d.haut = texteConsignes(etat); d.texte = joindre(d.haut, seul); d.etat = 'pret'; marquer(etat); } catch (err) { d.etat = 'erreur'; d.erreur = `Le dossier n’a pas pu être rassemblé : ${messageErreur(err)}`; }
      if (bouton) bouton.disabled = false;
      dessinerR(); dessinerD(); await rafraichirConsignes(contenu, etat);
    } else if ('telechargerDossier' in b.dataset) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([contenu.querySelector('textarea.dossier').value], { type: 'text/markdown;charset=utf-8' }));
      a.download = 'dossier-atelier.md'; a.click(); d.copie = true; dessinerSuite(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
  });
  contenu.addEventListener('change', (e) => {
    if (dans(e) && e.target.dataset.option) etat.dossier.options[e.target.dataset.option] = e.target.checked;
  });
  contenu.addEventListener('input', (e) => {
    if (dans(e) && 'mesCommentaires' in e.target.dataset) { etat.dossier.mesCommentaires = e.target.value; return; }
    if (!dans(e) || e.target.name !== 'dossier') return;
    etat.dossier.texte = e.target.value;
    majTaille(contenu, etat);
  });
}

// Correction 5 : une nouvelle version attend. La page tourne avec l'ancien code, mais les consignes lues sont les nouvelles.
function avertirVersion(etat, bouton) {
  ouvrirFenetre(`<h2>Une nouvelle version d’Alfamous attend</h2>
    <p>Cette page tourne encore avec l’ancienne version. Les consignes sont les nouvelles : le dossier risque de ne pas leur correspondre. Recharge la page, puis rassemble de nouveau.</p>
    <div class="fenetre-bas"><button type="button" class="btn" data-quand-meme>Rassembler quand même</button><button type="button" class="btn principal" data-recharger-version>Recharger la page</button></div>`);
  const f = document.getElementById('fenetre');
  f.querySelector('[data-recharger-version]').addEventListener('click', () => location.reload());
  f.querySelector('[data-quand-meme]').addEventListener('click', () => { etat.versionIgnoree = true; fermerFenetre(); bouton.click(); });
}

// Correction 4 : éprouver son propre sens, sans étude. La racine proposée vient du texte repéré.
function sensPropre(contenu, etat, msg, dessinerD) {
  const racine = (etat.dossier.reperes || []).find((x) => x.type === 'racine' && !x.retire)?.cle || '';
  fenetreSensPropre({ racine: String(racine).replace(/^r:/, '') }, async (ep) => {
    const d = etat.dossier; d.etat = 'charge'; d.copie = false; dessinerD();
    try { await lancerEpreuve(contenu, etat, { racine: ep.racine, sens: ep.sens, tous: true }); }
    catch (err) { d.etat = 'erreur'; d.erreur = `L’épreuve n’a pas pu être préparée : ${messageErreur(err)}`; msg(d.erreur); }
  });
}
