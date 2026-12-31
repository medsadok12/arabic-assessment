import { commentLessons } from './unit-comment-catalog.mjs';
import { commentPageFor, resolveCommentPosition } from './unit-comment-position.mjs';
import { mountUnitComments } from './unit-comment-panel.mjs';

// The course updates its own page using replaceState, hash links, and numbered
// practice controls. Read it afresh on navigation, when opening, and before saving.
export function readCommentStep(doc) {
  if (doc.getElementById('next')?.hidden) return 0;
  const choices = doc.querySelectorAll('#numbered button');
  if (choices.length) return Array.from(choices).findIndex(el => el.getAttribute('aria-current') === 'step') + 1;
  return Number(doc.getElementById('step-count')?.textContent.match(/[0-9]+/)?.[0] || 0);
}

export function attachUnitComments(name, bytes, query, audience) {
  if (!['teacher','admin'].includes(audience) || !name.endsWith('.html')) return bytes;
  const page = commentPageFor(name, query, commentLessons);
  if (!page) return bytes;
  const html = Buffer.from(bytes).toString('utf8');
  if (!/<(?:!doctype\s+html|html|body)\b/i.test(html) || html.includes('<script data-unit-feedback>')) return bytes;
  const data = JSON.stringify(page).replace(/</g,'\\u003c');
  // These three functions have no imports or closures. Only the matching page
  // descriptor is embedded; no comments, identities or URL parameters are serialized.
  const source = '(function(page,mount,resolve,step){' +
    'function start(){mount({current:function(){return resolve(page.entry,page.kind,location.hash,' +
    'page.kind==="practice" && page.entry.unit===1 ? step(document) : undefined)}})}' +
    'if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();' +
    '})(' + data + ',' + mountUnitComments.toString() + ',' + resolveCommentPosition.toString() +
    ',' + readCommentStep.toString() + ');';
  const script = '<script data-unit-feedback>' + source.replace(/<\/script/gi,'<\\/script') + '</script>';
  // Slice rather than String.replace: templates containing $ must remain literal.
  const end = html.toLowerCase().lastIndexOf('</body>');
  const point = end < 0 ? html.length : end;
  return Buffer.from(html.slice(0,point) + script + html.slice(point));
}
