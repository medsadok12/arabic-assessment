// Exercise the actual role-specific private HTML in a DOM without network,
// microphone or external media. No cookies or child accounts are involved.
import { JSDOM, VirtualConsole } from 'jsdom';
import { Script } from 'node:vm';
import { alifDelivery } from '../lib/alif-delivery.mjs';
import { recordings } from '../lib/alif-assets.mjs';

const check = (v,msg) => {if (!v) throw Error('Alif interaction check failed: '+msg);};
const tick = () => new Promise(resolve => setImmediate(resolve));
async function exercise({assets,read}, audience, practice) {
  const teacher = audience === 'teacher';
  const name = practice ? '1/try.html' : '1/lesson.html';
  const id = assets[name][teacher ? 0 : 1];
  const bytes = await alifDelivery({name,id}, read, audience);
  const path = '/learn/units/'+name;
  const url = 'https://lesson.invalid'+path+'?lesson=4'+(practice ? '&step=8' : '#p1-t3');
  const errors = [], calls = [], active = new Set();
  const console = new VirtualConsole();
  console.on('jsdomError', e => {if (e.type !== 'css parsing' && !e.message.includes('parse CSS')) errors.push(e.type);});
  const dom = new JSDOM(bytes.toString('utf8'),{url, virtualConsole:console, runScripts:'outside-only',pretendToBeVisual:true});
  const w = dom.window, d = w.document, noop=()=>{};
  const find = selector => d.querySelector(selector);
  const ctx = dom.getInternalVMContext(), run = code => new Script(code,{filename:'alif-bundle.js'}).runInContext(ctx);
  try {
    let requests=0, recording=false, allow=false, objectCount=0;
    const objects=new Set();
    Object.defineProperty(w.navigator,'mediaDevices',{value:{
      async getUserMedia() {
        requests++;
        if (!allow) throw new Error('simulated denial');
        recording=true;
        return {getTracks:()=>[{stop:()=>{recording=false;}}]};
      }
    }});
    w.MediaRecorder = class {
      start(){this.state='recording';}
      stop(){
        this.state='inactive';
        this.ondataavailable?.({data:new w.Blob(['mock'],{type:'audio/webm'})});
        this.onstop?.();
      }
    };
    w.URL.createObjectURL=()=>{const s='blob:https://lesson.invalid/test-'+(++objectCount);objects.add(s);return s;};
    w.URL.revokeObjectURL=s=>objects.delete(s);
    w.matchMedia = () => ({matches:false,addEventListener:noop,removeEventListener:noop});
    w.scrollTo = noop;
    w.ResizeObserver = class { observe(){} disconnect(){} };
    w.Path2D = class {};
    w.HTMLElement.prototype.scrollIntoView = noop;
    w.HTMLDialogElement.prototype.showModal = function(){this.open=true;};
    w.HTMLDialogElement.prototype.close = function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
    w.HTMLCanvasElement.prototype.getContext = () => new Proxy({},{get:(o,k)=>o[k]||noop});
    w.HTMLMediaElement.prototype.play = function(){calls.push(new URL(this.src).pathname);active.add(this);return Promise.resolve();};
    w.HTMLMediaElement.prototype.pause = function(){active.delete(this);};
    w.HTMLMediaElement.prototype.load = noop;
    Object.defineProperty(d,'fonts',{value:{ready:Promise.resolve(),check:()=>true,addEventListener:noop,removeEventListener:noop}});
    let current = null;
    Object.defineProperty(d,'currentScript',{get:()=>current,configurable:true});
    for (const tag of [...d.scripts].sort((a,b)=>Number(a.defer)-Number(b.defer))) {
      if (tag.type && !tag.type.includes('javascript')) continue;
      check(!tag.src, 'unexpected external script');
      current=tag; run(tag.textContent); current=null;
    }
    await tick();
    check(!find('[autoplay]') && !calls.length && !errors.length, 'silent start '+name);
    check(run('teacher')===teacher,'authenticated role '+name);
    async function toggle(key) {
      const button=find('button[data-voice="'+key+'"]'), n=calls.length;
      check(button && !button.disabled, 'speaker '+key);
      button.click();await tick();
      const file=key+'.mp3';
      check(recordings[file] && calls.length===n+1 && active.size===1 &&
        calls[n]==='/learn/units/1/alif/audio/'+file, 'file '+key);
      button.click();await tick();
      check(!active.size && calls.length===n+1, 'stop '+key);
    }
    if (practice) {
      check(find('[data-voice="t91"]') && !find('[data-voice="t100"]') && !find('#activity img'), 'read first');
      find('[data-action="read"]').click();
      check(find('#activity img') && !calls.length, 'reveal pictures');
      await toggle('t100');
    } else {
      check(!!find('[data-do="guide"]') === teacher, 'guide');
      for (let n=1;n<=4;n++) {
        const button=find('.dialogueTurns4 [data-voice="d'+n+'"]');
        const prefix=n+' · ';
        check(button?.querySelector('span')?.textContent.startsWith(prefix)
          && button.title.includes(prefix) && button.getAttribute('aria-label')?.includes(prefix), 'turn label '+n);
      }
      for (const key of ['t2','dialogue','d1','d2','d3','d4']) await toggle(key);
      const sequence = JSON.parse(run('JSON.stringify(steps.map(s=>[s.idx,s.rounds]))'));
      let count=0;
      for(const [i,rounds] of sequence) {
        for(let r=0;r<rounds;r++) {
          run('go('+i+','+r+',true)'); count++;
          check(find('#prompt button[data-voice]'), 'missing prompt at '+i+' / '+r);
        }
      }
      check(sequence.length===39 && count===93 && calls.length===6, 'lesson navigation');
      const orders = [[3,1,2],[6,4,3],[2,5,6]];
      for (const [round, order] of orders.entries()) {
        const before=calls.length;
        run('go(groups[2][3].idx,'+round+',true)');
        const parts=[...d.querySelectorAll('.parts4 button[data-part]')];
        const available=()=>d.querySelectorAll('.bank button:enabled').length;
        check(parts.length===3 && !available() && !active.size && calls.length===before, 'order start '+round);
        check(find('#prompt button[data-voice]')?.dataset.voice==='t26','separate order prompt');
        check(!!find('[data-delivered]')===teacher, 'teacher reading option');
        for (const [i,num] of order.entries()) {
          const file='clear/p'+num+'.wav', n=calls.length;
          parts[i].click();
          const [audio]=active;
          check(active.size===1 && !audio.loop && recordings[file] &&
            calls[n]==='/learn/units/1/alif/audio/'+file, 'order clip '+round+'/'+i);
          audio.onended(); await tick();
          check(!active.size && calls.length===n+1 && available()===(i===2?3:0), 'one play per click '+round+'/'+i);
        }
      }
      run('go(groups[0][0].idx,0,true)');
      const field=find('[data-m176="answer"]');
      check(field && find('[data-m176="record"]'), 'answer controls');
      field.value='تجربة';field.dispatchEvent(new w.Event('input',{bubbles:true}));
      check(field.value==='تجربة' && requests===0,'typing without microphone');
      const record=find('[data-m176="record"]'), play=find('[data-m176="play"]'), erase=find('[data-m176="erase"]');
      record.click();await tick();
      check(requests===1 && !recording && !field.disabled && field.value==='تجربة','permission denied');
      allow=true;
      for(let n=0;n<2;n++) {
        record.click();await tick();check(recording && !active.size,'record');
        record.click();await tick();check(!recording && !play.hidden && objects.size===1,'stop recording');
        play.click();await tick();check(active.size===1 && objects.has([...active][0].src),'local playback');
      }
      erase.click();await tick();
      check(!objects.size && !active.size && play.hidden && field.value==='تجربة','erase only voice');
    }
    await tick();
    check(!errors.length && !active.size, 'page errors '+name+' '+errors.join(','));
  } finally {
    w.dispatchEvent(new w.Event('pagehide'));w.close();
  }
}
export async function checkAlifInteraction(ctx) {
  for (const audience of ['learner','teacher']) {
    for (const practice of [false,true]) await exercise(ctx,audience,practice);
    console.log('Alif DOM verified',audience,'39 exercises, 93 prompts, 3 syllable orders, silent navigation, 4 turns, dialogue, typing, simulated microphone and practice t100');
  }
}
