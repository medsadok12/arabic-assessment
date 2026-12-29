// Route only resources already resolved and authorized by the unit route.
// The five new and seven reused clips use the standard private audio route.
import {withLam172,lamKeys} from './patch.mjs';
import {createHash} from 'node:crypto';
import {Buffer} from 'node:buffer';
const paperNames=new Set(['book3','cards3','listening','teacher3']);
const cache=new Map();
export function isLam172Resource(name) {
 return lamKeys.includes(name)||name==='1/lesson.html'||
   [...paperNames].some(s=>name==='1/docs/'+s+'.pdf');
}
async function printed(stem,source) {
 const {PDFDocument}=await import('pdf-lib');
 const doc=await PDFDocument.load(source,{updateMetadata:false});
 if(stem==='teacher3') (await import('./lam-teacher.mjs')).patchLamTeacher(doc);
 else if(stem==='listening') (await import('./lam-listening.mjs')).patchLamListening(doc);
 else (await import('./lam-student.mjs')).patchLamStudent(doc,stem);
 return Buffer.from(await doc.save({useObjectStreams:false,addDefaultPage:false,updateFieldAppearances:false}));
}
function embedded(html) {
 // External script/style tags go through their own, separately verified routes.
 // Where an edition bundles one of the four sources, use that edition in place.
 const markers=[['1/content.js',"add(2,7,'مَقْطَعَانِ','form'"],['1/activities.js','function tilepool(){'],['1/lam.js','function lamPrompt(){'],['1/lam.css','.lamStage .lBuilder .piece:disabled{opacity:.20}']];
 return html.replace(/<(script|style)\b([^>]*)>([\s\S]*?)<\/\1>/gi,(full,kind,props,body)=>{
   let next=body;
   for(const [key,anchor] of markers)if((kind.toLowerCase()==='style')===key.endsWith('.css') && next.includes(anchor))next=withLam172(key,next);
   return next===body?full:'<'+kind+props+'>'+next+'</'+kind+'>';
 });
}
export async function lam172Delivery(resource,getBytes){
 const {name,id}=resource;
 if(!isLam172Resource(name))return getBytes(id);
 const key=name+'@'+id;
 if(!cache.has(key))cache.set(key,(async()=>{
   const data=await getBytes(id);
   if(createHash('sha256').update(data).digest('hex')!==id)throw Error('Unverified lam resource');
   if(name.endsWith('.pdf'))return printed(name.slice(7,-4),data);
   const input=data.toString('utf8');
   return Buffer.from(name==='1/lesson.html'?embedded(input):withLam172(name,input));
 })().catch(e=>{cache.delete(key);throw e}));
 return cache.get(key);
}
