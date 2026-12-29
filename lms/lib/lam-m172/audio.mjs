// Existing, teacher-approved recordings. The classroom player resolves each
// key relative to the authenticated lesson and stops playback on navigation.
const helper=`function lamAudioButton(text){
 const key={'بِ':'parts/bi','لَا':'parts/laa','لٌ':'parts/lun','بِلَالٌ':'parts/bilal','حَالٌ':'parts/halun','حَا':'parts/haa'}[text];
 return key?clipButton(key,text).replace('class="clipBtn"','class="clipBtn lamHear172"'):'';
}
function lamPrompt(){
 const clap=act.kind==='clap'&&!mem.clapped;
 if(!done&&(act.kind==='form'||clap)){
  return '<span class="lamInstruction172"><span>'+tr(...act.instruction)+'</span>'+
    clipButton(locale[lang]+(clap?'-clapLam':'-joinParts'),tr('التعليمة','the instruction','la consigne'))+'</span>';
 }`;
const css=`
.lamInstruction172{display:inline-flex;align-items:center;justify-content:center;gap:10px;vertical-align:middle}
#prompt .lamInstruction172 .clipBtn,.lamStage .lamHear172.clipBtn{width:44px;height:44px;padding:0;flex-shrink:0;display:inline-grid;place-items:center;border:0;border-radius:50%;color:#5832ac;background:#eeeaff;cursor:pointer;line-height:1}
#prompt .lamInstruction172 .clipBtn.speaks80,.lamStage .lamHear172.clipBtn.speaks80{background:#d6f8ed;color:#006d53}
@media(max-height:560px) and (orientation:landscape){#prompt:not([lang=ar]) .lamInstruction172{font-size:clamp(15px,3.1vw,20px);line-height:1.13}#prompt .lamInstruction172 .clipBtn,.lamStage .lamHear172.clipBtn{width:36px;height:36px}}
`;
export function withLamVoice(name,s){
 if(name==='1/lam.js'&&!s.includes(helper)){
   if(s.split('function lamPrompt(){').length!==2)throw Error('Missing lam prompt');
   return s.replace('function lamPrompt(){',helper);
 }
 if(name==='1/lam.css'&&!s.includes(css))return s+css;
 return s;
}
