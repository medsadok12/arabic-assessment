// The foundation path reuses only enabled, ready vocabulary. Other journeys keep
// their own version and cursor, including the original home topic.
export const BAA_ID = 'foundation-baa';
const clip = name => '/learning-journey/baa-v1/' + name + '.mp3';
const names = ['بيت','جبل','كلب','باب','بحر','قمر','حبل','عنب','كتاب'];
const sentences = { بيت: 'house', كلب: 'dog', باب: 'door' };

export function buildBaaFoundation({ words, letter, hash, withSentences = true }) {
  if (!letter?.audioUrl || !letter.audioEnabled) return null;
  const bank = new Map(words.filter(w => w.ready).map(w => [w.key, w]));
  if (!names.every(name => bank.has(name))) return null;
  const get = name => bank.get(name);
  const steps = [];
  let phase = '';
  const add = (mode, prompt, audioUrl, fields = {}) => {
    const previous = steps.at(-1);
    const step = {
      id: BAA_ID + ':' + (steps.length + 1), moduleId: BAA_ID,
      kind: 'baa-practice', audioUrl, prompt, mediaEnabled: { image: true, audio: true },
      sourceRefs: [letter.sourceRef], requires: previous ? [previous.id] : [],
      completionGate: 'audio-ended', evidenceKind: 'guided-practice',
      target: { id: letter.id, modality: mode }, ...fields,
      baa: { mode, phase, ...fields.baa },
    };
    if (step.kind !== 'baa-practice') {
      step.completionGate = 'answer';
      step.audioRequired = true;
      step.evidenceKind = step.scope;
    }
    steps.push(step);
  };
  const picture = w => ({ imageUrl:w.imageUrl, sourceRefs:w.sourceRefs, displayText:w.label });
  const feedback = w => ({ label:w.label, audioUrl:w.audioUrl, imageUrl:w.imageUrl });
  const hear = name => add('picture','أَسْتَمِعُ',get(name).audioUrl,{...picture(get(name)),showText:false});
  const symbol = (labels, vowel) => add('symbol','أَسْتَمِعُ وَأَخْتَارُ',vowel ? clip('ba') : letter.audioUrl,{
    kind:'letter-pick', scope:vowel ? 'syllable-to-symbol' : 'letter-name-to-symbol-choice',
    choices: labels.map(label => ({ id:label, label })), correctChoiceId:labels[0],
    feedback:{ label:labels[0], audioUrl:vowel ? clip('ba') : letter.audioUrl },
  });
  const find = (name, showModel = false) => {
    const w = get(name);
    if (showModel) {
      hear(name);
      add('model','أُلاحِظُ الْبَاءَ',w.audioUrl,{...picture(w),focusLetter:'ب'});
    }
    const parts = w.label.normalize('NFC').match(/[^\p{M}]\p{M}*/gu);
    const tokens = parts.map((text,index) => ({ id:String(index), text }));
    const correctTokenIds = tokens.filter(t => t.text.startsWith('ب')).map(t => t.id);
    const both = correctTokenIds.length > 1;
    add('find', both ? 'أَجِدُ الْبَاءَ مَرَّتَيْنِ' : 'أَيْنَ الْبَاءُ؟',clip(both ? 'both' : 'find'),{
      kind:'baa-touch', imageUrl:w.imageUrl, sourceRefs:w.sourceRefs,
      tokens, correctTokenIds, scope:'locate-letter-in-word', feedback:feedback(w),
      target:{ id:letter.id, wordId:w.id, modality:'letter-position' },
      baa:{ wordAudio:w.audioUrl },
    });
  };
  phase='أَرْسُمُ الْبَاءَ';
  add('demo','حَرْفُ الْبَاءِ',letter.audioUrl);
  add('paint','أُلَوِّنُ الْبَاءَ',clip('paint'));
  add('dot','أَضَعُ النُّقْطَةَ',clip('dot'));
  symbol(['ب','س','ل'],false);
  add('guided','أَتَتَبَّعُ الْبَاءَ',clip('trace'));
  add('trace','أَتَتَبَّعُ النِّقَاطَ',clip('trace'));
  add('write','أَكْتُبُ وَأُقَارِنُ',clip('write'));
  phase='صَوْتُ الْحَرْفِ';
  hear('بيت');
  add('vowel','بِالْفَتْحَةِ',clip('ba'),{ displayText:'بَ',focusLetter:'ب' });
  add('model','أَسْمَعُ بَ',get('بيت').audioUrl,{...picture(get('بيت')),focusLetter:'ب'});
  symbol(['بَ','بِ','بُ'], true);
  hear('قمر'); hear('بحر');
  const pair = [get('بحر'),get('قمر')];
  add('listen','أَيُّهُمَا يَبْدَأُ بِصَوْتِ بَ؟',clip('start'),{
    kind:'word-pick', scope:'spoken-onset-choice', sourceRefs:pair.flatMap(w=>w.sourceRefs),
    choices:pair.map(w=>({id:w.id,imageUrl:w.imageUrl,audioUrl:w.audioUrl})),
    correctChoiceId:pair[0].id,feedback:feedback(pair[0]),
  });
  add('say','دَوْرِي',clip('say'),{displayText:'بَ',baa:{compareAudio:clip('ba')}});
  phase='أَجِدُ الْبَاءَ';
  find('بيت');
  find('جبل',true);
  find('كلب',true);
  const examples = ['بيت','جبل','كلب'].map(get);
  add('match','أَصِلُ بِسَهْمٍ',clip('match'),{
    kind:'baa-match',scope:'match-letter-positions',sourceRefs:examples.flatMap(w=>w.sourceRefs),
    tokens:examples.map(w=>({id:w.id,text:w.label,imageUrl:w.imageUrl,audioUrl:w.audioUrl})),
    correctTokenIds:examples.map(w=>w.id),feedback:{label:'ب',audioUrl:letter.audioUrl},
  });
  hear('باب'); find('باب');
  add('compare','فِي آخِرِ الْكَلِمَةِ',letter.audioUrl,{
    baa:{ examples:['كلب','باب'].map(name=>feedback(get(name))) },
    sourceRefs:['كلب','باب'].flatMap(name=>get(name).sourceRefs),
  });
  if (withSentences) {
    phase='أُكَوِّنُ جُمْلَةً';
    const sentence = name => 'هَذَا ' + get(name).label + '.';
    for (const name of ['بيت','كلب']) {
      add('point','أُشِيرُ وَأَقُولُ',clip(sentences[name]),{...picture(get(name)),displayText:sentence(name)});
    }
    const objects = ['بيت','كلب'].map(get);
    add('meaning','أَسْتَمِعُ وَأَخْتَارُ',clip('dog'),{
      kind:'listen-pick', scope:'sentence-to-picture', sourceRefs:objects.flatMap(w=>w.sourceRefs),
      choices:objects.map(w=>({id:w.id,imageUrl:w.imageUrl})),correctChoiceId:objects[1].id,
      feedback:{ label:sentence('كلب'),audioUrl:clip('dog'),imageUrl:objects[1].imageUrl },
    });
    add('complete','أُكْمِلُ الْجُمْلَةَ',clip('this'),{
      kind:'word-pick', scope:'cued-noun-choice', sourceRefs:objects.flatMap(w=>w.sourceRefs), imageUrl:get('بيت').imageUrl,
      choices:objects.map(w=>({id:w.id,label:w.label,audioUrl:w.audioUrl})),correctChoiceId:get('بيت').id,
      feedback:{label:sentence('بيت'),audioUrl:clip('house')},
    });
    const build = (name, other) => add('build','أُرَتِّبُ الْكَلِمَاتِ',clip('build'),{
      kind:'sentence-build', scope:'given-token-sentence-construction',
      sourceRefs:[...get(name).sourceRefs,...get(other).sourceRefs], imageUrl:get(name).imageUrl,
      tokens:[{id:'this',text:'هَذَا',audioUrl:clip('this')},...[name,other].map(key=>({id:key,text:get(key).label,audioUrl:get(key).audioUrl}))],
      correctTokenIds:['this',name], feedback:{label:sentence(name),audioUrl:clip(sentences[name])},
    });
    build('كلب','بيت');
    add('say','دَوْرِي',clip('say'),{ imageUrl:get('باب').imageUrl,sourceRefs:get('باب').sourceRefs,
      baa:{compareAudio:clip('door'),compareLabel:sentence('باب')} });
    build('باب','كلب');
  }
  phase='أُجَرِّبُ وَحْدِي';
  for (const name of ['حبل','بحر','عنب','كتاب']) {
    if(name !== 'بحر') hear(name);
    find(name);
  }
  for (const step of steps) {
    const group = steps.filter(item=>item.baa.phase===step.baa.phase);
    step.baa.index = group.indexOf(step) + 1;
    step.baa.count = group.length;
    step.contentVersion = hash(step);
  }
  const module = {
    id:BAA_ID, title:'حَرْفُ الْبَاءِ', imageUrl:get('بيت').imageUrl,
    enabled:true, available:true, imageEnabled:true, stepCount:steps.length,
    stepIds:steps.map(s=>s.id), wordIds:names.map(name=>get(name).id),
    sourceRefs:[letter.sourceRef,...names.flatMap(name=>get(name).sourceRefs)],
  };
  module.contentVersion=hash([module,steps.map(s=>s.contentVersion)]);
  return { module, steps };
}
