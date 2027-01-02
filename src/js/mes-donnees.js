// Onglet Mes données du groupe Tafsir (#/tafsir/donnees, 10 déc. 2026, demande de l'auteur) : export et import des
// interprétations, au même endroit pour les versets et le lexique ; les pages Versets et Lexique n'en gardent qu'un lien.
// Le code de chaque genre reste dans son module (tafsir.js, lexique.js) : contenu des blocs, aperçu, écriture.
// « Annuler » d'un aperçu et « Retour » d'un import terminé émettent « mes-donnees » : la page est redessinée.
import { session, surChangement } from './compte.js';
import { ampouleTitre } from './aides-outils.js';
import { estMesDonnees, MA_RECITATION, MES_TRADUCTIONS } from './interpretations-outils.js';
import { donneesVersets, telecharger, telechargerVersets } from './tafsir.js';
import { donneesLexique, telechargerLexique } from './lexique.js';
import { firebase, avecRelance } from './firebase.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { AIDE_RECITATION, corpsRecitation, remplirRecitation } from './recitation.js';
import { AIDE_TRADUCTIONS, corpsTraductions } from './traductions.js';
import { titreService } from './services.js';

// Casque : la récitation que l'on écoute.
const ANCRES = { [MA_RECITATION]: '#donnees-recitation', [MES_TRADUCTIONS]: '#donnees-traductions' };
const ICONE_LECTEUR = '<svg class="icone-lecteur" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><path d="M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z"/></svg>';
const ici = () => estMesDonnees(location.hash);
let jeton = 0;
let ecoute = false;

const COMMUN = `Le fichier doit porter ton nom exact. Un aperçu s'affiche d'abord : rien n'est publié avant « Importer ». Une
  interprétation déjà publiée est remplacée par une nouvelle version ; l'ancienne reste dans son historique. Les lignes vides et
  celles qui commencent par <code>#</code> sont ignorées.`;
const GENRES = [
  { id: 'versets', titre: 'Versets', charger: donneesVersets,
    aide: `Fichier texte (.txt), une ligne par verset, format tanzil : <code>sourate|verset|texte</code>, par exemple
      <code>112|1|Dis : « Il est Allah, unique. »</code>. Il peut ne couvrir que quelques versets. ${COMMUN}` },
  { id: 'lexique', titre: 'Lexique', charger: donneesLexique,
    aide: `Fichier texte (.txt), une ligne par entrée : <code>clé|texte</code>, par exemple
      <code>شكر|Rendre visible le bien reçu</code>. Une ligne sans texte (<code>كفر|</code>) marque l'entrée « à étudier ». Les
      voyelles de la clé sont retirées. ${COMMUN}` },
];

const invitation = () => (!session.utilisateur
  ? `<div class="ecrire connexion">Pour exporter ou importer tes interprétations, ou régler ta récitation, connecte-toi avec un compte au courriel vérifié.<br>
      <button type="button" class="btn principal" data-compte="connexion">Se connecter</button>
      <button type="button" class="btn" data-compte="inscription">Créer un compte</button></div>`
  : session.niveau < 1
    ? '<div class="ecrire connexion">Vérifie ton courriel pour pouvoir importer. <button type="button" class="lien-bouton" data-compte="verifier">Que faire ?</button></div>'
    : '');

export async function vueDonnees(contenu) {
  if (!ecoute) {
    ecoute = true;
    // Connexion ou déconnexion : page redessinée, sauf pendant un aperçu (elle n'est alors plus affichée).
    surChangement(() => { if (ici() && document.querySelector('#mes-donnees')) vueDonnees(document.querySelector('#contenu')); });
    document.addEventListener('mes-donnees', () => { if (ici()) vueDonnees(document.querySelector('#contenu')); });
  }
  const mien = ++jeton;
  document.title = 'Mes données — Tafsir — Alfamous';
  const peutImporter = !!session.utilisateur && session.niveau >= 1;
  contenu.innerHTML = `<div id="mes-donnees"><div class="titre"><h1>${titreService('#/tafsir/donnees')}</h1>${ampouleTitre('Mes données', `Exporter tes
      interprétations dans un fichier texte, et les importer depuis un tel fichier ; elles sont signées de ton nom. Si tu n'en as
      pas encore, le fichier exporté est vide : un modèle à remplir. Pour celles d'un autre membre, demande-les à l'auteur. Plus bas, <b>Interprétations Tanzil</b> : celles qu'on lit sous chaque verset, pour comparer ; <b>Ma récitation</b> : celle que tu veux écouter.`)}<span class="resume">export, import, Tanzil et récitation</span></div>
    ${invitation()}
    ${!session.utilisateur ? '' : GENRES.map((g) => `<div class="bloc tafsir-bloc donnees-bloc" id="donnees-${g.id}"><h2>${g.titre}${ampouleTitre(`${g.titre} : format du fichier`, g.aide)}</h2>
      <div data-genre="${g.id}"><p class="aide">Chargement…</p></div></div>`).join('')}
    <div class="bloc tafsir-bloc donnees-bloc" id="donnees-traductions"><h2><span>Interprétations Tanzil</span>${ampouleTitre('Interprétations Tanzil', AIDE_TRADUCTIONS)}</h2><div data-traductions>${corpsTraductions()}</div></div>
    ${!session.utilisateur ? '' : `<div class="bloc tafsir-bloc donnees-bloc" id="donnees-autres"><h2><span>Notes, articles et idées</span>${ampouleTitre('Notes, articles et idées', 'Un seul fichier, lisible hors d’Alfamous : tes notes, tes articles, tes témoignages et tes idées de projets, privés compris.')}</h2>
      <p><button type="button" class="btn" data-exporter-autres>⤓ Exporter</button> <span class="aide" role="status"></span></p></div>`}
    ${!session.utilisateur ? '' : `<div class="bloc tafsir-bloc donnees-bloc" id="donnees-recitation"><h2><span>${ICONE_LECTEUR}Ma récitation</span>${ampouleTitre('Ma récitation', AIDE_RECITATION)}</h2>${corpsRecitation()}</div>`}</div>`;
  const allerAuBloc = () => { if (mien === jeton && ANCRES[location.hash]) contenu.querySelector(ANCRES[location.hash])?.scrollIntoView({ block: 'start' }); };
  if (!session.utilisateur) { allerAuBloc(); return; }
  const bouton = contenu.querySelector('[data-exporter-autres]');
  bouton.addEventListener('click', async () => {
    const dire = bouton.nextElementSibling;
    bouton.disabled = true; dire.textContent = 'Préparation…';
    try { dire.textContent = (await telechargerAutres(session.utilisateur.uid, session.nom)) ? 'Fichier téléchargé.' : 'Rien à exporter pour le moment.'; }
    catch (e) { dire.textContent = `Export impossible : ${messageErreur(e)}. Réessaie.`; }
    finally { bouton.disabled = false; }
  });
  remplirRecitation(contenu).then(allerAuBloc).catch(() => {});
  await Promise.all(GENRES.map(async (g) => {
    const { exporter, importer } = await g.charger();
    const zone = contenu.querySelector(`[data-genre="${g.id}"]`);
    if (mien !== jeton || !zone) return; // page quittée ou redessinée entre-temps
    zone.innerHTML = `<h3>Exporter</h3>${exporter}${peutImporter ? `<h3>Importer</h3>${importer}` : ''}`;
  }));
  allerAuBloc(); // les blocs du dessus ont pris leur hauteur
}

// ---------- Autres contenus (avant de supprimer son compte : compte.js) ----------
// Un fichier HTML lisible hors d'Alfamous : notes (privées ou publiées), articles (brouillons compris), témoignages
// signés et anonymes. Renvoie leur nombre.
// Audit, lot D (14 déc. 2026) : un membre (niveau 1) lit tous ses articles (firestore.rules, proprioArticle) ; le filtre
// « publié » ne reste que pour un compte de niveau 0. Témoignages anonymes : le document public ne porte pas le compte,
// l'auteur réel est dans prive/auteur, lisible par lui seul ; on le lit pour chaque témoignage anonyme (collection courte).
export async function telechargerAutres(uid, nom) {
  const { db, F } = await firebase();
  const lire = async (c, ...conditions) => (await avecRelance(() => F.getDocsFromServer(F.query(F.collection(db, c), F.where('auteurUid', '==', uid), ...conditions)))).docs.map((d) => d.data());
  const anonymesDeMoi = async () => {
    const anonymes = (await avecRelance(() => F.getDocsFromServer(F.query(F.collection(db, 'temoignages'), F.where('anonyme', '==', true))))).docs;
    const miens = await Promise.all(anonymes.map(async (d) => {
      const p = await F.getDocFromServer(F.doc(db, `temoignages/${d.id}/prive/auteur`)).catch(() => null); // pas le mien : refusé
      return p?.data()?.auteurUid === uid ? { ...d.data(), titre: `${d.data().titre || 'Sans titre'} (publié en Anonyme)` } : null;
    }));
    return miens.filter(Boolean);
  };
  const [idees, notes, articles, signes, anonymes] = await Promise.all([lire('ideesMembres'), lire('notes'),
    lire('articles', ...(session.niveau >= 1 ? [] : [F.where('statut', '==', 'publie')])), lire('temoignages'), anonymesDeMoi()]);
  const temoignages = [...signes, ...anonymes];
  const n = notes.length + articles.length + temoignages.length + idees.length;
  if (!n) return 0;
  const bloc = (titre, liste, corps) => (liste.length ? `<h1>${titre}</h1>${liste.map((d) => `<article><h2>${echapper(d.titre || 'Sans titre')}</h2>${corps(d) || `<p style="white-space:pre-wrap" dir="auto">${echapper(d.texte || '')}</p>`}</article><hr>`).join('')}` : '');
  telecharger(`${nom} - Notes, articles et idées.html`, `<!DOCTYPE html><html lang="fr"><meta charset="utf-8"><title>${echapper(nom)} - Alfamous</title><body>
${bloc('Idées de projets', idees, (d) => `<p dir="auto">${echapper(d.question)}</p><p dir="auto">${echapper([...(d.racines || []), ...(d.refs || [])].join(' · '))}</p>`)}${bloc('Notes', notes, (d) => d.html)}${bloc('Articles', articles, (d) => d.corps)}${bloc('Témoignages', temoignages, () => '')}</body></html>`, 'text/html');
  return n;
}

// Boutons « Versets », « Lexique », « Notes et articles » de la fenêtre Mon compte › Supprimer mon compte.
export const exporterMien = (genre) => ({ versets: telechargerVersets, lexique: telechargerLexique, autres: telechargerAutres })[genre](session.utilisateur.uid, session.nom);
