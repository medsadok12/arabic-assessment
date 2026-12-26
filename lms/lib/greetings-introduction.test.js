// @vitest-environment jsdom
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { enableIntroduction } from './greetings-introduction.mjs';
import manifest from '../content/level-one.json';

it('leaves other lessons intact and detects an incompatible reply activity',()=>{
  const unrelated = '<script>function mountTalk(){}</script>';
  expect(enableIntroduction(unrelated)).toBe(unrelated);
  expect(()=>enableIntroduction('<script>function replyGuide(){}</script>')).toThrow('Unexpected reply activity');
});

// Exercise the actual packaged controller when the private release is installed.
// No learner materials, names or recordings are checked into the repository.
for (const [i,id] of manifest.assets['1/greetings/index.html'].entries()) {
  const file = join(process.cwd(),'.private-greetings',id+'.html');
  describe.runIf(existsSync(file))('Introducing yourself, '+(i?'student':'teacher'),()=>{
    let activity;
    afterEach(()=>{
      activity?.destroy();
      document.body.replaceChildren();
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    });
    function enterPersonal() {
      const html = readFileSync(file,'utf8');
      const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes('function mountReply('))[1];
      const scores = new Map();
      const mount = new Function('meRecords','bilalClips','lessonPictures',script+'\nreturn mountReply')(
        scores, {reply:key=>key+'.mp3'}, {css:()=> 'none'});
      vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue();
      vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{});
      vi.spyOn(HTMLMediaElement.prototype,'load').mockImplementation(()=>{});
      const host=document.body.appendChild(document.createElement('div'));
      activity=mount(host,{language:'ar',isAuto:()=>false});
      const get=id=>host.shadowRoot.getElementById(id);
      for(const text of ['وَعَلَيْكُمُ السَّلَامُ.','اِسْمِي بِلَالٌ.']){
        [...host.shadowRoot.querySelectorAll('.pick')].find(el=>el.textContent===text).click();
        expect(get('nameAnswer').hidden).toBe(true);
        get('model').click();
        get('sound').onended();
        get('next').click();
      }
      expect(get('stage').dataset.step).toBe('personal');
      expect(get('nameAnswer').hidden).toBe(false);
      expect(get('micControls').hidden).toBe(false);
      return {get,scores};
    }
    it('accepts a typed name without microphone permission and clears it on leaving',async()=>{
      const getUserMedia=vi.fn().mockRejectedValue(new Error('Permission denied'));
      vi.stubGlobal('navigator',{mediaDevices:{getUserMedia}});
      vi.stubGlobal('MediaRecorder',class {});
      const {get,scores}=enterPersonal();
      const field=get('selfName');
      field.value='سَامِي';
      activity.setLang('fr');
      expect(field.placeholder).toBe('Écris ton prénom');
      expect(getUserMedia).not.toHaveBeenCalled();
      await get('record').onclick();
      expect(get('feedback').textContent).toContain('Écris');
      expect(field.value).toBe('سَامِي');
      field.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}));
      expect(get('next').disabled).toBe(false);
      get('next').click();
      expect(field.value).toBe('');
      expect([...scores.values()]).toEqual([true,true]);
    });
    it('plays a local take, stops its track and revokes it on deletion and departure',async()=>{
      const stop=vi.fn(), stream={getTracks:()=>[{stop}]};
      const revokeObjectURL=vi.fn();
      vi.stubGlobal('URL',{createObjectURL:()=> 'blob:test',revokeObjectURL});
      vi.stubGlobal('navigator',{mediaDevices:{getUserMedia:async()=>stream}});
      vi.stubGlobal('MediaRecorder',class {
        constructor(stream){this.stream=stream}
        start(){this.state='recording'}
        stop(){
          this.state='inactive';
          this.ondataavailable({data:new Blob(['test'])});
          this.onstop();
        }
      });
      const {get}=enterPersonal();
      for(const action of ['erase','back']){
        await get('record').onclick();
        expect(get('model').disabled).toBe(true);
        await get('record').onclick();
        expect(stop).toHaveBeenCalled();
        expect(get('mine').hidden).toBe(false);
        get('mine').click();
        expect(get('sound').src).toBe('blob:test');
        get('sound').onended();
        get(action).click();
        expect(get('mine').hidden).toBe(true);
      }
      expect(revokeObjectURL).toHaveBeenCalledTimes(2);
    });
  });
}
