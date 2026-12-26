// Atelier : noter le statut de l'épreuve sur ma propre interprétation du lexique (lot G, 25 déc. 2026).
// Le bloc [ÉPREUVE] lu donne les chiffres (retour-ia.js → chiffresEpreuve) ; le membre choisit « provisoire » ou, si tous les
// versets sont classés, « éprouvé » (déclaration signée de son nom). Calculs purs : epreuve-statut-outils.js.
import { firebase, avecDelai, lireDelai } from './firebase.js';
import { session, ouvrirFenetre, fermerFenetre } from './compte.js';
import { avis } from './avis.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { cleRacine } from './retour-ia-outils.js';
import { fabriquerEpreuve, phraseStatut } from './epreuve-statut-outils.js';

export const peutNoterStatut = (b) => !!b?.statut && b.type === 'ÉPREUVE' && !b.erreurs?.length;

export async function noterStatut(b) {
  const ch = b.statut; const cle = cleRacine(b.cle);
  const { db, F } = await firebase();
  const snap = await lireDelai(F.getDocs(F.query(F.collection(db, 'commentaires'), F.where('type', '==', 'lexique'), F.where('cle', '==', cle), F.where('auteurUid', '==', session.utilisateur.uid))));
  const mienne = snap.docs.map((d) => ({ id: d.id, ...d.data() })).find((c) => !c.masque);
  if (!mienne) { avis(`Tu n’as pas encore d’interprétation pour « ${cle} » : publie-la d’abord au lexique (« Au lexique »), puis reviens noter son statut.`); return; }
  const prevu = phraseStatut(fabriquerEpreuve(ch, { confirme: true, par: session.nom, le: null }));
  ouvrirFenetre(`<h2>Statut de ton interprétation de « ${echapper(cle)} »</h2>
    <p class="aide">Le statut ne vaut que pour le sens qui a été éprouvé. Compare les deux textes :</p>
    <div class="statut-deux">
      <div><h3>Ton interprétation publiée</h3><p class="statut-texte">${echapper(mienne.texte || '(vide)')}</p></div>
      <div><h3>Sens éprouvé (lu dans la réponse)</h3><p class="statut-texte">${echapper(ch.sens || '(non trouvé dans la réponse)')}</p></div>
    </div>
    <p class="aide">Ce que l’épreuve a couvert : <b>${echapper(phraseStatut(fabriquerEpreuve(ch, { par: session.nom, le: null })))}</b>.</p>
    <label class="case-ligne"><input type="checkbox" name="meme-sens"> <span>C’est bien le sens que j’ai éprouvé</span></label>
    <p class="aide">Si tu coches, on lira sous ton interprétation : <b>${echapper(prevu)}</b>.
      ${ch.nbResistent || ch.nbNeSaisPas ? 'Des versets résistent ou restent indécis : on écrit « mis à l’épreuve », jamais « éprouvé ».' : ''}
      Si tu modifies ensuite ton texte, le statut est retiré.</p>
    <p class="form-msg" role="alert"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn principal" data-statut-ok disabled>Enregistrer</button></div>`);
  const ok = document.querySelector('#fenetre [data-statut-ok]');
  const case_ = document.querySelector('#fenetre [name="meme-sens"]');
  case_.addEventListener('change', () => { ok.disabled = !case_.checked; });
  ok.addEventListener('click', async () => {
    ok.disabled = true;
    try {
      if (!case_.checked) { ok.disabled = false; return; }
      const { enregistrerEpreuve } = await import('./commentaires.js');
      await enregistrerEpreuve(mienne, fabriquerEpreuve(ch, { confirme: true, par: session.nom, le: null }));
      fermerFenetre();
      avis('Statut noté sur ton interprétation.');
    } catch (e) { const m = document.querySelector('#fenetre .form-msg'); if (m) m.textContent = messageErreur(e); ok.disabled = false; }
  });
}
