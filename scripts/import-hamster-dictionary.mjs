import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chineseDictionaryPack } from '@hamster-note/dictionary/dictionary-packs/chinese-dictionary';
import { chineseDictionaryWordsDictionaryPack as chineseDictionaryWordsPack } from '@hamster-note/dictionary/dictionary-packs/chinese-dictionary-words';
import { characterChunks } from '../data/index.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const chunkNumbers = [...new Set(Object.values(characterChunks))];
const chunks = new Map();
const recordsByChar = new Map();
const wordsByChar = new Map();

for (const chunkNumber of chunkNumbers) {
  const file = path.join(root, 'data', 'chunks', `${chunkNumber}.js`);
  const { default: records } = await import(pathToFileURL(file).href);
  const chunk = { file, records, changed: false };
  chunks.set(chunkNumber, chunk);

  for (const [char, record] of Object.entries(records)) {
    recordsByChar.set(char, { record, chunk });
    wordsByChar.set(char, new Set(record.words));
  }
}

let explanations = 0;
for (const [char, entry] of chineseDictionaryPack.entries) {
  const target = recordsByChar.get(char);
  const meanings = entry?.[2];
  if (!target || !Array.isArray(meanings) || meanings.length === 0) continue;

  target.record.explanation = meanings
    .map((meaning, index) => `${index + 1}. ${meaning}`)
    .join('\n');
  target.chunk.changed = true;
  explanations += 1;
}

let addedWordAssociations = 0;
for (const word of chineseDictionaryWordsPack.entries.keys()) {
  const characters = [...word];
  if (characters.length < 2) continue;

  for (const char of new Set(characters)) {
    const words = wordsByChar.get(char);
    if (!words || words.has(word)) continue;
    words.add(word);
    addedWordAssociations += 1;
  }
}

for (const [char, words] of wordsByChar) {
  const target = recordsByChar.get(char);
  if (!target || target.record.words.length === words.size) continue;
  target.record.words = [...words];
  target.chunk.changed = true;
}

for (const { file, records, changed } of chunks.values()) {
  if (!changed) continue;
  await writeFile(
    file,
    `// Generated 2026-12-10: Hanzi Writer JSON converted to grouped JS; path and median values unchanged.\nexport default ${JSON.stringify(records)};\n`,
  );
}

console.log(
  `Imported ${explanations} explanations from ${chineseDictionaryPack.entryCount} common characters.`,
);
console.log(
  `Indexed ${chineseDictionaryWordsPack.entryCount} dictionary words; ` +
  `added ${addedWordAssociations} character-word associations.`,
);
