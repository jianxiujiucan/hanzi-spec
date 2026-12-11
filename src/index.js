import { characterChunks } from '../data/index.js';

const chunks = new Map();

/**
 * Look up a single Han character. Strokes are SVG path `d` values in the
 * Hanzi Writer 1024x1024 coordinate system (the Y axis points upwards).
 */
export async function getCharInfo(char) {
  if (typeof char !== 'string') {
    throw new TypeError('char must be a string');
  }
  if ([...char].length !== 1) {
    throw new RangeError('char must contain exactly one Unicode character');
  }

  const chunkNumber = characterChunks[char];
  if (chunkNumber === undefined) return null;

  if (!chunks.has(chunkNumber)) {
    chunks.set(
      chunkNumber,
      import(`../data/chunks/${chunkNumber}.js`).then((module) => module.default),
    );
  }

  const chunk = await chunks.get(chunkNumber);
  const result = chunk[char];
  if (!result) {
    chunks.delete(chunkNumber);
    throw new Error(`Character data is missing for ${char}`);
  }
  return structuredClone(result);
}

export { createCharacterAnimation } from './animation.js';
