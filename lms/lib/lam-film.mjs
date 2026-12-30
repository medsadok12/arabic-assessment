// The Lam and Alif lessons share an HTML route. Only Lam has this film.
import { dialoguePlayer, dialogueStyles } from './introductions-film.mjs';

export const lamMovie = '1/lam-dialogue-1270e156ef3d.mp4';
export const lamPoster = '1/lam-dialogue-9c15d4af58bd.webp';
export const lamMedia = {
  [lamMovie]: '1270e156ef3dc28d5f256963fcf1b239b4f53b1dc03431a59c06674c88be811c',
  [lamPoster]: '9c15d4af58bdccf76f39da71e24207de221f3e073da19504e7b51203af2bd51b',
};

export function withLamMedia(assets) {
  const next = {...assets};
  for (const [name, id] of Object.entries(lamMedia)) next[name] = [id,id];
  return next;
}

const player = dialoguePlayer({
  lam:true, movie:lamMovie.slice(2), poster:lamPoster.slice(2),
  cuts:[0,78/24,164/24,240/24],
});

// Keep the listening prompt, reveal action, transcript and completion control
// in the original lesson columns. No changes to the following speaker quiz.
const layout = `<style data-lam-film>
.task:has(> #work .lam-film-duo){gap:clamp(6px,1.6dvh,18px)}
#work:has(.lam-film-duo) + #feedback:empty{display:none}
#work.listen .lam-film-duo{gap:clamp(15px,4vw,60px)}
#work.listen .lam-film-duo .class-film-frame{
  flex:none;height:auto;width:clamp(140px,min(47vw,calc((var(--body) - 154px)*1.5)),960px)
}
#work .lam-film-duo>.stack{width:min(40vw,540px);gap:clamp(10px,2dvh,22px)}
#work .lam-film-duo .class-film-error{font:700 14px/1.3 var(--ui);color:#9a301a}
#work .lam-film-duo .transcript{font-size:clamp(19px,min(2.04vw,3.4dvh),34px);line-height:1.55}
@media(max-width:950px){
 #work .lam-film-duo .class-film-controls button{width:36px;height:36px}
 #work .lam-film-duo .class-film-controls [data-turn="0"]{width:auto;padding-inline:9px;font-size:14px}
}
@media(max-width:720px),(max-aspect-ratio:4/5){
 #work.listen .lam-film-duo{gap:clamp(8px,1.7dvh,16px);flex-direction:column}
 #work.listen .lam-film-duo .class-film-frame{width:clamp(138px,min(85vw,calc((var(--body) - 296px)*1.5)),600px)}
 #work.listen .lam-film-duo:has(.transcript) .class-film-frame{width:clamp(114px,min(80vw,calc((var(--body) - 362px)*1.5)),550px)}
 #work .lam-film-duo>.stack{width:100%;gap:8px}
 #work .lam-film-duo .transcript{width:auto;max-width:100%;font-size:clamp(16px,min(4.7vw,2.6dvh),25px);line-height:1.42;padding:.28em .65em}
 #work .lam-film-duo .transcript p+p{margin-top:2px;padding-top:2px}
 #work .lam-film-duo :is(.spoken,.reveal){min-height:34px;padding:3px 10px;font-size:16px}
}
@media(max-height:560px) and (orientation:landscape){
 #work.listen .lam-film-duo{flex-direction:row;gap:3vw}
 #work.listen .lam-film-duo .class-film-frame,
 #work.listen .lam-film-duo:has(.transcript) .class-film-frame{width:clamp(115px,min(39vw,calc((var(--body) - 97px)*1.5)),350px)}
 #work .lam-film-duo>.stack{width:48vw;gap:6px}
 #work .lam-film-duo .class-film-controls{display:flex;gap:4px}
 #work .lam-film-duo .class-film-controls button{height:30px;width:30px;font-size:14px}
 #work .lam-film-duo .class-film-controls [data-turn="0"]{width:auto;padding-inline:6px;font-size:12px}
 #work .lam-film-duo .transcript{padding:.15em .4em;font-size:clamp(14px,3.85dvh,19px);line-height:1.35}
 #work .lam-film-duo .transcript p+p{margin:0;padding:0}
 #work .lam-film-duo :is(.spoken,.reveal){min-height:28px;padding:2px 8px;font-size:14px}
 .task:has(> #work .lam-film-duo){padding-block:2px 4px;gap:4px}
}
</style>`;

export function withLamFilm(name,bytes,params) {
  if(name!=='1/lesson.html')return bytes;
  const lesson=params.get('lesson');
  if(lesson && lesson!=='3')return bytes;
  const original=bytes.toString('utf8');
  if(original.includes('<script data-lam-film>'))return bytes;
  if(!original.includes('</head>')||!original.includes('</body>'))throw Error('Lam page structure changed');
  return Buffer.from(original
    .replace('</head>',()=>dialogueStyles+'\n'+layout+'\n</head>')
    .replace('</body>',()=>player+'\n</body>'));
}
