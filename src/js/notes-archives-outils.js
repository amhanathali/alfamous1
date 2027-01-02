// Notes archivées (1er janv. 2027) : calculs purs. Une note archivée (champ archivee) sort de « Mes notes » sans être
// effacée ; le filtre « Archivées » la montre. Les autres lecteurs de notes (recherche, projets, export) l'ignorent.
export const estArchivee = (n) => n?.archivee === true;

// filtre : 'toutes' | 'privees' | 'publiees' | 'archivees' ; trouve(note) : le filtre texte, si cherche est vrai.
// total : notes du rayon affiché (compteur « affichés / total ») ; dansArchives : trouvées par le texte mais rangées.
export function filtrerNotes(notes, filtre, trouve = () => true, cherche = false) {
  const archives = filtre === 'archivees';
  const rayon = notes.filter((n) => estArchivee(n) === archives);
  const liste = rayon.filter((n) => (archives || filtre === 'toutes' || (filtre === 'publiees') === !!n.publie) && trouve(n));
  return { liste, total: rayon.length, dansArchives: cherche && !archives ? notes.filter((n) => estArchivee(n) && trouve(n)).length : 0 };
}
