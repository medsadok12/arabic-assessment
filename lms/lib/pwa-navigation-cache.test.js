import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {describe,expect,it,vi} from 'vitest';

const source=readFileSync(new URL('../public/sw.js',import.meta.url),'utf8');
function worker(cached,fresh=new Response('new deployment')){
 const handlers={},put=vi.fn(),remove=vi.fn(async()=>true);
 const cache={addAll:vi.fn(async()=>{}),put};
 const caches={match:vi.fn(async()=>cached),open:vi.fn(async()=>cache),keys:vi.fn(async()=>['aarem-v19','aarem-v20','aarem-v21','aarem-v22','aarem-v23','learning-downloads']),delete:remove};
 const fetch=vi.fn(async()=>fresh),self={addEventListener:(type,fn)=>{handlers[type]=fn},skipWaiting:vi.fn(),clients:{claim:vi.fn()}};
 runInNewContext(source,{self,caches,fetch,URL,Response});
 function request(path,{headers={},mode='cors',destination='',method='GET'}={}){
  let result;handlers.fetch({request:{url:new URL(path,'https://www.aarem.net').href,headers:new Headers(headers),mode,destination,method},respondWith:promise=>{result=promise}});
  return result;
 }
 return {handlers,request,fetch,caches,fresh,put,remove};
}

describe('الانتقال بين صفحات التطبيق بعد نشر إصدار جديد',()=>{
 it.each([
  ['/library/games/sentence-builder',{headers:{RSC:'1'}}],
  ['/library/games/sentence-builder?_rsc=old-build',{}],
  ['/library',{headers:{'Next-Router-Prefetch':'1'}}],
  ['/library',{headers:{'Next-Router-State-Tree':'old-tree'}}],
  ['/library',{headers:{Accept:'text/x-component'}}],
 ])('يجلب انتقال Next.js من الشبكة رغم وجود نسخة قديمة في الكاش: %s',async(path,options)=>{
  const w=worker(new Response('old flight response',{headers:{'Content-Type':'text/x-component'}}));
  expect(await w.request(path,options)).toBe(w.fresh);expect(w.fetch).toHaveBeenCalledOnce();expect(w.caches.match).not.toHaveBeenCalled();expect(w.put).not.toHaveBeenCalled();
 });
 it('يبقي ملفات جافاسكريبت ذات البصمة متاحة من الكاش',async()=>{
  const cached=new Response('immutable bundle'),w=worker(cached);
  expect(await w.request('/_next/static/chunks/game-abc123.js',{destination:'script'})).toBe(cached);expect(w.fetch).not.toHaveBeenCalled();
 });
 it.each(['text/x-component','text/html; charset=utf-8'])('لا يحفظ استجابة صفحة ديناميكية ضمن الملفات الثابتة: %s',async type=>{
  const w=worker(undefined,new Response('dynamic response',{headers:{'Content-Type':type}}));
  expect(await w.request('/library')).toBe(w.fresh);expect(w.caches.open).not.toHaveBeenCalled();
 });
 it('لا يتدخل في واجهات البيانات والتسجيلات وطلبات Range',()=>{
  const w=worker(new Response('unused'));
  for(const [path,options] of [['/api/games/sentence-builder/session',{}],['/voice.mp3',{destination:'audio'}],['/voice.mp3',{headers:{Range:'bytes=0-999'}}]])expect(w.request(path,options)).toBeUndefined();
  expect(w.caches.match).not.toHaveBeenCalled();expect(w.fetch).not.toHaveBeenCalled();
 });
 it('لا يقرأ من الكاش ولا يحفظ فيه مواد المنهج المحمية حتى بعد تغيير الحساب',()=>{
  const w=worker(new Response('other account'));
  for (const path of ['/learn/units','/learn/units/1/greetings/index.html','/learn/units/5/lesson14/key14.pdf','/learn/units/2/lesson5/assets/cover.webp']) {
    expect(w.request(path)).toBeUndefined();
  }
  expect(w.caches.match).not.toHaveBeenCalled();
  expect(w.put).not.toHaveBeenCalled();
 });
 it('يحذف كاش التطبيق القديم فقط عند تفعيل النسخة الجديدة',async()=>{
  const w=worker();let done;w.handlers.activate({waitUntil:promise=>{done=promise}});await done;
  expect(w.remove.mock.calls.map(([key])=>key)).toEqual(['aarem-v19','aarem-v20','aarem-v21','aarem-v22']);expect(w.remove).not.toHaveBeenCalledWith('learning-downloads');
 });
});
