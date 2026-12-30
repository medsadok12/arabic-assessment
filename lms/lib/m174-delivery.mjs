import { boardVersion } from './greetings-writing-attempts.mjs';
import { mimBoardVersion } from './mim-attempts.mjs';
import { usesLamSeven } from './lam-m172/lam-seven-delivery.mjs';
import { withM174Baa } from './m174-baa.mjs';
import { withM174Meem } from './m174-meem.mjs';
import { withM174Laam } from './m174-laam.mjs';
import { player } from './m174-player.mjs';
import { m174Paths } from './m174-assets.mjs';

const grid = `
 function card174(row,k,i,focus){
  if(k>3||!window.Arem174)return card(...row,focus);
  const models=[
   ['duck brown girl door owl doctor','ba bu bi baa buu bii'],
   ['madrasa muallim miftah mama laymoon qamees','ma mu mi maa moo mee'],
   ['laban luba lisan bilal baloon haleeb','la lu li laa loo lee']
  ][k-1];
  const [word,syll,img]=row;
  const term=(text,mark,n)=>'<span class="m174-term">'+mark+
   window.Arem174.button(models[n].split(' ')[i],'سَمَاعُ '+text)+'</span>';
  return '<div class="card6" lang="ar"><img alt="" src="'+href(img)+'">'+
   term(word,'<b dir="rtl">'+word.split(syll).join(styleSound(syll))+'</b>',0)+
   term(syll,'<span class="part6" dir="rtl">'+styleSound(syll)+'</span>',1)+'</div>'
 }
`;
function classroom(text) {
  if (!text.includes('const wordRows=') || text.includes('function card174(')) return text;
  return text.replace('function openWords(k){', () => grid+'function openWords(k){')
    .replace('wordRows[k-1].map(row=>card(...row))','wordRows[k-1].map((row,i)=>card174(row,k,i,true))')
    .replace('wordRows[k-1].map(row=>card(...row,false))','wordRows[k-1].map((row,i)=>card174(row,k,i,false))');
}

// Keep the existing heard gate and scoring for listening questions. The
// reading model is a separate replay that appears only after confirmation.
const practice = `
    const topic174=lesson+'-'+(index+1);
    const stimulus174=${JSON.stringify({'2-4':m174Paths.ma,'2-5':m174Paths.maa,'3-5':m174Paths.la,'3-6':m174Paths.laa})}[topic174];
    if(stimulus174){
      step.audio=stimulus174;
      prompt='اِسْتَمِعْ. أَشِرْ إِلَى الْمَقْطَعِ الَّذِي تَسْمَعُهُ.';
    }
    const model174=attempt.done&&({'1-8':'ba','2-7':'ma','3-7':'layla'})[topic174];
    const replay174=model174?window.Arem174.button(model174,'اِسْتَمِعْ وَقَارِنْ'):'';
    const dictate174=topic174==='3-8'?'<div dir="rtl">'+
      ['la','li'].map((key,i)=>'<span>'+(i+1)+' '+window.Arem174.button(key,'الإملاء '+(i+1))+'</span>').join('　')+'</div>':'';
    const guide174=attempt.done||(!stimulus174&&!dictate174&&topic174!=='3-3'&&topic174!=='3-7');
`;
function practicePage(text) {
  if (!text.includes('function mainContent(step, attempt) {')) return text;
  const mount='activity.innerHTML = heading(prompt) + audioButton + mainContent(step, attempt) + guide;';
  const first='const audioButton = step.audio ?';
  if(!text.includes(mount)||!text.includes(first))throw Error('M174 unexpected assessment revision');
  return text.replace(first,()=>practice+first)
    .replace(mount,'activity.innerHTML = heading(prompt) + audioButton + dictate174 + mainContent(step, attempt) + replay174 + (guide174 ? guide : "");');
}

// Apply this final pass only to the resolved lesson after earlier checks.
// Other units, older shared boards and all binary files are passed through.
export function withM174Delivery(name, bytes, params) {
  if (!/\.(html|css|js)$/.test(name)) return bytes;
  const board=name==='1/classroom.js'?params.get('v'):null;
  let apply;
  if (name.startsWith('1/greetings/')||board===boardVersion) apply=withM174Baa;
  else if(name.startsWith('1/introductions/')||board===mimBoardVersion) apply=withM174Meem;
  else if(name==='1/try.html'||name==='1/try.js'){
    if(params.get('lesson')==='4')return bytes;
    apply=(_,s)=>practicePage(s);
  } else if (usesLamSeven(name,params)) apply=withM174Laam;
  else return bytes;
  const html=['1/greetings/index.html','1/introductions/index.html','1/lesson.html','1/try.html'].includes(name);
  const source=bytes.toString('utf8');
  let text=apply(name,source);
  if (board||html) text=classroom(text);
  if (html) text=text.replace(/<head\b[^>]*>/i,open=>open+'\n'+player+'\n');
  return text===source?bytes:Buffer.from(text);
}
