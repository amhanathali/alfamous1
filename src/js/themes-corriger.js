// Carte des thèmes : les outils de l'admin (chargés seulement pour lui) : corriger un passage ou un verset, l'état de lecture d'une
// sourate, les thèmes, le journal et l'annulation, exporter et importer. Toute correction : avant / après, une raison courte, une
// écriture en transaction avec sa ligne du journal (themes-donnees.js), puis « Annuler » pendant quelques secondes.
import { ouvrirFenetre, fermerFenetre } from './compte.js';
import { avis, direDans } from './avis.js';
import { ampouleTitre } from './aides-outils.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { htmlNom, texteNom } from './themes-noms.js';
import { htmlDepot, brancherDepot } from './depot-fichier.js';
import * as T from './themes-outils.js';
import * as C from './themes-corriger-outils.js';
import { carteEnMemoire, ecrireCorrection, lireJournal, versetsParSourate } from './themes-donnees.js';
import { AIDE_ADMIN, texteRelu, nomPassage, pluriel, htmlPlusImport } from './themes-textes.js';

const fen = () => document.querySelector('#fenetre');
const AIDE_PASSAGE = '<p>Choisis un geste : couper le passage ici, faire commencer le passage à ce verset, réunir avec le suivant, changer les thèmes du passage, ou donner à ce seul verset jusqu’à six thèmes propres (trois au plus pour un passage). Tu vois l’avant et l’après avant d’enregistrer ; une raison courte est demandée.</p>';

export function brancherAdmin(ctx) {
  const racine = ctx.contenu.querySelector('.themes'); if (!racine) return;
  racine.querySelector('[data-themes-admin]').innerHTML = `<div class="carte themes-carte"><h2>Outils de l’admin ${ampouleTitre('Outils de l’admin', AIDE_ADMIN)}</h2>
    <div class="themes-outils"><button type="button" class="btn" data-th-act="themes">Les thèmes</button> <button type="button" class="btn" data-th-act="journal">Journal</button>
    <button type="button" class="btn" data-th-act="exporter">Exporter la carte</button> <button type="button" class="btn" data-th-act="importer">Importer une mise à jour</button></div></div>`;
  const z = ctx.zone.querySelector('[data-themes-corriger-zone]');
  if (z && ctx.verset) z.innerHTML = `<button type="button" class="btn" data-themes-corriger="${ctx.verset.ref}">Corriger ce passage</button>`;
  if (z && ctx.sourate) z.innerHTML = `<button type="button" class="btn" data-th-act="relu" data-s="${ctx.sourate}">État de lecture de la sourate</button>`;
  if (racine.dataset.adminBranche) return; racine.dataset.adminBranche = '1'; // une seule écoute, même si une vue change sans redessiner la page
  racine.addEventListener('click', (e) => {
    const p = e.target.closest('[data-themes-corriger]'); if (p) return corrigerPassage(ctx, p.dataset.themesCorriger);
    const b = e.target.closest('[data-th-act]'); if (!b) return;
    ({ themes: () => fenetreThemes(ctx), journal: () => fenetreJournal(ctx), exporter: () => exporter(), importer: () => fenetreImport(ctx), relu: () => fenetreRelu(ctx, Number(b.dataset.s)) })[b.dataset.thAct]?.();
  });
}

// ---------- La fenêtre de correction, commune ----------
const mots = (txt, data) => C.passageEnMots(txt, data.themes);
function apercu(d, data) {
  if (!C.nbChangements(d)) return '<p class="aide">Rien ne change.</p>';
  const t = []; const sour = Object.entries(d.apres.sourates || {});
  for (const [s, apres] of sour.slice(0, 6)) { const x = C.diffLigne(d.avant.sourates[s], apres); t.push(`<p><b>Sourate ${s}</b></p><p>Avant : ${htmlNom(x.retires.map((l) => mots(l, data)).join(' ; ') || '—')}</p><p>Après : ${htmlNom(x.ajoutes.map((l) => mots(l, data)).join(' ; ') || '—')}</p>`); }
  if (sour.length > 6) t.push(`<p class="discret">… et ${pluriel(sour.length - 6, 'autre sourate', 'autres sourates')}.</p>`);
  for (const [k, n] of Object.entries(d.apres.themes || {})) t.push(`<p><b>Thème ${echapper(k)}</b> : ${htmlNom(d.avant.themes[k]?.nom || '(nouveau)')} → ${htmlNom(n?.nom || '(retiré)')}${(d.avant.themes[k]?.desc || '') !== (n?.desc || '') ? ` <span class="discret">· description : ${echapper(d.avant.themes[k]?.desc || '—')} → ${echapper(n?.desc || '—')}</span>` : ''}</p>`);
  for (const [r, l] of Object.entries(d.apres.versets || {}).slice(0, 12)) t.push(`<p><b>Verset ${r.replace(':', '.')}</b> : ${(d.avant.versets[r] || []).join(' ') || '—'} → ${(l || []).join(' ') || '—'}</p>`);
  const lus = Object.entries(d.apres.relu || {});
  for (const [s, n] of lus.slice(0, 12)) t.push(`<p><b>Sourate ${s}</b> : ${texteRelu(d.avant.relu[s])} → ${texteRelu(n)}</p>`);
  if (lus.length > 12) t.push(`<p class="discret">… et ${pluriel(lus.length - 12, 'autre sourate', 'autres sourates')} (état de lecture).</p>`);
  for (const [k, n] of Object.entries(d.apres.grands || {})) t.push(`<p><b>Grand thème ${echapper(k)}</b> : ${htmlNom(T.nomGrand({ grands: { [k]: d.avant.grands[k] } }, k) || '(nouveau)')} → ${htmlNom(T.nomGrand({ grands: { [k]: n } }, k))}${(T.descGrand({ grands: { [k]: d.avant.grands[k] } }, k)) !== T.descGrand({ grands: { [k]: n } }, k) ? ` <span class="discret">· description : ${echapper(T.descGrand({ grands: { [k]: d.avant.grands[k] } }, k) || '—')} → ${echapper(T.descGrand({ grands: { [k]: n } }, k) || '—')}</span>` : ''}</p>`);
  return `<div class="croiser-cadre" tabindex="0" aria-label="Avant et après">${t.join('')}</div>`;
}

// calcul(form, data) rend { nouvelle, genre, cible, plus? } ou { message } ou { erreurs }. Rien n'est écrit avant « Enregistrer ».
function fenetreCorrection(ctx, { titre, aide, corps, calcul, lier }) {
  let courant = carteEnMemoire();
  ouvrirFenetre(`<h2>${titre} ${ampouleTitre(titre, aide)}</h2><form data-th-form>${corps}
    <label>Raison (courte)<input name="raison" maxlength="300" autocomplete="off"></label>
    <div data-th-apercu aria-live="polite"></div><p class="form-msg" role="alert"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn principal" data-th-ok disabled>Enregistrer</button></div></form>`);
  const f = fen().querySelector('form'); const ok = f.querySelector('[data-th-ok]'); const zone = f.querySelector('[data-th-apercu]'); let r = {};
  const maj = () => {
    r = calcul(f, courant.data) || {};
    zone.innerHTML = r.erreurs ? `${r.erreurs.length > 3 ? `<p class="message erreur">${r.erreurs.length} erreurs en tout.</p>` : ''}<ul class="erreur">${r.erreurs.slice(0, 12).map((e) => `<li>${echapper(e)}</li>`).join('')}</ul>${r.erreurs.length > 12 ? `<p class="discret">… et ${r.erreurs.length - 12} autres.</p>` : ''}`
      : r.message ? `<p class="aide">${r.message}</p>` : r.nouvelle ? `${apercu(C.delta(courant.data, r.nouvelle), courant.data)}${r.plus || ''}` : '';
    ok.disabled = !(r.nouvelle && f.raison.value.trim());
  };
  lier?.(f, maj); f.addEventListener('input', maj); f.addEventListener('change', maj); maj();
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); if (ok.disabled) return;
    ok.disabled = true; direDans(fen(), 'Enregistrement…');
    try {
      const res = await ecrireCorrection(courant, r.nouvelle, { genre: r.genre, cible: r.cible, raison: f.raison.value });
      if (res.erreurs) direDans(fen(), `${res.erreurs.length > 3 ? `${res.erreurs.length} erreurs en tout. ` : ''}${res.erreurs.slice(0, 3).join(' ')}`);
      else if (res.conflit) {
        courant = carteEnMemoire();
        direDans(fen(), `La carte a changé pendant que tu corrigeais (version ${res.version}, ${pluriel(C.nbChangements(res.quoi), 'élément')}). Ta saisie est gardée : relis l’avant et l’après, puis enregistre à nouveau.`); maj();
      } else {
        const d = C.delta(courant.data, r.nouvelle); fermerFenetre();
        avis(`Carte enregistrée (version ${res.version}).`, { duree: 15000, action: { texte: 'Annuler', fn: () => annuler(ctx, res.version, d) } });
        ctx.rafraichir(); return;
      }
    } catch (err) { direDans(fen(), `Je n’ai pas pu enregistrer : ${messageErreur(err)}`); }
    ok.disabled = !(r.nouvelle && f.raison.value.trim());
  });
}

// ---------- Annuler ----------
export async function annuler(ctx, version, d) {
  const cur = carteEnMemoire(); const peut = C.peutAnnuler(cur.data, { apres: d.apres });
  if (!peut.ok) { avis(`Je ne peux pas annuler : ${peut.bouge.slice(0, 4).join(', ')} a changé depuis. Corrige à la main.`); return; }
  try {
    const res = await ecrireCorrection(cur, C.appliquer(cur.data, d.avant), { genre: 'annulation', cible: `annulation de la version ${version}`, raison: `Annulation de la version ${version}` });
    avis(res.ok ? `Annulé : la carte est revenue avant la version ${version} (nouvelle version ${res.version}).` : res.conflit ? 'La carte a changé entre-temps : relis-la, puis réessaie depuis le journal.' : (res.erreurs || ['Annulation refusée.']).join(' '));
    ctx.rafraichir();
  } catch (e) { avis(`Je n’ai pas pu annuler : ${messageErreur(e)}`); }
}

// ---------- Un passage ou un verset ----------
const NOMS_T = ['t1', 't2', 't3', 't4', 't5', 't6']; // 3 listes pour un passage, 6 pour un verset (MAX_THEMES, MAX_PROPRES)
const LIBELLES_T = ['Thème principal', 'Deuxième thème (facultatif)', 'Troisième thème (facultatif)', 'Quatrième thème (facultatif)', 'Cinquième thème (facultatif)', 'Sixième thème (facultatif)'];
const optionsThemes = (data, choisi = '') => `<option value="">—</option>${Object.entries(data.themes).sort((a, b) => a[1].nom.localeCompare(b[1].nom, 'fr')).map(([k, t]) => `<option value="${k}"${k === choisi ? ' selected' : ''}>${echapper(texteNom(t.nom))}</option>`).join('')}`;
function corrigerPassage(ctx, ref) {
  const { data } = carteEnMemoire(); const [s, v] = ref.split(':').map(Number);
  const passages = T.lireLigne(data.sourates[s]); const i = passages.findIndex((p) => v >= p.de && v <= p.a); const p = passages[i]; if (!p) return;
  const dis = (n) => (n ? '' : ' disabled'); const suivant = passages[i + 1];
  const gestes = [['couper', `Couper ici : le verset ${v} commence un nouveau passage`, C.couperIci(data, s, v)], ['borne', `Faire commencer le passage au verset ${v}`, v !== p.de && C.deplacerLaBorne(data, s, i, v)],
    ['reunir', `Réunir avec le passage suivant${suivant ? ` (${nomPassage({ s, ...suivant })})` : ''}`, C.reunirAvecSuivant(data, s, i)], ['themes', 'Changer les thèmes du passage', true], ['verset', `Donner un thème propre au verset ${v}`, true]];
  fenetreCorrection(ctx, { titre: `Corriger le passage ${nomPassage({ s, ...p })}`, aide: AIDE_PASSAGE,
    corps: `<p class="aide">Verset ${s}.${v} · thèmes du passage : ${p.themes.map((t) => htmlNom(data.themes[t]?.nom || t)).join(' · ')}</p>
      <fieldset><legend>Que veux-tu faire ?</legend>${gestes.map(([k, t, ok]) => `<label class="themes-choix"><input type="radio" name="geste" value="${k}"${dis(ok)}> ${echapper(t)}</label>`).join('')}</fieldset>
      <div data-th-sel hidden>${NOMS_T.slice(0, 3).map((n, j) => `<label>${LIBELLES_T[j]}<select name="${n}">${optionsThemes(data)}</select></label>`).join('')}<div data-th-plus hidden>${NOMS_T.slice(3).map((n, j) => `<label>${LIBELLES_T[j + 3]}<select name="${n}">${optionsThemes(data)}</select></label>`).join('')}</div></div>`,
    lier: (f) => f.addEventListener('change', (e) => {
      if (e.target.name !== 'geste') return; const g = e.target.value; f.querySelector('[data-th-sel]').hidden = !['themes', 'verset'].includes(g); f.querySelector('[data-th-plus]').hidden = g !== 'verset';
      const base = g === 'themes' ? p.themes : (carteEnMemoire().data.versets[ref] || []); NOMS_T.forEach((n, j) => { f[n].value = base[j] || ''; });
    }),
    calcul: (f, d) => {
      const g = f.geste.value; if (!g) return { message: 'Choisis ce que tu veux faire.' };
      const sel = NOMS_T.slice(0, g === 'verset' ? T.MAX_PROPRES : T.MAX_THEMES).map((n) => f[n].value).filter(Boolean); const cible = `sourate ${s}, verset ${v}`;
      const n = { couper: () => C.couperIci(d, s, v), borne: () => (v === p.de ? null : C.deplacerLaBorne(d, s, i, v)), reunir: () => C.reunirAvecSuivant(d, s, i), themes: () => (sel.length ? C.themesDuPassage(d, s, i, sel) : null), verset: () => C.themesPropres(d, ref, sel) }[g]();
      if (!n) return { message: g === 'themes' ? 'Choisis un à trois thèmes différents.' : 'Ce geste n’est pas possible ici.' };
      return { nouvelle: n, genre: { couper: 'couper', borne: 'borne', reunir: 'reunir', themes: 'themes', verset: 'verset' }[g], cible };
    } });
}

// ---------- État de lecture ----------
function fenetreRelu(ctx, s) {
  const { data } = carteEnMemoire();
  fenetreCorrection(ctx, { titre: `Sourate ${s} : état de lecture`, aide: '<p>« Début de chaque verset lu » : le découpage vient d’une lecture rapide. « Lue en entier » : tout le texte a été lu. « Validée » : tu as relu et accepté le découpage ; un import ne la remplace que si tu le coches.</p>',
    corps: `<label>État<select name="etat">${Object.entries(C.ETATS_RELU).map(([k, t]) => `<option value="${k}"${data.relu[s] === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`,
    calcul: (f, d) => { const n = C.marquerRelu(d, s, f.etat.value); return n && n.relu[s] !== d.relu[s] ? { nouvelle: n, genre: 'relu', cible: `sourate ${s}` } : { message: 'Choisis un autre état.' }; } });
}

// ---------- Les thèmes ----------
function fenetreThemes(ctx) {
  const { data } = carteEnMemoire();
  fenetreCorrection(ctx, { titre: 'Les thèmes', aide: '<p>Renommer, créer, réunir deux thèmes (le premier disparaît : ses passages passent au second) ou supprimer un thème que plus aucun passage n’utilise. Le code d’un thème (trois lettres) ne change jamais.</p>',
    corps: `<fieldset><legend>Que veux-tu faire ?</legend>${[['renommer', 'Renommer un thème'], ['creer', 'Créer un thème'], ['reunir', 'Réunir deux thèmes'], ['decrire', 'Décrire un thème ou un grand thème'], ['supprimer', 'Supprimer un thème inutilisé']].map(([k, t]) => `<label class="themes-choix"><input type="radio" name="geste" value="${k}"> ${t}</label>`).join('')}</fieldset>
      <div data-th-g="renommer" hidden><label>Thème<select name="r1">${optionsThemes(data)}</select></label><label>Nouveau nom<input name="nom" maxlength="120" autocomplete="off"></label></div>
      <div data-th-g="creer" hidden><label>Code (trois lettres minuscules)<input name="code" maxlength="3" autocomplete="off"></label><label>Nom<input name="nom2" maxlength="120" autocomplete="off"></label>
        <label>Grand thème<select name="grand">${Object.keys(data.grands).sort().map((k) => `<option value="${k}">${echapper(texteNom(T.nomGrand(data, k)))}</option>`).join('')}</select></label></div>
      <div data-th-g="reunir" hidden><label>Le thème qui disparaît<select name="b">${optionsThemes(data)}</select></label><label>Le thème qui reste<select name="a">${optionsThemes(data)}</select></label></div>
      <div data-th-g="decrire" hidden><label>Thème ou grand thème<select name="d1"><option value="">—</option>${Object.keys(data.grands).sort().map((k) => `<option value="G:${k}">Grand thème : ${echapper(texteNom(T.nomGrand(data, k)))}</option>`).join('')}${Object.entries(data.themes).sort((a, b) => a[1].nom.localeCompare(b[1].nom, 'fr')).map(([k, t]) => `<option value="T:${k}">${echapper(texteNom(t.nom))}</option>`).join('')}</select></label>
        <label>Description (facultative, 300 caractères au plus, une phrase ou deux)<textarea name="desc" rows="3" maxlength="300"></textarea></label></div>
      <div data-th-g="supprimer" hidden><label>Thème<select name="s1">${optionsThemes(data)}</select></label></div>`,
    lier: (f) => f.addEventListener('change', (e) => {
      if (e.target.name === 'geste') f.querySelectorAll('[data-th-g]').forEach((z) => { z.hidden = z.dataset.thG !== e.target.value; });
      if (e.target.name === 'd1') { const [t, k] = e.target.value.split(':'); const cur = carteEnMemoire().data; f.desc.value = t === 'G' ? T.descGrand(cur, k) : (cur.themes[k]?.desc || ''); } // la description actuelle est reprise
    }),
    calcul: (f, d) => {
      const g = f.geste.value; if (!g) return { message: 'Choisis ce que tu veux faire.' };
      if (g === 'renommer') { const n = f.r1.value && C.renommerTheme(d, f.r1.value, f.nom.value); return n ? { nouvelle: n, genre: 'theme', cible: `thème ${f.r1.value}` } : { message: 'Choisis un thème et écris son nouveau nom.' }; }
      if (g === 'creer') { const n = C.creerTheme(d, f.code.value.trim(), f.nom2.value, f.grand.value); return n ? { nouvelle: n, genre: 'theme', cible: `nouveau thème ${f.code.value.trim()}` } : { message: 'Le code doit faire trois lettres minuscules, ne pas exister déjà, et le nom ne doit pas être vide.' }; }
      if (g === 'decrire') { const [t, k] = f.d1.value.split(':'); const n = t === 'G' ? C.decrireGrand(d, k, f.desc.value) : t === 'T' ? C.decrireTheme(d, k, f.desc.value) : null;
        return n && C.nbChangements(C.delta(d, n)) ? { nouvelle: n, genre: 'theme', cible: `description de ${t === 'G' ? 'grand thème' : 'thème'} ${k}` } : { message: 'Choisis un thème, puis écris ou change sa description (300 caractères au plus, sans barre verticale).' }; }
      if (g === 'reunir') { const n = C.reunirThemes(d, f.a.value, f.b.value); if (!n) return { message: 'Choisis deux thèmes différents.' }; const u = C.usagesTheme(d, f.b.value);
        return { nouvelle: n, genre: 'theme', cible: `${f.b.value} réuni dans ${f.a.value}`, plus: `<p class="discret">${pluriel(u.passages, 'passage')} et ${pluriel(u.versets, 'verset')} changent de thème.</p>` }; }
      const u = f.s1.value && C.usagesTheme(d, f.s1.value); if (!u) return { message: 'Choisis un thème.' };
      const n = C.supprimerTheme(d, f.s1.value); return n ? { nouvelle: n, genre: 'theme', cible: `suppression du thème ${f.s1.value}` } : { message: `Ce thème est utilisé (${pluriel(u.passages, 'passage')}, ${pluriel(u.versets, 'verset')}) : il ne se supprime pas. Réunis-le plutôt avec un autre.` };
    } });
}

// ---------- Le journal ----------
async function fenetreJournal(ctx) {
  ouvrirFenetre(`<h2>Journal de la carte ${ampouleTitre('Journal', '<p>Chaque correction laisse une ligne. « Annuler » remet la carte comme avant cette ligne, tant que ces passages n’ont pas encore changé.</p>')}</h2><p class="aide" role="status">Je lis le journal…</p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Fermer</button></div>`);
  let lignes;
  try { lignes = await lireJournal(30); } catch (e) { fen().querySelector('.aide').outerHTML = `<p class="message erreur" role="alert">${echapper(messageErreur(e))}</p>`; return; }
  const { data } = carteEnMemoire();
  fen().querySelector('.aide').outerHTML = `<p class="discret">${lignes.length} dernières lignes.</p><div class="croiser-cadre" tabindex="0" aria-label="Journal">${lignes.map((l) => {
    const peut = l.genre !== 'installation' && C.peutAnnuler(data, l);
    return `<div class="croiser-v themes-ligne"><b>Version ${l.version}</b> · ${C.phraseGenre[l.genre] || l.genre} · ${echapper(l.cible)}<br><span class="discret">${l.le ? l.le.toLocaleString('fr-CA') : ''} · ${echapper(l.raison)}</span><br>
      ${l.genre === 'installation' ? '' : peut.ok ? `<button type="button" class="btn" data-th-annuler="${l.version}">Annuler cette correction</button>` : `<span class="discret">Ne peut plus s’annuler : ${echapper(peut.bouge.slice(0, 3).join(', '))} a changé depuis.</span>`}</div>`;
  }).join('')}</div>`;
  fen().querySelector('.croiser-cadre').addEventListener('click', (e) => {
    const b = e.target.closest('[data-th-annuler]'); if (!b) return; const l = lignes.find((x) => x.version === Number(b.dataset.thAnnuler)); fermerFenetre(); annuler(ctx, l.version, { avant: l.avant, apres: l.apres });
  });
}

// ---------- Exporter, importer ----------
function exporter() {
  const { data } = carteEnMemoire(); const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([T.ecrireFichierCarte(data)], { type: 'text/plain;charset=utf-8' })); a.download = `carte-themes-v${data.version}.txt`;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  avis(`Carte exportée (version ${data.version}).`);
}
const LIMITE_IMPORT = 1048576;
async function fenetreImport(ctx) {
  let nb; try { nb = await versetsParSourate(); } catch (e) { avis(`Je n’ai pas pu lire la liste des sourates : ${messageErreur(e)}`); return; }
  const acceptees = new Set(); let vu = new Set();
  fenetreCorrection(ctx, { titre: 'Importer une mise à jour', aide: '<p>Colle le texte d’une carte ou dépose un fichier (<code>.txt</code>). Il peut être partiel : seules ses lignes comptent. L’aperçu montre ce qui changerait ; rien n’est écrit avant « Enregistrer ». Une seule erreur bloque tout l’import. Une sourate « validée » n’est remplacée que si tu coches sa ligne. Une ligne <code>R|1-114|lu</code> (ou <code>debut</code>) change seulement l’état de lecture, jamais celui d’une sourate validée.</p>',
    corps: `${htmlDepot({ nom: 'fichier', accept: '.txt', titre: 'Dépose un fichier ici', aide: 'Texte (.txt), 1 Mo au plus' })}<label>ou colle le texte ici<textarea name="carte" rows="6" spellcheck="false" autocomplete="off"></textarea></label>`,
    lier: (f, maj) => {
      brancherDepot(f.querySelector('[data-depot]'), async (fichier) => {
        if (!fichier) return; if (fichier.size > LIMITE_IMPORT) { direDans(fen(), 'Ce fichier est trop gros (1 Mo au plus).'); return; }
        const texte = await fichier.text(); const msg = f.querySelector('.form-msg');
        if (!f.carte.value.trim()) { f.carte.value = texte; maj(); return; }
        // Un texte est déjà collé : on demande avant de le remplacer.
        msg.innerHTML = 'Un texte est déjà collé. <button type="button" class="lien-bouton" data-th-remplacer>Le remplacer par le fichier</button>';
        msg.querySelector('[data-th-remplacer]').addEventListener('click', () => { f.carte.value = texte; msg.textContent = ''; maj(); });
      });
      f.addEventListener('change', (e) => { if (e.target.dataset.thOk) { e.target.checked ? acceptees.add(Number(e.target.dataset.thOk)) : acceptees.delete(Number(e.target.dataset.thOk)); maj(); } });
    },
    calcul: (f, d) => {
      if (!f.carte.value.trim()) return { message: 'Colle le texte de la carte, ou dépose un fichier.' };
      if (f.carte.value.length > LIMITE_IMPORT) return { erreurs: ['Ce texte est trop gros (1 Mo au plus).'] };
      const lu = T.lireFichierCarte(f.carte.value); const plan = T.planImport(d, lu, nb);
      if (plan.erreurs.length) return { erreurs: plan.erreurs };
      for (const x of plan.sourates) if (!vu.has(x.s)) { vu.add(x.s); if (!C.sourateAValider(d, x.s)) acceptees.add(x.s); }
      const aValider = plan.sourates.filter((x) => C.sourateAValider(d, x.s));
      const nouvelle = C.appliquerImport(d, lu, plan, acceptees);
      // Les mêmes contrôles qu'à l'enregistrement : aucune erreur ne doit apparaître seulement après « Enregistrer ».
      const fautes = C.verifierCarte(nouvelle, nb);
      if (fautes.length) return { erreurs: fautes };
      return { nouvelle, genre: 'import', cible: `import : ${pluriel(plan.sourates.length, 'sourate')}, ${pluriel(plan.themes.length, 'thème')}, ${pluriel(plan.versets.length, 'verset')}, ${pluriel(plan.relu.length, 'état de lecture', 'états de lecture')}`,
        plus: htmlPlusImport(plan.ignorees.length, aValider.map((x) => x.s), acceptees) };
    } });
}
