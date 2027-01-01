// Check the actual private editions after their normal transformations. Only
// report presence/absence of the approved features, never print lesson data.
import { reviewUnit } from '../lib/teaching-review.mjs';
import { Script } from 'node:vm';
export async function verifyClassroomRelease({assets,read,pool}) {
  const pages = [
    ...[5,6,7].map(n=>['2/lesson'+n+'/index.html','function splitSeries5()', 'dialogue'+n+'.js']),
    ['3/lesson8/index.html',"if(v==='استقلّ'&&record().help)",'app.js'],
    ['4/lesson13/index.html','يَقْرَأُ «رِيشَة»','read13.js'],
    ['4/lesson13/try.html','سَمِعْتُ وَرَدَّدْتُ','try13.js'],
    ['9/lesson28/index.html','أُهَنِّئُ','oral.js']
  ];
  const jobs=pages.flatMap(row=>['teacher','learner'].map(role=>[row,role]));
  await pool(jobs,4,async ([[name,mark,file],role])=>{
    const slot=role==='teacher'?0:1;
    const render=async path=>reviewUnit(path,await read(assets[path][slot]),new URLSearchParams(),role).toString('utf8');
    const html=await render(name);
    if(!html.includes('data-response-review')) throw Error('Missing answer controls '+name);
    const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
    const external=scripts.some(m=>/\bsrc\s*=/i.test(m[1])&&m[1].includes(file));
    const dir=name.slice(0,name.lastIndexOf('/')+1);
    const output=external?await render(dir+file):html;
    for(const [,attrs,body] of scripts){
      if(/\bsrc\s*=|type\s*=\s*["'](?:application\/|module)/i.test(attrs)||!body.trim())continue;
      new Script(body,{filename:name});
    }
    const state=[name,role,external?'external':'inline',output.includes(mark)?'matched':'review'];
    if(name==='4/lesson13/index.html'){
      const guide=external?await render(dir+'app.js'):html;
      const has=guide.includes('function lateLetters13()');
      if(has&&role==='learner')throw Error('Learner has teacher grading adjustment');
      state.push(has?'guided':'no-guide');
    }
    console.log('Classroom release:',...state);
  });
}
