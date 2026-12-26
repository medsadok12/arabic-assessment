// The two private lesson bundles embed the same reply activity. Change only that
// activity, before inlining its shadow stylesheet. The recorder, playback, oral
// self-assessment and choice scoring still belong to the original controller.
const answer = `
     <label id="nameAnswer" dir="rtl" hidden>
       <span lang="ar">اِسْمِي</span>
       <input id="selfName" type="text" dir="auto" maxlength="48" enterkeyhint="done"
         autocomplete="off" autocorrect="off" spellcheck="false" aria-label="اكتب اسمك هنا">
       <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">
         <path d="M4 16 16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4"/>
       </svg>
     </label>`;

const styles = `<style>
#nameAnswer{display:flex;align-items:center;width:100%;min-width:0;gap:.48em;padding:.2em .55em;background:white;border:2px solid #9481df;border-radius:16px;box-shadow:0 4px #e0daf9;cursor:text;font:750 clamp(23px,3.6vh,35px)/1.5 Naskh,serif}
#nameAnswer:focus-within{border-color:#563bbb;box-shadow:0 0 0 4px #dcd4ff}
#nameAnswer svg{width:.8em;height:.8em;color:#6248bd}
#selfName{flex:1;min-width:0;width:0;min-height:42px;font:inherit;background:transparent;color:#392588;outline:none;border:0;border-bottom:2px dashed #c8bff1;padding:0;text-align:center;user-select:text;-webkit-user-select:text}
#selfName::placeholder{color:#686487;opacity:1;font-size:.8em}
#selfName:not([lang=ar])::placeholder{font:600 clamp(14px,2.1vh,19px) UI,sans-serif}
#stage[data-step=personal] #oral{grid-template-columns:minmax(0,1fr);gap:clamp(10px,1.8vh,20px)}
#stage[data-step=personal] #micControls{gap:7px;max-width:100%}
#stage[data-step=personal] #micControls .small{padding-inline:clamp(7px,1.2vw,16px);gap:5px;min-height:41px;white-space:nowrap}
#stage[data-step=personal] #record:not(.live){background:#eeeaff;border-color:#c6bcf0;color:#482ca4;box-shadow:0 3px #dcd5f6}
#stage[data-step=personal] #record.live{background:#ae263b;color:white;border-color:#991c30;box-shadow:0 3px #851b2a}
#stage[data-step=personal] #feedback{top:calc(100% + 7px);font-size:clamp(14px,2.2vh,20px)}
@media(max-height:700px),(max-width:380px){
 #stage[data-step=personal] #forWhom .portrait{width:32px}
 #stage[data-step=personal] #micControls .small{min-height:36px;padding-inline:7px;font-size:16px}
 #stage[data-step=personal] #micControls .small:not([lang=ar]){font-size:13px}
 #stage[data-step=personal] #oral{gap:9px}
 #nameAnswer{font-size:22px;padding:.1em .42em}
 #selfName{min-height:36px}
}
@media(orientation:landscape) and (max-height:470px){
 #stage[data-step=personal] #forWhom{display:none}
 #stage[data-step=personal] #interaction{gap:0}
 #stage[data-step=personal] #oral{gap:7px}
 #stage[data-step=personal] #micControls .small{min-height:32px}
 #stage[data-step=personal] #feedback{font-size:13px;top:calc(100% + 4px)}
}
</style>`;

const strings = `
Object.assign(translations.ar,{write:'اُكْتُبِ اسْمَكَ هُنَا',cancelMic:'إِلْغَاءٌ',noMic:'تَعَذَّرَ التَّسْجِيلُ. اُكْتُبِ اسْمَكَ.'});
Object.assign(translations.en,{write:'Type your name',cancelMic:'Cancel',noMic:'Recording unavailable. Type your name.'});
Object.assign(translations.fr,{write:'Écris ton prénom',cancelMic:'Annuler',noMic:'Micro indisponible. Écris ton prénom.'});
const field=$('selfName'), mic=$('micControls'), actions=$('model').parentElement;
field.onkeydown=e=>{
 if(e.key==='Enter'&&!e.isComposing&&field.value.trim()){
  field.blur();
  $('model').click()
 }
};
`;

const render = `
  $('selected').hidden=own;
  $('nameAnswer').hidden=!own;
  if(own){
   field.lang=lang;
   field.placeholder=t.write;
   field.setAttribute('aria-label',t.write);
   if(mic.nextElementSibling!==actions)actions.before(mic)
  }else if(actions.nextElementSibling!==mic)actions.after(mic);
  local($('answerText'),own?'':responses[r.answer],'ar');`;

export function enableIntroduction(html) {
  const start = html.indexOf('function replyGuide(){');
  if (start < 0) return html;
  const end = html.indexOf('</script>',start);
  if (end < 0) throw Error('Incomplete reply activity');
  let script = html.slice(start,end);
  // If the archive is revised, require a review instead of silently shipping a
  // text box without its handlers, or a button with no matching recorder.
  function edit(from,to) {
    if (script.split(from).length !== 2) throw Error('Unexpected reply activity near '+from.slice(0,40));
    script = script.replace(from,()=>to);
  }
  edit('لا يُسجَّل الاسم ولا يدخل في نتيجة الاختيارات الستّة.',
    'يكتب اسمه في الخانة أو يضغط «أُسَجِّلُ صَوْتِي» ويقول الجملة ثمّ يوقف التسجيل. يستطيع سماعه وحذفه وإعادة المحاولة. ويمكنه التحدّث مباشرةً. يضغط «عَرَّفْتُ بِنَفْسِي» ثمّ «التَّالِي». تُمحى الكتابة والتسجيل عند مغادرة الموقف، ولا يُرسلان إلى الخادم ولا يدخلان في نتيجة الاختيارات الستّة.');
  edit('<main id="lesson">',styles+'<main id="lesson">');
  edit('<div class="act">',answer+'\n     <div class="act">');
  edit('const scenes=',strings+'const scenes=');
  edit("local($('answerText'),own?'اِسْمِي …':responses[r.answer],'ar');",render);
  edit("$('micControls').hidden=own||!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder;",
    "mic.hidden=!own&&(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder);");
  edit("recording?t.stop:t.record", "own&&waiting?t.cancelMic:recording?t.stop:t.record");
  edit("rb.disabled=busy||waiting", "rb.disabled=busy||(!own&&waiting)");
  edit("local($('feedback'),t[message]||'');",
    "local($('feedback'),own&&message==='unavailable'?t.noMic:t[message]||'');");
  // Never copy the input value into a record, the guide, or HTML. A redraw
  // (e.g. playback or language switch) must not replace the input or its text.
  edit("function leave(){quiet();", "function leave(){field.value='';quiet();");
  edit("if(playing||waiting||current()?.phase!=='oral')return;", `
 if(waiting&&current()?.phase==='personal'){stopMic(true);draw();return}
 if(playing||waiting||!['oral','personal'].includes(current()?.phase))return;
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){message='unavailable';draw();return}`);
  return html.slice(0,start)+script+html.slice(end);
}
