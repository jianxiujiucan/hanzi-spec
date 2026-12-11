import { createRequire } from 'node:module';
import { pinyinOverrides } from './pinyin-overrides.mjs';

const require = createRequire(import.meta.url);
const cnchar = require('cnchar');
cnchar.use(require('cnchar-poly'));

for (const [char, readings] of Object.entries(pinyinOverrides)) {
  cnchar.setSpell(char, readings);
  cnchar.setSpellDefault(char, readings[0]);
}

export function readPinyin(char) {
  const rawPinyin = cnchar.spell(char, 'array', 'tone', 'low', 'poly')[0];
  if (!rawPinyin || rawPinyin === char) return [];
  if (rawPinyin.startsWith('(') && rawPinyin.endsWith(')')) {
    return rawPinyin.slice(1, -1).split('|');
  }
  return [rawPinyin];
}
