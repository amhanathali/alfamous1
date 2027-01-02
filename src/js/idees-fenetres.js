// Page « Idées de projets » : fenêtre d'une idée, « Commencer ce projet », verset cité, formulaire et installation (auteur).
// ctx : { etat, riche, chargerVersets, relire, redessiner } (idees.js).
import { refEcran } from './references.js';
import { session, ouvrirFenetre, fermerFenetre } from './compte.js';
import { avis, direDans } from './avis.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { bdiArabe } from './arabe-isole.js';
import { ampouleTitre } from './aides-outils.js';
import { resoudreRequete, racinesConnues } from './recherche-refs.js';
import { depotFichierIdees } from './idees-import.js';
import { ecrireIdee } from './idees-donnees.js';
import { citesAussi, requeteDe, indications, validerIdee, lireRefs, lireRacines, QUESTION_MAX, TITRE_MAX } from './idees-outils.js';

const fenetre = () => document.getElementById('fenetre');
const sans = (t) => String(t || '').replace(/\*\*/g, '');
const htmlVersets = (l) => l.map((v) => `<div class="idees-verset"><p><a class="idees-ref" href="#/q/${v.s}:${v.v}">${v.s}:${v.v}</a></p><p class="ar idees-arabe" lang="ar" dir="rtl">${echapper(v.ar)}</p></div>`).join('');

export async function fenetreIdee(ctx, id) {
  const i = ctx.idee(id); if (!i) return;
  const plus = i.membre ? ctx.complement(ctx, i) : { entete: '', actions: '' };
  const cites = citesAussi(i, ctx.etat.longueurs);
  const projet = ctx.etat.miennes.get(id);
  const ind = indications(!!projet, ctx.etat.comptes[id]);
  const q = requeteDe(i, ctx.etat.longueurs);
  ouvrirFenetre(`<h2>${bdiArabe(echapper(i.titre))}</h2>
    ${plus.entete}${i.douteux ? '<p><em class="idees-badge">à examiner</em></p>' : ''}
    <p>${ctx.riche(i.question)}</p>${i.texte ? `<p>${ctx.riche(i.texte)}</p>` : ''}${i.note ? `<p class="discret">${ctx.riche(i.note)}</p>` : ''}
    ${ind.length ? `<div class="idees-encours">${ind.map((t) => `<p>${t}</p>`).join('')}</div>` : ''}
    <div data-versets><p class="message">Chargement des versets…</p></div>
    <p class="form-msg" role="status"></p>
    <div class="fenetre-bas">${!i.membre && session.niveau >= 3 ? '<button type="button" class="btn" data-modifier>Modifier</button>' : ''}${plus.actions}
      ${i.racines && q.startsWith('r:') ? `<a class="btn" href="#/q/${encodeURIComponent(q)}">Chercher les versets communs</a>` : ''}
      ${projet ? `<a class="btn principal" href="#/projet/${echapper(projet)}" data-reprendre>Reprendre mon projet</a>` : '<button type="button" class="btn principal" data-commencer>Commencer ce projet</button>'}</div>`);
  const f = fenetre();
  f.addEventListener('close', () => { f.onclick = null; f.oninput = null; }, { once: true });
  // Un seul gestionnaire pour cette fenêtre : retiré quand elle se ferme ou change.
  f.onclick = (e) => {
    const ref = e.target.closest('[data-ref]'); if (ref) return fenetreVerset(ctx, ref.dataset.ref, id);
    if (e.target.closest('[data-modifier]')) return fenetreFormulaire(ctx, id);
    const g = e.target.closest('[data-membre]'); if (g) return ctx.geste(ctx, id, g);
    const c = e.target.closest('[data-commencer]'); if (c) return commencer(ctx, id, c);
    // « Reprendre mon projet » : on y entre, puis sa page s'ouvre.
    if (e.target.closest('[data-reprendre]')) import('./projets.js').then((P) => P.entrerProjet(projet));
    if (e.target.closest('a[href^="#/"]')) fermerFenetre();
    return undefined;
  };
  try {
    const [liste, en] = [await ctx.chargerVersets(i.refs || []), await ctx.chargerVersets(cites)];
    const zone = f.querySelector('[data-versets]'); if (!zone) return;
    zone.innerHTML = `${htmlVersets(liste)}${en.length ? `<h3>Cités aussi dans la question</h3>${htmlVersets(en)}` : ''}` || '<p class="message">Les versets s’ouvrent par la recherche.</p>';
  } catch {
    const zone = f.querySelector('[data-versets]'); if (zone) zone.innerHTML = '<p class="message erreur">Les versets n’ont pas pu être chargés. Ferme, puis réessaie.</p>';
  }
}

// Un verset cité : dans la fenêtre ; le bouton revient à l’idée.
export async function fenetreVerset(ctx, ref, retour = null) {
  const liste = await ctx.chargerVersets([ref]).catch(() => []);
  ouvrirFenetre(`<h2>Verset ${echapper(refEcran(ref))}</h2>${htmlVersets(liste) || '<p class="message erreur">Ce verset n’a pas pu être chargé.</p>'}
    <div class="fenetre-bas">${retour ? '<button type="button" class="btn" data-revenir>Revenir à l’idée</button>' : ''}<a class="btn principal" href="#/q/${echapper(ref)}">Ouvrir dans le Coran</a></div>`);
  fenetre().onclick = (e) => {
    if (e.target.closest('[data-revenir]')) return fenetreIdee(ctx, retour);
    if (e.target.closest('a[href^="#/"]')) fermerFenetre();
    return undefined;
  };
}

async function commencer(ctx, id, bouton) {
  if (!session.niveau) {
    ouvrirFenetre('<h2>Commencer ce projet</h2><p>Connecte-toi pour créer ton projet. La lecture reste ouverte à tous.</p><div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn principal" data-compte="connexion">Se connecter</button></div>');
    fenetre().onclick = null;
    return;
  }
  const i = ctx.idee(id);
  bouton.disabled = true; direDans(fenetre(), 'Création du projet…');
  try {
    const r = await resoudreRequete(requeteDe(i, ctx.etat.longueurs));
    if (r.erreur) throw new Error(r.erreur);
    const P = await import('./projets.js');
    const projet = await P.creerDepuisIdee({ idee: id, titre: sans(i.titre).slice(0, 120), question: sans(i.question), info: { refs: r.refs, origine: r.origine, recherche: () => r.recherche } });
    if (!projet) { bouton.disabled = false; direDans(fenetre(), ''); return; } // 10 projets actifs : le membre a refermé la fenêtre
    ctx.etat.miennes.set(id, projet);
    projetCree(ctx, P, projet, i);
  } catch (e) {
    bouton.disabled = false; direDans(fenetre(), `Le projet n’est pas créé : ${messageErreur(e)}. Réessaie.`);
  }
}

function projetCree(ctx, P, projet, i) {
  const question = sans(i.question).slice(0, QUESTION_MAX);
  ouvrirFenetre(`<h2>Projet créé</h2><p><b>${bdiArabe(echapper(i.titre))}</b></p>
    <label>Ta question (tu peux la reformuler)<textarea name="idees-question" data-aide="non" maxlength="${QUESTION_MAX}" rows="4" dir="auto">${echapper(question)}</textarea></label>
    <div class="fenetre-bas"><button type="button" class="btn danger-plein" data-annuler>Annuler ce projet</button><button type="button" class="btn" data-fermer>Rester ici</button><a class="btn principal" href="#/projet/${echapper(projet)}">Ouvrir le projet</a></div>`);
  const f = fenetre();
  // La question est gardée pendant qu'on l'écrit : fermer ne perd rien, et l'idée ne change pas.
  f.oninput = (e) => { if (e.target.name === 'idees-question') P.modifierProjet(projet, (p) => ({ ...p, question: { ...p.question, texte: e.target.value } })); };
  f.onclick = async (e) => {
    if (e.target.closest('a[href^="#/"]')) return fermerFenetre();
    if (!e.target.closest('[data-annuler]')) return undefined;
    if (await P.supprimerProjet(projet)) { fermerFenetre(); avis('Projet annulé.'); ctx.redessiner(); }
    return undefined;
  };
  f.addEventListener('close', () => { f.oninput = null; ctx.redessiner(); }, { once: true });
}

// ---------- L'auteur ----------
let brouillon = null; // { id, saisie } : un formulaire fermé sans enregistrer revient tel quel

// reprise : l'idée d'un membre que l'admin copie dans le fichier (formulaire prérempli, son auteur est cité en note).
export async function fenetreFormulaire(ctx, id, reprise = null) {
  const fiche = ctx.etat.fiche; const i = id ? fiche.idees[id] : null; const base = i || reprise;
  const cle = id || reprise?.source || null;
  const v = brouillon && brouillon.id === cle ? brouillon.saisie : {
    r: String(i?.r || fiche.rubriques[0].n), titre: base?.titre || '', racines: (base?.racines || []).join(' '), refs: (base?.refs || []).join(', '), question: base?.question || '', douteux: i?.douteux ? 'oui' : '',
  };
  ouvrirFenetre(`<h2>${id ? 'Modifier l’idée' : 'Ajouter une idée'} ${ampouleTitre('Idée', '<p>Écris chaque translittération suivie du mot arabe entre parenthèses. Versets : 2.16, 92.1-2.</p>')}</h2>
    <form class="idees-form" data-idees-form novalidate>
      <label>Rubrique<select name="r">${fiche.rubriques.map((r) => `<option value="${r.n}"${String(r.n) === v.r ? ' selected' : ''}>${echapper(r.titre)}</option>`).join('')}</select></label>
      <label>Idée<input type="text" name="titre" data-aide="non" maxlength="${TITRE_MAX}" dir="auto" value="${echapper(v.titre)}"></label>
      <label>Racines, séparées par une espace<input type="text" name="racines" data-aide="non" dir="auto" value="${echapper(v.racines)}"></label>
      <label>Versets<input type="text" name="refs" data-aide="non" value="${echapper(v.refs)}"></label>
      <label>Question<textarea name="question" data-aide="non" maxlength="${QUESTION_MAX}" rows="4" dir="auto">${echapper(v.question)}</textarea></label>
      <label>Classement<select name="douteux"><option value="">clair</option><option value="oui"${v.douteux ? ' selected' : ''}>à examiner</option></select></label>
      <p class="form-msg" role="status"></p>
      <div class="fenetre-bas">${id ? '<button type="button" class="btn danger-plein" data-supprimer>Supprimer</button>' : ''}<button type="button" class="btn" data-fermer>Annuler</button><button type="submit" class="btn principal">Enregistrer</button></div>
    </form>`);
  const f = fenetre(); f.onclick = null; f.oninput = null;
  const form = f.querySelector('[data-idees-form]');
  form.addEventListener('input', () => { brouillon = { id: cle, saisie: Object.fromEntries(new FormData(form)) }; });
  form.querySelector('[data-supprimer]')?.addEventListener('click', () => confirmerSuppression(ctx, id));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const x = Object.fromEntries(new FormData(form));
    const racines = lireRacines(x.racines);
    const ordre = i?.o ?? Math.max(0, ...Object.values(fiche.idees).map((a) => a.o)) + 1;
    const nouvelle = { ...(i || {}), ...(reprise ? { note: reprise.note } : {}), r: Number(x.r), o: ordre, titre: x.titre.trim(), question: x.question.trim(), refs: lireRefs(x.refs) };
    if (racines.length) nouvelle.racines = racines; else delete nouvelle.racines;
    if (x.douteux) nouvelle.douteux = true; else delete nouvelle.douteux;
    const envoyer = form.querySelector('[type="submit"]');
    try {
      const faute = validerIdee(nouvelle, { longueurs: ctx.etat.longueurs, racines: await racinesConnues(), rubriques: fiche.rubriques });
      if (faute) { direDans(fenetre(), faute); return; }
      envoyer.disabled = true;
      const cible = id || `N${Date.now()}`;
      const avant = await ecrireIdee(cible, nouvelle);
      brouillon = null; fermerFenetre(); await ctx.relire(); ctx.redessiner();
      avis(id ? 'Idée modifiée.' : 'Idée ajoutée.', { action: { texte: 'Annuler', fn: () => annuler(ctx, cible, avant) } });
    } catch (err) { envoyer.disabled = false; direDans(fenetre(), `Rien n’est enregistré : ${messageErreur(err)}. Réessaie.`); }
  });
}

async function annuler(ctx, id, avant) {
  try { await ecrireIdee(id, avant, 'annulation'); await ctx.relire(); ctx.redessiner(); avis('C’est annulé.'); }
  catch (e) { avis(`L’annulation n’a pas marché : ${messageErreur(e)}`); }
}

function confirmerSuppression(ctx, id) {
  const i = ctx.etat.fiche.idees[id];
  ouvrirFenetre(`<h2>Supprimer cette idée ?</h2><p><b>${bdiArabe(echapper(i.titre))}</b></p><p>Elle disparaît de la page pour tout le monde. Les projets déjà commencés sont gardés.</p>
    <p class="form-msg" role="status"></p><div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn danger-plein" data-oui>Supprimer l’idée</button></div>`);
  const oui = fenetre().querySelector('[data-oui]');
  oui.addEventListener('click', async () => {
    oui.disabled = true;
    try {
      const avant = await ecrireIdee(id, null);
      brouillon = null; fermerFenetre(); await ctx.relire(); ctx.redessiner();
      avis('Idée supprimée.', { duree: 15000, action: { texte: 'Annuler la suppression', fn: () => annuler(ctx, id, avant) } });
    } catch (e) { oui.disabled = false; direDans(fenetre(), `Rien n’est supprimé : ${messageErreur(e)}. Réessaie.`); }
  });
}

export const fenetreInstaller = (ctx) => depotFichierIdees(ctx);
