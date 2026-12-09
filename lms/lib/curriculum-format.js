export function parseDocument(markdown) {
  return String(markdown||'').split(/\r?\n/).map(line=>line.trim()).filter(Boolean).map(line=>{
    if(/^#{1,6}\s/.test(line))return {kind:'heading',text:line.replace(/^#{1,6}\s+/,'')};
    if(/^[-*]\s/.test(line))return {kind:'bullet',text:line.slice(2)};
    return {kind:'paragraph',text:line};
  });
}
export function plainText(text) {
  return text.replace(/\[([^\]]+)\]\(([^)]+)\)/g,(_,label,url)=>/^https:\/\//i.test(url)?label+' ('+url+')':label);
}
export function wrapText(text, measure, width) {
  const lines=[];
  let current='';
  for(const word of String(text).split(/\s+/).filter(Boolean)){
    const combined=current?current+' '+word:word;
    if(measure(combined)<=width){current=combined;continue;}
    if(current){lines.push(current);current='';}
    if(measure(word)<=width){current=word;continue;}
    for(const letter of Array.from(word)){
      if(current && measure(current+letter)>width){lines.push(current);current='';}
      current+=letter;
    }
  }
  if(current)lines.push(current);
  return lines;
}
