import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { Script } from 'node:vm';
import { decodeBuffer, resize, encodeWebp } from 'next/dist/server/lib/squoosh/impl.js';
import { correctTeacherGuide } from './greetings-teacher-guide.mjs';
import { correctWorkbook } from './greetings-workbook.mjs';
import { boardVersion } from '../lib/greetings-writing-attempts.mjs';
import { talkAudio } from '../lib/greetings-talk-audio.mjs';
import { baaLocationDigest, baaLocationPath } from '../lib/greetings-first-baa.mjs';
import { baaClips } from '../lib/greetings-syllable-audio.mjs';
import { greetingsDelivery } from '../lib/greetings-delivery.mjs';
import { withDuckWord } from '../lib/try-duck-word.mjs';
import { lessonPicturesRuntime } from './greetings-pictures.mjs';

const dir = '1/greetings/';
const entry = dir + 'index.html';
const image = /^(?:art\/(?:dialogue-turns\/)?[\w-]+\.webp|art\/scenes\.jpg|\.\.\/art\/(?:bilal|maryam)\.webp)$/;
const sheet = /\/(?:baa|story|boys|girls|cards|scenes)\./;
const link = /<link rel=\\?"stylesheet\\?" href=\\?"([\w-]+\.css)(?:\?[^"\\]+)?\\?">/g;
const data = (type, bytes) => 'data:image/' + type + ';base64,' + Buffer.from(bytes).toString('base64');

// Include an immediate version for each picture. Keep the original ratio for
// CSS sprite coordinates and leave the original approved files untouched.
async function preview(path, bytes) {
  const image = await decodeBuffer(bytes);
  const width = Math.min(image.width, sheet.test(path) ? 330 : path.startsWith('../') ? 106 : 210);
  const small = await resize({image, width, height:0});
  return data('webp', await encodeWebp(small,{quality:64}));
}

export function composePictures(html, styles, previews, fixed) {
  const vars = new Map(Object.keys(previews).map((path,i) => [path, 'var(--pic' + i + ')']));
  function css(text) {
    return text.replaceAll('url(art/story.png)','url(art/story.webp)')
      .replace(/url\(['"]?((?:\.\.\/)?art\/[\w./-]+)['"]?\)/g, (original,path) =>
        vars.get(path) || (fixed[path] ? 'url(' + fixed[path] + ')' : original))
      .replace('animation:arrive .3s ease-out','animation:none')
      .replace('animation:priorIn .32s ease-out both','animation:none');
  }
  // Shadow roots cannot inherit a document stylesheet. Place the exact style
  // where the link used to be, preserving each exercise's CSS isolation.
  html = html.replace(/<style>([\s\S]*?)<\/style>/g, (_,text) => '<style>'+css(text)+'</style>');
  html = html.replace(link, (tag,name) => {
    const source = styles[name];
    if (!source || /<\/(?:script|style)|@import/i.test(source)) throw Error('Unexpected exercise CSS: '+name);
    const inline = '<style>'+css(source)+'</style>';
    if (tag.includes('\\')) return JSON.stringify(inline).slice(1,-1);
    return inline.replaceAll('\\','\\\\').replaceAll('\x60','\\\x60').replaceAll('$','\\$');
  });

  // Handle both the original HTML strings and the computed sources used by
  // the audio-synchronized scenes. Never replace recording or drawing URLs.
  html = html.replace(/src=(\\?)"(art\/[\w./-]+\.(?:webp|png))\1"/g, (tag,slash,path) => {
    if (fixed[path]) return tag.replace(path,fixed[path]);
    if (!vars.has(path)) return tag;
    const call = "lessonPictures.src('" + path + "')";
    return tag.replace(path, slash ? '" + ' + call + ' + "' : '$'+'{'+call+'}');
  });
  html = html.replace("const dialogueFramePath=art=>'art/dialogue-turns/'+art+'.webp';",
      "const dialogueFramePath=art=>lessonPictures.src('art/dialogue-turns/'+art+'.webp');")
    .replaceAll("'url(\"'+dialogueFramePath(frame)+'\")'", 'lessonPictures.css(frame)')
    .replace("'url(\"'+dialogueFramePath(frame)+'\") center / cover no-repeat'", "lessonPictures.css(frame)+' center / cover no-repeat'")
    .replace("const frameFor=(t,v)=>t?eveningFrames[v]:schoolGreetingFrame(v);",
      "const frameFor=(t,v)=>t?dialogueFramePath(v?'evening-maryam-right':'evening-bilal'):schoolGreetingFrame(v);")
    .replace("index?'art/evening-greeting.webp':schoolGreetingFrame", "index?lessonPictures.src('art/evening-greeting.webp'):schoolGreetingFrame")
    .replace(":'art/'+scenes[r.context][k]+'.webp'", ":lessonPictures.src('art/'+scenes[r.context][k]+'.webp')")
    .replace("const preload=new Image();preload.src='art/baa.webp';", '')
    .replace('function home(){', 'function home(){\n lessonPictures.prepare(null);')
    .replace('const activityStart=groupFor(i);', 'lessonPictures.prepare(steps[i],steps[i+1]);\n const activityStart=groupFor(i);');
  const setup = '<script>const lessonPictures=(' + lessonPicturesRuntime.toString() + ')(' + JSON.stringify(previews) + ');</script>';
  html = html.replace('</head>', () => setup + '</head>');
  if (!html.includes('lessonPictures.prepare(steps[i]') || !html.includes('lessonPictures.prepare(null)')) {
    throw Error('Unrecognized greetings navigation');
  }
  for (const match of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Script(match[1]);
  return html;
}

// Only the existing private release can supply bytes. The two output files
// are keyed by the distinct, authorized entry digests, never by a request URL.
export async function prepareGreetings(assets, download, pool, folder) {
  const paths = Object.keys(assets).filter(name => name.startsWith(dir) &&
    image.test(name.slice(dir.length)) && !/\/(cover|items|sheet-\d)\.webp$/.test(name))
    .map(name => name.slice(dir.length)).concat('../art/bilal.webp','../art/maryam.webp').sort();
  const ids = assets[entry];
  if (!ids[0] || !ids[1] || ids[0] === ids[1]) throw Error('Missing audience variants');
  const bytes = new Map();
  async function read(id) {
    if (bytes.has(id)) return bytes.get(id);
    const content = await download(id);
    if (createHash('sha256').update(content).digest('hex') !== id) throw Error('Invalid lesson asset');
    bytes.set(id,content);
    return content;
  }
  const common = name => {
    const [staff,learner] = assets[name] || [];
    if (!staff || staff !== learner) throw Error('Not a shared picture or style: '+name);
    return {id:staff};
  };
  const file = path => common(path.startsWith('../') ? '1/'+path.slice(3) : dir+path).id;
  await pool(ids,2,read);
  // Verify both real, access-controlled practice pages in memory. Keep the
  // audience wrappers private and fingerprint only the shared exercise.
  const practice = '1/try.html';
  for (const [role, id] of assets[practice].entries()) {
    const source = (await read(id)).toString('utf8');
    const html = withDuckWord(practice, source);
    const exercise = html.match(/const lessonOrder =[\s\S]*?draw\(false\);/)?.[0];
    if (html === source || !exercise?.includes('if (isDuckWord(step)) fitDuckWord();') ||
        !exercise.includes('attempt.done || !attempt.heard') ||
        !html.includes('#activity .duck-word button')) throw Error('Check lesson 1 practice step 7');
    new Script(exercise);
    console.log('Try L1 step 7:', role === 0 ? 'teacher' : 'learner', 'connected, audio gated, script:',
      createHash('sha256').update(exercise).digest('hex'));
  }
  const styles = {}, previews = {}, fixed = {};
  const sheets = new Set(ids.flatMap(id => Array.from(bytes.get(id).toString().matchAll(link), m=>m[1])));
  const shared = ['../classroom.css','art/logo.svg','art/cover.webp','art/items.webp','art/hills.svg','art/handout80.png'];
  await pool([...new Set([...paths,...shared,...sheets].map(file))],6,read);
  for (const name of sheets) styles[name] = bytes.get(file(name)).toString();
  for (const path of paths) previews[path] = await preview(path,bytes.get(file(path)));
  fixed['art/hills.svg'] = data('svg+xml',bytes.get(file('art/hills.svg')));
  fixed['art/handout80.png'] = data('png',bytes.get(file('art/handout80.png')));
  await mkdir(folder,{recursive:true});
  // Keep the archived PDF intact. Only this reviewed shared workbook gets the
  // QR, activity 8 and syllable supplement. New source editions must use their own documents.
  const workbook = '9074db2124905e631c15973260aa74e7542602e40c58b0d305438fa63794bee6';
  if (assets[dir+'workbook.pdf']?.includes(workbook)) {
    const audio = '072e598fdaf03a5d2c56868e6b3686d4ab8aec4832ed9a26944942f178dd8d97';
    if (file('audio/anas-l01/dialogue.mp3') !== audio) throw Error('Recheck the lesson 1 recording');
    const pdf = await correctWorkbook(await read(workbook));
    await writeFile(new URL(workbook+'.pdf',folder),pdf);
    console.log('Verified private greetings workbook, QR, activity 8 (Bilal and Maryam) and syllable supplement:', pdf.length, createHash('sha256').update(pdf).digest('hex'));
  }
  const [guide, learnerGuide] = assets[dir+'teacher.pdf'] || [];
  if (guide === '454be93b1ce53f0c27ba5b33e9ad0b5e6546d80e255b43830cc9ff427ba68228') {
    if (learnerGuide) throw Error('Teacher-only PDF required');
    const staffPdf = await correctTeacherGuide(await read(guide), await read(file('audio/anas-l01/dialogue.mp3')));
    console.log('Greetings teacher guide: private, dialogue verified', createHash('sha256').update(staffPdf).digest('hex'));
  }
  for (const id of ids) {
    const page = await greetingsDelivery({id,name:entry},read,common);
    const html = composePictures(page.toString(),styles,previews,fixed);
    // Require the three speaker transitions in both reviewed releases. An
    // unrelated future edition may have entirely different scene controllers.
    if (['25ea62fdf398cb22e30e3e1212aa1336a5daf5278491792d3843fd4c695aef5e',
         'ae181e9cdb15ba6b98260f2d128201cda79d1ee486f872b128b72850b0ba5690'].includes(id)) {
      // Validate both delivery paths against the actual role-specific release.
      // Only counts and booleans may appear in logs, never the guide itself.
      const teacher = id === ids[0];
      // Check this audience's own script and its matching compiled page.
      // Both direct delivery and precompiled pages must ask the same question.
      if (common(baaLocationPath).id !== baaLocationDigest) throw Error('Check lesson 1 p3-t15 audio mapping');
      await read(baaLocationDigest);
      const controller = dir+'lesson.js';
      const controllerId = assets[controller][teacher ? 0 : 1];
      const lesson = String(await greetingsDelivery({id:controllerId, name:controller}, read, common));
      new Script(lesson);
      for (const source of html.includes('function instructionList(') ? [lesson, html] : [lesson]) {
        if (!source.includes("if(cue==='hearPlaceB')return lang==='ar'?[['ar-p3-t15',el]]:[[lang+'-listen',el],[lang+'-placeB',el]];"))
          throw Error('Check lesson 1 p3-t15 spoken instruction');
      }

      const discoverName = dir+'discover.js';
      const discoverId = assets[discoverName][teacher ? 0 : 1];
      const discover = String(await greetingsDelivery({id:discoverId,name:discoverName},read,common));
      new Script(discover);
      const clip = 'audio/anas-l01/morning-fusha.mp3';
      const clipId = file(clip);
      if (clipId !== 'df7b8f86681867c9bd7a28e5d2e3b83c2d320ba7cd3bc7682e0942d38da5c5e0')
        throw Error('Check the shared Bilal morning recording');
      await read(clipId);
      const embeddedDiscover = html.includes('function mountDiscover(');
      if (!embeddedDiscover && !/<script[^>]+src=["'](?:\.\/)?discover\.js[?"']/.test(html))
        throw Error('Check lesson 1 discover entry point');
      for (const body of embeddedDiscover ? [discover, html] : [discover]) {
        if (!body.includes("const path=k=>k==='greeting'?'"+clip+"':'audio/discover/'+k+'.wav';"))
          throw Error('Check lesson 1 part 3 exercise 1 greeting audio');
      }
      const discoverHash = createHash('sha256').update(discover).digest('hex');
      if (teacher && discoverHash !== '536d19927e74dbf6aec7c8dfad977762e46c01bb85ff9b32ed448ad95b59cca8')
        throw Error('Check reviewed discover exercise');
      console.log('Greetings p3-t1:', teacher?'teacher':'learner', embeddedDiscover?'embedded':'external',
        'Bilal greeting verified', clipId.slice(0,12), discoverHash.slice(0,12));
      const readingName = dir+'reading.js';
      const readingId = assets[readingName][teacher ? 0 : 1];
      const reading = String(await greetingsDelivery({id:readingId,name:readingName},read,common));
      new Script(reading);
      const embeddedReading = html.includes('function rdRoundItem(');
      if (!html.includes('<style data-baa-syllables>') ||
          (!embeddedReading && !/<script[^>]+src=["'](?:\.\/)?reading\.js[?"']/.test(html)))
        throw Error('Check lesson 1 syllable styles and entry point');
      for (const source of embeddedReading ? [reading, html] : [reading]) {
        if (!['const rdTanween=', 'function rdPartsAction(', 'صَبَاحٌ', 'بُومَةٌ', 'بِلَالٌ', 'طَبِيبٌ',
              "newStep('letters'", "mode==='letters'?letters:[]", "data.r.files?'parts/'+data.r.word"].every(s => source.includes(s)))
          throw Error('Check lesson 1 syllable rounds and separate letter analysis');
      }
      if (Object.keys(baaClips).length !== 16 || Object.entries(baaClips).some(([path,digest]) => common(path).id !== digest))
        throw Error('Check teacher and learner syllable audio inventory');
      console.log('Greetings p3-t16/18:', teacher?'teacher':'learner', 'tanween, t17, styles and 16 audio paths checked');
      const talkName = dir+'talk.js';
      const talkId = assets[talkName][teacher ? 0 : 1];
      const talk = String(await greetingsDelivery({id:talkId,name:talkName},read,common));
      const talkTitle = 'أَتَحَدَّثُ مَعَ سَامِي وَمَرْيَمَ';
      const inline = html.includes('function mountTalk(');
      if (!html.includes("stage(1,'" + talkTitle + "','echo','listenReply')") ||
          (!inline && !/<script[^>]+src=["'](?:\.\/)?talk\.js[?"']/.test(html))) {
        throw Error('Check p2-t6 lesson menu and entry point');
      }
      for (const body of inline ? [talk,html] : [talk]) {
        if (!body.includes('class="talk-body"') || !body.includes('seen.size===rounds.length') ||
            !body.includes('id="badge">'+talkTitle+'</span>') ||
            body.includes('id="talkGradeSummary"') !== teacher ||
            body.includes("meNotes.get('oral/talk6')") !== teacher) {
          throw Error('Check p2-t6 exercise, completion and guide');
        }
      }
      for (const [path, digest] of Object.entries(talkAudio)) {
        const sound = path.slice((dir+'audio/').length);
        if (common(path).id !== digest || !talk.includes("'"+sound+"'") ||
            (inline && !html.includes("'"+sound+"'"))) throw Error('Check p2-t6 audio: '+sound);
      }
      if (teacher && html.includes('بعد أن أجاب الطفل عن الحاسوب، يتحاور الآن مع زميله.')) {
        throw Error('Check the staff guide reference to p2-t6');
      }
      new Script(talk);
      console.log('Greetings p2-t6:', teacher?'teacher':'learner', 'menu, role, controller and eight recordings checked');
      if (teacher) {
        const meet = (await read(assets[dir+'meet.js'][0])).toString();
        if (!/meNotes\s*=\s*new Map\(/.test(meet + html)) throw Error('Check p2-t6 session store');
      }
      const partnerName = dir+'partner.js';
      const partnerId = assets[partnerName][teacher ? 0 : 1];
      const partner = String(await greetingsDelivery({id:partnerId,name:partnerName},read,common));
      new Script(partner);
      const embedded = html.includes('function mountPartner(');
      if (!embedded && !/<script[^>]+src=["'](?:\.\/)?partner\.js[?"']/.test(html)) throw Error('Check p2-t7 entry');
      for (const body of embedded ? [partner,html] : [partner]) {
        if (!body.includes('const confirmedTurns=new Map()') ||
            !body.includes('if(allScenes())markDone()') ||
            !body.includes('function resumeDialogue()') ||
            body.includes('if(round){markDone();advance()}') ||
            body.includes('const coreSkills=[') !== teacher) {
          throw Error('Check p2-t7 completion, resume and teacher-only assessment');
        }
      }
      console.log('Greetings p2-t6/t7:',teacher?'teacher':'learner','session, completion and rubric checked',
        createHash('sha256').update(talk).digest('hex'),createHash('sha256').update(partner).digest('hex'));
      const repairName = dir+'repair.js';
      const repairId = assets[repairName][teacher ? 0 : 1];
      const script = String(await greetingsDelivery({id:repairId,name:repairName},read,common));
      const guideText = 'يتدرّب الطفل في هذه الكلمات على تمييز الباء في أوّل الكلمة ووسطها وآخرها.';
      function checkGuide(text, path) {
        const count = text.split(guideText).length - 1;
        const activity = text.includes('function mountBaaRepair(');
        const atResults = text.includes(guideText + '</p>') && text.includes('أوّل حرف لمسه الطفل');
        const outdated = text.includes('تتدرّب هذه الكلمات على الباء في أوّل الكلمة ووسطها وآخرها.');
        console.log('Greetings p3-t4:',teacher?'teacher':'learner',path,'activity:',activity,
          'guide sentences:',count,'at results:',atResults,'old wording:',outdated);
        // A closed dialog template can remain in the shared markup. Check
        // both ways of opening it, including the button on the finish screen.
        const block = text.slice(text.indexOf('function mountBaaRepair(')).split('</script>')[0];
        const dialog = block.match(/<dialog\b[^>]*\bid="manual"[^>]*>[\s\S]*?<\/dialog>/)?.[0] || '';
        const hidden = !!dialog && !/<dialog\b[^>]*\bopen\b/.test(dialog);
        const opens = /\bmanual\s*\.\s*show(?:Modal)?\s*\(/.test(block);
        const noOp = /function showGuide\s*\(\s*\)\s*\{\s*(?:return\s*;?)?\s*\}/.test(block);
        const menu = /id="openRepairGuide"/.test(block);
        const onFinish = /ui\('report'\)\.onclick\s*=[^}]*showGuide\(/.test(block);
        const onlyInDialog = !!dialog && !text.replace(dialog,'').includes('تتدرّب هذه الكلمات على الباء');
        console.log('Colour guide access:',teacher?'teacher':'learner',path,'closed:',hidden,
          'opens:',opens,'empty handler:',noOp,'menu:',menu,'finish:',onFinish,'outside clean:',onlyInDialog);
        if (teacher && !(hidden && opens && menu && onFinish)) throw Error('Check teacher report entry points');
        if (!activity || (teacher ? count !== 1 || !atResults || outdated : count !== 0)) {
          throw Error('Check the colour exercise guide and role separation');
        }
      }
      checkGuide(script, 'script');
      if (html.includes('function mountBaaRepair(')) checkGuide(html, 'page');
      else if (!/<script[^>]+src=["'](?:\.\/)?repair\.js[?"']/.test(html)) throw Error('Missing colour exercise');
      const frames = ['evening-bilal','evening-maryam-right'].every(frame =>
        previews['art/dialogue-turns/'+frame+'.webp']);
      const dialogue = html.includes("showEveningSpeaker(id==='reply')");
      const replies = html.includes('pos===5?eveningSpeaker:sceneFrames') &&
        html.includes("eveningSpeaker='evening-maryam-right'") && html.includes('lessonPictures.css(frame)');
      const correction = html.includes('showEveningReply(sound.girl)');
      console.log('Evening turns:',id===ids[0]?'teacher':'learner','previews:',frames,
        'p1-t6:',dialogue,'p1-t11:',replies,'p2-t5:',correction);
      if (!(frames && dialogue && replies && correction)) throw Error('Check greetings evening turns');
    }
    // Verify the actual private role bundles, including the inlined lesson menu.
    const board = html.includes('classroom.js?v=' + boardVersion) || html.includes('const baaAttempts=');
    const reset = html.includes('window.resetBaaAttempts?.()') || /<script[^>]+src=["'](?:\.\/)?lesson\.js[?"']/.test(html);
    console.log('Greetings p4-t1:', id === ids[0] ? 'teacher' : 'learner', 'separate attempts:', board, 'session reset:', reset);
    if (!board || !reset) throw Error('Check greetings writing board integration');
    const title = 'أَسْتَمِعُ وَأُشِيرُ وَأُرَدِّدُ';
    const heading = html.includes('<h1>' + title + '</h1>');
    const menu = html.includes("stage(0,'" + title + "','story',null)");
    console.log('Greetings p1-t3:', id === ids[0] ? 'teacher' : 'learner', 'heading:', heading, 'menu:', menu);
    await writeFile(new URL(id+'.html',folder),html);
  }
  console.log('Prepared private greetings pages:', ids.length, 'pictures:', paths.length, 'styles:', sheets.size);
}
