// Before deployment, apply only to the pinned RGB thumbnail in the private
// lesson. These pixel runs come from the 59 dpi first page of writing.pdf.
// They cover only the part label and the missing marks on the tracing paths.
import { createHash } from 'node:crypto';
import { crc32, deflateSync, inflateSync } from 'node:zlib';
export const thumbnailSource = 'd505a2738b693708c96f4422ff7cf8737d6fdadc364a7fde9fd1a86cb0b222cf';
const marks = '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';

function paeth(a,b,c) {
  const x = Math.abs(b-c), y = Math.abs(a-c), z = Math.abs(a+b-2*c);
  return x <= y && x <= z ? a : y <= z ? b : c;
}

export function correctMimThumbnail(bytes) {
  const png = Buffer.from(bytes);
  if (createHash('sha256').update(png).digest('hex') !== thumbnailSource)
    throw Error('Unexpected mim worksheet thumbnail');
  const streams = [];
  for (let pos=54;pos < png.length-12;) {
    const length=png.readUInt32BE(pos);
    if(png.toString('ascii',pos+4,pos+8)!=='IDAT') throw Error('Invalid thumbnail');
    streams.push(png.subarray(pos+8,pos+8+length));
    pos += 12+length;
  }
  const w=488,h=690,stride=1+3*w;
  const rows=inflateSync(Buffer.concat(streams),{maxOutputLength:h*stride});
  if(rows.length!==h*stride) throw Error('Short thumbnail');
  for(let y=0;y<h;y++) {
    const row=y*stride, filter=rows[row];
    rows[row]=0;
    for(let pos=row+1;pos<row+stride;pos++) {
      const a=pos>=row+4?rows[pos-3]:0;
      const b=y?rows[pos-stride]:0;
      const c=y&&pos>=row+4?rows[pos-stride-3]:0;
      rows[pos]+=filter===1?a:filter===2?b:filter===3?(a+b)>>1:filter===4?paeth(a,b,c):0;
    }
  }
  const runs=inflateSync(Buffer.from(marks,'base64'),{maxOutputLength:10000});
  for(let pos=0;pos<runs.length;) {
    const pixel=runs.readUIntBE(pos,3),size=runs[pos+3]*3;
    runs.copy(rows,3*pixel+Math.floor(pixel/w)+1,pos+4,pos+4+size);
    pos+=4+size;
  }
  const data=deflateSync(rows,{level:9}), chunk=Buffer.alloc(data.length+12);
  chunk.writeUInt32BE(data.length);chunk.write('IDAT',4);
  data.copy(chunk,8);chunk.writeUInt32BE(crc32(chunk.subarray(4,-4)),chunk.length-4);
  return Buffer.concat([png.subarray(0,54),chunk,png.subarray(-12)]);
}
