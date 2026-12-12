import { readFile, writeFile } from 'node:fs/promises';
const ids = ['README','FOUNDATION','FRAMEWORK','AUDIT','VOCABULARY','READING','DECISIONS','STATUS'];
const docs = await Promise.all(ids.map(async id => ({
  id, markdown: (await readFile(new URL('../../docs/arem-curriculum/' + id + '.md', import.meta.url), 'utf8')).trim(),
})));
const output = new URL('../content/arem-curriculum.json', import.meta.url);
const expected = JSON.stringify(docs, null, 2) + '\n';
if (process.argv.includes('--check')) {
  if (await readFile(output, 'utf8') !== expected) throw new Error('Curriculum snapshot is stale. Run sync-arem-curriculum.mjs.');
  console.log('Curriculum snapshot matches source documents.');
} else {
  await writeFile(output, expected);
  console.log('Curriculum snapshot updated.');
}
