import crypto from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { characterChunks } from '../data/index.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const localDir = path.join(root, 'local-data', 'bnu');
const responseDir = path.join(localDir, 'yi2');
const commonFile = path.join(localDir, 'common-3500.json');
const baseUrl = 'https://qxk.bnu.edu.cn/qxkapi';
const commonSetId = '42c2d834-fa1d-47e9-9f90-972a687183f7';
const key = Buffer.from('crzjmwlcmgylxtyl', 'utf8');
const delayMs = 600;
const limitArg = process.argv.indexOf('--limit');
const limit = limitArg >= 0 ? Number(process.argv[limitArg + 1]) : 3500;

if (!Number.isInteger(limit) || limit < 1 || limit > 3500) {
  throw new Error('--limit must be an integer between 1 and 3500');
}

await mkdir(responseDir, { recursive: true });
const characters = await getCommonCharacters();
const explanations = {};
let fetched = 0;
let reused = 0;

for (const char of characters.slice(0, limit)) {
  const file = path.join(responseDir, `${char}.json`);
  let response = await readOptionalJson(file);

  if (response) {
    reused += 1;
  } else {
    response = await retry(() => getExplanationResponse(char), char);
    await writeFile(file, `${JSON.stringify(response, null, 2)}\n`);
    fetched += 1;
    if (fetched % 20 === 0) {
      console.log(
        `Fetched ${fetched}; reused ${reused}; ` +
        `${Object.keys(explanations).length} explanations collected.`,
      );
    }
    await sleep(delayMs);
  }

  const entries = response.data?.changyongyixiang;
  if (Array.isArray(entries) && entries.length > 0) {
    explanations[char] = entries
      .map((entry) => entry.replace(/\t/g, ' ').trim())
      .filter(Boolean)
      .join('\n');
  }
}

const chunkNumbers = [...new Set(Object.values(characterChunks))];
let updated = 0;

for (const chunkNumber of chunkNumbers) {
  const file = path.join(root, 'data', 'chunks', `${chunkNumber}.js`);
  const { default: records } = await import(pathToFileURL(file).href);
  let changed = false;

  for (const [char, record] of Object.entries(records)) {
    if (explanations[char]) {
      record.explanation = explanations[char];
      updated += 1;
      changed = true;
    }
  }

  if (changed) {
    await writeFile(
      file,
      `// Generated 2026-12-10: Hanzi Writer JSON converted to grouped JS; path and median values unchanged.\nexport default ${JSON.stringify(records)};\n`,
    );
  }
}

console.log(
  `BNU import complete: ${fetched} fetched, ${reused} reused, ` +
  `${Object.keys(explanations).length} explanations, ${updated} records updated.`,
);

async function getCommonCharacters() {
  let response = await readOptionalJson(commonFile);
  if (!response) {
    response = await retry(() => post('/gjqxk/zh/getHanZi', {
      zifuji: commonSetId,
      pageNum: 1,
      pageSize: 3500,
    }), 'common character list');
    await writeFile(commonFile, `${JSON.stringify(response, null, 2)}\n`);
  }

  const rows = response?.data;
  if (!Array.isArray(rows) || rows.length !== 3500) {
    throw new Error(`Expected 3500 common characters, received ${rows?.length ?? 0}`);
  }
  const characters = [...new Set(rows.map((row) => row.hanzi))];
  if (characters.length !== 3500) {
    throw new Error(`Expected 3500 unique common characters, received ${characters.length}`);
  }
  return characters;
}

function getExplanationResponse(char) {
  return post('/gjqxk/result/yi2', {
    hanzi: char,
    listhanzi: char,
    ziFuJiId: commonSetId,
  });
}

async function post(endpoint, values) {
  const body = new URLSearchParams(
    Object.entries(values).map(([name, value]) => [name, encrypt(String(value))]),
  );
  const response = await fetch(`${baseUrl}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${endpoint}`);
  const encrypted = await response.text();
  const text = encrypted.trimStart().startsWith('{') ? encrypted : decrypt(encrypted);
  const result = JSON.parse(text);

  if (result.flag !== undefined) {
    const error = new Error(`API rate limit ${result.flag}: ${result.message ?? endpoint}`);
    error.retryAfterMs = 60000;
    throw error;
  }
  if (result.success === false || (result.code !== undefined && result.code !== 200)) {
    throw new Error(`API error ${result.code}: ${result.message ?? result.desc ?? endpoint}`);
  }
  return result;
}

function encrypt(value) {
  const cipher = crypto.createCipheriv('aes-128-ecb', key, null);
  return Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]).toString('base64');
}

function decrypt(value) {
  const decipher = crypto.createDecipheriv('aes-128-ecb', key, null);
  return decipher.update(value, 'base64', 'utf8') + decipher.final('utf8');
}

async function retry(operation, label) {
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      if (attempt === 5) throw new Error(`Failed ${label}: ${error.message}`, { cause: error });
      if (error.retryAfterMs) {
        console.log(`Rate limited while fetching ${label}; waiting 60 seconds.`);
        await sleep(error.retryAfterMs);
      } else {
        await sleep(500 * 2 ** (attempt - 1));
      }
    }
  }
}

async function readOptionalJson(file) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
