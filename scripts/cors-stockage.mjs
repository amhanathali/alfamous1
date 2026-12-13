// Règle CORS du compartiment Storage (13 déc. 2026) : la page source d'un livre (livres-page-source.js) lit le PDF gardé
// directement dans le navigateur (getBytes), ce que Google n'autorise qu'aux sites listés dans la règle CORS du
// compartiment. Règle : stockage-cors.json (lecture seule : GET, HEAD ; sites de l'essai et de la production).
// Usage : set GOOGLE_APPLICATION_CREDENTIALS=C:\…\cle.json (HORS du dépôt), puis
//   npm run cors:stockage -- essai --voir   (affiche la règle en place)
//   npm run cors:stockage -- essai          (applique stockage-cors.json) ; idem avec « prod ».
import { readFileSync } from 'node:fs';
import { Storage } from '@google-cloud/storage';

const arreter = (m) => { console.error(m); process.exit(1); };
const args = process.argv.slice(2);
const alias = args.find((a) => !a.startsWith('--'));
const projectId = JSON.parse(readFileSync(new URL('../.firebaserc', import.meta.url))).projects?.[alias];
if (!projectId) arreter('Indiquez le projet : essai ou prod.');
if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) arreter('Indiquez la clé de service : set GOOGLE_APPLICATION_CREDENTIALS=C:\\chemin\\hors\\depot\\cle.json');
const config = JSON.parse(readFileSync(new URL(`../src/config/firebase-${alias === 'prod' ? 'atelier' : 'essai'}.json`, import.meta.url)));
const compartiment = new Storage({ projectId }).bucket(config.storageBucket);
const [avant] = await compartiment.getMetadata();
console.log(`Compartiment ${config.storageBucket} ; règle CORS en place : ${JSON.stringify(avant.cors || null)}`);
if (args.includes('--voir')) process.exit(0);
const cors = JSON.parse(readFileSync(new URL('../stockage-cors.json', import.meta.url)));
await compartiment.setCorsConfiguration(cors);
const [apres] = await compartiment.getMetadata();
console.log(`Règle appliquée : ${JSON.stringify(apres.cors)}`);
