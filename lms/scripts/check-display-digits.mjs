// No bundler or runtime dependencies. Run before both Vercel builds and before asset publication.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, relative, extname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const eastern = /[\u0660-\u0669\u06f0-\u06f9]/;
const htmlEntity = /&#(?:x0*6[6f][0-9]|0*(?:163[2-9]|164[01]|177[6-9]|178[0-5]));?/i;
const unsafeEscape = /\\u(?:06[6f]\d|\{0*6[6f]\d\})/i;
const localeCalls = /\b(?:toLocale(?:Date|Time)?String|Intl\.(?:DateTime|Number|RelativeTime)Format)\s*\(\s*([^)]*)/g;
const forcedLatin = /\bnumberingSystem\s*:\s*['"]latn['"]/;

export function problems(source) {
  const hits = [];
  function flag(pos, reason) {
    hits.push([source.slice(0,pos).split('\n').length,reason]);
  }
  for (const [check,why] of [
    [eastern,'non-Latin digit'], [htmlEntity,'numeric entity'],
    [/\b(?:arabic-indic|persian)\s*(?:[;)}]|!important)|-nu-arab(?:ext)?\b|numberingSystem\s*:\s*['"]arab(?:ext)?['"]/i,'non-Latin numbering system'],
    [/\\0{0,3}6[6f]\d(?:\s|['"])/i,'CSS digit escape'],
  ]) {
    const match = check.exec(source);
    if (match) flag(match.index,why);
  }
  // Allow the exact matching ranges used to accept/search/convert input.
  const stripped = source.replace(/\\u0660-\\u0669|\\u06f0-\\u06f9/gi,'             ');
  const escaped = unsafeEscape.exec(stripped);
  if (escaped) flag(escaped.index,'escaped digit');
  for (const match of source.matchAll(localeCalls)) {
    const args = match[1];
    const arg = args.split(',')[0].trim();
    const latin = value => /^(?:en|fr|sv)(?:-[a-z]{2})?$|-nu-latn$/i.test(value);
    const locales = Array.from(arg.matchAll(/['"]([^'"]+)['"]/g), m=>m[1]);
    if (forcedLatin.test(args)) continue;
    if (locales.length && locales.every(latin) && /^['"]/.test(arg) && !arg.includes('+')) continue;
    if (/^[\w.]+\s*===?\s*['"]\w+['"]\s*\?\s*['"][\w-]+['"]\s*:\s*['"][\w-]+['"]$/.test(arg) && locales.slice(1).every(latin)) continue;
    if (/^\w+$/.test(arg) && new RegExp('\\bconst '+arg+'\\s*=\\s*[\'"](?:en|fr|sv)(?:-[a-z]{2})?[\'"]\\s*;', 'i').test(source)) continue;
    flag(match.index,'set an explicit Latin numbering system');
  }
  return hits;
}

function check(paths) {
  let count=0, failures=0;
  function visit(path) {
    if (statSync(path).isDirectory()) {
      for (const entry of readdirSync(path)) {
        if (!['node_modules','.next','.git','dist','coverage','__tests__'].includes(entry)) visit(resolve(path,entry));
      }
      return;
    }
    if (!/^\.(?:[mc]?[jt]sx?|html?|css|scss|svg|json|mdx?|webmanifest|txt)$/i.test(extname(path)) ||
        /\.(test|spec)\.[mc]?[jt]sx?$/.test(path)) return;
    count++;
    for (const [line,reason] of problems(readFileSync(path,'utf8'))) {
      console.error(relative(process.cwd(),path)+':'+line+' — '+reason+' (use 0-9)');
      failures++;
    }
  }
  paths.forEach(visit);
  console.log('Display digits 0-9: '+count+' source files, '+failures+' violations.');
  if (failures) process.exitCode=1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const paths = process.argv.slice(2);
  const root = fileURLToPath(new URL('../',import.meta.url));
  if (paths[0] === '--assessment') check(['src','public','api','index.html','plan.html'].map(p=>resolve(root,'..',p)));
  else if (paths.length) check(paths.map(p=>resolve(p)));
  else check(['app','components','contexts','lib','public','content','translations'].map(p=>resolve(root,p)));
}
