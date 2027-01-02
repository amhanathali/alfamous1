// Page « Consignes » (#/consignes, 1er janv. 2027) : tout ce que les boutons « pour mon IA » donnent à l'IA, rangé par
// endroit d'usage. Lecture pour les membres ; l'admin modifie (avant/après, raison, version), retire, remet, ajoute.
import { session, ouvrirFenetre, fermerFenetre } from './compte.js';
import { firebase, lireDelai } from './firebase.js';
import { avis } from './avis.js';
import { ampouleTitre } from './aides-outils.js';
import { echapper, messageErreur, dateCourte } from './commentaires-format.js';
import { titreService } from './services.js';
import { ENDROITS, endroitDe, nomEndroit } from './consignes-ia-outils.js';
import { lireConsignesListe, listeHtml } from './consignes-lecture.js';
import { idConsigne, comparer, nbChangements, verifierMiseAJour, ordreSuivant, GENRES } from './consignes-version-outils.js';

const AIDE = `<p>Les consignes sont ce que l'IA reçoit d'Alfamous quand tu touches un bouton « pour mon IA » : l'Atelier, une note, un article, un chapitre de livre, la Biblio.</p>
  <p>Touche un titre pour lire son texte. Les mots entre accolades, comme <b>{titre}</b> ou <b>{auteur}</b>, sont remplis par l'application. Les « Règles du livre » de chaque livre restent dans le livre.</p>`;
const AIDE_ADMIN = '<p>« Modifier » montre ce qui change avant d’enregistrer et demande une raison : l’ancien texte est gardé dans « Versions précédentes ». « Retirer » enlève la consigne des textes préparés, sans l’effacer.</p>';

const estAdmin = () => !!session.utilisateur && session.niveau >= 3;
const brouillons = new Map(); // saisie gardée tant qu'elle n'est pas enregistrée (fenêtre fermée par mégarde)

export async function routeConsignes(page) {
  page.innerHTML = `<div class="titre"><h1>${titreService('#/consignes', 'Consignes')}</h1>${ampouleTitre('Les consignes', AIDE + (estAdmin() ? AIDE_ADMIN : ''))}</div><div data-csg></div>`;
  const zone = page.querySelector('[data-csg]');
  if (!session.utilisateur || session.niveau < 1) { zone.innerHTML = '<p class="message">Connecte-toi pour lire les consignes. <button type="button" class="lien-bouton" data-compte="connexion">Se connecter</button></p>'; return; }
  let liste = []; let filtre = new URLSearchParams(location.hash.split('?')[1] || '').get('endroit') || '';
  const ouvertes = new Set();
  const actions = (c) => (estAdmin() ? `<p class="csg-actions"><span class="aide">version ${c.version ?? 1}</span>
    <button type="button" class="btn" data-csg-acte="modifier">Modifier</button>
    ${c.version > 1 ? '<button type="button" class="lien-bouton" data-csg-acte="versions">Versions précédentes</button>' : ''}
    <button type="button" class="${c.actif === false ? 'btn' : 'btn danger'}" data-csg-acte="${c.actif === false ? 'remettre' : 'retirer'}">${c.actif === false ? 'Remettre' : 'Retirer'}</button></p>` : '');
  const dessiner = () => {
    const presents = ENDROITS.filter(([k]) => liste.some((c) => endroitDe(c) === k));
    if (filtre && !presents.some(([k]) => k === filtre)) filtre = '';
    zone.innerHTML = `${estAdmin() ? '<p><button type="button" class="btn principal" data-csg-acte="ajouter">Ajouter une consigne</button></p>' : ''}
      <nav class="filtres" aria-label="Endroit">${[['', 'Tout'], ...presents].map(([k, n]) => `<button type="button" class="filtre${k === filtre ? ' actif' : ''}" aria-pressed="${k === filtre}" data-csg-filtre="${k}">${echapper(n)}</button>`).join('')}</nav>
      ${listeHtml(liste, { seuls: filtre ? [filtre] : null, ouvertes, actions })}`;
  };
  const charger = async () => {
    zone.innerHTML = '<p class="aide" role="status">Chargement des consignes…</p>';
    try { liste = await lireConsignesListe(); dessiner(); }
    catch (e) { zone.innerHTML = `<p class="message erreur" role="alert">Je n’ai pas pu lire les consignes : ${echapper(messageErreur(e))} <button type="button" class="lien-bouton" data-csg-recharger>Réessayer</button></p>`; }
  };
  zone.addEventListener('toggle', (e) => { const id = e.target.dataset?.consigne; if (id) ouvertes[e.target.open ? 'add' : 'delete'](id); }, true);
  zone.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if ('csgRecharger' in b.dataset) { charger(); return; }
    if ('csgFiltre' in b.dataset) { filtre = b.dataset.csgFiltre; dessiner(); return; }
    const acte = b.dataset.csgActe; if (!acte) return;
    const c = liste.find((x) => x.id === b.closest('[data-consigne]')?.dataset.consigne);
    if (acte === 'ajouter') fenetreAjout(liste, filtre, charger);
    else if (acte === 'modifier') fenetreModification(c, charger);
    else if (acte === 'versions') fenetreVersions(c, charger);
    else fenetreRetrait(c, acte === 'remettre', charger);
  });
  await charger();
}

// Écrit une nouvelle version (ou la première) : la consigne et l'ancien texte dans le même lot.
async function ecrireVersion({ existante, neuve, texte, actif = true, raison }) {
  const { db, F } = await firebase();
  const ts = F.serverTimestamp(); const uid = session.utilisateur.uid;
  const id = existante?.id || neuve.id;
  const lot = F.writeBatch(db); const ref = F.doc(db, `consignes/${id}`);
  if (!existante) {
    const { id: _, ...champs } = neuve;
    lot.set(ref, { ...champs, actif: true, texte, version: 1, majLe: ts, majPar: uid });
  } else {
    lot.set(F.doc(db, `consignes/${id}/versions/${existante.version}`), { texte: existante.texte, le: ts, raison, par: uid });
    lot.update(ref, { actif, texte, version: existante.version + 1, majLe: ts, majPar: uid });
  }
  await lot.commit();
}

const comparaisonHtml = (avant, apres) => {
  const cmp = comparer(avant, apres); const { ajoutes, retires } = nbChangements(cmp);
  if (!ajoutes && !retires) return '<p class="aide">Aucun changement dans le texte.</p>';
  return `<p class="aide">${ajoutes} ligne${ajoutes > 1 ? 's' : ''} ajoutée${ajoutes > 1 ? 's' : ''}, ${retires} retirée${retires > 1 ? 's' : ''}.</p>
    <div class="csg-diff" tabindex="0" aria-label="Ce qui change">${cmp.map((x) => `<div class="csg-ligne ${x.t === '+' ? 'ajout' : x.t === '-' ? 'retrait' : ''}"><span aria-hidden="true">${x.t === '=' ? '' : x.t}</span><span>${echapper(x.texte) || '&nbsp;'}</span></div>`).join('')}</div>`;
};

// La fenêtre de saisie commune : envoyer(form, msg) enregistre ; une erreur laisse la saisie en place.
function formulaire(titre, corps, bouton, envoyer) {
  ouvrirFenetre(`<h2>${titre}</h2><form data-csg-form novalidate>${corps}<p class="form-msg" role="alert"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="submit" class="btn principal">${bouton}</button></div></form>`);
  const fen = document.getElementById('fenetre'); fen.classList.add('large');
  const form = fen.querySelector('[data-csg-form]'); const msg = form.querySelector('.form-msg');
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); msg.textContent = '';
    const b = form.querySelector('[type="submit"]'); b.disabled = true;
    try { const erreur = await envoyer(form); if (erreur) { msg.textContent = erreur; b.disabled = false; } }
    catch (er) { msg.textContent = `Rien n’a été changé : ${messageErreur(er)}`; b.disabled = false; }
  });
  return form;
}
const champRaison = '<label>Pourquoi ce changement ? <input name="csg-raison" maxlength="300" data-aide="non" autocomplete="off"></label>';

function fenetreModification(c, apres, depart = null) {
  const saisie = brouillons.get(c.id) || { texte: c.texte, raison: '' };
  if (depart !== null) saisie.texte = depart;
  const form = formulaire(`Modifier « ${echapper(c.titre)} »`, `<p class="aide">${echapper(nomEndroit(endroitDe(c)))} : version ${c.version} → ${c.version + 1}.</p>
    <label>Texte <textarea class="csg-saisie" name="csg-texte" data-aide="non" rows="10">${echapper(saisie.texte)}</textarea></label>
    <div data-csg-cmp>${comparaisonHtml(c.texte, saisie.texte)}</div>${champRaison}`, 'Enregistrer', async (f) => {
    const texte = f['csg-texte'].value.replace(/\r\n?/g, '\n').trim(); const raison = f['csg-raison'].value.trim();
    const err = texte === c.texte.trim() ? 'Aucun changement dans le texte.' : verifierMiseAJour({ texte, raison, titre: c.titre });
    if (err) return err;
    await ecrireVersion({ existante: c, texte, actif: c.actif !== false, raison });
    brouillons.delete(c.id); fermerFenetre(); avis('Consigne mise à jour : elle sert dès maintenant.'); await apres();
    return '';
  });
  form['csg-raison'].value = saisie.raison;
  form.addEventListener('input', () => {
    brouillons.set(c.id, { texte: form['csg-texte'].value, raison: form['csg-raison'].value });
    form.querySelector('[data-csg-cmp]').innerHTML = comparaisonHtml(c.texte, form['csg-texte'].value);
  });
}

function fenetreRetrait(c, remettre, apres) {
  formulaire(`${remettre ? 'Remettre' : 'Retirer'} « ${echapper(c.titre)} » ?`,
    `<p class="aide">${remettre ? 'La consigne reviendra dans les textes préparés.' : 'La consigne ne sera plus ajoutée aux textes préparés. Son texte reste gardé et tu pourras la remettre.'}</p>${champRaison}`,
    remettre ? 'Remettre' : 'Retirer', async (f) => {
      const raison = f['csg-raison'].value.trim();
      const err = verifierMiseAJour({ texte: c.texte, raison, titre: c.titre });
      if (err) return err;
      await ecrireVersion({ existante: c, texte: c.texte, actif: remettre, raison });
      fermerFenetre(); avis(remettre ? 'Consigne remise.' : 'Consigne retirée.'); await apres();
      return '';
    });
}

async function fenetreVersions(c, apres) {
  ouvrirFenetre(`<h2>Versions précédentes</h2><p class="aide">Version en service : ${c.version}. Revenir à une version crée une nouvelle version avec son texte ; rien n’est effacé.</p>
    <div data-csg-versions><p class="aide">Je lis l’historique…</p></div><div class="fenetre-bas"><button type="button" class="btn" data-fermer>Fermer</button></div>`);
  const zone = document.querySelector('#fenetre [data-csg-versions]');
  try {
    const { db, F } = await firebase();
    const vs = (await lireDelai(F.getDocs(F.collection(db, `consignes/${c.id}/versions`)))).docs.map((d) => ({ n: Number(d.id), ...d.data() })).sort((a, b) => b.n - a.n);
    zone.innerHTML = vs.length ? `<ul class="csg-versions">${vs.map((v) => `<li><b>Version ${v.n}</b> · ${echapper(dateCourte(v.le))}<br><span class="aide">${echapper(v.raison || '')}</span> <button type="button" class="lien-bouton" data-revenir="${v.n}">Revenir à cette version</button></li>`).join('')}</ul>` : '<p class="aide">Aucune version précédente.</p>';
    zone.addEventListener('click', (e) => {
      const b = e.target.closest('[data-revenir]'); if (!b) return;
      fenetreModification(c, apres, vs.find((x) => x.n === Number(b.dataset.revenir)).texte);
    });
  } catch (e) { zone.innerHTML = `<p class="message erreur" role="alert">Je n’ai pas pu lire l’historique : ${echapper(messageErreur(e))}</p>`; }
}

function fenetreAjout(liste, filtre, apres) {
  const s = brouillons.get(' ajout') || { endroit: filtre || 'atelier', genre: 'tache', titre: '', description: '', texte: '' };
  const options = (paires, choix) => paires.map(([k, v]) => `<option value="${k}"${k === choix ? ' selected' : ''}>${echapper(v)}</option>`).join('');
  const form = formulaire('Ajouter une consigne', `<label>Endroit <select name="csg-endroit" data-aide="non">${options(ENDROITS, s.endroit)}</select></label>
    <label data-csg-genre>Genre <select name="csg-genre" data-aide="non">${options(Object.entries(GENRES), s.genre)}</select></label>
    <label>Titre <input name="csg-titre" maxlength="120" data-aide="non" autocomplete="off" value="${echapper(s.titre)}"></label>
    <label>Description <small>(facultatif)</small> <input name="csg-description" maxlength="300" data-aide="non" value="${echapper(s.description)}"></label>
    <label>Texte <textarea class="csg-saisie" name="csg-texte" data-aide="non" rows="8">${echapper(s.texte)}</textarea></label>`, 'Ajouter', async (f) => {
    const endroit = f['csg-endroit'].value; const atelier = endroit === 'atelier';
    const genre = atelier ? f['csg-genre'].value : 'texte';
    const titre = f['csg-titre'].value.trim(); const description = f['csg-description'].value.trim();
    const texte = f['csg-texte'].value.replace(/\r\n?/g, '\n').trim(); const id = idConsigne(titre);
    const err = verifierMiseAJour({ texte, neuve: true, genre: atelier ? genre : 'tache', description, titre, id, idPris: liste.some((x) => x.id === id) });
    if (err) return err;
    const ordre = ordreSuivant(liste.filter((x) => endroitDe(x) === endroit), genre);
    await ecrireVersion({ neuve: { id, titre, description, genre, ordre, ...(atelier ? {} : { endroit }) }, texte });
    brouillons.delete(' ajout'); fermerFenetre(); avis('Consigne ajoutée.'); await apres();
    return '';
  });
  const montrerGenre = () => { form.querySelector('[data-csg-genre]').hidden = form['csg-endroit'].value !== 'atelier'; };
  montrerGenre();
  form.addEventListener('change', montrerGenre);
  form.addEventListener('input', () => brouillons.set(' ajout', { endroit: form['csg-endroit'].value, genre: form['csg-genre'].value, titre: form['csg-titre'].value, description: form['csg-description'].value, texte: form['csg-texte'].value }));
}
