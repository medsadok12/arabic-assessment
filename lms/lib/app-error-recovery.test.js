import {describe,expect,it,vi} from 'vitest';
import {isAssetLoadingError,recoverAssetError,retryAppPage} from './app-error-recovery';

const chunk=()=>Object.assign(new Error('Loading chunk 123 failed.'),{name:'ChunkLoadError'});
function environment(){
 const data=new Map([['aa_active_child','self']]);
 return {location:{pathname:'/library/games/sentence-builder',reload:vi.fn()},storage:{getItem:key=>data.get(key)||null,setItem:(key,value)=>data.set(key,value)},data,now:100000};
}
describe('استعادة الدخول بعد تحديث ملفات التطبيق',()=>{
 it.each([chunk(),new Error('Loading CSS chunk 1 failed.'),new Error('Failed to fetch dynamically imported module: /_next/static/game.js')])('يتعرف على أخطاء تحميل الملفات فقط',error=>{expect(isAssetLoadingError(error)).toBe(true)});
 it('يحمّل الصفحة مرة واحدة ويمنع الدوران المستمر عند بقاء الخطأ',()=>{
  const env=environment();expect(recoverAssetError(chunk(),env)).toBe(true);expect(recoverAssetError(chunk(),env)).toBe(false);expect(env.location.reload).toHaveBeenCalledOnce();expect(env.data.get('aa_active_child')).toBe('self');
  expect(recoverAssetError(chunk(),{...env,now:env.now+60001})).toBe(true);
 });
 it('لا يخفي أخطاء البرمجة الأخرى خلف محاولات تحديث تلقائي',()=>{const env=environment();expect(recoverAssetError(new Error('Cannot read properties of undefined'),env)).toBe(false);expect(env.location.reload).not.toHaveBeenCalled()});
 it('يبقى زر المحاولة متاحًا عند تعذر التخزين أو تلف علامة المحاولة',()=>{
  const env=environment();env.storage.getItem=()=>{throw new Error('Storage denied')};expect(recoverAssetError(chunk(),env)).toBe(false);
  retryAppPage(vi.fn(),env.location);expect(env.location.reload).toHaveBeenCalledOnce();
  env.storage.getItem=()=>'{invalid';expect(recoverAssetError(chunk(),env)).toBe(true);
 });
 it('يحمّل صفحة جديدة عند الضغط على المحاولة، ويستعمل reset فقط إن تعذرت الملاحة',()=>{
  const reset=vi.fn(),env=environment();retryAppPage(reset,env.location);expect(env.location.reload).toHaveBeenCalledOnce();expect(reset).not.toHaveBeenCalled();
  retryAppPage(reset,{reload(){throw new Error('Unavailable')}});expect(reset).toHaveBeenCalledOnce();
 });
});
