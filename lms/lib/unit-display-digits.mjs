import { displayDigitScript } from './display-digits.mjs';

const marker = '<script data-unit-digits>';
const script = marker + displayDigitScript.replace(/<\/script/gi, '<\\/script') + '</script>';

// These documents contain executable templates, audio paths and answer keys.
// Only the rendered labels should change. Leave the original HTML intact.
export function attachUnitDigits(name, bytes) {
  if (!name.endsWith('.html')) return bytes;
  const html = Buffer.from(bytes).toString('utf8');
  if (html.includes(marker)) return bytes;
  const end = html.search(/<\/head\s*>|<body\b/i);
  const at = end < 0 ? html.length : end;
  return Buffer.from(html.slice(0, at) + script + html.slice(at));
}
