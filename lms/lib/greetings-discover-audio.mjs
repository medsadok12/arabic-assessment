// Lesson 1, part 3, exercise 1. The picture, text, start and replay all use
// the same key. Keep the cue and all word/syllable files in audio/discover/.
const oldPath = "const path=k=>'audio/discover/'+k+'.wav';";
const newPath = "const path=k=>k==='greeting'?'audio/anas-l01/morning-fusha.mp3':'audio/discover/'+k+'.wav';";
const intro = "const key=()=>!card&&phase<=0?'greeting':row().word;";

export function withDiscoverAudio(name, source) {
  if (name !== '1/greetings/discover.js' && name !== '1/greetings/index.html') return source;
  const start = source.indexOf('function mountDiscover(');
  if (start < 0 || start !== source.lastIndexOf('function mountDiscover(')) return source;
  // The external source contains a literal </script> inside the JSON template.
  // Use the two adjacent declarations, independent of any guide or HTML markup.
  const signature = oldPath + '\n' + intro;
  const at = source.indexOf(signature, start);
  if (at < 0 || at !== source.lastIndexOf(signature) || source.slice(start, at).includes('\nfunction mount')) return source;
  return source.slice(0, at) + newPath + source.slice(at + oldPath.length);
}
