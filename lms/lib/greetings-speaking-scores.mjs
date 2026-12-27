// Only the first choice in each round reaches record(). Start a new pass on
// its first scored choice, never on mount, listening, correction, or reset.
// All records live in the lesson's existing Map, cleared on "new session".
const passes = String.raw`
function speakingPass(...types) {
  const counter = 'pass:' + types[0];
  return {
    number: null,
    record(key, correct) {
      if (this.number === null) {
        this.number = (meRecords.get(counter) || 0) + 1;
        meRecords.set(counter, this.number);
        if (this.number > 1) {
          for (const k of meRecords.keys()) {
            if (types.some(type => k.startsWith('retry/' + type + '/'))) meRecords.delete(k);
          }
        }
      }
      const slot = (this.number > 1 ? 'retry/' : '') + key;
      if (!meRecords.has(slot)) meRecords.set(slot, correct);
    }
  };
}
`;

// Inject this presentation only into the staff bundle. The learner's
// meetGuide and guideSection stubs stay empty.
const guide = String.raw`
function speakingReport() {
  const rows = [
    ['address','3 · سؤالي','اختيار صيغة الخطاب',6],
    ['build0','4 · أركّب التحيّة والردّ','اختيار وقت التحيّة',4],
    ['build1','4 · أركّب التحيّة والردّ','التمييز بين التحيّة والردّ',4],
    ['fixReply','5 · أصحّح الردّ','اختيار الردّ بحسب الوقت',2]
  ];
  const cell = 'padding:8px 5px;border-bottom:1px solid #dedfeb;text-align:center;vertical-align:middle';
  const small = text => '<small style="display:block;font-size:.82em;line-height:1.6;font-weight:550;color:#4b5973">'+text+'</small>';
  function score(type, size, retry) {
    const count = meRecords.get('pass:' + (type === 'build1' ? 'build0' : type)) || 0;
    const prefix = (retry ? 'retry/' : '') + type + '/';
    const results = [...meRecords].filter(([key]) => key.startsWith(prefix));
    const total = results.length;
    const correct = results.filter(([,value]) => value).length;
    let result;
    if (!total) result = !count ? 'لم يبدأ' : retry && count < 2 ? 'لا إعادة بعد' : 'لم يُجِب بعد';
    else result = '<b>' + correct + ' من ' + total + '</b>' +
      (total < size ? small('غير مكتملة · أجاب عن ' + total + ' من ' + size) : '');
    if (retry && count > 2) result += small('الإعادة رقم ' + (count - 1));
    return '<td style="' + cell + ';background:' + (retry ? '#ebf8f5;color:#126457' : '#f3f0ff;color:#493584') + '">' + result + '</td>';
  }
  return '<section class="panelGuide" data-speaking-results dir="rtl"><h3>سجلّ المعلّم · أتحدّث وأتفاعل</h3>' +
    '<table aria-label="المحاولة الأولى والإعادة" style="width:100%;table-layout:fixed;border-collapse:collapse;font-size:clamp(13px,2vw,16px);line-height:1.6">' +
    '<thead><tr><th scope="col" style="width:40%;text-align:right">التدريب والمهارة</th>' +
    '<th scope="col">المحاولة الأولى</th><th scope="col">نتيجة الإعادة</th></tr></thead><tbody>' +
    rows.map(([key,title,label,size]) => '<tr data-skill="' + key + '"><th scope="row" style="' + cell +
      ';text-align:right">' + title + small(label) + '</th>' + score(key,size,false) + score(key,size,true) + '</tr>').join('') +
    '</tbody></table><p>نحسب أوّل اختيار لكلّ سؤال. تبقى المحاولة الأولى للتقويم، وتظهر آخر إعادة بدأ الطفل بالإجابة فيها لمتابعة تقدّمه. تصحيح الإجابة داخل الجولة لا يبدأ إعادة جديدة.</p></section>';
}
`;

const oldMeasures = "grade('address',6,'اختيار صيغة الخطاب'),grade('build0',4,'اختيار وقت التحيّة'),grade('build1',4,'التمييز بين التحيّة والردّ'),grade('fixReply',2,'اختيار الردّ بحسب الوقت'),";
const localModes = "['address','buildTalk','fixReply'].includes(current?.mode)";

function patchMenu(source) {
  const state = 'const meRecords=new Map(),meNotes=new Map();';
  if (!source.includes(state) || source.includes('function speakingPass(')) return source;
  source = source.replace(state, () => state + passes);
  if (!source.includes(oldMeasures)) return source;
  return source
    .replace('function meetGuide(){', () => guide + 'function meetGuide(){')
    .replace(oldMeasures, '')
    .replace('if(data.dialogue)intro+=data.dialogue.guideSection();',
      'if(' + localModes + ')intro+=speakingReport();\n if(data.dialogue)intro+=data.dialogue.guideSection();')
    .replace("'<h3>نتائج المحاولة الأولى</h3>", "(" + localModes + "? '':speakingReport())+'<h3>نتائج المحاولة الأولى</h3>");
}

function patchAsk(source) {
  if (!source.includes("const key='address/'+r.j+'/'+r.kid;if(!meRecords.has(key))")) return source;
  return source
    .replace('function makeItems(){', "let questionPass;\nfunction makeItems(){\n questionPass=speakingPass('address');")
    .replace("const key='address/'+r.j+'/'+r.kid;if(!meRecords.has(key))meRecords.set(key,ok)",
      "questionPass.record('address/'+r.j+'/'+r.kid,ok)")
    .replace("text($('score'),t.score(items.filter(r=>r.first===true).length));",
      "const correct=items.filter(r=>r.first===true).length;\n" +
      " text($('score'),questionPass.number>1 ? (lang==='en'?'Retry score: '+correct+' out of 6':lang==='fr'?'Résultat de la reprise : '+correct+' sur 6':'نَتِيجَةُ الْإِعَادَةِ  '+correct+' مِنْ 6') : t.score(correct));")
    .replace('النتيجة تحسب الاختيارات الصحيحة من المحاولة الأولى.', 'يُحسب أوّل اختيار لكلّ سؤال في كلّ محاولة على حدة.');
}

function patchBuild(source) {
  if (!source.includes("const key='build'+p+'/'+index;if(!meRecords.has(key))")) return source;
  return source
    .replace('function reset(){\n seen.clear();stop();parts=',
      "let greetingPass;\nfunction reset(){\n greetingPass=speakingPass('build0','build1');\n seen.clear();stop();parts=")
    .replace("const key='build'+p+'/'+index;if(!meRecords.has(key))meRecords.set(key,correct)",
      "greetingPass.record('build'+p+'/'+index,correct)")
    .replace(/const note=\(n,k\)=>\{\s*const tries=parts\.map\(a=>a\.first\[n\]\)[^}]+\};\s*const result='الصواب من المحاولة الأولى[^\n]+/,
      "const result='يُعرض اختيار الوقت والتمييز بين التحيّة والردّ في سطرين منفصلين في سجلّ المعلّم.';");
}

function patchFix(source) {
  if (!source.includes("const key='fixReply/'+index;if(!meRecords.has(key))")) return source;
  return source
    .replace('function reset(){\n const proposal=order()[0];',
      "let replyPass;\nfunction reset(){\n replyPass=speakingPass('fixReply');\n const proposal=order()[0];")
    .replace("const key='fixReply/'+index;if(!meRecords.has(key))meRecords.set(key,correct)",
      "replyPass.record('fixReply/'+index,correct)")
    .replace("a.first?'صحيح من أوّل مرّة':a.done?'صحّح بعد المحاولة الأولى'",
      "a.first?'صحيح من أوّل اختيار':a.done?'صحّح بعد الخطأ'")
    .replace("<p>${result.join(' • ')}</p>", () =>
      "${replyPass.number===null?'':'<p><b>'+(replyPass.number===1?'تفاصيل المحاولة الأولى':'تفاصيل الإعادة رقم '+(replyPass.number-1))+'</b> · '+result.join(' • ')+'</p>'}");
}

const modules = new Map([
  ['1/greetings/meet.js',patchMenu], ['1/greetings/ask.js',patchAsk],
  ['1/greetings/build.js',patchBuild], ['1/greetings/fix.js',patchFix]
]);

// The private release embeds the scripts, but can also serve each separately.
export function speakingScores(name, source) {
  if (name === '1/greetings/index.html') {
    for (const patch of modules.values()) source = patch(source);
  } else if (modules.has(name)) source = modules.get(name)(source);
  return source;
}
