// Archiver / désarchiver une note (1er janv. 2027) : un seul champ, archivee. modifieLe ne change pas, donc ni la date
// ni l'ordre de la liste. Sans confirmation : l'avis offre « Annuler ».
import { firebase } from './firebase.js';
import { envoyer } from './file-attente.js';
import { avis } from './avis.js';
import { messageErreur } from './commentaires-format.js';

// redessiner() : l'écran d'où part le geste ; appelé tout de suite, puis de nouveau si le serveur refuse.
export async function archiverNote(note, archivee, redessiner, { annulable = true } = {}) {
  const avant = note.archivee === true;
  const geste = archivee ? 'Note archivée' : 'Note désarchivée';
  note.archivee = archivee;
  redessiner();
  avis(archivee && note.publie ? 'Note archivée chez toi. La discussion reste visible des autres.' : `${geste}.`,
    annulable ? { action: { texte: 'Annuler', fn: () => archiverNote(note, avant, redessiner, { annulable: false }) } } : {});
  try {
    const { db, F } = await firebase();
    const lot = F.writeBatch(db);
    lot.update(F.doc(db, `notes/${note.id}`), { archivee });
    await envoyer(lot, { genre: 'note', libelle: `${geste} : ${note.titre || 'Sans titre'}`, lien: `#/note/${note.id}`, chemin: `notes/${note.id}`, texte: null });
  } catch (e) {
    note.archivee = avant;
    redessiner();
    avis(messageErreur(e));
  }
}
