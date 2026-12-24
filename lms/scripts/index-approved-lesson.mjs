// Release step for the approved unit, never the trial. Run on a trusted author checkout.
// node lms/scripts/index-approved-lesson.mjs <site-root> <approval.json> [new-unit-cover.webp]
// The merge runner supplies the confirmed unit and lesson metadata in approval.json:
// { level, unit, unitTitle, approvedLesson, lessonTitle, letter, letterName,
//   approvedUnitUrl (canonical, trailing slash), projectId, commit, release }
// where release = {status, projectId, url} comes from the successful site deployment.
// The SQL result must contain the matching lesson and no trial links. Repeat after
// any approved change that affects the lesson's plan, not after a trial publish.
// Send stdout as one statement through the academy's existing admin SQL connection.
// A first release needs the cover, subsequent lessons inherit that row's cover and access mode.
// No service credentials in the dashboard and no schema or student-data changes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';
import { normalizeTerm, partTitles } from '../lib/curriculum-units.js';

const [root, receipt, cover] = process.argv.slice(2);
assert(root && receipt, 'Expected the approved unit checkout and release receipt');
const read = path => readFileSync(path, 'utf8');
const {
  level, unit, unitTitle, approvedLesson:id, lessonTitle:title, letter, letterName,
  approvedUnitUrl:url, projectId, commit, release
} = JSON.parse(read(receipt));
const config = JSON.parse(read(resolve(root,'.openai/hosting.json')));
assert.equal(level,1);
assert(Number.isInteger(unit) && unit >= 1 && unit <= 9);
assert(Number.isInteger(id) && id >= 1 && id <= 28);
assert([unitTitle,title,letterName,letter].every(s => typeof s === 'string' && s.trim()));
assert.equal([...letter].length,1);
assert.equal(release.status,'succeeded');
assert.equal(projectId,config.project_id);
assert.equal(projectId,release.projectId);
assert.equal(url,release.url.replace(/\/$/,'')+'/');
assert(/^https:\/\/[a-z0-9-]+\.glossyhill18\.chatgpt\.site\/$/.test(url));
const git = (...args) => execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim();
assert.equal(git('rev-parse','HEAD'),commit);
assert.equal(git('status','--porcelain','--',config.static.directory),'');
const dir = resolve(root,config.static.directory);
const home = read(join(dir,'index.html'));
const fromPlan = (scripts, expression) => {
  const source=scripts.map(f => read(join(dir,f))).join('\n;');
  return JSON.parse(runInNewContext(source+'\n;JSON.stringify('+expression+')',{}, {timeout:1000}));
};

// The first two units use different renderers. Their verified directory is
// versioned with the release, outside the static site. Never read a trial export.
let path='lesson'+id+'/', sheet=path+'writing'+id+'.pdf';
let parts;
assert(id<=4 ? unit===1 : id<=7 ? unit===2 : unit>=3);
if(unit<=2) {
  assert.equal(git('status','--porcelain','--','approved-parts.json'),'');
  const entries=JSON.parse(git('show','HEAD:approved-parts.json'));
  assert.deepEqual(entries.map(row=>row.id),unit===1?[1,2,3,4]:[5,6,7]);
  const entry=entries.find(row=>row.id===id);
  assert(entry && entry.letter===letter && normalizeTerm(entry.title)===normalizeTerm(title));
  assert.equal(normalizeTerm(entry.letterName),normalizeTerm(letterName));
  ({path,sheet,sessions:parts}=entry);
  if(unit===1){
    assert.equal(path,['greetings/','introductions/','lesson.html?lesson=3','lesson.html?lesson=4'][id-1]);
    assert(/^[\w/-]+\.pdf$/.test(sheet) && !sheet.startsWith('/'));
  } else {
    assert.equal(path,'lesson'+id+'/');
    assert.equal(sheet,path+['dal','taa','kaf'][id-5]+'-paper.html');
    assert(home.includes('src="unit.js"') && home.includes('src="content.js"'));
    assert(read(join(dir,'unit.js')).includes("'./lesson' + item.id + '/'"));
    assert(new RegExp('"id"\\s*:\\s*'+id+'\\s*,').test(read(join(dir,'content.js'))));
    const actual=fromPlan(['recordings.js',path+'plan.js',path+'curriculum.js'],
      'exercises.map(list=>list.map(({number,title,steps})=>({number,title,hash:steps[0].path})))');
    assert.deepEqual(parts.map(s=>s.items),actual,'Directory differs from published exercises');
  }
} else {
  assert(read(join(dir,path,'index.html')).includes('src="plan.js"'));
  const {activities,chapters}=fromPlan([path+'plan.js'],'{activities,chapters}');
  parts=chapters.map((label,i)=>({
    number:i+1,title:label,
    items:activities.filter(a=>a.s===i+1).map(a=>({number:a.local,title:a.title,hash:a.path})),
  }));
  assert.equal(parts.flatMap(s=>s.items).length,activities.length);
}
if(unit!==2)assert(home.includes('href="'+path+'"'), 'Lesson not merged on unit home');
const screen=path.endsWith('/') ? path+'index.html' : path.split('?')[0];
assert(read(join(dir,screen)).includes('<html'));
if(sheet.endsWith('.pdf')) assert.equal(readFileSync(join(dir,sheet)).subarray(0,5).toString(),'%PDF-');
else assert(read(join(dir,sheet)).includes('<html'));

assert.equal(parts.length,partTitles.length,'Expected four learning parts');
const sessions=parts.map((part,i)=>{
  const number=i+1;
  assert.equal(part.number ?? number,number);
  assert.equal(normalizeTerm(part.title),normalizeTerm(partTitles[i]),'Wrong part title or order');
  assert(Array.isArray(part.items) && part.items.length>0);
  const items=part.items.map(({title,hash,number:local},n)=>{
    assert.equal(local,n+1);
    assert(typeof title==='string' && title.trim());
    if(unit===1)assert.equal(hash,'#p'+number+'-t'+local);
    else if(unit===2)assert(new RegExp('^#'+id+'/[ps]'+number+'/[a-zA-Z0-9-]+$').test(hash));
    else assert.equal(hash,'#'+id+'/s'+number+'/t'+local);
    return {number:local,title,hash};
  });
  return {number,title:partTitles[i],items};
});
const hashes=sessions.flatMap(s=>s.items.map(a=>a.hash));
assert.equal(new Set(hashes).size,hashes.length,'Duplicate activity link');
const lesson={id,path,sheet,title,letter,letterName,sessions};
const quote=x=>"'"+x.replaceAll("'","''")+"'";
const img=cover ? readFileSync(cover) : null;
if(img){
  assert.equal(img.toString('ascii',0,4),'RIFF');
  assert.equal(img.toString('ascii',8,12),'WEBP');
  assert(img.toString('base64').length<=200000);
}
// Never substitute a trial host, lose other lessons, or move an ID between units.
// An empty result means stop and reconcile the current ledger.
const table='public.admin_curriculum_units';
const coverSql=img?quote(img.toString('base64')):'current_unit.cover_webp';
const sql=`with approved as (select ${quote(JSON.stringify(lesson))}::jsonb as lesson)
insert into ${table} as catalog(level_no,unit_no,title,site_url,restricted,cover_webp,lessons)
select 1,${unit},${quote(unitTitle)},${quote(url)},${img?'true':'current_unit.restricted'},${coverSql},jsonb_build_array(approved.lesson)
from approved ${img?'':'join '+table+' current_unit on current_unit.level_no=1 and current_unit.unit_no='+unit}
where not exists (
  select 1 from ${table} other, jsonb_array_elements(other.lessons) as old
  where other.level_no=1 and other.unit_no<>${unit} and (old->>'id')::int=${id}
)
on conflict (level_no,unit_no) do update set lessons=(
  select jsonb_agg(entry order by (entry->>'id')::int) from (
    select value as entry from jsonb_array_elements(catalog.lessons) where (value->>'id')::int<>${id}
    union all select excluded.lessons->0
  ) retained
)
where catalog.site_url=excluded.site_url and catalog.title=excluded.title
returning level_no,unit_no,title,site_url,restricted,jsonb_array_length(lessons) as total,lessons;`;
process.stdout.write(sql+'\n');
