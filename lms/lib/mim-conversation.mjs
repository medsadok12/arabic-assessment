// Scope this transform to the original
// authenticated resources and apply it to both the inline and separate scripts.
const versions = {
  '1/introductions/content.js': ['d8f371ae4574acf8824c1adaa9344e6641ce20790f4edf1b27e9fbb086335bdf'],
  '1/introductions/activities.js': ['a53dd6bf41b750b23be837fbe29444372f9b1c0a6ceb1459c6f100814ed6ae72'],
  '1/introductions/index.html': [
    '16f917558d7108ac7007cc872f898b9c1588476b3f7043dc541b1709af74a315',
    '89d80b0cbbfb8628efbd46bc89b52e0a1be9f871d2174c09b44d23f4fa8ddd13'
  ]
};

const originalGuide = 'اختر اسمين سرّيّين من بطاقات ص 16. أعطِ كلّ طفل دمية. بعد الجولة الأولى بدّل الدميتين والاسمين. يصبح من أجاب أوّلًا هو المبادر. في الدرس الفرديّ مثّل دور الشريك.';
const revisedGuide = 'أعطِ كلّ طفل دميةً ودعه يختار لها اسمًا سرّيًّا مناسبًا من بطاقات ص 16. اضبط دور كلّ طفل في «المتعلّمان» بحسب دميته. يحتفظ كلّ طفل بدميته واسمها في الجولتين. يبدأ الجولة الثانية مَن أجاب أوّلًا. في الدرس الفرديّ مثّل دور الشريك.';
const originalTransition = "if(act.kind==='partner'&&mem.stage==='swap')return tr('خُذْ دَوْرَ زَمِيلِكَ.','Swap roles.','Échangez les rôles.');";
const revisedTransition = "if(act.kind==='partner'&&mem.stage==='swap')return tr('يَبْدَأُ مَنْ أَجَابَ أَوَّلًا.','The partner who answered first starts now.','L’élève qui a répondu en premier commence.');";

// Keep each puppet in the same place. The secret name stays on the physical
// card. Do not show it or substitute a pupil's roster name in a sample answer.
const partners = `function partners(){
 const starter = r===0 ? 0 : 1;
 if(r===1&&!mem.stage)mem.stage='swap';
 if(mem.stage==='swap'){
  const stay=tr('أَحْتَفِظُ بِدُمْيَتِي وَاسْمِهَا.','Keep your puppet and its name.','Garde ta marionnette et son prénom.');
  const roles=[0,1].map(id=>{
   const asks=id===starter;
   const role=asks?tr('أَسْأَلُ','I ask','Je demande'):tr('أُجِيبُ','I answer','Je réponds');
   return stack(partnerIcon(id,null)+'<strong lang="'+['ar','en','fr'][lang]+'" style="color:'+(asks?'var(--purple)':'var(--green)')+';font-size:clamp(18px,3.5dvh,30px);font-family:'+(lang?'var(--ui)':'var(--n)')+'">'+role+'</strong>','mStack')
  }).join('');
  return stack('<div lang="'+['ar','en','fr'][lang]+'" dir="'+(lang?'ltr':'rtl')+'" style="font-size:clamp(17px,3.5dvh,31px);font-family:'+(lang?'var(--ui)':'var(--n)')+';color:var(--sub)">'+stay+'</div>'+flex(roles,'partners')+btn('beginRound',tr('نَبْدَأُ','Begin','Commencer'),'mainBtn'),'mStack');
 }
 const turn=mem.turn||0,person=turn===1?1-starter:starter;
 const other=personal[1-person].sex;
 const model=[ask[other],'اِسْمِي … '+back[other],'أَنَا …'][turn];
 const linesBody=[0,1].map(id=>{
  const active=!done&&person===id;
  const spoken=done||(id===starter?turn>0:turn>1);
  const line=active?(mem.help?model:'دَوْرِي'):(spoken?icon('tick'):'•••');
  return '<div class="p'+personal[id].sex+' speech '+(active?'current':'')+'">'+partnerIcon(id,null)+'<span>'+line+'</span></div>';
 }).join('');
 const img=personal[0].sex!==personal[1].sex?scene(personal[person].sex===1?'sami-speaks':'k2'):'';
 return flex(img+stack(stack(linesBody,'partnerTalk')+flex((!mem.help&&!done?btn('help',icon('hint',20)+tr('سَاعِدْنِي','Help me','Aide-moi'),'small help'):'')+say()),'pairSide'),'duo')
}
`;

function once(text, before, after) {
 const index=text.indexOf(before);
 if(index<0){
  if(text.includes(after))return text;
  throw Error('Unexpected lesson 2 revision');
 }
 if(text.indexOf(before,index+before.length)>=0)throw Error('Ambiguous lesson 2 source');
 return text.slice(0,index)+after+text.slice(index+before.length);
}

export function withMimConversation({name,id},source){
 if(!Object.hasOwn(versions,name)||!versions[name].includes(id))return source;
 const inline=name.endsWith('index.html');
 let s=source;
 if(name.endsWith('content.js')||(inline&&s.includes('const checkItems='))){
  s=once(s,'أَقْرَأُ مَ، مُ، مِ.','أَقْرَأُ مَ، مُ، مِ، مَا، مُو، مِي.');
  if(s.includes(originalGuide))s=once(s,originalGuide,revisedGuide);
 }
 if(name.endsWith('activities.js')||(inline&&s.includes('function partners(){'))){
  s=once(s,originalTransition,revisedTransition);
  const start=s.indexOf('function partners(){');
  const end=s.indexOf('function partnerIcon(',start);
  if(start<0||end<=start||s.slice(start,end).includes('</script>'))throw Error('Unexpected lesson 2 activity');
  s=s.slice(0,start)+partners+s.slice(end);
 }
 return s;
}
