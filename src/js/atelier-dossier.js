// Atelier d'interprétation, lot 2 : repérer ce que contient le texte, puis rassembler le dossier (sans IA, gratuit).
// L'assemblage du texte est dans atelier-dossier-outils.js (pur, testé) ; les lectures Firestore dans dossier-briques.js.
// Ici : l'écran (pastilles, format, cases, résultat) et la lecture des données de l'application.
import { ampouleTitre } from './aides-outils.js';
import { echapper, messageErreur } from './commentaires-format.js';
import * as D from './donnees.js';
import { reperer } from './references.js';
import { titreDuTexte } from './atelier-outils.js';
import { indexerFormes, enrichirReperes } from './mots-racines.js';
import { amisRacine, declinaisons } from './recherche.js';
import { lexiqueDe, interpretationsDe, articlesLies, commentairesDe } from './dossier-briques.js';
import { assembler, FORMATS, LIMITES_DOSSIER, tailleDossier, phraseTaille, elementsActifs } from './atelier-dossier-outils.js';
import { consignesHtml, texteTotal, tacheEffective, rafraichirConsignes, majTaille } from './consignes.js';

export const dossierInitial = () => ({ reperes: null, format: 'court', options: { lexique: true, articles: true, commentaires: true }, mesCommentaires: '', texte: '', etat: 'repos', erreur: '' });

const AIDE_REPERAGE = `<p>Alfamous lit ton texte et repère ce qu'il peut rassembler : des <b>versets</b> (<code>2.255</code>, <code>3:2-5</code>), des <b>racines</b> écrites en arabe sans voyelles, des <b>mots-clés</b> avec #.</p>
  <p><b>À quoi ça sert :</b> chaque mot arabe de ton texte est ramené à sa <b>racine</b> (يَعْبُدُونَ → عبد), car c'est la racine qui permet de rassembler ses occurrences, ses amis et son lexique. Seules les racines significatives sont retenues : un mot dont la racine n'a que 1 ou 2 lettres (« qui », « dans »…) est un mot de liaison, il est ignoré.</p>
  <p>Clique une pastille pour la retirer du dossier (re-clique pour la remettre). Une référence qui n'existe pas, ou un mot que le Coran ne contient pas, est marqué et n'est pas utilisé.</p>`;
const AIDE_DOSSIER = `<p>Le dossier est un texte que tu copies dans ton IA. Alfamous le construit sans IA, avec ce que l'application sait déjà : versets, occurrences, amis des racines, lexique, interprétations, articles liés.</p>
  <p><b>Court</b> (conseillé) : l'essentiel, il tient dans une conversation. <b>Complet</b> : tout, mais il peut être très long. Les mots de liaison (« qui », « dans »…) sont dans un bloc à part.</p>
  <p><b>Mes commentaires</b> : ta propre note pour ton IA (ce que tu cherches, ce que tu as déjà compris, une consigne). Elle est ajoutée au dossier telle que tu l'écris. Les traductions de Tanzil ne sont jamais incluses.</p>`;

const CASES = [['lexique', 'Le lexique et les interprétations'], ['articles', 'Les articles liés'], ['commentaires', 'Les commentaires visibles']];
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
    <div class="atelier-cases">${CASES.map(([k, n]) => `<label class="case-ligne"><input type="checkbox" name="dossier-${k}" data-aide="non" data-option="${k}"${d.options[k] ? ' checked' : ''}> <span>${n}</span></label>`).join('')}</div>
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

function resultatHtml(etat) {
  const d = etat.dossier;
  if (d.etat === 'charge') return '<p class="aide" role="status">Rassemblement du dossier…</p>';
  if (d.etat === 'erreur') return `<p class="message erreur" role="alert">${echapper(d.erreur)} <button type="button" class="lien-bouton" data-rassembler>Réessayer</button></p>`;
  if (d.etat !== 'pret') return '<p class="aide">Le dossier apparaîtra ici : tu pourras le relire et le corriger avant de le copier.</p>';
  return `<label>Le dossier<textarea name="dossier" data-aide="non" class="dossier" rows="14" spellcheck="false">${echapper(d.texte)}</textarea></label>
    <p class="aide" data-taille-dossier aria-live="polite">${echapper(phraseTaille(tailleDossier(texteTotal(etat, d.texte))))}</p>
    <p><button type="button" class="btn principal" data-copier-dossier>Copier</button> <button type="button" class="btn" data-telecharger-dossier>Télécharger (.md)</button></p>`;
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
  return assembler({ texteEntier: tacheEffective(etat) === 'reviser', titre: titreDuTexte(etat.texte), texte: etat.texte, format: d.format, date: new Date().toLocaleString('fr-CA'), reperes: rep, versets, racines: blocs, articles, commentaires, mesCommentaires: d.mesCommentaires, incomplets });
}

// Copie dans le presse-papiers ; à défaut, l'ancienne méthode (zone cachée). Rend true si c'est copié.
async function copierTexte(texte) {
  try { await navigator.clipboard.writeText(texte); return true; } catch { /* essai suivant */ }
  const z = document.createElement('textarea'); z.value = texte; z.setAttribute('readonly', ''); z.style.cssText = 'position:fixed;left:-9999px';
  document.body.appendChild(z); z.select();
  try { return document.execCommand('copy'); } catch { return false; } finally { z.remove(); }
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
  const msg = (t) => { const m = contenu.querySelector('[data-msg]'); if (m) m.textContent = t; };

  contenu.addEventListener('click', async (e) => {
    if (!dans(e)) return;
    const b = e.target.closest('button'); if (!b) return;
    const d = etat.dossier;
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
      if (!etat.texte.trim()) { msg('Écris ou choisis d’abord un texte à étudier.'); return; }
      msg('');
      if (etat.consignes.etat === 'pret' && !etat.consignes.choisi) {
        try { await repererTexte(etat); } catch { /* le dossier le redira */ }
        dessinerR(); await rafraichirConsignes(contenu, etat);
        if (!tacheEffective(etat)) { msg('Choisis d’abord ce que doit faire ton IA (ou « Aucune consigne »), dans « Que doit faire ton IA ? ».'); contenu.querySelector('[data-consigne-tache]')?.focus(); return; }
      }
      d.etat = 'charge'; dessinerD();
      const bouton = contenu.querySelector('button.principal[data-rassembler]'); if (bouton) bouton.disabled = true;
      try { d.texte = await lire(etat); d.etat = 'pret'; } catch (err) { d.etat = 'erreur'; d.erreur = `Le dossier n’a pas pu être rassemblé : ${messageErreur(err)}`; }
      if (bouton) bouton.disabled = false;
      dessinerR(); dessinerD(); await rafraichirConsignes(contenu, etat);
    } else if ('copierDossier' in b.dataset) {
      const zone = contenu.querySelector('textarea.dossier');
      msg(await copierTexte(texteTotal(etat, zone.value)) ? 'Copié, consignes comprises : colle-le dans ton IA.' : 'Copie refusée par le navigateur : utilise « Télécharger (.md) ».');
    } else if ('telechargerDossier' in b.dataset) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([texteTotal(etat, contenu.querySelector('textarea.dossier').value)], { type: 'text/markdown;charset=utf-8' }));
      a.download = 'dossier-atelier.md'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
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
