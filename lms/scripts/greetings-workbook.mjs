import { appendM172 } from './greetings-print-m172.mjs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { Buffer } from 'node:buffer';
const { PDFDocument, PDFName, PDFString, PDFHexString, PDFDict, PDFRawStream, PDFRef, decodePDFRawStream } = createRequire(import.meta.url)('pdf-lib');

const target = 'https://arem-unit-one.glossyhill18.chatgpt.site/greetings/audio/anas-l01/dialogue.mp3';
const newHash = '44636e86c8f05f169e17c452d34e10da1b75b85dba83330598b3ed1b2e08a51b';
const sha = s => createHash('sha256').update(s, 'latin1').digest('hex');
const key = s => PDFName.of(s);
function requireMatch(ok, what) {
  if (!ok) throw new Error('Unexpected greetings workbook: ' + what);
}

// The approved 37 x 37 matrix, row-major, least significant bit first.
function drawing() {
  const bits = Buffer.from('f2GXyj8oH+kIdk25MN2ui8qp22VhiHWDDpKM4F9VVfUHYBlJAHM0f43eMByYozkRjj4rQeq97Cvsdp9OQy9DPx+bv/wWQFA17Xf1sX5p1JH8lONhF1YiAs0o/4xW7i6HzRElKT2SXL9lUjFQ1aVv6jPy8b4n/FgjkRVKNwqQaRNotq82A18AKks9xh++oFUJWrGpKF01+vG9C/xwz3cZ2oOToCrZZPeXrobEAQ==', 'base64');
  const size = 96 / 45, ops = ['n'];
  for (let y = 0; y < 37; y++) {
    const black = x => (bits[(37*y+x)>>3] >> ((37*y+x)%8)) & 1;
    for (let x = 0; x < 37;) {
      if (!black(x)) { x++; continue; }
      const left = x;
      while (x < 37 && black(x)) x++;
      const xywh = [249.5+(4+left)*size, 650.8898-(5+y)*size, (x-left)*size+.013, size+.013];
      ops.push(xywh.map(v => v.toFixed(6)).join(' ') + ' re');
    }
  }
  const result = ops.join(' ') + '\nf';
  requireMatch(sha(result) === newHash, 'approved matrix');
  return result;
}

// Different releases can encode different URLs. Check the actual QR grid,
// not the data pattern of one release. A shape outside this grid must not move.
function verifyGrid(block) {
  // PDF generators vary the overlap between neighbouring dark modules to
  // avoid hairline seams. Test drawn coverage instead of the overlap width.
  const tokens = block.trim().split(/\s+/);
  requireMatch(tokens.shift() === 'n' && /^f\*?$/.test(tokens.pop()) &&
    tokens.length % 5 === 0, 'QR path');
  console.log('Checked drawing bounds for first page:', tokens.length/5, 'rectangles, first x/y/w/h', tokens.slice(0,4).map(Number));
  const cells = new Set(), step = 96 / 45;
  for (let k = 0; k < tokens.length; k += 5) {
    const [x,y,w,h] = tokens.slice(k,k+4).map(Number);
    requireMatch(tokens[k+4] === 're' && w>0 && h>0 &&
      x >= 249.5 && y >= 554.889 && x+w <= 345.5 && y+h <= 650.89,
      'QR drawing extends beyond the reserved square');
    const left = Math.ceil((x-249.5)/step-4.5);
    const right = Math.floor((x+w-249.5)/step-4.5);
    const top = Math.ceil((650.8898-y-h)/step-4.5);
    const bottom = Math.floor((650.8898-y)/step-4.5);
    requireMatch(left >= 0 && left <= right && right < 37 &&
      top >= 0 && top <= bottom && bottom < 37, 'QR grid extent');
    for (let row = top; row <= bottom; row++)
      for (let col = left; col <= right; col++) cells.add(row*37+col);
  }
  for (const [x, y] of [[0,0],[30,0],[0,30]]) {
    for (let i=0; i<7; i++) for (let j=0; j<7; j++) {
      const dark = Math.max(Math.abs(i-3),Math.abs(j-3)) !== 2;
      requireMatch(cells.has((y+i)*37+x+j) === dark, 'QR finder pattern');
    }
  }
}

// Preserve the page-one QR fix before appending the approved eleventh page.
export async function correctWorkbook(bytes) {
  const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
  requireMatch(pdf.getPageCount() === 10, 'page count');
  const page = pdf.getPage(0).node;
  const annots = page.Annots();
  requireMatch(annots?.size() === 1, 'expected one annotation');
  const link = annots.lookup(0, PDFDict);
  const rect = link.lookup(key('Rect'));
  requireMatch(link.lookup(key('Subtype'))?.toString() === '/Link' &&
    rect?.size() === 4 && [249.5,534.8898,345.5,650.8898].every((n,i) =>
      Math.abs(rect.lookup(i).asNumber() - n) < .001), 'QR link rectangle');
  const action = link.lookup(key('A'), PDFDict);
  const uri = action.lookup(key('URI'));
  requireMatch(action.lookup(key('S'))?.toString() === '/URI' &&
    (uri instanceof PDFString || uri instanceof PDFHexString) && uri.decodeText().length, 'QR link URI');
  const ref = page.get(key('Contents')), stream = page.Contents();
  requireMatch(ref instanceof PDFRef && stream instanceof PDFRawStream &&
    !pdf.getPages().slice(1).some(p => p.node.Contents() === stream), 'first page stream');
  const body = Buffer.from(decodePDFRawStream(stream).decode()).toString('latin1');
  const matches = [...body.matchAll(/\.078431 \.160784 \.27451 rg\n(n 258\.0333[^\n]+\nf\*?)(?=\n)/g)];
  requireMatch(matches.length === 1, 'unique QR drawing');
  const block = matches[0][1], hash = sha(block);
  if (hash !== newHash) verifyGrid(block);
  let fixed = body;
  if (hash !== newHash) {
    const start = matches[0].index + matches[0][0].length - block.length;
    fixed = body.slice(0,start) + drawing() + body.slice(start+block.length);
  }
  // Use the reviewed compression even when the source already has the current QR.
  pdf.context.assign(ref,pdf.context.flateStream(Buffer.from(fixed,'latin1')));
  // Use a private copy even if the former action was shared.
  const replacement = action.clone(pdf.context);
  replacement.set(key('URI'), PDFString.of(target));
  link.set(key('A'), replacement);
  const output = Buffer.from(await pdf.save({ useObjectStreams: false, updateFieldAppearances: false }));
  const result = await PDFDocument.load(output, {updateMetadata:false});
  const first = result.getPage(0).node;
  const actual = Buffer.from(decodePDFRawStream(first.Contents()).decode()).toString('latin1');
  requireMatch(actual === fixed && actual.includes(drawing()) &&
    first.Annots().lookup(0).lookup(key('A')).lookup(key('URI')).decodeText() === target,
    'QR and link readback');
  const streams = node => {
    const contents = node.Contents();
    if (contents instanceof PDFRawStream) return [contents.getContents()];
    return contents.asArray().map((_, j) => contents.lookup(j, PDFRawStream).getContents());
  };
  for (let i = 1; i < 10; i++) {
    const before = streams(pdf.getPage(i).node);
    const after = streams(result.getPage(i).node);
    requireMatch(before.length === after.length &&
      before.every((part, j) => Buffer.from(part).equals(after[j])), 'other page content');
  }
  console.log('QR stage verified, before the page 4 and page 11 changes. Previous QR digest:', hash);
  // appendM172 verifies the complete 11-page edition, including the
  // original image and font resources referenced by activity 8 below.
  return withAddressRows(await appendM172(output, 'workbook'));
}

// The two addressed rows replace the mixed dialogue, including its text layer.
// Coordinates are local to the former 527 x 79 pt panel. These text operators
// use the page's Noto Naskh subset and the same portraits as activity 7.
const span = text => '/Span << /ActualText <FEFF' +
  Buffer.from(text, 'utf16le').swap16().toString('hex') + '> >> BDC';
const addressRows = String.raw`q 1 0 0 1 34 334.8898 cm
.92549 .956863 .984314 rg
n 7 42 m 520 42 l 523.8696 42 527 45.1304 527 49 c 527 72 l 527 75.8696 523.8696 79 520 79 c 7 79 l 3.1304 79 0 75.8696 0 72 c 0 49 l 0 45.1304 3.1304 42 7 42 c h f*
.741176 .8 .866667 RG .8 w n 246 49.5 m 246 71.5 l S
q n 503 44.5 m 503 44.5 l 511.8448 44.5 519 51.6552 519 60.5 c 519 60.5 l 519 69.3448 511.8448 76.5 503 76.5 c 503 76.5 l 494.1552 76.5 487 69.3448 487 60.5 c 487 60.5 l 487 51.6552 494.1552 44.5 503 44.5 c h W* n 32 0 0 32 487 44.5 cm /FormXob.d8474a0924dc48abead73ed83f6cab9a Do Q
.741176 .8 .866667 RG .6 w n 503 44.5 m 503 44.5 l 511.8448 44.5 519 51.6552 519 60.5 c 519 60.5 l 519 69.3448 511.8448 76.5 503 76.5 c 503 76.5 l 494.1552 76.5 487 69.3448 487 60.5 c 487 60.5 l 487 51.6552 494.1552 44.5 503 44.5 c h S
.192157 .329412 .541176 rg
${span('مَا اسْمُكَ؟')}
BT 1 0 0 1 374.0904 54.95 Tm /F3+0 20.8 Tf 24.96 TL (\216) Tj 0.5824 Ts [-264 (\005) 264] TJ 0 Ts (\232) Tj 1.7264 Ts [-154 (\001) 154] TJ 0 Ts (\021) Tj 1.456 Ts [-298 (\022) 298] TJ 0 Ts (\023\012 \004) Tj 1.5808 Ts [-178 (\005) 178] TJ 0 Ts (\027) Tj ET
EMC
.078431 .160784 .27451 rg
${span('اِسْمِي ...')}
BT 1 0 0 1 273.3528 54.95 Tm /F3+0 20.8 Tf 24.96 TL (... \020) Tj -2.3504 Ts [-143 (\016) 143] TJ 0 Ts (\021) Tj 1.456 Ts [-298 (\022) 298] TJ 0 Ts (\023) Tj -2.3504 Ts [-70 (\016) 70] TJ 0 Ts (\012) Tj ET
EMC
.192157 .329412 .541176 rg
${span('كَيْفَ حَالُكَ؟')}
BT 1 0 0 1 127.528 54.95 Tm /F3+0 20.8 Tf 24.96 TL (\216) Tj 0.5824 Ts [-264 (\005) 264] TJ 0 Ts (\232) Tj 5.9488 Ts [-12 (\001) 12] TJ 0 Ts (\011\004) Tj 3.0368 Ts [-209 (\005) 209] TJ 0 Ts (\233 ) Tj 4.6592 Ts [-540 (\005) 540] TJ 0 Ts (\234) Tj 0.1248 Ts [-128 (\022) 128] TJ 0 Ts (\015) Tj 3.3696 Ts [-19 (\005) 19] TJ 0 Ts (\030) Tj ET
EMC
.078431 .160784 .27451 rg
${span('أَنَا بِخَيْرٍ.')}
BT 1 0 0 1 31.8 54.95 Tm /F3+0 20.8 Tf 24.96 TL (.) Tj -5.6784 Ts [-23 (\034) 23] TJ 0 Ts (\033) Tj 0.1248 Ts [-128 (\022) 128] TJ 0 Ts (\015) Tj 3.9728 Ts [-205 (\005) 205] TJ 0 Ts (\236) Tj -5.3456 Ts [-61 (\016) 61] TJ 0 Ts (\036 \004) Tj 4.5552 Ts [-50 (\005) 50] TJ 0 Ts (\211) Tj 9.6096 Ts [-41 (\005) 41] TJ 0 Ts (\204) Tj ET
EMC
.92549 .956863 .984314 rg
n 7 0 m 520 0 l 523.8696 0 527 3.1304 527 7 c 527 30 l 527 33.8696 523.8696 37 520 37 c 7 37 l 3.1304 37 0 33.8696 0 30 c 0 7 l 0 3.1304 3.1304 0 7 0 c h f*
.741176 .8 .866667 RG .8 w n 246 7.5 m 246 29.5 l S
q n 503 2.5 m 503 2.5 l 511.8448 2.5 519 9.6552 519 18.5 c 519 18.5 l 519 27.3448 511.8448 34.5 503 34.5 c 503 34.5 l 494.1552 34.5 487 27.3448 487 18.5 c 487 18.5 l 487 9.6552 494.1552 2.5 503 2.5 c h W* n 32 0 0 32 487 2.5 cm /FormXob.addc5856427c3e52e185001b896fef64 Do Q
.741176 .8 .866667 RG .6 w n 503 2.5 m 503 2.5 l 511.8448 2.5 519 9.6552 519 18.5 c 519 18.5 l 519 27.3448 511.8448 34.5 503 34.5 c 503 34.5 l 494.1552 34.5 487 27.3448 487 18.5 c 487 18.5 l 487 9.6552 494.1552 2.5 503 2.5 c h S
.192157 .329412 .541176 rg
${span('مَا اسْمُكِ؟')}
BT 1 0 0 1 374.0904 12.95 Tm /F3+0 20.8 Tf 24.96 TL (\216) Tj -2.3504 Ts [-274 (\016) 274] TJ 0 Ts (\232) Tj 1.7264 Ts [-154 (\001) 154] TJ 0 Ts (\021) Tj 1.456 Ts [-298 (\022) 298] TJ 0 Ts (\023\012 \004) Tj 1.5808 Ts [-178 (\005) 178] TJ 0 Ts (\027) Tj ET
EMC
.078431 .160784 .27451 rg
${span('اِسْمِي ...')}
BT 1 0 0 1 273.3528 12.95 Tm /F3+0 20.8 Tf 24.96 TL (... \020) Tj -2.3504 Ts [-143 (\016) 143] TJ 0 Ts (\021) Tj 1.456 Ts [-298 (\022) 298] TJ 0 Ts (\023) Tj -2.3504 Ts [-70 (\016) 70] TJ 0 Ts (\012) Tj ET
EMC
.192157 .329412 .541176 rg
${span('كَيْفَ حَالُكِ؟')}
BT 1 0 0 1 127.528 12.95 Tm /F3+0 20.8 Tf 24.96 TL (\216) Tj -2.3504 Ts [-274 (\016) 274] TJ 0 Ts (\232) Tj 5.9488 Ts [-12 (\001) 12] TJ 0 Ts (\011\004) Tj 3.0368 Ts [-209 (\005) 209] TJ 0 Ts (\233 ) Tj 4.6592 Ts [-540 (\005) 540] TJ 0 Ts (\234) Tj 0.1248 Ts [-128 (\022) 128] TJ 0 Ts (\015) Tj 3.3696 Ts [-19 (\005) 19] TJ 0 Ts (\030) Tj ET
EMC
.078431 .160784 .27451 rg
${span('أَنَا بِخَيْرٍ.')}
BT 1 0 0 1 31.8 12.95 Tm /F3+0 20.8 Tf 24.96 TL (.) Tj -5.6784 Ts [-23 (\034) 23] TJ 0 Ts (\033) Tj 0.1248 Ts [-128 (\022) 128] TJ 0 Ts (\015) Tj 3.9728 Ts [-205 (\005) 205] TJ 0 Ts (\236) Tj -5.3456 Ts [-61 (\016) 61] TJ 0 Ts (\036 \004) Tj 4.5552 Ts [-50 (\005) 50] TJ 0 Ts (\211) Tj 9.6096 Ts [-41 (\005) 41] TJ 0 Ts (\204) Tj ET
EMC
Q
`;

async function withAddressRows(bytes) {
  const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
  const page = pdf.getPage(3).node;
  const ref = page.get(key('Contents'));
  const stream = page.Contents();
  requireMatch(ref instanceof PDFRef && stream instanceof PDFRawStream, 'activity 8 page stream');
  const body = Buffer.from(decodePDFRawStream(stream).decode()).toString('latin1');
  const start = body.indexOf('.92549 .956863 .984314 rg\nn\n314 334.8898 m');
  const end = body.indexOf('.298039 .235294 .533333 rg\nn\n559.8 293.8898 m', start);
  requireMatch(start >= 0 && end > start &&
    sha(body.slice(start, end)) === 'a4378903e297902bd62461a409d948388ed763f888aee527abf28693e19be157',
    'original activity 8 cards');
  const updated = body.slice(0, start) + addressRows + body.slice(end);
  pdf.context.assign(ref, pdf.context.flateStream(Buffer.from(updated, 'latin1')));
  const result = Buffer.from(await pdf.save({ useObjectStreams: false, updateFieldAppearances: false }));
  requireMatch(sha(result) === '16a40a648501a8f960d9036cd1299b97967d36f1bd53bfbae64331617b992783',
    'reviewed page 4 edition');
  return result;
}
