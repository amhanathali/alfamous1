// Atelier d'interprétation : d'où vient le texte ? Coller, un article du site, une de mes notes, ou une page web
// (le fichier déposé est dans atelier-source.js). L'article et la note sont lus dans Firestore (règles habituelles) ;
// la page web est lue par la fonction « lirePage » du dépôt privé. Le texte arrive dans le champ « texte source », modifiable.
import { firebase } from './firebase.js';
import { session } from './compte.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { ampouleTitre } from './aides-outils.js';
import { htmlEnTexte, LIMITES_ATELIER } from './atelier-outils.js';
import { confirmerRemplacement } from './atelier-source.js';

// « Une page web » : lue par la fonction lirePage, réservée aux admins pour l'instant (dépôt privé) ; les membres ont les autres sources.
export const SOURCES = [['texte', 'Coller un texte'], ['article', 'Un article'], ['note', 'Une note'], ['lien', 'Une page web']];
const sourcesVisibles = () => SOURCES.filter(([k]) => k !== 'lien' || session.niveau >= 3);
const AIDE = `<p>D'où vient le texte à étudier ? <b>Coller un texte</b> ou <b>déposer un fichier</b> (ci-dessous) ; <b>un article</b> du site (publié ou privé) ;
  <b>une de tes notes</b> ; <b>une page web</b> (adresse https://, lue sur le serveur).</p>
  <p>Dans tous les cas le texte arrive dans le champ « texte source » : tu peux le corriger avant de passer au format. Une page web qui se charge par script
  n'a presque pas de texte à lire : colle alors son texte.</p>`;

const lireListe = {
  async article() {
    const { db, F } = await firebase();
    const c = (...w) => F.getDocs(F.query(F.collection(db, 'articles'), ...w, F.limit(60)));
    const [pub, priv] = await Promise.all([
      c(F.where('statut', '==', 'publie'), F.orderBy('publieLe', 'desc')),
      // Articles privés : les siens (règles) ; l'admin les voit tous.
      c(F.where('statut', 'in', ['brouillon', 'retire']), ...(session.niveau >= 3 ? [] : [F.where('auteurUid', '==', session.utilisateur.uid)]), F.orderBy('modifieLe', 'desc')).catch(() => ({ docs: [] })),
    ]);
    return [...pub.docs.map((d) => [d, 'publié']), ...priv.docs.map((d) => [d, 'privé'])]
      .map(([d, info]) => ({ id: d.id, titre: d.data().titre || 'Sans titre', info, texte: htmlEnTexte(d.data().corps) }));
  },
  async note() {
    const { db, F } = await firebase();
    const snap = await F.getDocs(F.query(F.collection(db, 'notes'), F.where('auteurUid', '==', session.utilisateur.uid), F.orderBy('modifieLe', 'desc'), F.limit(60)));
    return snap.docs.map((d) => ({ id: d.id, titre: d.data().titre || 'Sans titre', info: d.data().publie ? 'discussion' : 'privée',
      texte: String(d.data().texte || htmlEnTexte(d.data().html)).trim().slice(0, LIMITES_ATELIER.source) }));
  },
};

const zoneHtml = (s) => {
  if (s.type === 'lien') {
    return `<label>Adresse de la page<input type="url" inputmode="url" name="adresse" data-aide="atelier-adresse" maxlength="300" placeholder="https://…" value="${echapper(s.adresse || '')}"></label>
      <p><button type="button" class="btn" data-lire-lien>Lire cette page</button></p>`;
  }
  if (s.type !== 'article' && s.type !== 'note') return '';
  if (s.erreur) return `<p class="message erreur" role="alert">${echapper(s.erreur)} <button type="button" class="lien-bouton" data-source="${s.type}">Réessayer</button></p>`;
  if (!s.liste) return '<p class="aide" role="status">Chargement…</p>';
  if (!s.liste.length) return `<p class="aide">${s.type === 'note' ? 'Tu n’as pas encore de note : écris-en une dans « Mes notes », ou colle ton texte.' : 'Aucun article pour l’instant : colle ton texte.'}</p>`;
  const q = (s.filtre || '').trim().toLowerCase();
  const vus = s.liste.filter((x) => !q || x.titre.toLowerCase().includes(q));
  return `<label>Chercher dans la liste<input type="search" data-filtre-source data-aide="non" value="${echapper(s.filtre || '')}"></label>
    <p class="aide">${vus.length} / ${s.liste.length}</p>
    <ul class="atelier-sources">${vus.map((x) => `<li><button type="button" class="lien-bouton${s.ref === x.id ? ' actif' : ''}" data-choisir-source="${echapper(x.id)}">${echapper(x.titre)}</button> <span class="aide">${echapper(x.info)}</span></li>`).join('') || '<li class="aide">Rien ne correspond.</li>'}</ul>`;
};

export const sourcesHtml = (etat) => `<h3 class="atelier-sous-titre">D'où vient le texte ?${ampouleTitre('Source du texte', AIDE)}</h3>
  <div class="filtres atelier-choix" role="radiogroup" aria-label="Source du texte">${sourcesVisibles().map(([k, n]) => `<button type="button" class="${etat.source.type === k ? 'actif' : ''}" role="radio" aria-checked="${etat.source.type === k}" data-source="${k}">${n}</button>`).join('')}</div>
  <div data-zone-source>${zoneHtml(etat.source)}</div>`;

let lieA = null;
export function brancherSources(contenu, etat) {
  if (lieA === contenu) return;
  lieA = contenu;
  const dans = (e) => e.target.closest?.('.atelier-interp');
  const msg = (t) => { const m = contenu.querySelector('[data-msg]'); if (m) m.textContent = t; };
  const zone = () => contenu.querySelector('[data-zone-source]');
  const dessinerZone = () => { const z = zone(); if (z) z.innerHTML = zoneHtml(etat.source); };

  // Met le texte dans le champ comme le fait le fichier déposé : confirmation avant de remplacer, titre proposé s'il est vide.
  async function reprendre(texte, titre, ref) {
    const champ = contenu.querySelector('textarea[data-champ="texte"]'); if (!champ) return;
    if (!texte.trim()) { msg('Cette source n’a pas de texte à reprendre.'); return; }
    if (champ.value.trim() && champ.value.trim() !== texte && !(await confirmerRemplacement('de cette source'))) { msg('Ton texte est gardé : rien n’a été repris.'); return; }
    champ.value = texte.slice(0, LIMITES_ATELIER.source); champ.dispatchEvent(new Event('editeur:base')); champ.dispatchEvent(new Event('input', { bubbles: true }));
    const t = contenu.querySelector('input[data-champ="titre"]');
    if (t && !t.value.trim() && titre) { t.value = titre.slice(0, LIMITES_ATELIER.titre); t.dispatchEvent(new Event('input', { bubbles: true })); }
    etat.source.ref = ref;
    msg(`${Math.min(texte.length, LIMITES_ATELIER.source).toLocaleString('fr-CA')} caractères repris. Tu peux les modifier.`);
    dessinerZone();
  }

  contenu.addEventListener('click', async (e) => {
    if (!dans(e)) return;
    const b = e.target.closest('button'); if (!b) return;
    const s = etat.source;
    if (b.dataset.source) {
      const type = b.dataset.source;
      Object.assign(s, { type, ref: type === s.type ? s.ref : '', filtre: '', erreur: '', liste: type === s.type ? s.liste : null });
      contenu.querySelectorAll('[data-source]').forEach((x) => { const on = x.dataset.source === type; x.classList.toggle('actif', on); x.setAttribute('aria-checked', String(on)); });
      dessinerZone();
      if (lireListe[type] && !s.liste) {
        try { s.liste = await lireListe[type](); } catch (err) { s.erreur = messageErreur(err); }
        if (s.type === type) dessinerZone();
      }
    } else if (b.dataset.choisirSource) {
      const x = s.liste?.find((y) => y.id === b.dataset.choisirSource); if (x) await reprendre(x.texte, x.titre, x.id);
    } else if ('lireLien' in b.dataset) {
      s.adresse = contenu.querySelector('input[name="adresse"]')?.value.trim() || '';
      if (!s.adresse) { msg('Colle d’abord l’adresse de la page.'); return; }
      msg('Lecture de la page…'); b.disabled = true;
      try {
        const { fonctions, Fn } = await firebase();
        const r = (await Fn.httpsCallable(fonctions, 'lirePage', { timeout: 40000 })({ adresse: s.adresse })).data;
        await reprendre(r.texte, r.titre, r.adresse);
      } catch (err) { msg(messageErreur(err)); } finally { b.disabled = false; }
    }
  });
  // Venu d'un article (#/atelier?article=<id>) : la liste se charge, puis l'article est repris comme si on l'avait choisi.
  contenu.addEventListener('atelier:article', async (e) => {
    const s = etat.source, id = e.detail;
    dessinerZone();
    try {
      s.liste = await lireListe.article();
      let x = s.liste.find((y) => y.id === id);
      if (!x) { // au-delà des 60 premiers : lecture directe
        const { db, F } = await firebase();
        const d = await F.getDoc(F.doc(db, 'articles', id));
        if (d.exists()) x = { id, titre: d.data().titre || 'Sans titre', texte: htmlEnTexte(d.data().corps) };
      }
      dessinerZone();
      if (x) await reprendre(x.texte, x.titre, x.id); else msg('Je ne retrouve pas cet article : choisis-le dans la liste.');
    } catch (err) { s.erreur = messageErreur(err); dessinerZone(); }
  });
  contenu.addEventListener('input', (e) => {
    if (!dans(e) || !('filtreSource' in e.target.dataset)) return;
    etat.source.filtre = e.target.value; dessinerZone();
    const n = zone()?.querySelector('[data-filtre-source]'); n?.focus(); n?.setSelectionRange(n.value.length, n.value.length);
  });
}
