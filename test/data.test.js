import assert from 'node:assert/strict';
import test from 'node:test';
import { characterChunks } from '../data/index.js';
import { getCharInfo } from '../src/index.js';

test('every indexed character has structurally valid data', async () => {
  for (const char of Object.keys(characterChunks)) {
    const result = await getCharInfo(char);
    assert.ok(result, `Missing record: ${char}`);
    assert.equal(result.char, char);
    assert.equal(result.strokeCount, result.strokes.length, char);
    assert.equal(result.strokeCount, result.medians.length, char);
    assert.ok(Array.isArray(result.pinyin), char);
    assert.ok(Array.isArray(result.words), char);
    assert.equal(new Set(result.words).size, result.words.length, char);
  }
});
