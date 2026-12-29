// Lesson 3, part 3, exercises 10 and 12. The student sheets keep both
// independent letter rows and the other reading tasks. All new runs use the
// original embedded Noto Naskh Arabic Bold glyphs shaped by HarfBuzz.
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { PDFRawStream, PDFRef, decodePDFRawStream } from 'pdf-lib';

function span(text, commands) {
  const hex = Buffer.from(text, 'utf16le').swap16().toString('hex');
  return `/Span << /ActualText <FEFF${hex}> >> BDC BT ${commands} ET EMC`;
}

const ink = '.0980392 .176471 .294118 rg';
function tile(cx, run) {
  return `q 1 0 0 1 ${cx} 0 cm .945098 .964706 .984314 rg
41 170.5 m 44.312 170.5 47 173.188 47 176.5 c 47 229.5 l
47 232.812 44.312 235.5 41 235.5 c -41 235.5 l
-44.312 235.5 -47 232.812 -47 229.5 c -47 176.5 l
-47 173.188 -44.312 170.5 -41 170.5 c h f
.129412 .317647 .572549 RG 1.05 w
0 238 m 7.18 238 13 243.82 13 251 c 13 258.18 7.18 264 0 264 c
-7.18 264 -13 258.18 -13 251 c -13 243.82 -7.18 238 0 238 c h S Q ${ink} ${run} `;
}
function cut(left, run) {
  return `0.380392 0.482353 0.588235 RG [ 4 3] 0 d
${left} 587 173.359 72 re S
${ink} ${run}\n`;
}
function replaceRange(source, start, end, value) {
  const a = source.indexOf(start);
  const b = source.indexOf(end, a + start.length);
  if (a < 0 || b < 0) throw Error('Lesson 3 student layout has changed');
  return source.slice(0, a) + value + source.slice(b);
}
function workbook(source) {
  let result = replaceRange(source, 'BT/f-2-1 1 Tf 19 0 0 -19 422.3672', ' q .129412',
    span('رَتِّبِ الْمَقَاطِعَ.', `/f-2-1 19 Tf 1 0 0 -1 517.3102 127.5879 Tm <002c> Tj 1 0 0 -1 519.3812 124.8899 Tm <0002> Tj 1 0 0 -1 512.0852 127.5879 Tm <001b> Tj 1 0 0 -1 513.2632 122.0779 Tm <0038> Tj 1 0 0 -1 496.5622 127.5879 Tm <0033> Tj 1 0 0 -1 502.7942 132.4709 Tm <000a> Tj /f-2-0 19 Tf 1 0 0 -1 492.3632 127.5879 Tm <20> Tj /f-2-1 19 Tf 1 0 0 -1 486.9672 127.5879 Tm <000b> Tj 1 0 0 -1 482.8442 127.5879 Tm <000c> Tj 1 0 0 -1 483.2242 122.4389 Tm <0004> Tj 1 0 0 -1 474.9972 127.5879 Tm <0017> Tj 1 0 0 -1 477.6192 126.1439 Tm <0002> Tj 1 0 0 -1 467.1692 127.5879 Tm <001c> Tj 1 0 0 -1 469.6012 123.4459 Tm <0002> Tj 1 0 0 -1 461.6972 127.5879 Tm <000e> Tj 1 0 0 -1 448.5302 127.5879 Tm <0048> Tj 1 0 0 -1 453.7932 129.7349 Tm <000a> Tj 1 0 0 -1 439.4672 127.5879 Tm <0029> Tj 1 0 0 -1 442.8112 124.4339 Tm <0002> Tj /f-2-0 19 Tf 1 0 0 -1 434.8122 127.5879 Tm <2e> Tj`));
  result = replaceRange(result, '.945098 .964706 .984314 rg 358 170.5', '.294118 .384314 .47451 rg BT/f-0-1',
    tile(332.5, span('لَا', `/f-2-1 29 Tf 1 0 0 -1 324.583 215.354 Tm <0034> Tj 1 0 0 -1 332.877 207.031 Tm <0002> Tj 1 0 0 -1 324.583 215.354 Tm <0035> Tj`)) +
    tile(216.5, span('لٌ', `/f-2-1 29 Tf 1 0 0 -1 207.626 212.3815 Tm <0006> Tj 1 0 0 -1 217.631 204.1455 Tm <0026> Tj`)) +
    tile(100.5, span('بِ', `/f-2-1 29 Tf 1 0 0 -1 88.813 204.247 Tm <0045> Tj 1 0 0 -1 97.455 211.7 Tm <000a> Tj`)));
  return replaceRange(result, 'BT/f-2-1 1 Tf 26 0 0 -26 412.89064', ' .733333 .803922 .866667 RG',
    span('بِلَالٌ', `/f-2-1 26 Tf 1 0 0 -1 445.2086 605.2158 Tm <0020> Tj 1 0 0 -1 446.7946 611.8978 Tm <000a> Tj 1 0 0 -1 428.8026 605.2158 Tm <0013> Tj 1 0 0 -1 438.2406 598.1958 Tm <0002> Tj 1 0 0 -1 428.8026 605.2158 Tm <0015> Tj 1 0 0 -1 412.8906 605.2158 Tm <0006> Tj 1 0 0 -1 421.8606 597.8318 Tm <0026> Tj`) + ' ' +
    span('حَالٌ', `/f-2-1 26 Tf 1 0 0 -1 164.83 605.2158 Tm <0010> Tj 1 0 0 -1 170.264 601.4198 Tm <0002> Tj 1 0 0 -1 157.342 605.2158 Tm <000e> Tj 1 0 0 -1 141.43 605.2158 Tm <0006> Tj 1 0 0 -1 150.4 597.8318 Tm <0026> Tj`));
}
function cards(source) {
  const stroke = '0.380392 0.482353 0.588235 RG [ 4 3] 0 d\n';
  return replaceRange(source, stroke + '297.637 587', stroke + '427.656 659',
    cut(384.316, span('لَا', `/f-2-1 28 Tf 1 0 0 -1 463.3515 634.928 Tm <0018> Tj 1 0 0 -1 471.3595 626.892 Tm <0004> Tj 1 0 0 -1 463.3515 634.928 Tm <0019> Tj`)) +
    cut(210.957, span('لٌ', `/f-2-1 28 Tf 1 0 0 -1 289.0685 632.058 Tm <0017> Tj 1 0 0 -1 298.7285 624.106 Tm <001f> Tj`)) +
    cut(37.602, span('بِ', `/f-2-1 28 Tf 1 0 0 -1 112.9975 624.204 Tm <0031> Tj 1 0 0 -1 121.3415 631.4 Tm <0002> Tj`)));
}
const workbookHash = 'd9566dd44fb94e79615bdddf57311ed1d2da29304210a280c9df9626f8b28899';
const cardsHash = '2d5cde9c3793a1cdc5a3229ae795a7eea6cb6bd2c06589f7845169bb9c6629ba';

export function patchLamStudent(doc, stem) {
  if (!['book3', 'cards3'].includes(stem) || doc.getPageCount() !== (stem === 'book3' ? 19 : 2)) {
    throw Error('Unexpected lesson 3 student document');
  }
  const tasks = stem === 'book3'
    ? [[230, workbookHash, workbook], [86, cardsHash, cards]]
    : [[5, cardsHash, cards]];
  const changes = tasks.map(([id, digest, update]) => {
    const ref = PDFRef.of(id);
    const stream = doc.context.lookup(ref, PDFRawStream);
    const bytes = Buffer.from(decodePDFRawStream(stream).decode());
    if (createHash('sha256').update(bytes).digest('hex') !== digest) {
      throw Error('Unexpected lesson 3 student edition ' + stem);
    }
    return [ref, doc.context.flateStream(Buffer.from(update(bytes.toString('latin1')), 'latin1'))];
  });
  for (const [ref, stream] of changes) doc.context.assign(ref, stream);
}
