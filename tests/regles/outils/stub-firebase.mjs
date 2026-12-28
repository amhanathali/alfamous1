import * as F from 'firebase/firestore';
export const firebase = async () => ({ db: globalThis.__essaiThemes.db, F });
export const lireDoc = async (ref) => { const d = await F.getDoc(ref); d.horsLigne = false; return d; };
export const lireDelai = (promesse) => promesse;
