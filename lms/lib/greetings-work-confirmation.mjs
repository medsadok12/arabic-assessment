// Part 4, tasks 1 and 5. A child can write on paper or review a skill
// without claiming mastery of it. Only a separate confirmation marks it done.
// Use the lesson's own session Set so the index and new-session reset agree.
const controls = String.raw`
function workNeedsConfirmation(){
 return current?.ch===3 && (current.kind==='worksheet'||current.kind==='review');
}
function workButton(){
 const writing=current.kind==='worksheet', finished=done.has(pos);
 const label=writing
  ? finished ? langText('تَمَّتِ الْكِتَابَةُ','Writing done','Écriture terminée')
             : langText('أَنْهَيْتُ الْكِتَابَةَ','I finished writing','J’ai fini d’écrire')
  : finished ? langText('تَمَّتِ الْمُرَاجَعَةُ','Review done','Révision terminée')
             : langText('أَنْهَيْتُ الْمُرَاجَعَةَ','I finished reviewing','J’ai fini de réviser');
 const font=lang==='ar'?'750 clamp(15px,min(4.6vw,3.2vh),26px)/1.32 Naskh,serif':'750 clamp(12px,2vw,17px)/1.3 UI,sans-serif';
 const style='display:inline-flex;align-items:center;justify-content:center;gap:4px;max-width:100%;min-height:clamp(38px,6.5vh,52px);padding:4px clamp(4px,1.3vw,20px);border-radius:14px;white-space:normal;font:'+font+';'+
  (finished?'background:#e1f6ee;color:#08604f;border:1px solid #a8ddce':'background:#087768;color:white;border:1px solid #09685c;box-shadow:0 3px 0 #07594f');
 return btn('confirmWork',(finished?icon('tick',17):'')+label,'workButton','',pos,
  'lang="'+lang+'" dir="'+(lang==='ar'?'rtl':'ltr')+'" style="'+style+'"'+(finished?' disabled':''));
}
function refreshWorkButton(){
 const slot=$('[data-work-slot]');
 if(slot && workNeedsConfirmation())slot.innerHTML=workButton();
}
`;
const originalMessage = `'<div class="msg" role="status" aria-live="polite"></div>'`;
const workSlot = `'<div data-work-slot role="status" aria-live="polite" style="display:flex;align-items:center;justify-content:center;min-width:0">'+workButton()+'</div>'`;
const action = 'function action(a,k,el){';
const onConfirm = `
 if(a==='confirmWork'){
  if(workNeedsConfirmation()&&!current.comparison&&String(k)===String(pos)&&!done.has(pos)){
   const keyboard=el?.matches?.(':focus-visible');
   done.add(pos);
   refreshWorkButton();
   if(keyboard)$('[data-a=next]')?.focus?.({preventScroll:true});
  }
  return;
 }`;
const mark = 'if(!current.comparison)done.add(pos);';
const guard = 'if(!current.comparison&&!workNeedsConfirmation())done.add(pos);';
const language = "if(current.extra||current.kind==='worksheet'||current.kind==='lights'){hush();render()}";

// Both approved role variants share these anchors. Do not depend on any
// teacher-only controls or change the navigation labels or self-assessment.
export function withWorkConfirmation(source) {
  if (source.includes('function workNeedsConfirmation()') ||
      !source.includes(action) || !source.includes(originalMessage) ||
      !source.includes(language) || !source.includes("case 'worksheet':worksheet();") ||
      !source.includes("case 'review':review();") || !source.includes(mark)) return source;
  return source
    .replace(originalMessage, () => '(workNeedsConfirmation()?' + workSlot + ':' + originalMessage + ')')
    .replace(action, () => controls + action + onConfirm)
    .replace(language, () => language + '\n   if(workNeedsConfirmation())refreshWorkButton();')
    // Praise for the four selected skills is independent of completion.
    .replace("if(selfMarks.filter(Boolean).length===4)message('أَحْسَنْتَ!','yes');else message();",
      "if(selfMarks.filter(Boolean).length===4)toast('أَحْسَنْتَ!');")
    .replaceAll(mark, guard);
}
