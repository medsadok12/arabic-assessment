import { describe, expect, it, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({ getUser:vi.fn(), client:vi.fn() }));
vi.mock('./supabase-server', () => ({ createClient: () => ({ auth: { getUser: mocks.getUser } }) }));
vi.mock('./supabase-admin', () => ({ createAdminClient: mocks.client }));
import { studyFile, studyItems, studyOwner, privateFileResponse, safeBookmark } from './owner-study';
import { GET, POST, DELETE } from '../app/api/bogga/lessons/route';
import { GET as file, HEAD } from '../app/api/bogga/lessons/[slug]/[...asset]/route';

const base = 'https://www.aarem.net/api/bogga/lessons';
const params = { params:{slug:'little-guide',asset:['audio','ar1.mp3']} };
const user = (role,id='owner',metadata={})=>({
  id, app_metadata:{role,...metadata},user_metadata:{role:'super_admin'}
});
const as = u => mocks.getUser.mockResolvedValue({data:{user:u}});
function req(method,body,origin='https://www.aarem.net') {
  return new Request(base,{method,headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)});
}
let db;
beforeEach(()=>{
  vi.clearAllMocks();
  db={};
  for(const name of ['from','select','insert','delete','eq','limit','maybeSingle','single','order']) db[name]=vi.fn(()=>db);
  db.data=[{kind:'lesson',slug:'little-guide'}];db.error=null;
  mocks.client.mockReturnValue(db);
  as(user('super_admin'));
});

describe('personal lesson collection',()=>{
  it.each([null,user('student'),user('teacher'),user('admin'),user('supervisor'),user(null),user('super_admin','owner',{status:'suspended'}),user('super_admin','owner',{temp_password:true})])('blocks ineligible accounts before using service access %j',async u=>{
    as(u);
    expect(await studyItems()).toBeNull();
    expect((await GET()).status).toBe(404);
    expect((await file(new Request(base),params)).status).toBe(404);
    expect((await HEAD(new Request(base,{method:'HEAD'}),params)).status).toBe(404);
    expect((await POST(req('POST',{title:'a',url:'https://example.com/'}))).status).toBe(404);
    expect(mocks.client).not.toHaveBeenCalled();
  });
  it('checks exact owner and ready status for the collection as well as files',async()=>{
    as(user('super_admin','someone-else'));
    db.data=[];
    expect(await studyOwner()).toBeNull(); expect(await studyItems()).toBeNull();
    expect((await file(new Request(base),params)).status).toBe(404);
    expect(db.eq).toHaveBeenCalledWith('owner_id','someone-else');
    expect(db.eq).toHaveBeenCalledWith('owner_study_items.ready',true);
    expect(db.eq).toHaveBeenCalledWith('file_path','audio/ar1.mp3');
    expect(db.eq).toHaveBeenCalledWith('slug','little-guide');
    expect(db.eq).toHaveBeenCalledWith('owner_study_items.kind','lesson');
  });
  it('lists personal work for its owner and serves protected bytes',async()=>{
    expect(await studyItems()).toHaveLength(1);
    expect((await GET()).status).toBe(200);
    db.data={content_b64:Buffer.from('abcde').toString('base64')};
    const r=await file(new Request(base,{headers:{range:'bytes=1-3'}}),params);
    expect(r.status).toBe(206);
    expect(await r.text()).toBe('bcd');
    expect(r.headers.get('content-range')).toBe('bytes 1-3/5');
    expect(r.headers.get('cache-control')).toContain('no-store');
    const h=await HEAD(new Request(base,{method:'HEAD'}),params);
    expect(h.headers.get('content-length')).toBe('5');
    expect((await h.text())).toBe('');
    expect(privateFileResponse('audio/mpeg',Buffer.from('a'),'bytes=2-5').status).toBe(416);
  });
  it('rejects unsafe asset names',()=>{
    for(const asset of [['..','lesson.css'],['media','x.js'],['audio/ar1.mp3'],['assets','.env'],['file.html'],['assets','a%2F.js']]){
      expect(studyFile({slug:'little-guide',asset})).toBeNull();
    }
    expect(studyFile({slug:'little-guide',asset:['index.html']}).type).toContain('text/html');
  });
  it('never trusts supplied owners and rejects cross-origin writes',async()=>{
    const body={owner_id:'other',kind:'lesson',title:'مثال',url:'https://example.org'};
    expect((await POST(req('POST',body,'https://other.example.org'))).status).toBe(403);
    expect((await POST(req('POST',body))).status).toBe(201);
    expect(db.insert).toHaveBeenCalledWith(expect.objectContaining({owner_id:'owner',kind:'link'}));
    expect((await DELETE(req('DELETE',{slug:'little-guide'}))).status).toBe(400);
    expect(db.delete).not.toHaveBeenCalled();
    const slug='link-24aaaaaa-0000-4000-8000-abcdef123456';
    expect((await DELETE(req('DELETE',{slug}))).status).toBe(200);
    expect(db.eq).toHaveBeenCalledWith('kind','link');
    expect(db.eq).toHaveBeenCalledWith('owner_id','owner');
  });
  it('accepts only HTTPS bookmarks without credentials',()=>{
    for(const url of ['javascript:alert(1)','data:text/html,bad','http://example.org','https://a:b@example.org'])expect(safeBookmark({url,title:'درس'})).toBeNull();
  });
});
