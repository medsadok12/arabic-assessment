// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { lessonPicturesRuntime } from '../scripts/greetings-pictures.mjs';

const morning = 'art/morning-greeting.webp';
const story = 'art/story.webp';
const previews = {[morning]:'data:image/webp;base64,YQ==',[story]:'data:image/webp;base64,Yg=='};
const ready = () => new Promise(resolve=>setTimeout(resolve,0));
function setup() {
  const requests = new Map();
  vi.stubGlobal('fetch',vi.fn(path => new Promise(resolve=>requests.set(path,resolve))));
  vi.stubGlobal('Image',class { async decode() {} });
  vi.stubGlobal('URL',{createObjectURL:blob=>'blob:'+blob.id,revokeObjectURL:vi.fn()});
  document.body.innerHTML = '<main id="desk"><section class="lesson"><div></div></section></main>';
  const root = document.querySelector('.lesson div').attachShadow({mode:'open'});
  root.innerHTML = '<img>';
  const picture = root.querySelector('img');
  const release = path => requests.get(path)({ok:true,blob:async()=>({type:'image/webp',id:path})});
  return {runtime:lessonPicturesRuntime(previews),requests,release,picture};
}
afterEach(()=>{
  window.dispatchEvent(new Event('pagehide'));
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute('style');
  document.body.replaceChildren();
});

describe('First lesson image transitions',()=>{
  it('shows local artwork during a slow fetch, upgrades the active picture and ignores stale results',async()=>{
    const {runtime,requests,release,picture}=setup();
    runtime.prepare(null);
    expect([...requests.keys()]).toEqual([morning]);
    runtime.prepare({mode:'prior'},{mode:'listenAll'});
    expect(requests.size).toBe(2);
    picture.src=runtime.src(morning);
    expect(picture.getAttribute('src')).toBe(previews[morning]);
    picture.src=runtime.src(story);
    expect(picture.getAttribute('src')).toBe(previews[story]);
    release(story);
    await ready();
    expect(picture.getAttribute('src')).toBe('blob:'+story);
    release(morning);
    await ready();
    expect(picture.getAttribute('src')).toBe('blob:'+story);
    expect(document.documentElement.style.getPropertyValue('--pic0')).toContain('blob:'+morning);
    expect(runtime.src(morning)).toBe('blob:'+morning);
    runtime.prepare({mode:'prior'});
    expect(fetch).toHaveBeenCalledTimes(2);
    window.dispatchEvent(new Event('pagehide'));
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2);
  });
  it('does not turn an authorization error into a broken image or an endlessly retried request',async()=>{
    const {runtime,requests}=setup();
    runtime.prepare(null);
    requests.get(morning)({ok:false,status:401});
    await ready();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(document.documentElement.style.getPropertyValue('--pic0')).toContain(previews[morning]);
    expect(URL.createObjectURL).not.toBeUndefined();
    expect(runtime.src(morning)).toBe(previews[morning]);
  });
});
