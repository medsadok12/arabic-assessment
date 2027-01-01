// Verify the actual private editions after resolving both authenticated roles.
import { Script } from 'node:vm';
import { alifDelivery, usesAlif } from '../lib/alif-delivery.mjs';
const check = (v, what) => { if (!v) throw Error('Alif edition check failed: ' + what); };

export async function verifyAlifPages({assets,read}) {
  for (const role of ['learner','teacher']) {
    const slot = role === 'teacher' ? 0 : 1;
    const ids = new Set(['s1','s2']);
    const players = [];
    for (const name of ['1/lesson.html','1/try.html']) {
      const practice = name === '1/try.html';
      const pair = assets[name];
      check(pair?.[0] && pair[1] && pair[0] !== pair[1], name);
      check(usesAlif(name,new URLSearchParams('lesson=4')), 'selection');
      for (const k of ['','1','2','3']) check(!usesAlif(name,new URLSearchParams('lesson='+k)), 'isolation');
      const html = (await alifDelivery({name,id:pair[slot]},read,role)).toString('utf8');
      const js = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
        .filter(tag=>!tag[1].includes('type=') || tag[1].includes('javascript'));
      check(js.length && js.filter(tag=>tag[1].includes('data-alif')).length === 1,'controls');
      for (const [,attrs,body] of js) {
        check(!/\bsrc\s*=/i.test(attrs),'missing inline dependency');
        new Script(body,{filename:name});
      }
      const code = js.map(x=>x[2]).join('\n');
      check(!/\.get\(['"]role['"]\)|[?&]role=|t100-prior|\.\.\/audio\/|\.chatgpt\.site/.test(code),'no preview controls');
      check(!/<(?:audio|video)\b[^>]*\bautoplay/i.test(html) && code.includes('class TurnRecorder'),'manual play and recording');
      if (practice) {
        check(code.includes('const teacher='+!slot+';') && code.includes('lesson.html?lesson=4') && code.includes("phrase(a.phase?'t100':'t91')"),'annex role, link or phase');
        const phrases = JSON.parse(code.match(/const words4=(\{[^\n]+\});/)[1]);
        for (const id in phrases) ids.add(id);
      } else {
        check(code.includes('teacher='+!slot) && /class=["']nowGuide["']/.test(code) === !slot, 'classroom role');
        check(code.includes('const guidePages=') === !slot && code.includes("href('docs/teacher4.pdf')") === !slot,'restricted notes');
        check(code.includes('listenPanel4()') && code.includes('decorateStage();window.responseTurn.refresh();'),'lesson controls');
        const phrases = JSON.parse(code.match(/const trackText=(\{[\s\S]*?\}),\s*trackAlternates=/)[1]);
        for (const id in phrases) ids.add(id);
      }
      const expression = code.match(/function alifClip\(id\) \{[\s\S]*?\n\}/)?.[0];
      check(expression,'audio path');
      players.push(new Script('('+expression+')').runInNewContext({}, {timeout:1000}));
    }
    check(ids.size===166 && ids.has('dialogue') && ids.has('t100'),'cue count');
    for(const id of ids) for(const fileOf of players) {
      if (/^p[1-6]$/.test(id)) check(fileOf(id)==='alif/audio/clear/'+id+'.wav','single-syllable file '+id);
      const pair = assets['1/'+fileOf(id)];
      check(pair?.[0] && pair[0] === pair[1], 'shared clip '+id);
    }
    for(const file of ['book4','cards4','lexicon4','writing4','listening','teacher4'])
      check(!!assets['1/docs/'+file+'.pdf']?.[slot] === (!slot || !['teacher4','listening'].includes(file)), file+' scope');
    console.log('Alif scripts, print permissions and 166 media paths verified',role);
  }
}
