// The unit shares classroom.js. Only the greetings page requests this version.
// Keep each drawing inside the page, with the same lifetime as the work marks.
export const boardVersion = 'greetings-baa-attempts-1';

const begin = 'function write(l){';
const init = 'const history=examples.map(()=>[]);';
const select = 'ex=j;ink=history[j];hidden=false;';
const toggle = 'if(hidden){ink=[]}else if(ink.length)history[ex]=ink;else ink=history[ex];';
const undo = 'ink.pop();draw()';
const clear = 'ink.length=0;draw()';

const session = `const baaAttempts=baaExamples.map(()=>({trace:[],memory:[]}));
 window.resetBaaAttempts=()=>{
  for(const attempt of baaAttempts){
   attempt.trace.length=0;
   attempt.memory.length=0;
  }
 };
 `;

// The array displayed by draw() is also the only target of input, undo and
// clear. Stop an interrupted pointer before it can continue on another sheet.
export function withWritingAttempts(source) {
  if (!source.includes('const baaExamples=') || source.includes('const baaAttempts=')) return source;
  if (![begin,init,select,toggle,undo,clear].every(part => source.includes(part))) {
    throw Error('Unexpected greetings writing board');
  }
  return source
    .replace(begin, session + begin)
    .replace(init, `const attempts=l===1?baaAttempts:null;
  const history=attempts?null:examples.map(()=>[]);`)
    .replace(select, 'active=null;ex=j;hidden=false;ink=attempts?attempts[j].trace:history[j];')
    .replace(toggle, `active=null;
   if(attempts)ink=hidden?attempts[ex].memory:attempts[ex].trace;
   else ` + toggle)
    .replace(undo, 'active=null;' + undo)
    .replace(clear, 'active=null;' + clear);
}

export function withWritingSession(source) {
  const reset = "if(a==='clear'){pop.close();done.clear();scores.clear();";
  if (source.includes('window.resetBaaAttempts?.()')) return source;
  return source.replace(reset, reset + 'window.resetBaaAttempts?.();');
}

export function withWritingPage(html) {
  // Some releases inline the exercise, others leave a deferred script.
  const url = /(<script\b[^>]*?\bsrc=["']\.\.\/classroom\.js)(?:\?[^"']*)?(["'])/;
  const page = html.replace(url, '$1?v=' + boardVersion + '$2');
  return withWritingSession(withWritingAttempts(page));
}
