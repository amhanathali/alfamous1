// Atelier : noter le statut de l'épreuve sur ma propre interprétation du lexique (lot G, 25 déc. 2026).
// Le bloc [ÉPREUVE] lu donne les chiffres (retour-ia.js → chiffresEpreuve) ; le membre choisit « provisoire » ou, si tous les
// versets sont classés, « éprouvé » (déclaration signée de son nom). Calculs purs : epreuve-statut-outils.js.
import { firebase, avecDelai } from './firebase.js';
import { session, ouvrirFenetre, fermerFenetre } from './compte.js';
import { avis } from './avis.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { cleRacine } from './retour-ia-outils.js';
import { peutEtreEprouve, fabriquerEpreuve, phraseStatut } from './epreuve-statut-outils.js';

export const peutNoterStatut = (b) => !!b?.statut && b.type === 'ÉPREUVE' && !b.erreurs?.length;

export async function noterStatut(b) {
  const ch = b.statut; const cle = cleRacine(b.cle);
  const { db, F } = await firebase();
  const snap = await avecDelai(F.getDocs(F.query(F.collection(db, 'commentaires'), F.where('type', '==', 'lexique'), F.where('cle', '==', cle), F.where('auteurUid', '==', session.utilisateur.uid))));
  const mienne = snap.docs.map((d) => ({ id: d.id, ...d.data() })).find((c) => !c.masque);
  if (!mienne) { avis(`Tu n’as pas encore d’interprétation pour « ${cle} » : publie-la d’abord au lexique (« Au lexique »), puis reviens noter son statut.`); return; }
  const peut = peutEtreEprouve(ch);
  const provisoire = phraseStatut(fabriquerEpreuve(ch, { par: session.nom, le: null }));
  ouvrirFenetre(`<h2>Statut de ton interprétation de « ${echapper(cle)} »</h2>
    <p class="aide">Ce que l’épreuve a couvert : <b>${echapper(provisoire)}</b>.</p>
    ${peut
    ? '<p class="aide">Tous les versets de la racine sont classés. Tu peux déclarer ton sens éprouvé : on lira « éprouvé par » suivi de ton nom.</p><label class="case-ligne"><input type="checkbox" name="eprouve"> <span>Je déclare ce sens éprouvé</span></label>'
    : '<p class="aide">Des versets restent à étudier ou à classer : le statut reste « provisoire ». Tu pourras le changer après une épreuve complète.</p>'}
    <p class="aide">Si tu modifies ensuite le texte de ton interprétation, « éprouvé » est retiré : il faudra éprouver de nouveau.</p>
    <p class="form-msg" role="alert"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn principal" data-statut-ok>Enregistrer</button></div>`);
  const ok = document.querySelector('#fenetre [data-statut-ok]');
  ok.addEventListener('click', async () => {
    ok.disabled = true;
    try {
      const eprouve = !!document.querySelector('#fenetre [name="eprouve"]')?.checked;
      const { enregistrerEpreuve } = await import('./commentaires.js');
      await enregistrerEpreuve(mienne, fabriquerEpreuve(ch, { eprouve, par: session.nom, le: null }));
      fermerFenetre();
      avis(eprouve ? 'Ton interprétation est notée « éprouvée ».' : 'Statut « provisoire » noté sur ton interprétation.');
    } catch (e) { const m = document.querySelector('#fenetre .form-msg'); if (m) m.textContent = messageErreur(e); ok.disabled = false; }
  });
}
