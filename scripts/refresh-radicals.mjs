import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { characterChunks } from '../data/index.js';

const require = createRequire(import.meta.url);
const cnchar = require('cnchar');
cnchar.use(require('cnchar-radical'));

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const customRadicals = JSON.parse(
  await readFile(path.join(root, '部首.json'), 'utf8'),
);
const missingCharacters = Object.keys(customRadicals)
  .filter((char) => !(char in characterChunks));
if (missingCharacters.length > 0) {
  throw new Error(
    `Custom radical characters are missing from the dataset: ${missingCharacters.join('')}`,
  );
}

const chunkNumbers = [...new Set(Object.values(characterChunks))];
let custom = 0;
let fallback = 0;
let empty = 0;
let changed = 0;

for (const chunkNumber of chunkNumbers) {
  const file = path.join(root, 'data', 'chunks', `${chunkNumber}.js`);
  const { default: records } = await import(pathToFileURL(file).href);
  let chunkChanged = false;

  for (const [char, record] of Object.entries(records)) {
    const fallbackRadical = cnchar.radical(char)[0]?.radical ?? '';
    const radical = customRadicals[char] ?? fallbackRadical;
    if (record.radical !== radical) {
      record.radical = radical;
      chunkChanged = true;
      changed += 1;
    }
    if (customRadicals[char]) custom += 1;
    else if (fallbackRadical) fallback += 1;
    else empty += 1;
  }

  if (chunkChanged) {
    await writeFile(
      file,
      `// Generated 2026-12-10: Hanzi Writer JSON converted to grouped JS; path and median values unchanged.\nexport default ${JSON.stringify(records)};\n`,
    );
  }
}

console.log(
  `Radicals refreshed: ${custom} custom, ${fallback} fallback, ` +
  `${empty} empty, ${changed} changed.`,
);
