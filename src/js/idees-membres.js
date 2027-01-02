// Page « Idées de projets » : la rubrique « Idées des membres » (1er janv. 2027) — liste, gestes de l'auteur et de l'admin,
// formulaire. La fenêtre d'une idée est commune (idees-fenetres.js). ctx : voir idees.js.
import { session, ouvrirFenetre, fermerFenetre } from './compte.js';
import { avis, direDans } from './avis.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { bdiArabe } from './arabe-isole.js';
import { ampouleTitre } from './aides-outils.js';
import { racinesConnues } from './recherche-refs.js';
import { fenetreIdee, fenetreFormulaire } from './idees-fenetres.js';
import { creerIdee, modifierIdee, masquerIdee, supprimerIdee } from './idees-membres-donnees.js';
import { correspond, indications, etatIdee, validerIdeeMembre, lireRefs, lireRacines, QUESTION_MAX, TITRE_MAX, MAX_IDEES_MEMBRE } from './idees-outils.js';

const AIDE = `<p>Les idées proposées par les membres. Une idée que tu ajoutes est <b>privée</b> : toi seul la lis. « Publier » la montre à tous,
  avec ton nom ; « Retirer » la remet en privé. Un administrateur peut masquer une idée publiée, sans la modifier. ${MAX_IDEES_MEMBRE} idées au plus par membre.</p>`;

const ligne = (ctx, i) => {
  const infos = [`par ${echapper(i.auteurNom || 'un membre')}`, ...indications(ctx.etat.miennes.has(i.id), ctx.etat.comptes[i.id])];
  const badge = etatIdee(i);
  return `<button type="button" class="idees-ligne" data-idee="${echapper(i.id)}"><span>${bdiArabe(echapper(i.titre))}<small>${infos.join(' · ')}</small></span>${badge ? `<em class="idees-badge">${badge}</em>` : ''}</button>`;
};

// { html, total } : total = idées affichées (pour « Aucune idée pour … »).
export function rubriqueMembres(ctx, { cherche, ouverte }) {
  const m = ctx.etat.membres;
  const toutes = m?.liste ? [...m.liste.values()] : [];
  const vues = toutes.filter((i) => correspond(i, cherche));
  if (cherche && !vues.length) return { html: '', total: 0 };
  let corps;
  if (!m) corps = '<p class="message" role="status">Chargement des idées des membres…</p>';
  else if (m.erreur) corps = `<p class="message erreur" role="alert">Je n’ai pas pu lire les idées des membres : ${echapper(m.erreur)}</p><p><button type="button" class="btn" data-idees="relire-membres">Réessayer</button></p>`;
  else if (!vues.length) corps = `<p class="message">Aucune idée de membre pour le moment.${session.niveau >= 1 ? ' Touche « Ajouter une idée ».' : ''}</p>`;
  else corps = `<div class="idees-liste" data-liste="membres">${vues.map((i) => ligne(ctx, i)).join('')}</div>`;
  return {
    total: vues.length,
    html: `<details class="idees-rubrique" data-rub="membres"${cherche || ouverte ? ' open' : ''}><summary><span>Idées des membres</span>${m?.liste ? `<span class="idees-nb">${vues.length}</span>` : ''}</summary>
      <div class="idees-outils">${ampouleTitre('Idées des membres', AIDE)}</div>${corps}</details>`,
  };
}

// Ce que la fenêtre d'une idée de membre ajoute : la ligne sous le titre et les boutons.
export function complementMembre(ctx, i) {
  const mienne = i.auteurUid === session.utilisateur?.uid;
  const admin = session.niveau >= 3;
  const etat = mienne && !i.publiee ? 'Privée : toi seul la lis.' : i.masquee ? 'Masquée par un administrateur : les autres ne la voient plus.' : '';
  const b = (quoi, texte, classe = 'btn') => `<button type="button" class="${classe}" data-membre="${quoi}">${texte}</button>`;
  const actions = [
    mienne && session.niveau >= 1 ? b('modifier', 'Modifier') + (i.publiee ? b('retirer', 'Retirer') : b('publier', 'Publier')) : '',
    admin && i.publiee ? (i.masquee ? b('reafficher', 'Réafficher') : b('masquer', 'Masquer')) : '',
    admin && i.publiee && ctx.etat.fiche ? b('reprendre', 'Reprendre dans le fichier') : '',
  ].join('');
  return { entete: `<p class="discret">Idée de ${echapper(i.auteurNom || 'un membre')}.${etat ? ` ${etat}` : ''}</p>`, actions };
}

const FAITS = {
  publier: [(id) => modifierIdee(id, { publiee: true }), 'Idée publiée.'],
  retirer: [(id) => modifierIdee(id, { publiee: false }), 'Idée retirée : toi seul la lis.'],
  masquer: [(id) => masquerIdee(id, true), 'Idée masquée.'],
  reafficher: [(id) => masquerIdee(id, false), 'Idée réaffichée.'],
};

export async function gesteMembre(ctx, id, bouton) {
  const i = ctx.idee(id); if (!i) return;
  const quoi = bouton.dataset.membre;
  const dialogue = document.getElementById('fenetre');
  if (quoi === 'modifier') { formulaireMembre(ctx, id); return; }
  if (quoi === 'reprendre') {
    fenetreFormulaire(ctx, null, { source: id, titre: i.titre, question: i.question, racines: i.racines, refs: i.refs, note: `Idée proposée par ${i.auteurNom}.` });
    return;
  }
  if (quoi === 'publier' && !session.nom) { direDans(dialogue, 'Choisis d’abord ton nom dans Mon compte.'); return; }
  const [faire, dit] = FAITS[quoi];
  const libelle = bouton.textContent;
  bouton.disabled = true; bouton.textContent = 'Enregistrement…'; direDans(dialogue, '');
  try {
    await faire(id);
    await ctx.relireMembres();
    avis(dit);
    if (ctx.idee(id)) fenetreIdee(ctx, id); else fermerFenetre();
  } catch (e) { bouton.disabled = false; bouton.textContent = libelle; direDans(dialogue, `Rien n’est changé : ${messageErreur(e)}. Réessaie.`); }
}

let brouillon = null; // { id, saisie } : un formulaire fermé sans enregistrer revient tel quel

export function formulaireMembre(ctx, id) {
  const i = id ? ctx.idee(id) : null;
  const v = brouillon && brouillon.id === id ? brouillon.saisie : {
    titre: i?.titre || '', racines: (i?.racines || []).join(' '), refs: (i?.refs || []).join(', '), question: i?.question || '',
  };
  ouvrirFenetre(`<h2>${id ? 'Modifier l’idée' : 'Ajouter une idée'} ${ampouleTitre('Idée', '<p>Écris chaque translittération suivie du mot arabe entre parenthèses. Versets : 2.16, 92.1-2. Au moins un verset ou une racine.</p>')}</h2>
    <form class="idees-form" novalidate>
      <label>Idée<input type="text" name="titre" data-aide="non" maxlength="${TITRE_MAX}" dir="auto" value="${echapper(v.titre)}"></label>
      <label>Racines, séparées par une espace<input type="text" name="racines" data-aide="non" dir="auto" value="${echapper(v.racines)}"></label>
      <label>Versets<input type="text" name="refs" data-aide="non" value="${echapper(v.refs)}"></label>
      <label>Question<textarea name="question" data-aide="non" maxlength="${QUESTION_MAX}" rows="4" dir="auto">${echapper(v.question)}</textarea></label>
      ${id ? '' : '<p class="aide">Elle sera privée : tu la publies quand tu veux.</p>'}
      <p class="form-msg" role="status"></p>
      <div class="fenetre-bas">${id ? '<button type="button" class="btn danger-plein" data-supprimer>Supprimer</button>' : ''}<button type="button" class="btn" data-fermer>Annuler</button><button type="submit" class="btn principal">Enregistrer</button></div>
    </form>`);
  const f = document.getElementById('fenetre'); f.onclick = null; f.oninput = null;
  const form = f.querySelector('form');
  form.addEventListener('input', () => { brouillon = { id, saisie: Object.fromEntries(new FormData(form)) }; });
  form.querySelector('[data-supprimer]')?.addEventListener('click', () => confirmerSuppression(ctx, id));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const x = Object.fromEntries(new FormData(form));
    const champs = { titre: x.titre.trim(), question: x.question.trim(), racines: lireRacines(x.racines), refs: lireRefs(x.refs) };
    const envoyer = form.querySelector('[type="submit"]');
    try {
      const faute = validerIdeeMembre(champs, { longueurs: ctx.etat.longueurs, racines: await racinesConnues() });
      if (faute) { direDans(f, faute); return; }
      envoyer.disabled = true; envoyer.textContent = 'Enregistrement…'; direDans(f, '');
      const cible = id ? (await modifierIdee(id, champs), id) : await creerIdee(champs);
      brouillon = null;
      await ctx.relireMembres(true);
      avis(id ? 'Idée modifiée.' : 'Idée enregistrée : toi seul la lis.');
      if (ctx.idee(cible)) fenetreIdee(ctx, cible); else fermerFenetre();
    } catch (err) { envoyer.disabled = false; envoyer.textContent = 'Enregistrer'; direDans(f, `Rien n’est enregistré : ${messageErreur(err)}. Réessaie.`); }
  });
}

function confirmerSuppression(ctx, id) {
  const i = ctx.idee(id);
  ouvrirFenetre(`<h2>Supprimer cette idée ?</h2><p><b>${bdiArabe(echapper(i.titre))}</b></p><p>Elle est effacée pour de bon. Les projets déjà commencés sont gardés.</p>
    <p class="form-msg" role="status"></p><div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn danger-plein" data-oui>Supprimer l’idée</button></div>`);
  const f = document.getElementById('fenetre'); f.onclick = null;
  const oui = f.querySelector('[data-oui]');
  oui.addEventListener('click', async () => {
    oui.disabled = true;
    try { await supprimerIdee(id); brouillon = null; fermerFenetre(); await ctx.relireMembres(); avis('Idée supprimée.'); }
    catch (e) { oui.disabled = false; direDans(f, `Rien n’est supprimé : ${messageErreur(e)}. Réessaie.`); }
  });
}
