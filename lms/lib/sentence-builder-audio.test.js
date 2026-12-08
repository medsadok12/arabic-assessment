// @vitest-environment jsdom
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {sentenceAudio} from './sentence-builder-audio';

let recordings,sources,resume;
beforeEach(()=>{
 recordings=[];sources=[];resume=vi.fn();
 vi.stubGlobal('Audio',class{constructor(url){this.src=url;this.play=vi.fn(async()=>{});this.pause=vi.fn();recordings.push(this)}});
 window.AudioContext=class{
  constructor(){this.state='suspended';this.destination={}}
  async resume(){resume();this.state='running'}
  decodeAudioData(bytes,ok){ok({duration:1.5})}
  createBufferSource(){const source={connect:vi.fn(),disconnect:vi.fn(),start:vi.fn(),stop:vi.fn(()=>source.onended?.())};sources.push(source);return source}
  async close(){}
 };
 vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(12)})));
});
afterEach(()=>{vi.unstubAllGlobals();delete window.AudioContext});

describe('قناة التسجيل الإنجليزي والإجابة العربية',()=>{
 it('يوقف التسجيل الإنجليزي قبل بدء الإجابة ويبلغ نهاية العربية مرة واحدة',async()=>{
  const player=sentenceAudio(),englishEnd=vi.fn(),arabicEnd=vi.fn();
  await player.recording('/english.mp3',englishEnd);await player.unlock();await player.clip('/arabic.mp3',arabicEnd);
  expect(recordings[0].pause).toHaveBeenCalledOnce();expect(englishEnd).toHaveBeenCalledExactlyOnceWith('stopped');
  expect(sources[0].start).toHaveBeenCalledOnce();sources[0].onended();player.stop();expect(arabicEnd).toHaveBeenCalledExactlyOnceWith('ended');player.dispose();
 });
 it('يلغي القراءة المعلقة عند الانتقال ولا يبدأ صوتًا قديمًا بعد اكتمال التحميل',async()=>{
  let resolve;vi.mocked(fetch).mockImplementation(()=>new Promise(ok=>{resolve=ok}));
  const player=sentenceAudio(),ended=vi.fn(),pending=player.clip('/arabic.mp3',ended);
  await vi.waitFor(()=>expect(resolve).toBeTypeOf('function'));player.stop();resolve({ok:true,arrayBuffer:async()=>new ArrayBuffer(12)});
  expect(await pending).toBeNull();expect(sources).toHaveLength(0);expect(ended).not.toHaveBeenCalled();player.dispose();
 });
 it('يحرر واجهة الاستماع عند خطأ الملف ويتجاهل أحداث التسجيل السابق',async()=>{
  const player=sentenceAudio(),first=vi.fn(),second=vi.fn();await player.recording('/one.mp3',first);await player.recording('/two.mp3',second);
  recordings[0].onended();expect(second).not.toHaveBeenCalled();recordings[1].onerror();expect(second).toHaveBeenCalledExactlyOnceWith('error');player.stop();expect(second).toHaveBeenCalledOnce();player.dispose();
 });
 it('يفتح قناة سفاري من ضغطة التحقق دون تشغيل تسجيل أو مؤثر',async()=>{
  const player=sentenceAudio();expect(await player.unlock()).toBe(true);expect(resume).toHaveBeenCalledOnce();expect(recordings).toHaveLength(0);expect(sources).toHaveLength(0);player.dispose();
 });
});
