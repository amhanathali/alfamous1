// Atelier d'interprétation, lot 3b : l'admin met à jour les consignes depuis une note privée dont le titre commence par
// « Skill_ » (panneau sous la note), et ouvre la note d'une consigne depuis « Lire les consignes ». Réservé au niveau 3 :
// les règles Firestore le garantissent (le préfixe n'a aucun effet pour un autre membre). Calculs purs : consignes-notes-outils.js.
import { firebase, avecDelai, lireDelai } from './firebase.js';
import { session, ouvrirFenetre, fermerFenetre } from './compte.js';
import { avis } from './avis.js';
import { ampouleTitre } from './aides-outils.js';
import { echapper, messageErreur, dateCourte } from './commentaires-format.js';
import { ajouterLimite } from './limite.js';
import { estSkill, titreConsigne, titreDeNote, idConsigne, noteEnConsigne, consigneEnHtml, comparer, nbChangements, etatDeLaNote, verifierMiseAJour, ordreSuivant, GENRES } from './consignes-notes-outils.js';

export const estAdmin = () => !!session.utilisateur && session.niveau >= 3;

const AIDE = `<p>Cette note sert de <b>brouillon d'une consigne</b> de l'Atelier d'interprétation : le texte de la note est exactement ce que l'IA recevra avant le dossier.</p>
  <p>Écris le texte ici, enregistre la note, puis « Mettre à jour l'atelier » : tu vois ce qui change, tu donnes la raison, et la nouvelle version part en service. L'ancienne est gardée : tu peux y revenir.</p>
  <p>La note reste privée. Les emplacements <b>{choix}</b>, <b>{titre}</b> et <b>{pages}</b> sont remplis par l'application.</p>`;

async function lireToutes() {
  const { db, F } = await firebase();
  return (await lireDelai(F.getDocs(F.collection(db, 'consignes')))).docs.map((d) => ({ id: d.id, ...d.data() }));
}
async function lireVersions(id) {
  const { db, F } = await firebase();
  return (await lireDelai(F.getDocs(F.collection(db, `consignes/${id}/versions`)))).docs.map((d) => ({ n: Number(d.id), ...d.data() })).sort((a, b) => b.n - a.n);
}

// Écrit une nouvelle version (ou la première) : la consigne et l'ancien texte dans le même lot.
export async function ecrireVersion({ existante, id, texte, titre, genre, description, ordre, actif = true, raison, noteId }) {
  const { db, F } = await firebase();
  const ts = F.serverTimestamp(); const uid = session.utilisateur.uid;
  const lot = F.writeBatch(db); const ref = F.doc(db, `consignes/${id}`);
  if (!existante) {
    lot.set(ref, { titre, description: description || '', genre, ordre, actif: true, texte, version: 1, majLe: ts, majPar: uid, ...(noteId ? { noteId } : {}) });
  } else {
    lot.set(F.doc(db, `consignes/${id}/versions/${existante.version}`), { texte: existante.texte, le: ts, raison, par: uid });
    lot.update(ref, { titre, description: existante.description || '', genre: existante.genre, ordre: existante.ordre, actif, texte, version: existante.version + 1, majLe: ts, majPar: uid, ...(noteId ? { noteId } : {}) });
  }
  await lot.commit();
}

const comparaisonHtml = (cmp) => {
  const { ajoutes, retires } = nbChangements(cmp);
  if (!ajoutes && !retires) return '<p class="aide">Aucun changement dans le texte.</p>';
  return `<p class="aide">${ajoutes} ligne${ajoutes > 1 ? 's' : ''} ajoutée${ajoutes > 1 ? 's' : ''}, ${retires} retirée${retires > 1 ? 's' : ''}.</p>
    <div class="skill-diff" tabindex="0" aria-label="Ce qui change">${cmp.map((x) => `<div class="skill-ligne ${x.t === '+' ? 'ajout' : x.t === '-' ? 'retrait' : ''}"><span aria-hidden="true">${x.t === '=' ? '' : x.t}</span><span>${echapper(x.texte) || '&nbsp;'}</span></div>`).join('')}</div>`;
};

// ---------- Panneau sous la note ----------
export async function panneauSkill(zone, note) {
  const dessiner = async () => {
    zone.innerHTML = '<p class="aide">Je lis les consignes…</p>';
    let liste; let c;
    try {
      liste = await lireToutes();
      c = liste.find((x) => x.noteId === note.id);
    } catch (e) {
      zone.innerHTML = `<p class="message erreur" role="alert">Je n’ai pas pu lire les consignes : ${echapper(messageErreur(e))}</p><button type="button" class="btn" data-skill="recharger">Réessayer</button>`;
      zone.querySelector('[data-skill="recharger"]').addEventListener('click', dessiner); return;
    }
    const texte = noteEnConsigne(note.html ?? consigneEnHtml(note.texte));
    const etat = etatDeLaNote(texte, c);
    const phrase = !c ? 'Cette note n’est pas encore dans l’atelier.'
      : !c.actif ? `Cette consigne est retirée de l’atelier (dernière version : ${c.version}).`
        : etat === 'identique' ? `En service : version ${c.version}, identique à cette note.` : `En service : version ${c.version}. Cette note est différente : « Mettre à jour l’atelier » met le nouveau texte en service.`;
    zone.innerHTML = `<h2>Atelier d’interprétation ${ampouleTitre('Consigne de l’atelier', AIDE)}</h2>
      <p class="skill-etat ${etat}">${echapper(phrase)}</p>
      <div class="fenetre-bas skill-actions">
        ${!c || etat === 'differente' ? `<button type="button" class="btn" data-skill="maj">${c ? 'Mettre à jour l’atelier' : 'Ajouter à l’atelier'}</button>` : ''}
        ${c && c.actif ? '<button type="button" class="btn danger" data-skill="retirer">Retirer de l’atelier</button>' : ''}
        ${c && !c.actif ? '<button type="button" class="btn" data-skill="remettre">Remettre dans l’atelier</button>' : ''}
        ${c && c.version > 1 ? '<button type="button" class="lien-bouton" data-skill="versions">Versions précédentes</button>' : ''}
      </div>`;
    zone.querySelector('[data-skill="maj"]')?.addEventListener('click', () => fenetreMiseAJour({ mode: 'maj', note, c, liste, texte, apres: dessiner }));
    zone.querySelector('[data-skill="retirer"]')?.addEventListener('click', () => fenetreMiseAJour({ mode: 'retirer', note, c, liste, texte: c.texte, apres: dessiner }));
    zone.querySelector('[data-skill="remettre"]')?.addEventListener('click', () => fenetreMiseAJour({ mode: 'remettre', note, c, liste, texte: c.texte, apres: dessiner }));
    zone.querySelector('[data-skill="versions"]')?.addEventListener('click', () => fenetreVersions({ note, c, liste, apres: dessiner }));
  };
  await dessiner();
}

const TITRES = { maj: 'Mettre à jour l’atelier', retirer: 'Retirer de l’atelier', remettre: 'Remettre dans l’atelier', revenir: 'Revenir à une version précédente' };

function fenetreMiseAJour({ mode, note, c, liste, texte, apres, versionN = null }) {
  const titre = titreConsigne(note.titre);
  const id = c?.id || idConsigne(note.titre);
  const neuve = !c;
  const idPris = neuve && liste.some((x) => x.id === id);
  const cmp = comparer(c?.texte ?? '', texte);
  ouvrirFenetre(`<h2>${neuve ? 'Ajouter à l’atelier' : TITRES[mode]}</h2>
    <form data-skill-form>
      <p class="aide">Consigne « ${echapper(titre)} »${c ? ` : version ${c.version} → ${c.version + 1}` : ' : première version'}.</p>
      ${mode === 'retirer' ? '<p class="aide">La consigne disparaît de la liste des membres. Son texte reste gardé et tu pourras la remettre.</p>' : comparaisonHtml(cmp)}
      ${neuve ? `<label>Genre <select name="skill-genre" data-aide="non">${Object.entries(GENRES).map(([k, v]) => `<option value="${k}"${k === 'tache' ? ' selected' : ''}>${echapper(v)}</option>`).join('')}</select></label>
        <label>Description (une phrase, montrée sous la liste) <input name="skill-description" maxlength="300" data-aide="non"></label>`
    : `<label>Pourquoi ce changement ? <input name="skill-raison" maxlength="300" data-aide="non" autocomplete="off"></label>`}
      <p class="form-msg" role="alert"></p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="submit" class="btn principal">${neuve ? 'Ajouter' : 'Confirmer'}</button></div>
    </form>`);
  const fen = document.getElementById('fenetre'); fen?.classList.add('large');
  const form = fen.querySelector('[data-skill-form]'); const msg = form.querySelector('.form-msg');
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); msg.textContent = '';
    const raison = form['skill-raison']?.value || ''; const genre = form['skill-genre']?.value; const description = form['skill-description']?.value || '';
    const err = verifierMiseAJour({ texte, raison, neuve, genre, description, titre, id, idPris });
    if (err) { msg.textContent = err; return; }
    const bouton = form.querySelector('[type="submit"]'); bouton.disabled = true;
    try {
      await ecrireVersion({ existante: c, id, texte, titre, genre, description, ordre: neuve ? ordreSuivant(liste, genre) : undefined, actif: mode !== 'retirer', raison: raison.trim(), noteId: note.id });
      fermerFenetre(); avis(mode === 'retirer' ? 'Consigne retirée de l’atelier.' : 'Consigne mise à jour : les membres la voient tout de suite.'); await apres();
    } catch (er) { msg.textContent = `Rien n’a été changé : ${messageErreur(er)}`; bouton.disabled = false; }
  });
}

async function fenetreVersions({ note, c, liste, apres }) {
  ouvrirFenetre(`<h2>Versions précédentes</h2><p class="aide">Version en service : ${c.version}. Revenir à une version crée une nouvelle version avec son texte ; rien n’est effacé.</p>
    <div data-skill-versions><p class="aide">Je lis l’historique…</p></div><div class="fenetre-bas"><button type="button" class="btn" data-fermer>Fermer</button></div>`);
  const zone = document.querySelector('#fenetre [data-skill-versions]');
  try {
    const vs = await lireVersions(c.id);
    zone.innerHTML = vs.length ? `<ul class="skill-versions">${vs.map((v) => `<li><b>Version ${v.n}</b> · ${echapper(dateCourte(v.le))}<br><span class="aide">${echapper(v.raison || '')}</span> <button type="button" class="lien-bouton" data-revenir="${v.n}">Revenir à cette version</button></li>`).join('')}</ul>` : '<p class="aide">Aucune version précédente.</p>';
    zone.addEventListener('click', (e) => {
      const b = e.target.closest('[data-revenir]'); if (!b) return;
      const v = vs.find((x) => x.n === Number(b.dataset.revenir));
      fermerFenetre(); fenetreMiseAJour({ mode: 'revenir', note, c, liste, texte: v.texte, apres });
    });
  } catch (e) { zone.innerHTML = `<p class="message erreur" role="alert">Je n’ai pas pu lire l’historique : ${echapper(messageErreur(e))}</p>`; }
}

// ---------- Depuis « Lire les consignes » : ouvrir (ou créer) la note d'une consigne ----------
// Une note supprimée ne se lit pas : pour les règles, un document absent n'a pas d'auteur, donc la lecture est refusée
// (« permission-denied »). Ce refus veut dire « elle n'existe plus » : la consigne garde son texte, la note se recrée.
async function noteExiste(id) {
  const { db, F } = await firebase();
  try { return (await lireDelai(F.getDoc(F.doc(db, `notes/${id}`)))).exists(); } catch (e) { if (e?.code === 'permission-denied') return false; throw e; }
}

// Rend l'identifiant de la note de la consigne ; la crée (privée, au nom de l'admin) et la lie si elle n'existe pas.
export async function noteDeConsigne(c) {
  if (c.noteId && await noteExiste(c.noteId)) return c.noteId;
  const { db, F } = await firebase();
  const ts = F.serverTimestamp(); const ref = F.doc(F.collection(db, 'notes'));
  const lot = F.writeBatch(db);
  lot.set(ref, {
    auteurUid: session.utilisateur.uid, auteurNom: session.nom, titre: titreDeNote(c.titre), texte: c.texte, html: consigneEnHtml(c.texte), pieces: [], lien: null,
    publie: false, creeLe: ts, modifieLe: ts, activiteLe: ts, publieLe: null, nbReponses: 0, nbReponsesAutrui: 0, nbVersions: 1, masque: null,
  });
  await ajouterLimite(lot, db, F, session);
  await lot.commit();
  await avecDelai(F.updateDoc(F.doc(db, `consignes/${c.id}`), { noteId: ref.id }));
  c.noteId = ref.id;
  return ref.id;
}

export function modifierHtml(liste) {
  if (!estAdmin()) return '';
  const lignes = [...liste].sort((a, b) => (a.genre > b.genre ? 1 : a.genre < b.genre ? -1 : (a.ordre ?? 0) - (b.ordre ?? 0)));
  return `<h3>Modifier les consignes ${ampouleTitre('Modifier une consigne', '<p>Chaque consigne a une <b>note privée</b> dont le titre commence par « Skill_ ». Tu y écris le nouveau texte, puis « Mettre à jour l’atelier » sous la note. Si la note n’existe pas encore, elle est créée avec le texte actuel.</p>')}</h3>
    <ul class="skill-liste">${lignes.map((c) => `<li><span>${echapper(c.titre)}${c.actif === false ? ' <i>(retirée)</i>' : ''} <span class="aide">version ${c.version ?? 1}</span></span>
      <button type="button" class="btn" data-skill-note="${echapper(c.id)}">${c.noteId ? 'Ouvrir la note' : 'Créer la note'}</button></li>`).join('')}</ul>
    <p class="form-msg" role="alert" data-skill-msg></p>`;
}

export function brancherModifier(zone, liste) {
  zone.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-skill-note]'); if (!b) return;
    const c = liste.find((x) => x.id === b.dataset.skillNote); if (!c) return;
    const msg = zone.querySelector('[data-skill-msg]'); msg.textContent = ''; b.disabled = true;
    try {
      const id = await noteDeConsigne(c);
      // Même onglet : un second onglet se disputerait le cache Firestore de l'appareil (réglage « un onglet » de l'app installée).
      // L'atelier garde son état en mémoire : on le retrouve en revenant.
      fermerFenetre(); location.hash = `#/note/${id}`;
    } catch (er) { msg.textContent = `Je n’ai pas pu préparer la note : ${messageErreur(er)}`; b.disabled = false; }
  });
}

export { estSkill };
