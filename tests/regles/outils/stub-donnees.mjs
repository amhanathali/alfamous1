import { readFileSync } from 'node:fs';
export const sourates = async () => JSON.parse(readFileSync(new URL('../../../donnees/sourates.json', import.meta.url)));
