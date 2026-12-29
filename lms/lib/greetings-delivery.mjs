import { maryamLine } from './greetings-talk-audio.mjs';
import { withGardenVideo } from './greetings-garden.mjs';
import { withAssessment } from './greetings-assessment.mjs';
import { withTalkRoles } from './greetings-talk-roles.mjs';
import { withGuidePages } from './greetings-guide-pages.mjs';
import { withRepairReport } from './greetings-repair-report.mjs';
import { withBaaLocationPrompt } from './greetings-first-baa.mjs';
import { withBaaWords } from './greetings-baa-words.mjs';
import { withBaaSyllables } from './greetings-baa-syllables.mjs';
import { withManualLanguage } from './greetings-language-audio.mjs';
import { withWritingAttempts, withWritingPage, withWritingSession } from './greetings-writing-attempts.mjs';
import { withWorkConfirmation } from './greetings-work-confirmation.mjs';
import { speakingScores } from './greetings-speaking-scores.mjs';
import { withRepeatTitle } from './greetings-repeat-title.mjs';
import { enableIntroduction } from './greetings-introduction.mjs';
import { withEveningTurns } from './greetings-evening-turns.mjs';
import { withDiscoverAudio } from './greetings-discover-audio.mjs';

// Delivery rules for the first lesson only. The archive and standalone files stay
// intact (including the CSS loaded when an activity mounts its shadow root).
const entry = '1/greetings/index.html';
const coverHint = '<link rel="preload" href="art/cover.webp" as="image">';
const classroom = '<link rel="stylesheet" href="../classroom.css?v=words6a">';

// On this particular contact sheet Bilal waves with his left hand in three
// cells. The garden already shows his right. Never mirror text or controls.
const leftHandSheet = '2721a5518d2f433b5a8f07f865530bf700916d52c349fe0f31c0f01f956064c9';
function rightHandGreetings(html) {
  const style = '<style>.scene.school,.scene.home,.scene.meal{transform:scaleX(-1)}</style>';
  // The exported board draws just breakfast and garden in a saved context.
  // Reflect the breakfast crop about the midpoint of its 218px box at x=310.
  const draw = 'g.drawImage(sheet,(am?9:633)*sx,633*sy,611*sx,611*sy,310,35,218,218);';
  return html.replace('</head>', style + '</head>')
    .replace(draw, 'if(am){g.translate(2*310+218,0);g.scale(-1,1);}\n      ' + draw);
}

function useWebp(text) {
  return text.replaceAll('url(art/story.png)', 'url(art/story.webp)');
}

// read() resolves each dependency using the same role and digest checks as a
// normal request. Only the main file is required. A missing optional dependency
// keeps its original same-origin URL so the browser can retry independently.
export async function greetingsDelivery(resource, read, resolve) {
  const original = read(resource.id);
  const asset = name => resolve('1/greetings/' + name);
  const picture = () => asset('art/story.webp');
  if (resource.name === '1/greetings/dialogue.css' || resource.name === '1/greetings/repeat.css') {
    const bytes = await original;
    return picture() ? Buffer.from(useWebp(bytes.toString())) : bytes;
  }
  if (resource.name === '1/greetings/talk.js' || resource.name === '1/greetings/talk.css' || resource.name === '1/greetings/partner.js') {
    return Buffer.from(withAssessment(resource.name, withTalkRoles(resource, (await original).toString()), resource.id));
  }
  if (resource.name === '1/classroom.js') {
    return Buffer.from(withWritingAttempts((await original).toString()));
  }
  if (resource.name === '1/greetings/discover.js') {
    return Buffer.from(withDiscoverAudio(resource.name, (await original).toString()));
  }
  if (resource.name === '1/greetings/repair.js') {
    return Buffer.from(withRepairReport((await original).toString()));
  }
  if (resource.name === '1/greetings/dialogue.js') {
    return Buffer.from(withGardenVideo((await original).toString()));
  }
  if (resource.name === '1/greetings/lesson.js') {
    const lesson = withWritingSession(withWorkConfirmation((await original).toString()));
    return Buffer.from(withBaaLocationPrompt(withBaaWords(withManualLanguage(lesson))));
  }
  if (resource.name === '1/greetings/baa.js' || resource.name === '1/greetings/reading.js') {
    return Buffer.from(withBaaSyllables(withManualLanguage((await original).toString())));
  }
  // The lesson scripts may be inline in the release or requested separately.
  if (/^1\/greetings\/(meet|repeat|ask|build|fix|morning|reply11)\.js$/.test(resource.name)) {
    const script = (await original).toString();
    const titled = /\/(meet|repeat)\.js$/.test(resource.name) ? withRepeatTitle(script) : script;
    const scored = withEveningTurns(resource.name, speakingScores(resource.name, titled));
    return Buffer.from(resource.name === '1/greetings/meet.js' ? withTalkRoles(resource, withGuidePages(withBaaWords(scored))) : scored);
  }
  if (resource.name.startsWith('1/greetings/audio/introductions/')) return maryamLine(resource,await original);
  if (resource.name !== entry) return original;

  const optional = file => file ? read(file.id).catch(() => null) : null;
  const [page, cover, items, logo, styles] = await Promise.all([
    original, optional(asset('art/cover.webp')), optional(asset('art/items.webp')),
    optional(asset('art/logo.svg')), optional(resolve('1/classroom.css')),
  ]);
  let html = withWritingPage(withWorkConfirmation(speakingScores(entry, withRepeatTitle(page.toString()))));
  html = withRepairReport(withBaaWords(withManualLanguage(html)));
  html = withBaaLocationPrompt(html);
  html = withDiscoverAudio(entry, html);
  html = withBaaSyllables(html);
  html = withEveningTurns(entry, withGuidePages(html));
  html = withAssessment(resource.name, withTalkRoles(resource, html), resource.id);
  html = withGardenVideo(html);
  const end = html.indexOf('</head>');
  if (end < 0) return page;
  let head = html.slice(0, end).replace(/<link rel="preload" as="style" href="[^"]+">/g, '');
  if (styles && !/<\/style|@import|url\s*\(/i.test(styles.toString())) {
    head = head.replace(classroom, () => '<style>' + styles.toString() + '</style>');
  }
  // Deliver the approved, byte-identical cover with the page instead of
  // waiting for a second round of authorization after the HTML arrives.
  if (cover && head.includes('url(art/cover.webp)')) {
    head = head.replace(coverHint, '').replace('url(art/cover.webp)',
      'url(data:image/webp;base64,' + cover.toString('base64') + ')');
  } else {
    head = head.replace(coverHint, '<link rel="preload" href="art/cover.webp" as="image" fetchpriority="high">');
  }
  if (items) head = head.replace('url(art/items.webp)', 'url(data:image/webp;base64,' + items.toString('base64') + ')');
  html = enableIntroduction(head + html.slice(end));
  if (logo) html = html.replaceAll('"art/logo.svg"', '"data:image/svg+xml;base64,' + logo.toString('base64') + '"');
  if (picture()) html = useWebp(html);
  if (asset('art/scenes.jpg')?.id === leftHandSheet) html = rightHandGreetings(html);
  if (/<main\b[^>]*\bid=["']desk["']/i.test(html) && !html.includes('data-unit-fit="1"')) html = html.replace('</head>', `<style data-unit-fit="1">
@media screen and (orientation:landscape) and (max-height:540px) and (min-width:520px) {
 #game:is(.makeB,.penB) .fpWrite {
  display:grid;grid-template-columns:auto minmax(0,38vw);justify-items:center;
  gap:8px 3vw
 }
 #game:is(.makeB,.penB) .fpPair {grid-area:1/1/5/2}
 #game:is(.makeB,.penB) .fpWrite > :not(.fpPair) {grid-column:2}
 #game:is(.makeB,.penB) .fpTools {flex-wrap:nowrap}
}
@media screen and (orientation:landscape) and (max-height:350px) and (min-width:520px) {
 .work:has(> #game.penB), #game.penB {padding-block:0}
 #game.penB .fpWrite {row-gap:5px}
}
@media screen and (orientation:landscape) and (min-height:541px) and (max-height:830px) {
 #game.penB {padding-block:4px}
 #game.penB .fpWrite {gap:8px}
}
</style></head>`);
  return Buffer.from(html
    .replace("const preload=new Image();preload.src='art/scenes.jpg';", '')
    .replace("if(index===0)frame.fetchPriority='high';", "frame.fetchPriority=index<2?'high':'low';"));
}
