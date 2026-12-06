import {afterEach,describe,it,expect} from 'vitest';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {expandBirdMediaSource,loadBirdStorySource} from './story-bird-source.js';

const directories=[];
const directory=async()=>{const path=await mkdtemp(join(tmpdir(),'arem-bird-source-'));directories.push(path);return path;};
afterEach(async()=>{await Promise.all(directories.splice(0).map(path=>rm(path,{recursive:true,force:true})));});
const key='a'.repeat(64),media='data:audio/mpeg;base64,YXBwcm92ZWQ=';
describe('مصدر القصة المقسّم مع فحص سلامة الوسائط',()=>{
  it('يوسع مراجع الوسائط فقط دون تغيير النصوص أو المفاتيح أو ترتيب الصفحات',()=>{
    const packed={format:'bird-source-media-v1',media:{[key]:media},story:{title:'نُورٌ وَالْعُصْفُورُ',pages:[{audio:`bird-media:${key}`,text:`كلمة bird-media:${key}`,extra:{['bird-media:'+key]:false}}]}};
    const result=expandBirdMediaSource(packed);
    expect(result.pages[0].audio).toBe(media);expect(result.pages[0].text).toBe(packed.story.pages[0].text);
    expect(Object.keys(result.pages[0].extra)).toEqual([`bird-media:${key}`]);
    expect(packed.story.pages[0].audio).toBe(`bird-media:${key}`);
    expect(()=>expandBirdMediaSource({...packed,media:{}})).toThrow(/Missing packed/);
  });
  it('يقرأ JSON وgzip والفهرس المقسّم إلى المصدر نفسه',async()=>{
    const dir=await directory(),story={id:'noor-and-the-bird-level-1',pages:[{audio:media}]};
    const packed=Buffer.from(JSON.stringify({format:'bird-source-media-v1',story:{...story,pages:[{audio:`bird-media:${key}`}]},media:{[key]:media}})),gzip=gzipSync(packed),parts=['source.part-001.bin','source.part-002.bin'];
    await writeFile(join(dir,'source.json'),JSON.stringify(story));await writeFile(join(dir,'source.json.gz'),gzipSync(JSON.stringify(story)));
    const middle=Math.ceil(gzip.length/2);await writeFile(join(dir,parts[0]),gzip.subarray(0,middle));await writeFile(join(dir,parts[1]),gzip.subarray(middle));
    await writeFile(join(dir,'source.parts.json'),JSON.stringify({format:'bird-source-parts-v1',sha256:createHash('sha256').update(gzip).digest('hex'),parts}));
    for(const file of ['source.json','source.json.gz','source.parts.json'])expect(await loadBirdStorySource(join(dir,file))).toEqual(story);
  });
  it('يرفض الأجزاء المتغيرة أو المسارات الخارجة عن مجلد المصدر',async()=>{
    const dir=await directory(),index=join(dir,'source.parts.json');
    await writeFile(join(dir,'source.part-001.bin'),gzipSync('{}'));
    await writeFile(index,JSON.stringify({format:'bird-source-parts-v1',sha256:'0'.repeat(64),parts:['source.part-001.bin']}));
    await expect(loadBirdStorySource(index)).rejects.toThrow(/checksum/);
    await writeFile(index,JSON.stringify({format:'bird-source-parts-v1',sha256:'0'.repeat(64),parts:['../source.part-001.bin']}));
    await expect(loadBirdStorySource(index)).rejects.toThrow(/part path/);
  });
});
