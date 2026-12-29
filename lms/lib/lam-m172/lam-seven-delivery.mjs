import { deliverLamFour, sources as fourSources } from './lam-four-delivery.mjs';
import { updateSevenUI } from './lam-seven-ui.mjs';
import { updatePrint } from './lam-seven-print.mjs';

export const lamSevenVersion = 'lam-seven-1';
export const sevenSources = [...fourSources, 'lesson.js'];
const scripts = new Set(sevenSources.map(file => '1/' + file));
const printed = new Set(['1/docs/book3.pdf','1/docs/teacher3.pdf','1/docs/listening.pdf',
  '1/docs/writing3.pdf','1/art/lam-sheet.png']);
const cache = new Map();

// Only lesson 3 requests the new versions of the shared classroom assets.
// Leave existing script URLs functional for pages opened before the release.
export function usesLamSeven(name, params) {
  if (name === '1/lesson.html') return params.get('lesson') !== '4';
  return printed.has(name) || (scripts.has(name) && params.get('v') === lamSevenVersion);
}

function versionLinks(html) {
  return html.replace(/(<(?:link|script)\b[^>]*?\s(?:href|src)\s*=\s*["'])([^"']+)(["'])/gi,
    (tag, prefix, url, quote) => {
      const path = url.split(/[?#]/, 1)[0];
      if (!sevenSources.includes(path.slice(path.lastIndexOf('/') + 1))) return tag;
      return prefix + path + '?v=' + lamSevenVersion + quote;
    });
}

async function prepare(resource, read) {
  // The previous delivery validates the immutable source selected by
  // resolveUnitResource. Never load the teacher copy on a learner request.
  const bytes = await deliverLamFour(resource, read);
  const { name } = resource;
  if (printed.has(name)) return updatePrint(name, bytes);
  const text = updateSevenUI(name, bytes.toString('utf8'));
  return Buffer.from(name === '1/lesson.html' ? versionLinks(text) : text);
}

export function deliverLamSeven(resource, read) {
  const key = resource.name + '@' + resource.id;
  if (!cache.has(key)) cache.set(key, prepare(resource, read).catch(error => {
    cache.delete(key);
    throw error;
  }));
  return cache.get(key);
}
