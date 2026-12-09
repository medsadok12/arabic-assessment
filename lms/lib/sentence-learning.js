// One curriculum, three distinct kinds of evidence. Completion/points are not mastery.
export const learningWordKey = value => String(value || '').normalize('NFKC').replace(/[\u064b-\u065f\u0670\u0640]/g, '').replace(/\s+/g, ' ').trim();
export const completeLetterWord = word => word?.word?.includes('_') ? word.word.replace('_', word.missing_letter || '') : word?.word || '';
export function sentenceContentStamp(item) {
 const core = [item.id, item.words, item.bank, item.end];
 if (item.learning?.unit) core.push({unit:item.learning.unit, target:item.learning.target, vocabulary:item.learning.vocabulary});
 return JSON.stringify(core);
}
export const introductionStamp = unit => JSON.stringify(unit.introduction || null);
const currentMark = (item, state) => state.completed?.find(mark => mark.id === item.id && mark.stamp === sentenceContentStamp(item));
export function sentenceUnitMastery(config, state = {}) {
 const result = {};
 for (const unit of config.learning?.units || []) {
  const items = config.lessons.filter(item => item.enabled && item.learning?.unit === unit.id);
  result[unit.id] = items.length > 0 && items.every(item => {
   const mark = currentMark(item, state);
   return mark && (config.learning.independenceEnabled === false || mark.independent === true);
  });
 }
 return result;
}
export function selectSentenceLearning(config, state = {}, vocabulary = {}) {
 const items = config.lessons.filter(item => item.enabled), course = config.learning;
 if (!course?.enabled) return {item:items.find(item => !currentMark(item, state)), mastery:{}};
 const mastery = sentenceUnitMastery(config, state);
 for (const unit of course.units) {
  const group = items.filter(item => item.learning?.unit === unit.id);
  if (!group.length || mastery[unit.id]) continue;
  // The validator requires dependencies to precede their unit.
  if (unit.requires.some(id => !mastery[id])) continue;
  const ready = item => course.vocabularyEnabled === false || item.learning.vocabulary.every(ref => vocabulary[ref.questId]?.ready);
  const pending = group.filter(item => !currentMark(item, state));
  const repair = group.filter(item => currentMark(item, state)?.independent !== true);
  const item = pending.find(ready) || repair.find(ready);
  if (item) return {item,unit,mastery,practiceAgain:Boolean(currentMark(item, state))};
  const missing = new Map();
  for (const item of [...pending,...repair]) for (const ref of item.learning.vocabulary) {
   if (!vocabulary[ref.questId]?.ready) missing.set(ref.questId, vocabulary[ref.questId] || {id:ref.questId,label:ref.questLabel,picture:false,letter:false,ready:false});
  }
  return {blocked:true,unit,mastery,missing:[...missing.values()]};
 }
 return {mastery};
}
// Read only trusted, child-scoped source records. A hinted/revealed answer never
// becomes independent evidence, even when its stage is marked complete.
export function vocabularyEvidence(refs, bank, pictureState, letterWords, rounds, userId) {
 const output = {};
 const records = [...(pictureState?.events || []), ...(pictureState?.round?.completed || []),
  ...Object.values(pictureState?.attempts || {}).flatMap(attempt => attempt.completed || [])];
 for (const ref of refs) {
  const picture = bank.words.find(word => word.id === ref.questId && word.enabled && !word.curriculumExcluded && bank.topics.some(topic => topic.id === word.topicId && topic.enabled));
  const letter = letterWords.find(word => String(word.id) === ref.letterId && word.is_active !== false);
  const validPicture = Boolean(picture && learningWordKey(picture.label) === learningWordKey(ref.questLabel));
  const validLetter = Boolean(letter && learningWordKey(completeLetterWord(letter)) === learningWordKey(ref.letterLabel));
  const pictureEvidence = validPicture && records.some(record => (record.wordId || record.id) === ref.questId && learningWordKey(record.word) === learningWordKey(picture.label) && record.right === true && record.assisted !== true && record.timedOut !== true && (record.independent === true || Object.hasOwn(record,'trace')));
  const letterEvidence = validLetter && rounds.some(round => {
   if (round.preview !== false || round.game !== 'letter_catcher' || round.userId !== userId) return false;
   const at = round.questions?.findIndex(question => String(question.id) === ref.letterId);
   if (at === undefined || at < 0) return false;
   const answer = round.answers?.[at], item = round.items?.find(item => String(item.id) === ref.letterId);
   return answer?.done === true && answer.right === true && answer.wrong === 0 && answer.hints === 0 && answer.status === 'solved' && learningWordKey(completeLetterWord(item)) === learningWordKey(ref.letterLabel) && learningWordKey(round.questions[at].expected) === learningWordKey(letter.missing_letter);
  });
  output[ref.questId] = {id:ref.questId,label:ref.questLabel,picture:Boolean(pictureEvidence),letter:Boolean(letterEvidence),ready:Boolean(pictureEvidence && letterEvidence),available:validPicture && validLetter};
 }
 return output;
}

export function validateSentenceLearning(input, lessons, {text,media,uuid}) {
 if (input === undefined) return {learning:undefined};
 const bad = error => ({error}), id = value => typeof value === 'string' && /^[a-z0-9][a-z0-9_-]{0,69}$/i.test(value);
 if (!input || ['enabled','vocabularyEnabled','introductionsEnabled','independenceEnabled'].some(key => typeof input[key] !== 'boolean') || !Array.isArray(input.units) || input.units.length > 40) return bad('راجع مفاتيح المنهج ووحداته.');
 const known = new Set(), units = [];
 for (const unit of input.units) {
  if (!unit || !id(unit.id) || known.has(unit.id) || !text(unit.title,80) || !Array.isArray(unit.requires) || unit.requires.some(required => !known.has(required)) || new Set(unit.requires).size !== unit.requires.length) return bad('رتّب الوحدات بعد متطلباتها، دون تكرار أو حلقة اعتماد.');
  known.add(unit.id);
  let introduction;
  if (unit.introduction !== undefined) {
   const intro = unit.introduction;
   if (!intro || typeof intro.enabled !== 'boolean' || !text(intro.explanation,160,true) || !Array.isArray(intro.lines) || intro.lines.length < 1 || intro.lines.length > 3 || intro.lines.some(line => !line || !text(line.text,160,!intro.enabled) || !text(line.gloss,160,true) || !media(line.audio_url) || !media(line.image_url) || typeof line.audioEnabled !== 'boolean' || typeof line.imageEnabled !== 'boolean')) return bad('أكمل مثال التقديم ونصه وصورته وتسجيله.');
   if (input.enabled && input.introductionsEnabled && intro.enabled && intro.lines.some(line => line.audioEnabled && !line.audio_url)) return bad('أضف تسجيل مثال التقديم أو أوقف صوته صراحة.');
   introduction = {enabled:intro.enabled,explanation:intro.explanation,lines:intro.lines.map(line => ({text:line.text,gloss:line.gloss,audio_url:line.audio_url,image_url:line.image_url,audioEnabled:line.audioEnabled,imageEnabled:line.imageEnabled}))};
  }
  units.push({id:unit.id,title:unit.title,requires:[...unit.requires],...(introduction?{introduction}:{})});
 }
 for (const item of lessons) {
  const meta = item.learning;
  if (!meta) {if (input.enabled && item.enabled) return bad('اربط كل جملة متاحة بوحدتها وكلماتها السابقة.');continue;}
  if (typeof meta.unit!=='string'||typeof meta.target!=='string'||!Array.isArray(meta.vocabulary)||meta.vocabulary.length>8) return bad('راجع بيانات ربط الجملة.');
  if (item.enabled && (!known.has(meta.unit) || meta.vocabulary.length < 1 || !meta.vocabulary.some(ref => ref.questId === meta.target))) return bad('اختر وحدة الجملة وكلمتها المستهدفة.');
  if (meta.vocabulary.some(ref => !ref || !(item.enabled?id(ref.questId):ref.questId===''||id(ref.questId)) || !(item.enabled?uuid(ref.letterId):ref.letterId===''||uuid(ref.letterId)) || !text(ref.questLabel,50,!item.enabled) || !text(ref.letterLabel,80,!item.enabled))) return bad('اربط المفردة بمعرّفها وكلمتها الصحيحة في اللعبتين.');
  if (new Set(meta.vocabulary.map(ref => ref.questId)).size !== meta.vocabulary.length) return bad('لا تكرر ربط المفردة في الجملة نفسها.');
 }
 const refs=new Map();for(const item of lessons)if(item.enabled)for(const ref of item.learning?.vocabulary||[]){const prior=refs.get(ref.questId);if(prior&&JSON.stringify(prior)!==JSON.stringify(ref))return bad('لكل مفردة ربط واحد ثابت عبر الجمل.');refs.set(ref.questId,ref)}
 if(input.enabled){const activeUnits=new Set(lessons.filter(item=>item.enabled).map(item=>item.learning?.unit));if(units.some(unit=>activeUnits.has(unit.id)&&unit.requires.some(required=>!activeUnits.has(required))))return bad('أضف جملًا متاحة للوحدة المطلوبة قبل فتح ما يعتمد عليها.');}
 return {learning:{enabled:input.enabled,vocabularyEnabled:input.vocabularyEnabled,introductionsEnabled:input.introductionsEnabled,independenceEnabled:input.independenceEnabled,units}};
}
