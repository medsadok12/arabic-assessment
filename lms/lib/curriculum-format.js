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

// Screen-only Markdown projection. Keep parseDocument and the PDF path stable.
// Cells remain plain strings; the React reader renders approved inline tokens.
export function parseDisplayDocument(markdown) {
  const lines = String(markdown || '').split(/\r?\n/);
  const blocks = [];
  function cells(line) {
    const input = line.trim(), values = [];
    let value = '', fence = 0;
    for (let at = 0; at < input.length; at++) {
      const char = input[at];
      if (char === '\\' && input[at + 1] === '|') { value += '|'; at++; continue; }
      if (char === '`') {
        let end = at + 1; while (input[end] === '`') end++;
        const width = end - at;
        if (fence === width) fence = 0; else if (!fence) fence = width;
        value += input.slice(at, end); at = end - 1; continue;
      }
      if (char === '|' && !fence) { values.push(value.trim()); value = ''; }
      else value += char;
    }
    values.push(value.trim());
    if (input.startsWith('|') && !values[0]) values.shift();
    if (values.length && !values.at(-1) && /(^|[^\\])\|$/.test(input)) values.pop();
    return values;
  }
  function separator(at) {
    if (at >= lines.length) return null;
    const values = cells(lines[at]);
    return (values.length > 1 || lines[at].includes('|')) && values.every(value => /^:?-{3,}:?$/.test(value)) ? values : null;
  }
  for (let at = 0; at < lines.length;) {
    const line = lines[at].trim();
    if (!line) { at++; continue; }
    const fenced = line.match(/^(`{3,}|~{3,})([^`]*)$/);
    if (fenced) {
      const content = []; const marker = fenced[1]; at++;
      while (at < lines.length && !new RegExp(`^${marker[0]}{${marker.length},}\\s*$`).test(lines[at].trim())) content.push(lines[at++]);
      if (at < lines.length) at++;
      blocks.push({ kind: 'code', text: content.join('\n') }); continue;
    }
    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) { blocks.push({ kind: 'heading', level: heading[1].length, text: heading[2].replace(/\s+#+\s*$/, '').trim() }); at++; continue; }
    if (/^([-*_])(?:\s*\1){2,}$/.test(line)) { blocks.push({ kind: 'rule' }); at++; continue; }
    const delimiters = separator(at + 1), headers = delimiters ? cells(line) : [];
    if (delimiters && headers.length === delimiters.length) {
      const rows = []; at += 2;
      while (at < lines.length && lines[at].trim()) {
        const row = cells(lines[at]);
        if (row.length !== headers.length) break;
        rows.push(row); at++;
      }
      blocks.push({ kind: 'table', headers, rows, alignments: delimiters.map(value => value.startsWith(':') && value.endsWith(':') ? 'center' : value.endsWith(':') ? 'right' : value.startsWith(':') ? 'left' : 'start') });
      continue;
    }
    const bullet = line.match(/^([-*+]\s+|\d+[.)]\s+)(.*)$/);
    if (bullet) {
      const ordered = /^\d/.test(bullet[1]), items = []; const start = ordered ? parseInt(bullet[1], 10) : undefined;
      while (at < lines.length) {
        const item = lines[at].trim().match(/^([-*+]\s+|\d+[.)]\s+)(.*)$/);
        if (!item || /^\d/.test(item[1]) !== ordered) break;
        items.push(item[2]); at++;
      }
      blocks.push({ kind: 'list', ordered, ...(ordered ? { start } : {}), items }); continue;
    }
    // Keep every source line, including malformed tables, visible as text.
    blocks.push({ kind: line.startsWith('> ') ? 'quote' : 'paragraph', text: line.replace(/^>\s?/, '') }); at++;
  }
  return blocks;
}
