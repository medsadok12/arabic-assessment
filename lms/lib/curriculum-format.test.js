import { describe,it,expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseDocument, plainText, wrapText } from './curriculum-format';
import documents from '../content/arem-curriculum.json';
describe('curriculum reader',()=>{
  it('uses the exact source document snapshots',()=>{
    expect(documents.map(d => d.id)).toEqual(['README', 'FOUNDATION', 'FRAMEWORK', 'AUDIT', 'VOCABULARY', 'READING', 'DECISIONS', 'STATUS']);
    for(const d of documents)expect(d.markdown).toBe(readFileSync(new URL('../../docs/arem-curriculum/'+d.id+'.md',import.meta.url),'utf8').trim());
  });
  it('classifies headings and bullet points without discarding text',()=>{
    expect(parseDocument('# عنوان\n\n- فقرة\nنص')).toEqual([{kind:'heading',text:'عنوان'},{kind:'bullet',text:'فقرة'},{kind:'paragraph',text:'نص'}]);
  });
  it('retains external references and strips local markup',()=>{
    expect(plainText('[الإطار](FRAMEWORK.md) [مرجع](https://example.com)')).toBe('الإطار مرجع (https://example.com)');
  });
  it('wraps long words and ordinary lines without dropping characters',()=>{
    const input='كلمات عربية abcdefghijkl';
    const lines=wrapText(input,x=>x.length,6);
    expect(lines.every(x=>x.length<=6)).toBe(true);
    expect(lines.join('').replace(/ /g,'')).toBe(input.replace(/ /g,''));
  });
});
