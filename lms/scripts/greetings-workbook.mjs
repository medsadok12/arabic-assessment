import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { Buffer } from 'node:buffer';
const { PDFDocument, PDFName, PDFString, PDFHexString, PDFDict, PDFRawStream, PDFRef, decodePDFRawStream } = createRequire(import.meta.url)('pdf-lib');

const target = 'https://arem-unit-one.glossyhill18.chatgpt.site/greetings/audio/anas-l01/dialogue.mp3';
const oldHash = '219812f8020649079f6244680c65a16c567335be7f3befc793625cfaa1faaa83';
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

// Only the first page of the approved ten-page workbook can be changed.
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
  requireMatch(hash === oldHash || hash === newHash, 'unknown QR drawing');
  if (hash === newHash && uri.decodeText() === target) return Buffer.from(bytes);
  if (hash === oldHash) {
    const start = matches[0].index + matches[0][0].length - block.length;
    const fixed = body.slice(0,start) + drawing() + body.slice(start+block.length);
    pdf.context.assign(ref,pdf.context.flateStream(Buffer.from(fixed,'latin1')));
  }
  // Use a private copy even if the former action was shared.
  const replacement = action.clone(pdf.context);
  replacement.set(key('URI'), PDFString.of(target));
  link.set(key('A'), replacement);
  return Buffer.from(await pdf.save({ useObjectStreams: false, updateFieldAppearances: false }));
}
