// Check the private release itself, including audience-specific inline scripts.
// Keep media and user details out of build output. No writes to storage.
import { createHash } from 'node:crypto';
import { Script } from 'node:vm';
import { introductionsDelivery } from '../lib/introductions-delivery.mjs';
import { mimBoardVersion } from '../lib/mim-attempts.mjs';
import { introductionsPrintSources } from './introductions-print.mjs';
import { thumbnailSource } from './introductions-thumbnail.mjs';

const sha = data => createHash('sha256').update(data).digest('hex');
const root = '1/introductions/';
const print = {
  'docs/workbook.pdf':'52ad73d5a6752ce207bbb0637c14800290be74b1a4338f03daa0e8a01904e108',
  'docs/writing.pdf':'9bfd11378532528ae57531058f361d6b07259afbfe1fa11e06204ce5a1756e67',
  'docs/teacher.pdf':'277bc2ea813afc337d72074dadfebef5e14394a40faf9780d1b380a4227b50b7',
  'art/mim-print.png':'16b5695909c36de1f7c117c31fab3e65c106f9c472ba0839fb0d89f817ebbcc5',
};
function check(ok, subject) {
  if (!ok) throw Error('Check introductions: ' + subject);
}
function syntax(source, name) {
  try { new Script(source); } catch { throw Error('Check introductions script: ' + name); }
}

export async function verifyIntroductions(assets, download, pool) {
  const cache = new Map();
  async function read(id) {
    if (cache.has(id)) return cache.get(id);
    const bytes = await download(id);
    check(sha(bytes) === id, 'private source');
    if (bytes.length < 1048576) cache.set(id, bytes);
    return bytes;
  }
  const resource = (name, role) => ({name, id: assets[name][role]});
  async function render(name, role) {
    const r = resource(name, role);
    const version = name === '1/classroom.js' ? mimBoardVersion : null;
    const text = (await introductionsDelivery(r, read, version)).toString('utf8');
    if (name.endsWith('.js')) syntax(text, name);
    return text;
  }
  await pool(Object.keys(print), 2, async file => {
    const name = root + file;
    const [id, learner] = assets[name];
    check(file === 'docs/teacher.pdf' ? !learner : learner === id, 'document access ' + file);
    const original = file.endsWith('.png') ? thumbnailSource : introductionsPrintSources[name];
    if (id !== original) return; // Superseded editions are never patched.
    const output = await introductionsDelivery({name,id}, read);
    check(sha(output) === print[file], 'approved file ' + file);
    console.log('Introductions print verified', file, sha(output));
  });
  const names = ['1/classroom.js', '1/try.html', '1/try.js', '1/try.css',
    ...['index.html','content.js','activities.js','mim.js','lesson.js'].map(file => root + file)];
  await pool([...new Set(names.flatMap(name => assets[name]))],4,read);
  for (const role of [0,1]) {
    const label = role === 0 ? 'teacher' : 'learner';
    const content = await render(root+'content.js',role);
    const activities = await render(root+'activities.js',role);
    const mim = await render(root+'mim.js',role);
    const board = await render('1/classroom.js',role);
    const session = await render(root+'lesson.js',role);
    const html = await render(root+'index.html',role);
    check(sha(content) === '9c00616b6b04abafefa3bf203b44b0896b5e3be537d4cd9a6e9b35390fa25541', 'assessment');
    check(sha(activities) === 'ea8173e80aee84800b04ecbe7fa61d7f4e38a3abfc7ccef31758005156a48b66', 'conversation');
    check(sha(mim) === '1a2ff19c942c460c5aca46af6d3ec9c434a74f9404b52f1a900ae9cce918ca86', 'syllable selection');
    const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
    for (const [_,attrs,code] of scripts) {
      if (code.trim() && !/type=["'](?:application\/|text\/template)/i.test(attrs)) syntax(code, label);
    }
    const loaded = (file, text) => scripts.some(([,attrs]) =>
      attrs.match(/\bsrc=["']([^"']*)/i)?.[1].split('?')[0].split('/').at(-1) === file) ? text : html;
    const shown = loaded('content.js',content);
    const dialog = loaded('activities.js',activities);
    check(shown.includes('أَقْرَأُ مَ، مُ، مِ، مَا، مُو، مِي.') &&
      !shown.includes('بدّل الدميتين والاسمين') &&
      (role || shown.includes('يحتفظ كلّ طفل بدميته واسمها')), label+' checklist and guide');
    check(dialog.includes('يَبْدَأُ مَنْ أَجَابَ أَوَّلًا.') &&
      dialog.includes('const starter = r===0 ? 0 : 1;'),label+' switch roles');
    const split = loaded('mim.js',mim);
    check(dialog.includes("case 'clap':return splitRows[1-r].parts.length") &&
      dialog.includes("done?splitRows[1-r].parts.join(") &&
      split.includes("word:'مَرْيَمُ',parts:['مَرْ','يَ','مُ']") &&
      split.includes("word:'مَامَا',parts:['مَا','مَا']") &&
      split.includes('mSpots(row.parts.slice(0,pos),row.parts.length)') &&
      split.includes("pos===row.parts.length?say(") &&
      (role || shown.includes('ضمّة الميم الأخيرة في «مَرْيَمُ»')), label+' syllables');
    const writing = html.includes('../classroom.js?v='+mimBoardVersion) ? board : html;
    check(writing.includes('const mimAttempts=') && writing.includes('drawMimMarks(g,') &&
      writing.includes('history[ex].memory:history[ex].trace'),label+' board');
    check(loaded('lesson.js',session).includes('window.resetMimAttempts?.()'),label+' reset');
    const practice = await render('1/try.html',role);
    const shared = await render('1/try.js',role);
    const styles = await render('1/try.css',role);
    const exercise = text => text.match(/const lessonOrder =[\s\S]*?draw\(false\);/)?.[0];
    const controller = exercise(practice);
    check(controller && controller === exercise(shared) && controller.includes('attempt.done = attempt.phase === 3;') &&
      controller.includes('if (isMimWord(step)) fitMimWord();') &&
      controller.includes('if (isDuckWord(step)) fitDuckWord();') &&
      controller.includes('attempt.done || !attempt.heard') && practice.includes('#activity .mim-word') &&
      styles.includes('#activity .mim-word') && practice.includes("word: 'مَرْيَم'"),label+' practice');
    syntax(controller, 'practice');
    console.log('Introductions verified',label,'dialogue, assessment, writing and reset',sha(html),'practice',sha(controller));
  }
}
