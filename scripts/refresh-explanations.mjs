import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { characterChunks } from '../data/index.js';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceDir = path.join(
  path.dirname(require.resolve('cnchar-data/package.json')),
  'explanation',
);
const chunkNumbers = [...new Set(Object.values(characterChunks))];
let scanned = 0;
let explained = 0;

for (const chunkNumber of chunkNumbers) {
  const file = path.join(root, 'data', 'chunks', `${chunkNumber}.js`);
  const { default: records } = await import(pathToFileURL(file).href);

  for (const [char, record] of Object.entries(records)) {
    const source = await readOptionalJson(path.join(sourceDir, `${char}.json`));
    record.explanation = source?.[char] ?? '';
    if (record.explanation) explained += 1;
    scanned += 1;
  }

  await writeFile(
    file,
    `// Generated 2026-12-10: Hanzi Writer JSON converted to grouped JS; path and median values unchanged.\nexport default ${JSON.stringify(records)};\n`,
  );
}

console.log(`Scanned ${scanned} characters; found ${explained} single-character explanations.`);

async function readOptionalJson(file) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}
