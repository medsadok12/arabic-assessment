import { describe, expect, it } from 'vitest';
import { Script } from 'node:vm';
import { greetingsDelivery } from './greetings-delivery.mjs';
import { greetingsCatalogTitle, talkTitle } from './greetings-repeat-title.mjs';
import { talkAudio, withTalkAudio } from './greetings-talk-audio.mjs';
import { resolveUnitResource } from './unit-resource';
import manifest from '../content/level-one.json';

const title = 'أَتَحَدَّثُ مَعَ الْحَاسُوبِ';
const stage = "stage(1,'" + title + "','echo','listenReply')";
const old = 'function mountTalk(host,opts){\nreturn {setLang,interrupt,destroy,guideSection,bindGuide}\n}';
const page = '<head></head><script>' + stage + '</script><script>' + old +
  '\nfunction mountPartner(){}</script>';
async function serve(file, role, content) {
  const resource = resolveUnitResource(manifest.assets, ['1','greetings',file], role);
  return String(await greetingsDelivery(resource, async () => Buffer.from(content), () => null));
}

describe('الدرس الأول · أتحدث مع سامي ومريم', () => {
  it('retains the original fragment and limits catalog changes to the reviewed item', () => {
    const lesson = {id:1,path:'greetings/'};
    expect(greetingsCatalogTitle(1,lesson,1,'#p2-t6',title)).toBe(talkTitle);
    expect(greetingsCatalogTitle(1,lesson,1,'#p2-t6','أتحدّث مع الحاسوب')).toBe(talkTitle);
    expect(greetingsCatalogTitle(1,lesson,1,'#p2-t6','عنوان آخر')).toBe('عنوان آخر');
    expect(greetingsCatalogTitle(1,lesson,1,'#p2-t7',title)).toBe(title);
    expect(greetingsCatalogTitle(1,lesson,2,'#p2-t6',title)).toBe(title);
    expect(greetingsCatalogTitle(2,lesson,1,'#p2-t6',title)).toBe(title);
  });
  for (const role of ['teacher','admin','learner']) {
    it('preserves ' + role + ' access for both inline and separate controllers', async () => {
      const script = await serve('talk.js',role,old);
      const html = await serve('index.html',role,page);
      const css = await serve('talk.css',role,'');
      const menu = await serve('meet.js',role,stage);
      expect(menu).toBe(stage.replace(title,talkTitle));
      expect(html).toContain(menu);
      expect(html).toContain('function mountPartner(){}');
      expect(html).toContain('<style>'+css+'</style>');
      expect(html).toBe(await serve('index.html',role,html));
      expect(script).toContain('href="talk.css?');
      expect(await serve('partner.js',role,old)).toBe(old);
      for (const text of [script,html]) {
        expect(text.includes('id="talkGradeSummary"')).toBe(role!=='learner');
        expect(text.includes('data-grade="')).toBe(role!=='learner');
        expect(text).toContain('id="badge">'+talkTitle+'</span>');
        expect(text).toContain('seen.size===rounds.length');
        expect(text).toContain("['وَأَنْتَ؟','وَأَنْتِ؟']");
      }
      const assets = withTalkAudio(manifest.assets);
      expect(Object.keys(talkAudio).length).toBe(8);
      for (const [path, digest] of Object.entries(talkAudio)) {
        expect(resolveUnitResource(assets, path.split('/'), role).id).toBe(digest);
        expect(script).toContain(path.split('/audio/')[1]);
        expect(html).toContain(path.split('/audio/')[1]);
      }
      const prior = 'بعد أن أجاب الطفل عن الحاسوب، يتحاور الآن مع زميله.';
      const next = 'بعد أن تحاور الطفل مع سامي ومريم، يتحاور الآن مع زميله.';
      expect(await serve('partner.js',role,prior)).toBe(role === 'learner' ? prior : next);
      new Script(script);
      for (const block of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Script(block[1]);
    });
  }
});
