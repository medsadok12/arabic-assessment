import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Script } from 'node:vm';
import { boardVersion } from '../lib/greetings-writing-attempts.mjs';
import { mimBoardVersion } from '../lib/mim-attempts.mjs';
import { greetingsDelivery } from '../lib/greetings-delivery.mjs';
import { introductionsDelivery } from '../lib/introductions-delivery.mjs';
import { deliverLamSeven, lamSevenVersion } from '../lib/lam-m172/lam-seven-delivery.mjs';
import { withM174Assets, m174Clips, m174Paths } from '../lib/m174-assets.mjs';
import { withM174Delivery } from '../lib/m174-delivery.mjs';

const sha = b => createHash('sha256').update(b).digest('hex');
function check(ok, part) { if (!ok) throw Error('M174 check failed: '+part); }

export async function prepareM174({client,storage,filePath,assets,read,pool}) {
  const inventory = withM174Assets(assets);
  check(Object.keys(m174Clips).length===30,'inventory');
  const paths = [...new Set(Object.values(m174Paths))];
  const transfers = new Set(Object.values(m174Clips).map(([file])=>'m174/'+file));
  await pool(paths,4,async path=>{
    const pair=inventory['1/greetings/audio/'+path];
    check(pair?.[0] && pair[0]===pair[1],path);
    const id=pair[0], key=filePath(id);
    let {data}=await storage.download(key);
    // Staging is used only on the first deployment. Never replace an object.
    if (!data && transfers.has(path)) {
      const {data: row,error}=await client.from('owner_study_assets')
        .select('content_b64').eq('slug','arem-u1-m174-20261230-b4356a06aa')
        .eq('file_path',path.split('/')[1]).single();
      check(!error && row?.content_b64,'private transfer '+path);
      const bytes=Buffer.from(row.content_b64,'base64');
      check(sha(bytes)===id,'transfer digest '+path);
      const {error:upload}=await storage.upload(key,bytes,{
        contentType:path.endsWith('.wav')?'audio/wav':'audio/mpeg',cacheControl:'0',upsert:false,
      });
      if(upload && Number(upload.statusCode)!==409 && !/duplicate|already exists/i.test(upload.message))
        throw Error('M174 private transfer failed: '+path);
      data=(await storage.download(key)).data;
    }
    check(data && sha(Buffer.from(await data.arrayBuffer()))===id,'storage digest '+path);
  });
  console.log('M174 private recordings verified by digest for both roles:',transfers.size,'approved +',paths.length-transfers.size,'reused');

  const loaded=new Map();
  const download=id=>{
    if(!loaded.has(id))loaded.set(id,read(id).catch(e=>{loaded.delete(id);throw e}));
    return loaded.get(id);
  };
  for(const role of [0,1]) {
    const edition=role?'learner':'teacher';
    const resolve=name=>({name,id:inventory[name]?.[role]});
    for(const [area,v,files] of [
      ['baa',boardVersion,['greetings/index.html','greetings/lesson.js','greetings/reading.js','greetings/discover.js','greetings/baa.js','greetings/syllables.js','greetings/word-pictures.js','greetings/word-pictures-80.js','classroom.js']],
      ['meem',mimBoardVersion,['introductions/index.html','introductions/lesson.js','introductions/mim.js','classroom.js']],
      ['laam',lamSevenVersion,['lesson.html','lam.js','activities.js','classroom.js']],
      ['practice','',['try.html','try.js']],
    ]) {
      const params=new URLSearchParams({v,lesson:'3'});
      const results={};
      await pool(files,3,async file=>{
        const r=resolve('1/'+file);
        if (!r.id&&!file.endsWith('.html')) return;
        const original = file==='greetings/index.html' ?
          await readFile(new URL('../.private-greetings/'+r.id+'.html',import.meta.url)) :
          area==='baa'?await greetingsDelivery(r,download,resolve):
          area==='laam'?await deliverLamSeven(r,download):await introductionsDelivery(r,download,v);
        const text=withM174Delivery(r.name,original,params).toString('utf8');
        try {
          if(file.endsWith('.js')) new Script(text);
          else {
            check(text.includes('window.Arem174=Object.freeze'),file);
            for(const [,attr,body] of text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
              if(!/\bsrc\s*=|\btype\s*=\s*["'](?:application\/json|module)/i.test(attr) && body.includes('174'))new Script(body);
            }
          }
        } catch(e) { throw Error('M174 '+edition+' '+file+' '+e.name); }
        results[file]=text;
      });
      const code=Object.values(results).join('\n');
      const required={
        baa:['rdJoined','syReplay','baaChoice','!running&&!ready'],
        meem:['function m174MeemAudio()','player.button('],
        laam:['function lamModel174(','function basePrompt174('],
        practice:['const topic174=','const dictate174='],
      }[area];
      for(const mark of required)check(code.includes(mark),edition+' '+area+' '+mark);
      if (area!=='practice'){
        check(code.includes('function card174(')&&code.includes('card174(row,k,i,true)'),edition+' '+area+' vocabulary');
      }
      if(area==='baa')check(!code.includes('pos=-1,auto=true,current'),edition+' auto');
      console.log('M174 checked',edition,area,'including delivered HTML, controls and script syntax');
    }
  }
}
