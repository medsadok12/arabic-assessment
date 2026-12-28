// An opt-in version of the shared board for Lesson 2 only.
// Use on introductions/index.html and the requested version of classroom.js.
export const mimBoardVersion = 'introductions-mim-attempts-1';

// Original worksheet shapes and coordinates. Only these three marked models
// occur on the seven-model board. Never draw them in memory mode.
const marks = ` // Lesson 2. Use the worksheet's own Naskh marks, centred at the trace locations.
 const mimMarks={
   fatha:'M-22 12.5 -20.8 2.2C-10.7 -1.2 -2.1 -4.1 5 -6.5C12.1 -8.9 17.7 -10.9 21.8 -12.5L22 -9.9C22 -5.9 20.1 -3.1 16.4 -1.4C12 0.6 6.7 2.9 0.3 5.2C-6.1 7.5 -13.5 10 -22 12.5ZM-22 12.5',
   kasra:'M-22 12.5 -20.8 2.2C-10.7 -1.2 -2.1 -4.1 5 -6.5C12.1 -8.9 17.7 -10.9 21.8 -12.5L22 -10.1C22 -6 20.1 -3.1 16.4 -1.4C12 0.6 6.7 2.8 0.3 5.1C-6.1 7.5 -13.5 10 -22 12.5ZM-22 12.5',
   damma:'M-12.6 18.1C-16.5 18.1 -18.5 16.4 -18.5 12.9C-14.8 12.2 -11.4 11.2 -8.2 9.8C-4.9 8.5 -1.8 6.8 1.1 4.9C-4.1 2.5 -6.7 -0.8 -6.7 -5.1C-6.7 -8.4 -5.3 -11.5 -2.6 -14.1C0.2 -16.8 2.9 -18.1 5.6 -18.1C7.4 -18.1 8.9 -17.4 10 -15.8C12 -13.4 12.9 -9.7 12.9 -4.6C12.9 -3 12.6 -1.2 11.9 0.6L18.5 1.1C18.4 3.3 17.6 4.9 16.2 5.7C14.9 6.5 12.8 7 10 7L7.5 6.8C-0.1 14.3 -6.8 18.1 -12.6 18.1ZM6.6 -0.4 7 -1.5C7.5 -2.6 7.7 -3.5 7.7 -4.2C7.7 -6.2 7.3 -7.9 6.5 -9.3C5.7 -10.7 4.6 -11.4 3 -11.4C1.8 -11.4 0.7 -11 -0.3 -10.3C-1.2 -9.6 -1.6 -8.9 -1.6 -8.2C-1.6 -5.1 1.1 -2.5 6.6 -0.4ZM6.6 -0.4',
   yaDots:'M14.8 10.8C9.5 6.6 5.4 2.7 2.4 -0.9C5.2 -3.6 9.3 -7.8 14.7 -13.7C15.3 -13.2 16.6 -12 18.5 -10.1C20.4 -8.2 23.1 -5.5 26.5 -2.2C25.2 -0.4 23.6 1.5 21.7 3.7C19.8 5.9 17.5 8.3 14.8 10.8ZM-13.7 13.7C-19.4 9.1 -23.7 5.2 -26.5 2C-24.7 0.5 -22.8 -1.4 -20.8 -3.6C-18.7 -5.7 -16.5 -8.2 -14.1 -11C-13.6 -10.4 -12.3 -9.1 -10.3 -7.2C-8.3 -5.3 -5.7 -2.7 -2.4 0.4C-3.5 2.4 -5 4.5 -6.9 6.6C-8.9 8.8 -11.1 11.1 -13.7 13.7Z'
 };
 function drawMimMarks(ctx,form){
   const mark=(id,x,y)=>{
     ctx.save();ctx.translate(x,y);ctx.fillStyle='#7b8da3';
     ctx.fill(new Path2D(mimMarks[id]),'evenodd');ctx.restore()
   };
   switch(form){
   case 'مَا':mark('fatha',343,86);break;
   case 'مُو':mark('damma',359,82);break;
   case 'مِي':mark('kasra',363,249);mark('yaDots',195,311);break;
   }
 }
`;
const session = `const mimAttempts=mimExamples.map(()=>({trace:[],memory:[]}));
 window.resetMimAttempts=()=>{
  for(const attempt of mimAttempts){
   attempt.trace.length=0;
   attempt.memory.length=0;
  }
 };
 `;

export function withMimAttempts(source) {
  if (source.includes('const mimAttempts=') || !source.includes('const mimExamples=')) return source;
  // Keep the original lifecycle for other letters. Cancel a moving pointer
  // before swapping a list, undoing a line or clearing the active drawing.
  const replacements = [
    [' const mimExamples=',marks+' const mimExamples='],
    ['function write(l){',session+'function write(l){'],
    ['const history=examples.map(()=>[]);',`const twoModes=l===2;
  const history=twoModes?mimAttempts:examples.map(()=>[]);`],
    ['g.beginPath();g.arc(+start[1]',`if(twoModes)drawMimMarks(g,examples[ex][0]);
    g.beginPath();g.arc(+start[1]`],
    ['ex=j;ink=history[j];hidden=false;', 'if(twoModes)active=null;ex=j;hidden=false;ink=twoModes?history[j].trace:history[j];'],
    ['if(hidden){ink=[]}else if(ink.length)history[ex]=ink;else ink=history[ex];',
     `if(twoModes){active=null;ink=hidden?history[ex].memory:history[ex].trace}
   else if(hidden){ink=[]}else if(ink.length)history[ex]=ink;else ink=history[ex];`],
    ['ink.pop();draw()', 'if(twoModes)active=null;ink.pop();draw()'],
    ['ink.length=0;draw()', 'if(twoModes)active=null;ink.length=0;draw()'],
  ];
  let result=source;
  for (const [from,to] of replacements) {
    if(result.split(from).length!==2)throw Error('Unknown introductions writing board: '+from);
    result=result.replace(from,()=>to);
  }
  return result;
}

export function withMimSession(source) {
  if (!source.includes('function clearRun(){') || source.includes('window.resetMimAttempts?.()')) return source;
  return source.replace('function clearRun(){','function clearRun(){window.resetMimAttempts?.();')
    .replace('if(reset)delete cache[to];', "if(reset&&steps[to]?.kind==='writing')window.resetMimAttempts?.();if(reset)delete cache[to];");
}

export function withMimWritingPage(page) {
  const script=/(<script\b[^>]*?\bsrc=["']\.\.\/classroom\.js)(?:\?[^"']*)?(["'])/;
  return withMimSession(withMimAttempts(page.replace(script,'$1?v='+mimBoardVersion+'$2')));
}
