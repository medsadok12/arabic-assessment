// Content projection only. Opening a source, its points, and its labels are not
// evidence of language/reading mastery. Source games keep their own access rules.
import { canonicalLcWord, isLcWordActive, lcCategoryKey, normalizeLcCategory, sortLcCategories } from './letter-catcher-categories';
import { activeSentences } from './sentence-builder';
import { playableBoards } from './scrabble';
import { stageReadiness } from './picture-quest-bank';
import { questRecording } from './picture-quest';
import { sceneVisibleTo } from './scene-story';

export const JOURNEY_SOURCE_APPS = [
  'picture-quest', 'letter-catcher', 'sentence-builder', 'huroof', 'stories',
  'scenes', 'scrabble', 'discover-objects', 'vowel-balloon', 'word-scramble',
  'word-smash', 'word-image-match', 'word-wheel',
];

const list = value => Array.isArray(value) ? value : [];
const unique = values => [...new Set(values.filter(value => value !== null && value !== undefined && value !== '').map(String))];
const pathId = value => encodeURIComponent(String(value));
export function journeyMediaUrl(value) {
  if (typeof value !== 'string' || !value || value.length > 2000 || /[\s\\]/.test(value)) return '';
  if (/^\/(?!\/)/.test(value)) return value.includes('..') ? '' : value;
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? value : ''; } catch { return ''; }
}
const media = (row, key) => journeyMediaUrl(row?.mediaEnabled?.[key] === false ? '' : row?.[key]);
const first = values => values.map(journeyMediaUrl).find(Boolean) || '';
const counts = (rows, imageKey = 'image_url', audioKey = 'audio_url') => ({
  items: rows.length,
  images: rows.filter(row => media(row, imageKey)).length,
  audio: rows.filter(row => media(row, audioKey)).length,
});
const evidence = (kind, limits) => ({ kind, limits, grantsOnLaunch: false, automaticMastery: false });

/**
 * Input: {content, sources:[{id,status,contentVersion}], versions, loadedAt}.
 * Returns public source descriptors, never answers, learner rows or grading keys.
 * `sourceLevel` is an unaltered source label, never an inferred L/R level.
 */
export function buildLearningJourneyCatalog(bundle = {}) {
  const content = bundle.content || bundle;
  const versions = bundle.versions || {};
  const sources = list(bundle.sources).map(source => ({ ...source }));
  const reports = new Map(sources.map(source => [source.id, source]));
  const sourceReady = app => !reports.has(app) || reports.get(app).status === 'ready';
  const activities = [];
  function add(app, itemId, item, { idKind = 'course', itemIds = [], ...details } = {}) {
    if (!sourceReady(app)) return;
    const href = item.href;
    const imageUrl = journeyMediaUrl(item.imageUrl);
    const audioUrl = journeyMediaUrl(item.audioUrl);
    activities.push({
      id: `${app}:${idKind}:${pathId(itemId)}`, kind: 'source',
      enabled: true, goalIds: [], worldId: null, sourceLevel: null,
      imageUrl, audioUrl, imageEnabled: Boolean(imageUrl), audioEnabled: Boolean(audioUrl),
      ...item,
      imageUrl, audioUrl,
      source: { app, itemId: String(itemId), itemIds: unique(itemIds), href,
        contentVersion: versions[app] || reports.get(app)?.contentVersion || null, ...details },
    });
  }

  const bank = content.pictureQuest;
  if (bank?.enabled) for (const topic of list(bank.topics).filter(topic => topic.enabled)) {
    // Stage 4 is deliberately reserved by the existing game. Do not turn its
    // words into browseable practice targets or reveal them on the journey card.
    const words = list(bank.words).filter(word => word.topicId === topic.id && word.enabled && !word.curriculumExcluded && word.stage !== 4);
    const stages = [1, 2, 3].map(stage => stageReadiness(bank, topic.id, stage));
    if (!words.length || !stages.some(stage => stage.ready)) continue;
    const imageUrl = topic.mapImageEnabled === false ? '' : journeyMediaUrl(topic.map_image_url) || first(words.map(word => questRecording(word, 'image_url')));
    add('picture-quest', topic.id, {
      title: `اكتشف الصورة: ${topic.title}`, description: 'افتح العالم، ثم تابع المرحلة التي يتيحها لك التدريب.',
      href: `/library/games/picture-quest/topics?topic=${pathId(topic.id)}`,
      launch: { kind: 'topic', targetId: topic.id, respectsSourceLocks: true },
      evidence: evidence('written-match', 'اختيار كلمة مكتوبة من صورة؛ لا يثبت النطق أو الاستماع العربي المستقل.'),
      imageUrl, audioUrl: '', media: counts(words, 'image_url', 'answer_audio'),
      topic: topic.title, sourceLevel: stages.map(stage => stage.stage),
    }, { idKind: 'topic', itemIds: words.map(word => word.id), topicId: topic.id, epoch: bank.epoch, stages: stages.map(({stage, target, ready}) => ({stage, target, ready})) });
  }

  const letterWords = list(content.letterWords).filter(isLcWordActive).map(canonicalLcWord)
    .filter(word => word.word && word.missing_letter && list(word.options).filter(Boolean).length >= 2);
  for (const category of sortLcCategories(letterWords.map(word => word.category))) {
    const words = letterWords.filter(word => word.category === category);
    const meta = list(content.letterCategories).find(row => normalizeLcCategory(row.name) === category);
    const topicId = lcCategoryKey(category);
    add('letter-catcher', topicId, {
      title: `صياد الحروف: ${category}`, description: 'تدريب الحرف الناقص في كلمات الموضوع كاملة؛ يحتفظ بترتيب فتح العوالم.',
      href: `/library/games/letter-catcher?category=${pathId(category)}`,
      launch: { kind: 'topic', category, targetId: topicId, respectsSourceLocks: true, wholeTopic: true },
      evidence: evidence('letter-choice', 'اختيار حرف ناقص في كلمة محددة؛ لا يثبت قراءة كلمة جديدة كاملة أو إنتاجها شفهياً.'),
      imageUrl: media(meta, 'image_url'), emoji: meta?.emoji || '🔤',
      audioUrl: '', media: counts(words), topic: category,
    }, { idKind: 'topic', itemIds: words.map(word => word.id), category, topicId });
  }

  const sentences = content.sentenceConfig;
  const lessons = sentences?.enabled ? activeSentences(sentences) : [];
  if (lessons.length) add('sentence-builder', 'main', {
    title: sentences.title || 'استمع ورتّب الكلمات',
    description: 'تابع المثال أو الجملة التالية التي يختارها المسار من كلمات تعلّمتها؛ يبدأ هذا، ثم هذه، ثم المراجعة والملكية بحسب المحتوى الحالي.',
    href: '/library/games/sentence-builder', launch: { kind: 'next', respectsSourceLocks: true },
    evidence: evidence('constrained-sentence', 'ترتيب كلمات عربية معطاة. صيغة المسار الحالي تستعمل سؤالاً إنجليزياً وتسجيل الجملة العربية بعد النجاح؛ ليست إنتاجاً شفهياً مستقلاً.'),
    imageUrl: first(lessons.map(item => item.image_url)), audioUrl: '',
    media: { items: lessons.length, images: lessons.filter(item => media(item, 'image_url')).length,
      audio: lessons.filter(item => item.answer_audio_enabled !== false && media(item, 'audio_url')).length,
      promptAudio: lessons.filter(item => item.prompt_audio_enabled !== false && media(item, 'english_audio_url')).length },
    sourceLevel: unique(lessons.map(item => item.level)),
  }, { itemIds: lessons.map(item => item.id), epoch: sentences.epoch,
    units: list(sentences.learning?.units).map(unit => ({id:unit.id,title:unit.title,requires:[...list(unit.requires)]})) });

  const letters = list(content.huroofLetters), huroof = content.huroofSettings;
  if (letters.length && huroof) add('huroof', 'main', {
    title: huroof.mode === 'explore' ? 'استكشف الحروف وأمثلتها' : 'الحروف: لغز وكلمة أكتبها',
    description: huroof.mode === 'explore' ? 'افتح بطاقة الحرف واستمع إلى تسجيلاتها المتاحة.' : 'حلّ اللغز واكتب الكلمة، ثم افتح بطاقة الحرف المسجّلة.',
    href: '/library/huroof', launch: {kind:'entry',respectsSourceLocks:true},
    evidence: evidence(huroof.mode === 'explore' ? 'exploration' : 'spelling-response', huroof.mode === 'explore' ? 'المرور ببطاقة الحرف تعرّض للمحتوى، ولا يثبت تمييز الحرف.' : 'يتطلب فهم الكلمة وكتابتها. الإكمال قد يأتي بعد تلميح أو كشف؛ لا يُعامل تلقائياً كدليل حرف مستقل.'),
    imageUrl: first(letters.map(letter => letter.image_url)), audioUrl: '',
    media: { ...counts(letters, 'image_url', 'letter_audio_url'), sentenceAudio: letters.filter(letter => media(letter, 'sentence_audio_url')).length, riddleAudio: letters.filter(letter => media(letter, 'riddle_audio_url')).length },
  }, {itemIds:letters.map((letter,index)=>letter.idx??index),epoch:huroof.epoch,mode:huroof.mode});

  const scrabble = content.scrabbleConfig;
  const boards = scrabble?.enabled ? playableBoards(scrabble) : [];
  if (boards.length) {
    const rounds = boards.flatMap(board => list(board.rounds).filter(round => round.enabled !== false));
    add('scrabble', 'main', {title:scrabble.title || 'سكرابل الصغار',description:'اختر لوحة من الموضوعات والمستويات المتاحة، وركّب كلماتها المتقاطعة.',
      href:'/library/games/scrabble',launch:{kind:'entry',respectsSourceLocks:true},
      evidence:evidence('crossword-construction','تركيب حروف في شبكة مع قرائن؛ لا يثبت الكتابة الحرة أو القراءة الجهرية.'),
      imageUrl:first(rounds.map(round=>round.image_url)),audioUrl:'',media:counts(rounds),
    },{itemIds:boards.map(board=>board.id),epoch:scrabble.epoch,boards:boards.map(board=>({id:board.id,title:board.title,words:list(board.rounds).length}))});
  }

  for (const story of list(content.stories).filter(story=>story.status === 'published' && story.slug)) {
    const clips = list(story.page_audio).map(journeyMediaUrl).filter(Boolean);
    add('stories',story.id,{title:story.title,description:'افتح القصة في قارئها الأصلي مع تسجيلات الصفحات وتفاعلها المتاح.',
      href:`/library/stories/${pathId(story.slug)}`,launch:{kind:'content',targetId:String(story.id)},
      evidence:evidence('story-completion','إتمام القصة في القارئ؛ لا يثبت وحده فهمها أو قراءتها الجهرية دون مساعدة.'),
      imageUrl:story.cover_image_url,audioUrl:'',media:{items:1,images:Number(Boolean(journeyMediaUrl(story.cover_image_url))),audio:clips.length},sourceLevel:story.level??null,
    },{idKind:'story',itemIds:[story.id],slug:story.slug,updatedAt:story.updated_at||null});
  }
  for (const scene of list(content.scenes).filter(scene=>sceneVisibleTo(scene,bundle.viewer||{}))) {
    add('scenes',scene.id,{title:scene.title,description:'عبّر عن المشهد بالطريقة المتاحة؛ يراجع المعلم التعبير، ولا يُصحّح آلياً من فتح النشاط.',
      href:`/library/scenes/${pathId(scene.id)}`,launch:{kind:'content',targetId:String(scene.id)},
      evidence:evidence('teacher-reviewed-expression','إرسال صوت أو نص أو صورة عمل لا يعني إتقاناً. تُحفظ طريقة الاستجابة ومراجعة المعلم منفصلتين.'),
      imageUrl:scene.image_url,audioUrl:scene.prompt_audio_url,media:counts([scene],'image_url','prompt_audio_url'),
      sourceLevel:scene.band,prompt:scene.prompt,modes:list(scene.modes),
    },{idKind:'scene',itemIds:[scene.id],updatedAt:scene.updated_at||null});
  }

  const discover = content.discoverConfig;
  if (discover?.enabled) {
    const scenes = list(discover.scenes).filter(scene=>scene.enabled);
    const rounds = scenes.flatMap(scene=>list(scene.rounds).filter(round=>round.enabled));
    if(rounds.length)add('discover-objects','main',{title:discover.title,description:'افتح المشاهد الحالية: ابحث عن الشيء، ثم ركّب الكلمة واختر الجملة حسب إعدادات المعلم.',
      href:'/library/discover-objects',launch:{kind:'entry',respectsSourceLocks:true},
      evidence:evidence('multistep-completion','إكمال العثور والتركيب واختيار الجملة حسب المفاتيح المفعّلة؛ سجل الإكمال الحالي لا يفصل المحاولات أو المساعدة إلى أدلة مستقلة.'),
      imageUrl:first(scenes.flatMap(scene=>[scene.cover,scene.background])),audioUrl:'',media:{...counts(rounds,'image','audio'),images:scenes.filter(scene=>journeyMediaUrl(scene.cover)||journeyMediaUrl(scene.background)).length},
    },{itemIds:rounds.map(round=>round.id),sceneIds:scenes.map(scene=>scene.id),build:discover.build,read:discover.read});
  }

  const simple = [
    ['vowel-balloon','vowelItems','الحركات والتشكيل','اختر الإجابة الصحيحة للكلمة أو الحركة وفق السؤال وتسجيله المتاح.','vowel-choice','اختيار الإجابة المحددة في التدريب؛ لا يكفي لتعميم معرفة كل الحركات.',row=>row.target_text&&row.correct_option&&row.rule_text],
    ['word-scramble','scrambleItems','رتّب الكلمة','رتّب الحروف المبعثرة لتكوين الكلمة.','letter-arrangement','ترتيب حروف معطاة؛ يختلف عن الإملاء الحر والكتابة اليدوية.',row=>row.word],
    ['word-smash','syllableItems','مطرقة التفكيك','اختر مقاطع الكلمة المكتوبة من الخيارات.','syllable-choice','اختيار مقاطع معطاة؛ لا يثبت التحليل الصوتي الشفهي وحده.',row=>row.word_text&&list(row.correct_segments).length&&list(row.wrong_options).length>=2&&row.rule_text],
    ['word-image-match','matchItems','صِل الكلمة بصورتها','طابق الكلمات المكتوبة مع صورها.','written-match','مطابقة كلمة مكتوبة وصورة؛ لا يُسمّى دليلاً على الاستماع أو النطق.',row=>row.word_text&&journeyMediaUrl(row.image_url)],
  ];
  for(const [app,key,title,description,kind,limits,ready] of simple){
    const rows=list(content[key]).filter(ready);if(!rows.length)continue;
    add(app,'main',{title,description,href:`/library/games/${app}`,launch:{kind:'entry'},evidence:evidence(kind,limits),
      imageUrl:first(rows.map(row=>row.image_url)),audioUrl:'',media:counts(rows),sourceLevel:unique(rows.map(row=>row.grade_level)),
    },{itemIds:rows.map(row=>row.id),topics:unique(rows.map(row=>row.topic))});
  }
  const wheels=list(content.wheels);
  if(wheels.length)add('word-wheel','main',{title:'عجلة الكلمات',description:'اختر عجلة الصورة أو الإكمال أو التحدي من محتواها الحالي.',
    href:'/library/games/word-wheel',launch:{kind:'entry'},evidence:evidence('constrained-word-construction','بناء كلمات من حروف محددة؛ التلميح والكشف يُحفظان منفصلين في سجل اللعبة.'),
    imageUrl:first(list(content.wheelWords).map(word=>word.image_url)),audioUrl:'',media:counts(list(content.wheelWords)),sourceLevel:unique(wheels.map(wheel=>wheel.level)),
  },{itemIds:wheels.map(wheel=>wheel.id),modes:unique(wheels.map(wheel=>wheel.mode))});

  return {activities,sources,loadedAt:bundle.loadedAt||null,summary:{activities:activities.length,sourceApps:unique(activities.map(activity=>activity.source.app)).length,
    unavailableSources:sources.filter(source=>source.status==='error').map(source=>source.id)}};
}
