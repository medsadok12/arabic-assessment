import { readFile, writeFile } from 'node:fs/promises';
const ids = ['README','FOUNDATION','FRAMEWORK','AUDIT','VOCABULARY','READING','DECISIONS','STATUS'];
const docs = await Promise.all(ids.map(async id => ({
  id, markdown: (await readFile(new URL('../../docs/arem-curriculum/' + id + '.md', import.meta.url), 'utf8')).trim(),
})));
for (const { id, markdown } of docs) {
  const line = markdown.split('\n').findIndex(text => /[\u0660-\u0669\u06f0-\u06f9]/.test(text));
  if (line !== -1) throw new Error(`${id}.md:${line + 1} — use digits 0–9 in curriculum documents.`);
}
const output = new URL('../content/arem-curriculum.json', import.meta.url);
const expected = JSON.stringify(docs, null, 2) + '\n';
if (process.argv.includes('--check')) {
  if (await readFile(output, 'utf8') !== expected) throw new Error('Curriculum snapshot is stale. Run sync-arem-curriculum.mjs.');
  console.log('Curriculum snapshot matches source documents.');
} else {
  await writeFile(output, expected);
  console.log('Curriculum snapshot updated.');
}
