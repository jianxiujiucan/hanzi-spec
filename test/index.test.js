import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import { getCharInfo } from '../src/index.js';

const require = createRequire(import.meta.url);
const customRadicals = await readFile(new URL('../部首.json', import.meta.url), 'utf8')
  .then(JSON.parse)
  .catch((error) => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });

test('returns all readings and consistent stroke data', async () => {
  const result = await getCharInfo('重');
  assert.deepEqual(result.pinyin, ['zhòng', 'chóng']);
  assert.equal(result.strokeCount, 9);
  assert.equal(result.strokeCount, result.strokes.length);
  assert.equal(result.strokeCount, result.medians.length);
  assert.match(result.strokes[0], /^M /);
  assert.ok(result.words.includes('重要'));
});

test('returns multiple readings for common polyphonic characters', async () => {
  const expected = {
    长: ['cháng', 'zhǎng'],
    乐: ['lè', 'yuè'],
    行: ['xíng', 'háng', 'hàng', 'héng'],
    朝: ['cháo', 'zhāo'],
    藏: ['cáng', 'zàng'],
    血: ['xuè', 'xiě'],
  };

  for (const [char, pinyin] of Object.entries(expected)) {
    assert.deepEqual((await getCharInfo(char)).pinyin, pinyin, char);
  }
});

test('the local radical table takes precedence', async () => {
  const custom = await getCharInfo('好');
  assert.equal(custom.radical, '女');
  assert.equal(custom.structure, '左右结构');
  assert.equal((await getCharInfo('我')).radical, '丿');
});

test('every custom radical mapping matches the generated data', {
  skip: customRadicals === null ? 'Private radical source is not available' : false,
}, async () => {
  for (const [char, radical] of Object.entries(customRadicals)) {
    assert.equal((await getCharInfo(char))?.radical, radical, char);
  }
});

test('falls back to the cnchar radical when the custom table has no entry', async () => {
  const result = await getCharInfo('丌');
  assert.equal(result.radical, '一');
});

test('keeps explanation empty when no source provides one', async () => {
  assert.equal((await getCharInfo('⺀')).explanation, '');
});

test('includes common-character definitions and expanded words', async () => {
  const result = await getCharInfo('学');
  assert.ok(result.explanation.includes('本义:学习'));
  assert.ok(result.explanation.includes('模仿。'));
  assert.ok(result.words.includes('学习'));
  assert.ok(result.words.includes('学生'));
});

test('returns null for unsupported characters', async () => {
  assert.equal(await getCharInfo('A'), null);
});

test('rejects empty, multiple-character and non-string input', async () => {
  await assert.rejects(getCharInfo(''), RangeError);
  await assert.rejects(getCharInfo('汉字'), RangeError);
  await assert.rejects(getCharInfo(1), TypeError);
});

test('returned records cannot mutate cached data', async () => {
  const first = await getCharInfo('一');
  first.pinyin.push('changed');
  first.strokes.length = 0;
  const second = await getCharInfo('一');
  assert.deepEqual(second.pinyin, ['yī']);
  assert.equal(second.strokeCount, second.strokes.length);
});

test('CommonJS entry exposes the same API', async () => {
  const cjs = require('../src/index.cjs');
  assert.equal(typeof cjs.createCharacterAnimation, 'function');
  const result = await cjs.getCharInfo('一');
  assert.equal(result.radical, '一');
  assert.equal(result.strokeCount, 1);
});
