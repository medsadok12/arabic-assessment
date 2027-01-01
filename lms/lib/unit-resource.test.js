import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createHash } from 'node:crypto';
import { resolveUnitResource, unitResponse } from './unit-resource';
import manifest from '../content/level-one.json';

const fakes = vi.hoisted(() => ({ access:vi.fn(),download:vi.fn(),readFile:vi.fn() }));
vi.mock('node:fs/promises', async importOriginal => ({...await importOriginal(),readFile:fakes.readFile}));
vi.mock('./unit-access', () => ({getUnitAccess:fakes.access}));
vi.mock('./supabase-admin', () => ({createAdminClient:() => ({
  storage:{from:bucket => {if(bucket !== 'academy-curriculum') throw Error('wrong bucket');return { download:fakes.download };}},
})}));
import { GET } from '../app/learn/units/[...path]/route';

const resolve = (file, audience = 'learner') => resolveUnitResource(manifest.assets,file.split('/'),audience);
const req = (file, options) => new Request('https://www.aarem.net/learn/units/' + file,options);
const load = (file,opts) => GET(req(file,opts),{params:{path:file.split('?')[0].split('/')}});
const hash = x => createHash('sha256').update(x).digest('hex');
// The renderer expects a document and decorates it according to the resolved role.
const page = role => '<!doctype html><html><head></head><body><main>'+role+'</main></body></html>';
async function expectPage(response, expected, staff) {
  expect(response.status).toBe(200);
  const text = await response.text();
  expect(text.match(/<main>(.*?)<\/main>/g)).toEqual(['<main>'+expected+'</main>']);
  expect(text.match(/<script data-unit-digits>/g)).toHaveLength(1);
  expect(text.includes('<script data-unit-feedback>')).toBe(staff);
}
beforeEach(() => {
  fakes.access.mockReset();
  fakes.download.mockReset();
  fakes.readFile.mockReset().mockRejectedValue(new Error('Development build'));
});

describe('Private curriculum delivery', () => {
  it('selects the private compiled page after the account check, including on repeat access', async()=>{
    const name = '1/greetings/index.html';
    const [staff,student] = manifest.assets[name];
    fakes.readFile.mockImplementation(async path => Buffer.from(page(path.endsWith(student+'.html') ? 'student' : 'staff')));
    for (const [audience,id,expected] of [['learner',student,'student'],['teacher',staff,'staff']]) {
      fakes.access.mockResolvedValue({status:200,audience});
      const response = await load(name+'?role=teacher');
      expect(response.headers.get('cache-control')).toContain('no-store');
      await expectPage(response, expected, audience==='teacher');
      expect(fakes.readFile).toHaveBeenLastCalledWith(expect.stringContaining(id+'.html'));
    }
    fakes.access.mockResolvedValue({status:403});
    expect((await load(name)).status).toBe(403);
    expect(fakes.readFile).toHaveBeenCalledTimes(2);
    expect(fakes.download).not.toHaveBeenCalled();
  });
  it('checks all release paths against their assigned audiences',()=>{
    const hashes = new Set(Object.values(manifest.batches).flatMap(b=>Object.keys(b.blobs)));
    let restricted = 0, learnerPdf = 0;
    for (const [file,[staff,student]] of Object.entries(manifest.assets)) {
      expect(hashes.has(staff)).toBe(true);
      expect(resolve(file,'teacher')?.id).toBe(staff);
      expect(resolve(file,'admin')?.id).toBe(staff);
      if (student) {
        expect(hashes.has(student)).toBe(true);
        expect(resolve(file)?.id).toBe(student);
        if (file.endsWith('.pdf')) learnerPdf++;
      } else {
        restricted++;
        expect(file).toMatch(/\.pdf$/);
        expect(resolve(file)).toBeNull();
      }
    }
    expect([learnerPdf, restricted]).toEqual([112,90]);
    for (let i=1;i<=9;i++) expect(resolve(String(i))).toEqual({redirect:'/learn/units/'+i+'/index.html'});
  });
  it('rejects unexpected paths, unrecognized roles and staff-only material',()=>{
    for(const p of ['1/../../other','1//index.html','2/lesson5/guide5.pdf','5/lesson15/key15.pdf',
      '1/archive34/book3.pdf','1/%2e%2e','1/docs/teacher4.pdf','0/index.html','1/__proto__']) expect(resolve(p)).toBeNull();
    for(const role of [null,'parent','supervisor','']) expect(resolve('1/index.html',role)).toBeNull();
  });
  it('responds with exact ranges, HEAD metadata and non-cacheable streamed PDFs',async()=>{
    const r=resolve('1/docs/book3.pdf'), b=Buffer.alloc(5300000,42);
    for(const [range,first,last] of [['bytes=1-3',1,3],['bytes=5299999-',5299999,5299999],['bytes=-2',5299998,5299999]]) {
      const res=unitResponse(req(r.name,{headers:{range}}),r,b);
      expect(res.status).toBe(206);
      expect(res.headers.get('content-range')).toBe('bytes '+first+'-'+last+'/'+b.length);
      expect((await res.arrayBuffer()).byteLength).toBe(last-first+1);
    }
    expect(unitResponse(req(r.name,{headers:{range:'bytes=5300000-'}}),r,b).status).toBe(416);
    const head=unitResponse(req(r.name,{method:'HEAD'}),r,b);
    expect(head.body).toBe(null);
    expect(head.headers.get('content-length')).toBe('5300000');
    const full=unitResponse(req(r.name),r,b);
    expect(full.headers.get('content-type')).toBe('application/pdf');
    expect(full.headers.get('cache-control')).toContain('no-store');
    expect(hash(Buffer.from(await full.arrayBuffer()))).toBe(hash(b));
  });
  it('requires authentication on assets and returns the requested page to interactive login',async()=>{
    fakes.access.mockResolvedValue({status:401,audience:null});
    expect((await load('1/greetings/audio/meeting/dialogue.mp3')).status).toBe(401);
    const res=await load('1/lesson.html?lesson=4',{headers:{'sec-fetch-mode':'navigate'}});
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get('location'),'https://www.aarem.net').searchParams.get('next')).toBe('/learn/units/1/lesson.html?lesson=4');
    for (const status of [403,503]) {
      fakes.access.mockResolvedValue({status,audience:null});
      expect((await load('1/index.html')).status).toBe(status);
    }
    expect(fakes.download).not.toHaveBeenCalled();
  });
  it('denies staff documents before storage and fails closed on corrupted objects',async()=>{
    fakes.access.mockResolvedValue({status:200,audience:'learner'});
    expect((await load('1/docs/teacher3.pdf')).status).toBe(404);
    expect(fakes.download).not.toHaveBeenCalled();
    fakes.download.mockResolvedValue({data:new Blob(['wrong'])});
    expect((await load('1/greetings/index.html')).status).toBe(503);
    expect(fakes.download).toHaveBeenCalledWith('level-1/files/'+manifest.assets['1/greetings/index.html'][1]);
  });
  it('does not reuse a previous visitor’s permission or their staff version',async()=>{
    // The route snapshots its asset table on import. Supply test digests before loading it.
    const name='1/greetings/index.html';
    const staff = page('instructor'), student = page('exercise');
    const files = new Map([[hash(staff),staff],[hash(student),student]]);
    vi.resetModules();
    vi.doMock('../content/level-one.json', () => ({ default: {
      ...manifest, assets:{ ...manifest.assets, [name]:[hash(staff), hash(student)] },
    }}));
    try {
      const { GET: serve } = await import('../app/learn/units/[...path]/route');
      const request = () => serve(req(name),{params:{path:name.split('/')}});
      fakes.download.mockImplementation(async key => {
        const body = files.get(key.split('/').pop());
        return body ? {data:new Blob([body])} : {error:'missing test asset'};
      });
      fakes.access.mockResolvedValue({status:200,audience:'teacher'});
      await expectPage(await request(), 'instructor', true);
      fakes.access.mockResolvedValue({status:200,audience:'learner'});
      await expectPage(await request(), 'exercise', false);
      fakes.access.mockResolvedValue({status:401,audience:null});
      expect((await request()).status).toBe(401);
    } finally {
      vi.doUnmock('../content/level-one.json');
      vi.resetModules();
    }
  });
});
