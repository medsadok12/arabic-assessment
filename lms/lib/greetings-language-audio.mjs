// Part 3. Changing the language updates the existing labels, hints and
// title. In manual mode it must never count as a request to hear a prompt.
// hush() also invalidates outstanding decodes and the rest of a playlist.
const rules = [
  // 5 · general activity
  ['function action(a,k,el){', "current.kind==='multi'&&current.cue==='multi'",
    'if(current.cue)play([...instructionList(true),...samples()])'],
  // 6–9, 12 · sound pairs and listening choices
  ['function baaAction(a,k,el){', "current.kind==='baa'&&['models','ears','inside'].includes(current.mode)",
    'baaPlay(true);return true'],
  // 13–18 · including targetB, where the word has no spoken instruction
  ['function readingAction(a,k,el){', "current.kind==='literacy'&&['sight','targetB','sound','join','letters','parts'].includes(current.mode)",
    'rdSpeak(true);return true'],
];

export function withManualLanguage(source) {
  for (const [handler, activity, call] of rules) {
    const start = source.indexOf(handler);
    if (start < 0) continue;
    const end = source.indexOf('\n}', start);
    const body = source.slice(start, end < 0 ? undefined : end);
    const guard = 'if(!auto&&current.phase===2&&!current.comparison&&' + activity + '){hush()}else ';
    const lang = body.indexOf("if(a==='lang'){");
    const at = body.indexOf(call);
    if (lang < 0 || at < lang || body.includes(guard)) continue;
    // Change only the call in the language handler. All explicit replay
    // buttons, automatic prompts and answer evaluation keep their behavior.
    source = source.slice(0, start + at) + guard + source.slice(start + at);
  }
  return source;
}
