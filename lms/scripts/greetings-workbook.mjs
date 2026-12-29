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
  console.log('Page 1 QR verified, pages 2-10 unchanged. Previous QR digest:', hash);
  return appendM172(output, 'workbook');
}
