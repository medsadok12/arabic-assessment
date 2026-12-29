import { deliverLamFour, sources as fourSources } from './lam-four-delivery.mjs';
import { updateSevenUI } from './lam-seven-ui.mjs';
import { updatePrint } from './lam-seven-print.mjs';

export const lamSevenVersion = 'lam-class-2';
export const sevenSources = [...fourSources, 'lesson.js'];
const scripts = new Set(sevenSources.map(file => '1/' + file));
const printed = new Set(['1/docs/book3.pdf','1/docs/teacher3.pdf','1/docs/listening.pdf',
  '1/docs/writing3.pdf','1/art/lam-sheet.png']);
const cache = new Map();

// Only lesson 3 requests the new versions of the shared classroom assets.
// Leave existing script URLs functional for pages opened before the release.
export function usesLamSeven(name, params) {
  if (name === '1/lesson.html') return params.get('lesson') !== '4';
  return printed.has(name) || (scripts.has(name) && [lamSevenVersion, 'lam-layla-1', 'lam-seven-1'].includes(params.get('v')));
}

function versionLinks(html) {
  return html.replace(/(<(?:link|script)\b[^>]*?\s(?:href|src)\s*=\s*["'])([^"']+)(["'])/gi,
    (tag, prefix, url, quote) => {
      const path = url.split(/[?#]/, 1)[0];
      if (!sevenSources.includes(path.slice(path.lastIndexOf('/') + 1))) return tag;
      return prefix + path + '?v=' + lamSevenVersion + quote;
    });
}

// Only the lesson 3 Lam stylesheet contains the observation journal.
const layout = `

/* Lesson 3, part 4. Keep the short and long sounds aligned in three pairs. */
@media screen and (max-height:1080px) and (orientation:landscape),
       screen and (max-height:800px) and (orientation:portrait) {
 .task:has(> .lamStage.lex:not(.alifStage) .wordsGrid6){gap:clamp(4px,1dvh,9px);padding-block:0 8px}
 .lamStage.lex:not(.alifStage):has(.wordsGrid6) + #feedback:empty{display:none}
 .lamStage.lex:not(.alifStage) > .stack:has(.wordsGrid6){gap:clamp(8px,1.6dvh,14px)}
}
@media screen and (max-height:650px) {
 .lamStage.lex:not(.alifStage) .wordsGrid6 img{height:clamp(46px,calc(23dvh - 85px),10dvh)}
 .lamStage.lex:not(.alifStage) .wordsGrid6 .card6{padding-block:2px}
}
@media screen and (max-height:650px), screen and (max-height:820px) and (max-width:610px) {
 .lamStage:is(.penCompare,.lex):not(.alifStage) + #feedback:empty{display:none}
}
@media screen and (max-width:610px) and (min-height:711px) and (max-height:820px) {
 .task:has(.lamStage.penCompare:not(.alifStage) .lamWritingReview){gap:6px;padding-block:2px 8px}
 .lamStage.penCompare:not(.alifStage) .lamWritingSamples{width:min(100%,46dvh)}
}
@media screen and (min-height:561px) and (max-height:690px) and (orientation:landscape) {
 .lamStage.lex:not(.alifStage) .cardLex img{height:17dvh}
 .center:has(.lamStage.lex:not(.alifStage)) .showWords6{font-size:16px;padding-inline:8px}
}
@media screen and (max-height:560px) and (orientation:landscape) {
 #prompt[dir=ltr]:has(+ .lamStage.lex:not(.alifStage)){font-size:20px}
 .center:has(.lamStage.lex:not(.alifStage)) .showWords6{font-size:clamp(13px,2.6vw,16px);padding-inline:5px}
 .task:has(> .lamStage.lex:not(.alifStage) .wordsGrid6){padding-block:0}
 .lamStage.lex:not(.alifStage) .wordsGrid6 .card6{
  display:grid;grid-template-columns:auto 1fr;align-items:center;column-gap:1.25vw;
  padding:3px 1.5vw;font-size:clamp(18px,5dvh,24px);line-height:1.32
 }
 .lamStage.lex:not(.alifStage) .wordsGrid6 img{
  grid-row:1/3;width:clamp(46px,calc(32dvh - 72px),86px);height:auto;aspect-ratio:1
 }
 .lamStage.lex:not(.alifStage) .lexTools > *{min-height:36px}
 /* Place the original controls and any writing hint alongside the drawing area. */
 .lamStage.penCompare:not(.alifStage) .fpWrite:not(.lamWritingReview){
  display:grid;grid-template-columns:auto auto;grid-template-rows:1fr auto 1fr;
  justify-content:center;gap:5px 3vw
 }
 .lamStage.penCompare:not(.alifStage) .fpPair{grid-row:1/4;gap:0;flex-wrap:nowrap}
 .lamStage.penCompare:not(.alifStage) .fpPair canvas{width:min(32vw,62dvh)}
 .lamStage.penCompare:not(.alifStage) .fpExample:has(span){min-width:8vw}
 .lamStage.penCompare:not(.alifStage) .fpWrite:not(.lamWritingReview) .fpTools{grid-area:2/2;flex-wrap:nowrap}
 .lamStage.penCompare:not(.alifStage) .fpNote{grid-area:3/2;align-self:start}
 #prompt[dir=ltr]:has(+ .lamStage.penCompare:not(.alifStage) .lamWritingReview){font-size:clamp(16px,2.9vw,21px)}
}
@media screen and (max-height:382px) and (orientation:landscape) {
 .lamStage.lex:not(.alifStage) > .stack:has(.wordsGrid6){flex-direction:row;gap:2vw}
 .lamStage.lex:not(.alifStage) .wordsGrid6 + .lexTools{flex-direction:column;align-items:stretch}
 .lamStage.penCompare:not(.alifStage) .lamWritingReview{flex-direction:row;justify-content:center;gap:2vw}
 .lamStage.penCompare:not(.alifStage) .lamWritingSamples{width:min(66vw,140dvh);gap:6px}
 .lamStage.penCompare:not(.alifStage) .lamWritingReview .fpTools{flex-direction:column;gap:6px}
 .lamStage.penCompare:not(.alifStage) .lamWritingReview .fpTools button{padding-inline:5px}
}

@media screen and (orientation:landscape) and (max-height:850px) and (min-width:520px) {
 .lamStage.peoplePick:not(.alifStage) > .stack:has(.twoPeople) {flex-direction:row;gap:3vw}
}
@media screen and (orientation:landscape) and (max-height:430px) and (min-width:520px) {
 .lamStage.discover:not(.alifStage) > .duo > .stack:has(.chunk) {
  display:grid;grid-template-columns:auto auto;gap:4px 3vw;width:auto
 }
 .lamStage.discover:not(.alifStage) .chunk {font-size:10dvh}
 .lamStage.discover:not(.alifStage) .chunk + .spoken {grid-area:1/2/3/3}
}
@media screen and (orientation:landscape) and (max-height:355px) and (min-width:520px) {
 .lamStage.peoplePick:not(.alifStage) .twoPeople .option.person {padding-block:3px}
 .lamStage.peoplePick:not(.alifStage) .twoPeople .portrait img {width:15dvh;max-height:15dvh}
 .lamStage.peoplePick:not(.alifStage) .shownCue {font-size:21px}
 .lamStage.discover:not(.alifStage) .duo :is(.bigLabel,.chunk) {font-size:9dvh}
 .lamStage.discover:not(.alifStage) .duo .jumbo {width:29dvh;height:29dvh}
}
@media screen and (orientation:portrait) and (max-height:700px) {
 .lamStage.discover:not(.alifStage) .duo {flex-direction:row;gap:3vw}
 .lamStage.discover:not(.alifStage) .duo .jumbo {width:37vw;height:37vw}
 .lamStage.discover:not(.alifStage) .duo > .stack {width:48vw;gap:5px}
}
`;
function fitPartFour(name, source) {
  if (name === '1/lam.css') return source + layout;
  if (name !== '1/lesson.html') return source;
  return source.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (tag, open, css, end) =>
    css.includes('.roleJournal') ? open + css + layout + end : tag);
}

async function prepare(resource, read) {
  // The previous delivery validates the immutable source selected by
  // resolveUnitResource. Never load the teacher copy on a learner request.
  const bytes = await deliverLamFour(resource, read);
  const { name } = resource;
  if (printed.has(name)) return updatePrint(name, bytes);
  const text = fitPartFour(name, updateSevenUI(name, bytes.toString('utf8')));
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
