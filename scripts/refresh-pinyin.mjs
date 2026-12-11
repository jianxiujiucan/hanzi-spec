import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { characterChunks } from '../data/index.js';
import { readPinyin } from './cnchar-pinyin.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const chunkNumbers = [...new Set(Object.values(characterChunks))];
let updated = 0;

for (const chunkNumber of chunkNumbers) {
  const file = path.join(root, 'data', 'chunks', `${chunkNumber}.js`);
  const { default: records } = await import(pathToFileURL(file).href);

  for (const [char, record] of Object.entries(records)) {
    record.pinyin = readPinyin(char);
    updated += 1;
  }

  await writeFile(
    file,
    `// Generated 2026-12-10: Hanzi Writer JSON converted to grouped JS; path and median values unchanged.\nexport default ${JSON.stringify(records)};\n`,
  );
}

console.log(`Refreshed pinyin for ${updated} characters in ${chunkNumbers.length} chunks.`);
