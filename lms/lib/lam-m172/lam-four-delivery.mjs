import { createHash } from 'node:crypto';
import { isLam172Resource, lam172Delivery } from './delivery.mjs';
import { updateUI } from './lam-four-ui.mjs';
import { updatePrint } from './lam-four-print.mjs';

// Never replace a learner's resource with a teacher's copy. A request reaches
// this layer only after authentication and resolution of the audience's ID.
export const lamVersion = 'lam-four-1';
export const sources = ['content.js','activities.js','role.js','classroom.js','flex.js','lam.js','lam.css'];
const pages = ['docs/book3.pdf','docs/teacher3.pdf','docs/listening.pdf','docs/writing3.pdf','art/lam-sheet.png'];
const pageKeys = new Set(pages.map(file => '1/' + file));
const scriptKeys = new Set(sources.map(file => '1/' + file));
const cache = new Map();

export function usesLamFour(name, params) {
  if (name === '1/lesson.html') return params.get('lesson') !== '4';
  if (pageKeys.has(name)) return true;
  return scriptKeys.has(name) && params.get('v') === lamVersion;
}

// Only the lesson 3 page opts into the new versions. Other lessons retain
// their own URLs, including the independent Bā’ and Mīm handwriting boards.
function versionLinks(html) {
  return html.replace(/(<(?:link|script)\b[^>]*?\s(?:href|src)\s*=\s*["'])([^"']+)(["'])/gi,
    (tag, prefix, url, quote) => {
      const path = url.split(/[?#]/, 1)[0];
      const file = path.slice(path.lastIndexOf('/') + 1);
      if (!sources.includes(file)) return tag;
      return prefix + path + '?v=' + lamVersion + quote;
    });
}

async function prepare(resource, read) {
  const { name, id } = resource;
  const data = isLam172Resource(name) ? await lam172Delivery(resource, read) : await read(id);
  if (!isLam172Resource(name) && createHash('sha256').update(data).digest('hex') !== id)
    throw Error('Unexpected source for ' + name);
  if (pageKeys.has(name)) return updatePrint(name, data);
  const code = updateUI(name, data.toString('utf8'));
  return Buffer.from(name === '1/lesson.html' ? versionLinks(code) : code);
}

export function deliverLamFour(resource, read) {
  const key = resource.name + '@' + resource.id;
  if (!cache.has(key)) cache.set(key, prepare(resource, read).catch(error => {
    cache.delete(key);
    throw error;
  }));
  return cache.get(key);
}
