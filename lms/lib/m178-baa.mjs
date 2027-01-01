import { cueMap } from './m178-assets.mjs';

// Applied to the already-authorized bytes after the lesson and M174–M177
// transforms. No alternate copy of the lesson or teacher tools is embedded.
const dir = '1/greetings/';
const entry = dir + 'index.html';
const files = {
  "ask.js": ["function mountAsk(", [
    ["return {setLang,interrupt,destroy,guideSection", "window.BaaVoice?.bind($('cue'),()=>(cue()));\nreturn {setLang,interrupt,destroy,guideSection"],
  ]],
  "build.js": ["function mountBuild(", [
    ["label($('cue'),t.hear);", "label($('cue'),window.BaaVoice?({ar:'سماع التعليمة',en:'Play the instruction',fr:'Écouter la consigne'})[lang]:t.hear);"],
    ["begin:()=>{$('last').textContent=ends[n]}", "begin:()=>{if(!window.BaaVoice)$('last').textContent=ends[n]}"],
    ["return {setLang,interrupt:stop,destroy,guideSection", "window.BaaVoice?.bind($('cue'),()=>(instruction()));\nwindow.BaaVoice?.bind($('start'),()=>(instruction()));\nreturn {setLang,interrupt:stop,destroy,guideSection"],
  ]],
  "contrast.js": ["function mountContrast(", [
    ["return {setLang,interrupt,destroy,guideSection", "window.BaaVoice?.bind($('cue'),()=>(cue()));\nreturn {setLang,interrupt,destroy,guideSection"],
  ]],
  "dialogue.js": ["function mountDialogue(", [
    ["if(play&&stage!=='finish'){", "if(window.BaaVoice){clearShort();return}\n if(play&&stage!=='finish'){"],
    ["return {interrupt,destroy,setLang,guideSection", "window.BaaVoice?.bind($('say'),()=>('audio/meeting/'+lang+'-instruction.mp3'));\nwindow.BaaVoice?.bind($('sayQuiz'),()=>('audio/meeting/'+lang+'-listenReply.mp3'));\nreturn {interrupt,destroy,setLang,guideSection"],
  ]],
  "discover.js": ["function mountDiscover(", [
    ["return {setLang,interrupt,destroy,guideSection", "window.BaaVoice?.bind($('cue'),()=>({src:path(lang),ok:()=>heardCue=lang}));\nreturn {setLang,interrupt,destroy,guideSection"],
  ]],
  "fix.js": ["function mountFix(", [
    ["if(force||!seen.has(lang))list.push(instruction());", "if(!window.BaaVoice&&(force||!seen.has(lang)))list.push(instruction());"],
    ["list.push(option(first),option(1-first));", "if(!window.BaaVoice)list.push(option(first),option(1-first));"],
    ["return {setLang,interrupt,destroy,guideSection", "window.BaaVoice?.bind($('cue'),()=>(instruction()));\nreturn {setLang,interrupt,destroy,guideSection"],
  ]],
  "lesson.js": ["function clearEntry(){", [
    ["if(/^#p[1-4]/.test(location.hash)", "if(/^#p[1-5]/.test(location.hash)"],
    ["if(ch<4&&(!fromLink||/^#p[1-4]/.test(location.hash)))", "if(ch<5&&(!fromLink||/^#p[1-5]/.test(location.hash)))"],
    ["const key=/^#p([1-4])", "const key=/^#p([1-5])"],
    ["function hush(){", "function hush(){window.BaaVoice?.stop();"],
    ["window.addEventListener('hashchange',openEntry);", "window.addEventListener('hashchange',openEntry);\nwindow.BaaVoice?.connect(()=>({current,lang}));"],
  ]],
  "morning.js": ["function mountGreeting(", [
    ["return {interrupt,destroy,setLang,guideSection", "window.BaaVoice?.bind($('say'),()=>({src:'audio/morning/'+lang+'-'+prompts[stage]+'.mp3',ok:()=>heard.add(lang+stage)}));\nreturn {interrupt,destroy,setLang,guideSection"],
  ]],
  "paint.js": ["function mountBaaPaint(", [
    [" region.replaceChildren();region.className=key;", " region.replaceChildren();region.className=key;\n if(window.BaaVoice && key==='audio')return window.BaaVoice.errorRetry(region,lang);"],
  ]],
  "partner.js": ["function mountPartner(", [
    ["return {setLang,interrupt,destroy,guideSection", "window.BaaVoice?.bind($('cue'),()=>(lang==='ar'?'audio/ar-hamid-v4-7.wav':'audio/'+lang+'.wav'));\nwindow.BaaVoice?.bind($('saySwap'),()=>('audio/'+lang+'-swap.mp3'));\nreturn {setLang,interrupt,destroy,guideSection"],
  ]],
  "picture-match-80.js": ["function mountPictureMatch(", [
    ["if(!heardDirections.has(language))play(", "if(window.BaaVoice)return;\n if(!heardDirections.has(language))play("],
    ["const needsInstruction=!heardDirections.has(language);", "const needsInstruction=!window.BaaVoice&&!heardDirections.has(language);"],
    [" if(f.textContent!==msg||f.lang!==language){", " if(window.BaaVoice)f.dataset.learnerCue=msg===t.no?'listenRetry':'';\n if(window.BaaVoice && failed)window.BaaVoice.errorRetry(f,language);\n else if(f.textContent!==msg||f.lang!==language){"],
    ["return {setLang,interrupt,destroy,guideSection", "if(window.BaaVoice)window.BaaVoice.muteWith(root,()=>{if(playing){hush();draw()}});\nreturn {setLang,interrupt,destroy,guideSection"],
    ["return {setLang,interrupt,destroy,guideSection", "window.BaaVoice?.bind($('say'),()=>({src:'audio/'+language+'-meaning.mp3?v=2',ok:()=>heardDirections.add(language)}));\nreturn {setLang,interrupt,destroy,guideSection"],
  ]],
  "prior.js": ["const priorUI =", [
    [" $('sound').setAttribute('aria-label',replying()?'سماع التعليمة وكلام الزميل':'سماع السؤال');", " $('sound').setAttribute('aria-label',replying()?'سماع التعليمة وكلام الزميل':'سماع السؤال');\n if(window.BaaVoice){\n  let peer=$('peerVoice');\n  if(!peer){\n   peer=document.createElement('button');peer.id='peerVoice';peer.type='button';\n   $('sound').after(peer);\n  }\n  peer.hidden=!replying();\n  const bind=window.BaaVoice.bind;\n  const cue=()=>({src:'audio/'+promptKey()+'.mp3',ok:()=>{\n   listenCue.add(promptKey());\n   if(replying())hint(startHint);else signal()\n  }});\n  const voice=()=>({src:'audio/'+partnerKey()+'.mp3',ok:signal});\n  const q=$('question');\n  let qBtn=q?._baaQuestionBtn||$('priorQuestionVoice');\n  if(q&&!qBtn){\n   qBtn=document.createElement('button');qBtn.id='priorQuestionVoice';qBtn.type='button';\n   qBtn.dataset.baaQuestionCue='';qBtn.setAttribute('aria-pressed','false');\n   qBtn.innerHTML='<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><path d=\"M11 4 5 9H2v6h3l6 5Z M15 9q3 3 0 6 M18 5q7 7 0 14\"/></svg>';\n   q._baaQuestionBtn=qBtn;\n  }\n  $('sound').hidden=!!q;\n  if(q&&qBtn){\n   q._baaQuestionBtn=qBtn;\n   q.dir=language?'ltr':'rtl';\n   const roleKey=replying()?'reply':'initiate';\n   if(qBtn.dataset.baaRole&&qBtn.dataset.baaRole!==roleKey&&qBtn.hasAttribute('data-baa-active'))window.BaaVoice.stop();\n   qBtn.dataset.baaRole=roleKey;\n   const qLabel=(replying()?['سماع التعليمة','Play the instruction','Écouter la consigne']:['سماع السؤال','Play the question','Écouter la question'])[language];\n   qBtn.title=qLabel;\n   qBtn.hidden=false;\n   if(qBtn.hasAttribute('data-baa-active'))qBtn.dataset.baaOriginalLabel=qLabel;\n   else{qBtn.setAttribute('aria-label',qLabel);bind(qBtn,cue);}\n   if(q.firstChild!==qBtn)q.prepend(qBtn);\n  }\n  setBtn('sound','sound',(replying()?['التَّعْلِيمَةُ','Instruction','Consigne']:['السُّؤَالُ','Question','Question'])[language]);\n  setBtn('peerVoice','sound',['زَمِيلِي','My partner','Camarade'][language]);\n  peer.setAttribute('aria-label',['أَسْمَعُ زَمِيلِي','Listen to my partner','Écouter mon camarade'][language]);\n  $('sound').setAttribute('aria-label',(replying()?['سماع التعليمة','Play the instruction','Écouter la consigne']:['سماع السؤال','Play the question','Écouter la question'])[language]);\n  bind($('sound'),cue);bind(peer,voice);bind($('picture'),replying()?voice:cue);\n }"],
    ["node.textContent=Array.isArray(msg)?msg[language]:msg;", "node.textContent=Array.isArray(msg)?msg[language]:msg;if(window.BaaVoice)node.dataset.learnerCue=msg===startHint?'tapImage':'';"],
    ["language=langs.indexOf(k);updatePrompt();hear();return true", "language=langs.indexOf(k);window.BaaVoice?.stop();updatePrompt();if(window.BaaVoice)hint(startHint);else hear();return true"],
  ]],
  "repair.js": ["function mountBaaRepair(", [
    ["feedback = key;", "feedback = key;\n    if(window.BaaVoice)status.dataset.learnerCue=key==='retry'?'retry':'';"],
    ["    localize(status, key);", "    if(window.BaaVoice && key==='audioError')return window.BaaVoice.errorRetry(status,language);\n    localize(status, key);"],
  ]],
  "repeat.js": ["function mountRepeat(", [
    ["return {interrupt,destroy,setLang,guideSection", "if(window.BaaVoice)window.BaaVoice.muteWith(root,()=>{if(key||record||micPending)interrupt()});\nreturn {interrupt,destroy,setLang,guideSection"],
    ["return {interrupt,destroy,setLang,guideSection", "window.BaaVoice?.bind($('say'),()=>({src:'audio/repeat/'+lang+'.wav',ok:()=>promptHeard=true}));\nreturn {interrupt,destroy,setLang,guideSection"],
  ]],
  "reply11.js": ["function mountReply(", [
    ["if(current().phase==='choose'&&!cuesHeard.has(lang+'-reply'))queue.push(instruction());", "if(!window.BaaVoice&&current().phase==='choose'&&!cuesHeard.has(lang+'-reply'))queue.push(instruction());"],
    ["return {setLang,interrupt:suspend,destroy,guideSection", "if(window.BaaVoice)window.BaaVoice.muteWith(root,()=>{if(playing||rec||waiting)suspend()});\nreturn {setLang,interrupt:suspend,destroy,guideSection"],
    ["return {setLang,interrupt:suspend,destroy,guideSection", "window.BaaVoice?.bind($('say'),()=>((()=>{const [,src,ok]=instruction();return {src,ok}})()));\nreturn {setLang,interrupt:suspend,destroy,guideSection"],
  ]],
  "talk.js": ["function mountTalk(", [
    ["return {setLang,interrupt,destroy,guideSection", "window.BaaVoice?.bind($('cue'),()=>({src:playlist(['cue'])[0].src,ok:()=>heard.add(playlist(['cue'])[0].src)}));\nreturn {setLang,interrupt,destroy,guideSection"],
  ]],
  "word-pictures-80.js": ["function mountWordPictures(", [
    ["return {setLang,interrupt,destroy,guideSection", "if(window.BaaVoice) window.BaaVoice.muteWith(root,()=>{stop();navigation()});\nreturn {setLang,interrupt,destroy,guideSection"],
    ["cueState=type;", "cueState=type;\n if(window.BaaVoice)feedback.dataset.learnerCue=['retry','tap'].includes(type)?type:'';"],
    ["feedback.lang=lang;feedback.dir=lang==='ar'?'rtl':'ltr';", "feedback.lang=lang;feedback.dir=lang==='ar'?'rtl':'ltr';\n if(window.BaaVoice && type==='audio')return window.BaaVoice.errorRetry(feedback,lang);"],
  ]],
};
export const baaTargets = Object.freeze([entry, ...Object.keys(files).map(file => dir + file)]);

// Limit this page to the 34 requested Baa recordings.
const cues = ["b01", "b02", "b03", "b04", "b05", "b06", "b07", "b08", "b09", "b10", "b11", "retry", "tap", "start", "undo", "again", "dot", "remove", "search", "listenFirst", "writeFirst", "compare", "listenRetry", "tapImage", "listenThenRetry", "finishBaa", "findDot", "enrichCompare", "enrichCard", "enrichLook", "enrichSecret", "enrichPeer", "enrichSwap", "enrichBoard"];
const approved = cueMap('../');
const recordings = JSON.stringify(Object.fromEntries(cues.map(id => {
  const cue = approved[id];
  if (!cue?.text || !cue.src) throw Error('Missing Baa recording ' + id);
  return [id, cue];
}))).replaceAll('<','\\u003c');
const player = String.raw`<script data-m178-baa>
/* Baa: one user gesture per instruction. No microphone, scoring or answer storage here. */
(() => {
  'use strict';
  const bindings = new WeakMap();
  const audioStops = new WeakMap();
  const dictionary = ${recordings};
  let owner, clip, delay, serial = 0, shadow;
  let state = () => ({});
  const message = (text) => {
    const host = document.querySelector('dialog[open]') || document.body;
    const feedback = document.createElement('span');
    feedback.setAttribute('role', 'alert');
    feedback.className = 'baaVoiceError';
    feedback.textContent = text;
    host.append(feedback);
    setTimeout(() => feedback.remove(), 3800);
  };
  const css = [
    ':is(button[data-baa-cue],button[data-baa-question-cue]){box-sizing:border-box!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;vertical-align:middle!important;padding:0!important;border-radius:50%!important;border:1px solid #573bc4!important;min-height:0!important;min-width:0!important;width:clamp(36px,5.2dvh,46px)!important;height:clamp(36px,5.2dvh,46px)!important;max-width:none!important;flex:none!important;background:#6345cc!important;color:#fff!important;box-shadow:0 3px #40299a!important;position:relative;cursor:pointer;line-height:1.25;letter-spacing:0;margin-inline-end:10px!important}',
    ':is(button[data-baa-cue],button[data-baa-question-cue]) svg{display:inline-block!important;flex:none;width:21px!important;height:21px!important;margin:0!important;pointer-events:none}',
    'button[data-baa-cue][data-ar]::after{content:"ع";position:absolute;right:-3px;bottom:-3px;font:700 12px/16px UI,sans-serif;color:#2c2268;background:#fff6db;border-radius:12px;width:16px;height:16px;box-shadow:0 0 0 1px #7760d9}',
    ':is(button[data-baa-cue],button[data-baa-question-cue]):focus-visible{outline:3px solid #eda332!important;outline-offset:3px}',
    'button[data-baa-active]{box-shadow:0 0 0 3px white,0 0 0 6px #6047c8!important}',
    'button[data-baa-active]:not(#picture){background:#352480!important;color:white!important;position:relative}',
    'button[data-baa-active]:not(#picture) svg:first-of-type{visibility:hidden!important}',
    'button[data-baa-active]:not(#picture)::before{content:"";position:absolute;inset:50% auto auto 50%;translate:-50% -50%;width:14px;height:14px;background:currentColor;border-radius:3px}',
    'button[data-baa-active] span{visibility:hidden}',
    'button[data-baa-active]#picture span,.diagnostic button[data-baa-active]#picture .scenePic{visibility:visible!important}',
    ':is(button[data-baa-cue],button[data-baa-question-cue])[hidden]{display:none!important}',
    '.baaVoiceError{position:fixed;bottom:12%;left:50%;transform:translateX(-50%);padding:8px 18px;background:#2a234c;border-radius:12px;color:white;z-index:10000;font:600 15px/1.5 UI,sans-serif}',
    '.diagnostic #sound[hidden]{display:none!important}.diagnostic #peerVoice[hidden]{display:none!important}.diagnostic #peerVoice svg{width:24px;height:24px}',
    '.diagnostic .actions:has(#peerVoice:not([hidden])){gap:7px;flex-wrap:wrap}',
    '.diagnostic .actions:has(#peerVoice:not([hidden])) button{padding-inline:clamp(8px,1.2vw,16px)!important}',
    '@media(max-width:540px){.diagnostic .actions:has(#peerVoice:not([hidden])) button{font-size:17px!important;padding-inline:6px!important;gap:4px!important}.diagnostic .actions:has(#peerVoice:not([hidden])) svg{width:18px!important}}',
    '.studio80 .penUpper>span:has([data-baa-cue]){display:inline-flex;align-items:center;gap:4px;white-space:normal}',
    'button[data-baa-secondary]{width:32px!important;height:32px!important;box-shadow:none!important;margin:0 4px!important}',
    ':is(#feedback,#status):has(button[data-baa-secondary]) > svg{display:none!important}',
    ':is(#feedback,#hint,#message,#response,#status,.msg):has(button[data-baa-secondary]){height:auto!important;min-height:34px;flex-wrap:wrap!important}',
    ':is(#feedback,#status):has(.baaIssue){display:flex!important;align-items:center;justify-content:center;flex-wrap:wrap!important;gap:6px!important;height:auto!important;min-height:36px!important}',
    '.baaIssue{display:inline-flex;align-items:center;gap:3px;white-space:nowrap}',
    '.fpNote:has([data-baa-cue]){height:auto;min-height:40px}',
  ].join('\n');
  function addStyle(root) {
    if (root.querySelector('style[data-baa-voice]')) return;
    const style = document.createElement('style');
    style.dataset.baaVoice = '';
    style.textContent = css;
    (root.head || root).append(style);
  }
  function bind(button, resolve) {
    if (!button) return;
    bindings.set(button, resolve);
    button.setAttribute('aria-pressed','false');
  }
  // A native dialog closed inside a shadow root does not send its close event
  // to document. Its open attribute still changes when dismissed by the OS.
  function unavailable(button) {
    return !button.isConnected || button.closest('[hidden],dialog:not([open])');
  }
  function stop() {
    ++serial;
    clearTimeout(delay);
    if (clip) {
      clip.onended = clip.onerror = null;
      clip.pause();
      clip = null;
    }
    if (owner) {
      owner.removeAttribute('data-baa-active');
      owner.setAttribute('aria-pressed','false');
      if (owner.dataset.baaOriginalLabel) {
        owner.setAttribute('aria-label', owner.dataset.baaOriginalLabel);
        delete owner.dataset.baaOriginalLabel;
      }
      owner = null;
    }
  }
  function playOnly(button, request) {
    const same = button === owner;
    stop();
    if (same || !request || unavailable(button)) return;
    const queue = [request].flat().map(row => typeof row === 'string' ? {src:row} : row);
    if (!queue.length || queue.some(item => !item?.src)) return;
    // Pause the existing activity, including a recording started by the learner,
    // using that activity's own lifecycle rather than touching its media elements.
    window.Arem174?.stop();
    document.dispatchEvent(new CustomEvent('lessonclip', {detail:'start'}));
    const mute=audioStops.get(button.getRootNode());
    if(mute) mute();
    else if (typeof hush === 'function') hush();
    if (!button.isConnected) return;
    const job = ++serial;
    owner = button;
    owner.dataset.baaActive = '';
    owner.setAttribute('aria-pressed','true');
    if (button.hasAttribute('aria-label')) {
      button.dataset.baaOriginalLabel = button.getAttribute('aria-label');
      button.setAttribute('aria-label', ({ar:'إيقاف الصوت',en:'Stop audio',fr:'Arrêter le son'})[lang]);
    }
    function fail() {
      if (job !== serial) return;
      stop();
      message(({ar:'تعذّر تشغيل التسجيل.',en:'Audio unavailable.',fr:'Audio indisponible.'})[lang]);
    }
    function next() {
      if (job !== serial) return;
      if (unavailable(button) || document.hidden) return stop();
      const item = queue.shift();
      if (!item) return stop();
      try {
        clip = new Audio(item.src);
        clip.volume = item.vol ?? 1;
        clip.onerror = fail;
        clip.onended = () => {
          if (job !== serial) return;
          const done = item.ok || item.end;
          if (queue.length) delay = setTimeout(next, 250);
          else stop();
          done?.();
        };
        clip.play()?.catch(fail);
      } catch { fail(); }
    }
    next();
  }
  function requestFor(button) {
    const {current} = state();
    if (bindings.has(button)) return bindings.get(button)();
    if (button.dataset.baaCue) return dictionary[button.dataset.baaCue]?.src;
    if (button.matches('[data-a="cue"]') && current) {
      const name = current.kind === 'literacy' ? rdCue() : current.cue;
      return instructionList(true, name, button).map(([key]) => 'audio/' + key + '.mp3');
    }
    return undefined;
  }
  window.addEventListener('click', event => {
    const button = event.composedPath().find(e => e?.matches?.('button,a,[role=button],summary'));
    if (!button) return;
    if (!button.disabled && button.matches('button') &&
        (bindings.has(button) || button.hasAttribute('data-baa-cue') || button.matches('[data-a="cue"]'))) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return playOnly(button, requestFor(button));
    }
    if (owner) stop();
  }, true);
  for (const name of ['pagehide', 'hashchange']) window.addEventListener(name, stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  document.addEventListener('close', stop, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') stop(); }, true);
  function attach(heading, id) {
    if (!heading || !id) return;
    const currentButton = heading.querySelector('button[data-baa-cue]');
    if (currentButton?.dataset.baaCue === id && currentButton.dataset.baaLang === state().lang) return;
    currentButton?.remove();
    const button = document.createElement('button');
    const ui = state().lang || 'ar';
    button.type = 'button';
    button.dataset.baaCue = id;
    button.dataset.baaLang = ui;
    if (!/^b\d\d$/.test(id)) button.dataset.baaSecondary='';
    button.setAttribute('aria-pressed','false');
    const label = (id === 'b02'
      ? {ar:'سماع تعليمة التلوين',en:'Play colouring instructions',fr:'Écouter la consigne de coloriage'}
      : heading.id==='status' && state().current?.mode==='baaPaint'
        ? {ar:'سماع التلميح',en:'Play hint',fr:'Écouter l’indice'}
        : {ar:'سماع التعليمة',en:'Play instruction in Arabic',fr:'Écouter la consigne en arabe'})[ui];
    if (ui !== 'ar') button.dataset.ar = '';
    button.setAttribute('aria-label', label);
    button.title = label;
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M11 4 5 9H2v6h3l6 5Z M15 9q3 3 0 6 M18 5q7 7 0 14"/></svg>';
    heading.prepend(button);
  }
  function errorRetry(node,ui) {
    const prompt = document.createElement('span');
    const i = ['ar','en','fr'].indexOf(ui);
    node.lang=ui;
    node.dir=ui==='ar'?'rtl':'ltr';
    prompt.className='baaIssue';
    prompt.textContent=['حَاوِلْ مَرَّةً أُخْرَى.','Try again.','Essaie encore.'][i];
    node.replaceChildren(['تَعَذَّرَ السَّمَاعُ. ','Audio unavailable. ','Son indisponible. '][i],prompt);
    attach(prompt,'retry');
  }
  const observer = new MutationObserver(sync);
  const childObserver = new MutationObserver(sync);
  const watch = {childList:true,subtree:true,attributes:true,attributeFilter:['hidden','lang','open']};
  function sync() {
    const {current}=state();
    if (!window.document?.body || !current) return;
    if (owner && unavailable(owner)) stop();
    const inner = document.querySelector('#desk .lesson');
    const root = inner && Array.from(inner.children).find(node => node.shadowRoot)?.shadowRoot;
    if (root !== shadow) {
      childObserver.disconnect();
      shadow = root;
      if (root) { addStyle(root); childObserver.observe(root,watch); }
    }
    const where = current.mode || current.kind;
    if (!current.comparison) {
      const ids = {wordPictures:'b01',baaPaint:'b02',baaRepair:'b03'};
      if (root && ids[where]) {
        const heading = root.querySelector('#instruction');
        if (where !== 'wordPictures' || !heading?.matches('.solved,.model')) attach(heading,ids[where]);
      }
      if (root && where === 'roles') attach(root.querySelector('#setupHeading'),'b09');
      const titles = {order:'b04',combine:'b05',targetB:'b06'};
      if (titles[where]) attach(inner?.querySelector('.title h1'), titles[where]);
      if (where === 'makeB' || where === 'penB') attach(inner?.querySelector('.fpTitle'),where === 'makeB'?'b07':'b08');
      const dialog = document.querySelector('dialog.writing80[open]');
      if (dialog && where === 'worksheet') {
        const hidden = dialog.querySelector('.ex80').style.visibility === 'hidden';
        attach(dialog.querySelector('.penUpper>span'),hidden?'b11':'b10');
      }
    }
    if ((where==='wordPictures' || where==='pictureMatch') && root) {
      const note=root.querySelector('#feedback');
      if (note?.dataset.learnerCue) attach(note,note.dataset.learnerCue);
    }
    if (where==='baaPaint' && root) {
      const note=root.querySelector('#status');
      if (['start','undo','again','dot','remove','search'].includes(note?.className)) attach(note,note.className);
    }
    if (where==='baaRepair' && root) {
      const note=root.querySelector('#status');
      if (note?.dataset.learnerCue) attach(note,note.dataset.learnerCue);
    }
    if (where==='prior') {
      const q=inner?.querySelector('#question');
      const qBtn=q?._baaQuestionBtn;
      if (q&&qBtn&&!qBtn.hidden&&q.firstChild!==qBtn) q.prepend(qBtn);
      const note=inner?.querySelector('#hint[data-learner-cue="tapImage"]:not([hidden])');
      if (note) attach(note,'tapImage');
    }
    if (where==='listenAll' && root) {
      const note=root.querySelector('#response.retry');
      if (note?.textContent.trim()==='اِسْتَمِعْ مَرَّةً أُخْرَى، ثُمَّ حَاوِلْ.') attach(note,'listenThenRetry');
    }
    if (where==='baaRepair' && root) attach(root.querySelector('#finish[open] p'),'finishBaa');
    if (where==='reply11' || where==='story') {
      const note=root?.querySelector(where==='reply11'?'#feedback':'#message.retry');
      if (note && !note.closest('.sr,[aria-hidden="true"],[hidden]') &&
          ['حَاوِلْ مَرَّةً أُخْرَى.','Try again.','Essaie encore.'].includes(note.textContent.trim())) attach(note,'retry');
    }
    if (current.ch===4 && inner) {
      const note=inner.querySelector('#game p');
      const ids={secret:note?.matches('.secretHint')?'enrichLook':'enrichSecret',swap:'enrichSwap',hidden:'enrichPeer',peer:'enrichCard',board:'enrichBoard'};
      if (note && ids[where]) attach(note,ids[where]);
    }
    const translated = {
      enrichCompare:['قَارِنْ خَطَّكَ بِالْمِثَالِ.'],
      findDot:['اِبْحَثْ عَنِ الْبَاءِ وَنُقْطَتِهَا.'],
      retry:['Try again.','Essaie encore.'],
      listenFirst:['Press Listen first.','Appuie d’abord sur Écouter.'],
      writeFirst:['Write first.','Écris d’abord.'],
      compare:['Compare your writing with the model.','Compare ton écriture au modèle.']
    };
    for (const note of inner?.querySelectorAll('.msg,.fpNote') || []) {
      const line=note.textContent.trim();
      if (!line) continue;
      const id=Object.keys(translated).find(k=>dictionary[k]?.text===line||translated[k].includes(line));
      if(id) attach(note,id);
    }
    const cue = inner?.querySelector('[data-a="cue"]');
    if (cue && !cue.hasAttribute('aria-pressed')) cue.setAttribute('aria-pressed','false');
  }
  window.BaaVoice = Object.freeze({bind,stop,errorRetry,connect:fn=>{state=fn},muteWith:(root,pause)=>audioStops.set(root,pause)});
  addStyle(document);
  observer.observe(document.documentElement,watch);
  window.addEventListener('pagehide',()=>{observer.disconnect();childObserver.disconnect();shadow=null});
  window.addEventListener('pageshow',()=>{observer.observe(document.documentElement,watch);sync()});
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',sync,{once:true});
  else queueMicrotask(sync);
})();

</script>`;

function bindScript(file, text) {
  const [signature, edits] = files[file];
  const start = text.indexOf(signature);
  if (start === -1) return null;
  if (text.includes('window.BaaVoice')) return text;
  // Earlier editions predate the role-specific playlist and explicit
  // instruction history. Never install a callback with unresolved names.
  if (file === 'talk.js' && !text.includes('function playlist(')) return null;
  if (file === 'discover.js' && !text.includes('heardCue=')) return null;
  for (const [from, to] of edits) {
    const i = text.indexOf(from, start);
    if (i === -1 || text.indexOf(from, i + from.length) !== -1)
      return null;
    text = text.slice(0, i) + to + text.slice(i + from.length);
  }
  return text;
}

// The archive serves both inline controllers and individual files. Keep
// the same order and the audience-specific sections in either delivery path.
export function withBaaCues(name, html) {
  if (!baaTargets.includes(name)) return html;
  if (name !== entry) return bindScript(name.slice(dir.length), html) ?? html;
  if (html.includes('<script data-m178-baa>')) return html;
  // The build verifies all controllers. If an unexpected edition arrives
  // at request time, keep the previously authorized page intact.
  let compatible = true;
  const page = html.replace(/<script>([\s\S]*?)<\/script>/g, (tag, body) => {
    const file = Object.keys(files).find(f => body.includes(files[f][0]));
    if (!file) return tag;
    const script = bindScript(file, body);
    if (script === null) { compatible = false; return tag; }
    return '<script>' + script + '</script>';
  });
  const marker = '<script data-m174-player>';
  const i = page.indexOf(marker);
  const end = page.indexOf('</script>', i);
  if (!compatible || i === -1 || end === -1) return html;
  const offset = end + '</script>'.length;
  return page.slice(0, offset) + '\n' + player + page.slice(offset);
}
