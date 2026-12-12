import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { LC_CATEGORY_ORDER, normalizeLcCategoryResults } from '../../../../lib/letter-catcher-categories';
import LetterCatcherWorldPath, { LC_ANIMALS_SCENE } from './_world-path';

const render = props => renderToStaticMarkup(<LetterCatcherWorldPath {...props} />);
const worlds = [...LC_CATEGORY_ORDER, 'عالم الفضاء'];
const gameWords = worlds.map((category, index) => ({ id: `word-${index}`, category }));
const island = (html, category) => html.match(new RegExp(`<button[^>]*data-lc-world-island="${category}"[^>]*>`))?.[0];

describe('Letter Catcher world selection path', () => {
  it('requires the current image element to load when an artwork URL changes from A to B and back to A', async () => {
    const { JSDOM } = await import('jsdom');
    const dom = new JSDOM('<!doctype html><html><body><div id="host"></div></body></html>', { url: 'https://www.aarem.net/' });
    vi.stubGlobal('window', dom.window);
    vi.stubGlobal('self', dom.window);
    vi.stubGlobal('document', dom.window.document);
    vi.stubGlobal('navigator', dom.window.navigator);
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const loadedNodes = new WeakSet();
    Object.defineProperty(dom.window.HTMLImageElement.prototype, 'complete', { configurable: true, get() { return loadedNodes.has(this); } });
    Object.defineProperty(dom.window.HTMLImageElement.prototype, 'naturalWidth', { configurable: true, get() { return loadedNodes.has(this) ? 340 : 0; } });
    dom.window.HTMLImageElement.prototype.decode = () => Promise.resolve();
    const { createRoot } = await import('react-dom/client');
    const { act } = React;
    const host = dom.window.document.getElementById('host');
    const root = createRoot(host);
    const category = worlds[0];
    const show = url => act(async () => root.render(<LetterCatcherWorldPath categories={[category]} gameWords={[{ id: 'one', category }]} catMeta={{ [category]: { image_url: url, emoji: '🦁' } }} />));
    const image = () => host.querySelector('[data-lc-world-image-state]');
    const load = node => act(async () => { loadedNodes.add(node); node.dispatchEvent(new dom.window.Event('load')); });
    try {
      await show('/artwork-a.webp');
      const originalA = image();
      await load(originalA);
      expect(image().getAttribute('data-lc-world-image-state')).toBe('ready');

      await show('/artwork-b.webp');
      expect(image().getAttribute('data-lc-world-image-state')).toBe('loading');
      await show('/artwork-a.webp');
      const replacementA = image();
      expect(replacementA).not.toBe(originalA);
      expect(replacementA.getAttribute('data-lc-world-image-state')).toBe('loading');
      expect(replacementA.style.visibility).toBe('hidden');
      expect(host.querySelector('[data-lc-world-artwork-placeholder]')).not.toBeNull();
      expect(host.textContent).not.toContain('🦁');

      await load(replacementA);
      expect(image().getAttribute('data-lc-world-image-state')).toBe('ready');
      expect(image().style.visibility).toBe('visible');
    } finally {
      await act(async () => root.unmount());
      dom.window.close();
      vi.unstubAllGlobals();
    }
  });

  it('waits for authoritative artwork without displaying default objects or stale images', () => {
    const categories = worlds.slice(0, 2);
    const html = render({
      categories, gameWords, artworkReady: false,
      categoryIcons: { [categories[0]]: { emoji: '🦁' }, [categories[1]]: { emoji: '🌦️' } },
      catMeta: { [categories[0]]: { image_url: '/previous-animal-scene.webp' } },
    });
    expect(html.match(/data-lc-world-artwork-placeholder=/g)).toHaveLength(2);
    expect(html).not.toContain('🦁');
    expect(html).not.toContain('🌦️');
    expect(html).not.toContain('src="/previous-animal-scene.webp"');
    expect(html).not.toContain('data-scene-thumb=');
    expect(html.match(/data-lc-world-island=/g)).toHaveLength(2);
  });

  it('reserves configured artwork while it loads rather than substituting a category emoji', () => {
    const categories = worlds.slice(0, 2);
    const html = render({
      categories, gameWords,
      categoryIcons: { [categories[0]]: { emoji: '🦁' }, [categories[1]]: { emoji: '🌦️' } },
      catMeta: {
        [categories[0]]: { image_url: LC_ANIMALS_SCENE },
        [categories[1]]: { image_url: '/teacher-weather.webp' },
      },
    });
    expect(html.match(/data-lc-world-image-state="loading"/g)).toHaveLength(2);
    expect(html.match(/data-lc-world-artwork-placeholder=/g)).toHaveLength(2);
    expect(html.match(/width="340" height="200"/g)).toHaveLength(2);
    expect(html).toContain(`src="${LC_ANIMALS_SCENE}"`);
    expect(html).toContain('src="/teacher-weather.webp"');
    expect(html).not.toContain('🦁');
    expect(html).not.toContain('🌦️');
    expect(html).not.toContain('data-scene-thumb=');
  });

  it('uses an emoji only when the resolved category has no configured artwork', () => {
    const categories = ['عالم الفضاء'];
    const html = render({
      categories, gameWords: [{ id: 'custom-word', category: categories[0] }],
      catMeta: { [categories[0]]: { image_url: null, emoji: '🚀' } },
    });
    expect(html).toContain('🚀');
    expect(html).toContain('data-scene-thumb=');
    expect(html).not.toContain('data-lc-world-artwork-placeholder=');
    expect(html).not.toContain('data-lc-world-image-state=');
  });

  it('uses the active account photo in the invitation and leaves the unknown friend as a placeholder', () => {
    const html = render({ duelSettings: { enabled: true }, currentPlayer: { id: 'active-child', name: 'علي', avatar_url: '/my-uploaded-photo.webp?t=2' } });
    expect(html).toContain('data-lc-entry-self=""');
    expect(html.match(/src="\/my-uploaded-photo.webp\?t=2"/g)).toHaveLength(1);
    const hidden = render({ duelSettings: { enabled: false }, currentPlayer: { id: 'active-child', avatar_url: '/my-uploaded-photo.webp' } });
    expect(hidden).not.toContain('src="/my-uploaded-photo.webp"');
    expect(render({ duelSettings: { enabled: true } }).match(/data-lc-avatar-fallback=/g)).toHaveLength(2);
  });

  it('fills only the approved animal scene while keeping teacher replacements and other worlds unchanged', () => {
    const categories = worlds.slice(0, 2);
    const props = { categories, gameWords, catMeta: {
      [categories[0]]: { image_url: LC_ANIMALS_SCENE },
      [categories[1]]: { image_url: '/teacher-weather.webp' },
    } };
    const html = render(props);
    expect(html.match(/data-lc-world-scene="animals"/g)).toHaveLength(1);
    expect(html).toContain(`src="${LC_ANIMALS_SCENE}"`);
    expect(html).toContain('src="/teacher-weather.webp"');
    const replaced = render({ ...props, catMeta: { [categories[0]]: { image_url: '/teacher-cow.webp' }, [categories[1]]: { image_url: LC_ANIMALS_SCENE } } });
    expect(replaced).not.toContain('data-lc-world-scene=');
    expect(replaced).toContain('src="/teacher-cow.webp"');
  });

  it('keeps historical weather access without displaying its old score as nature mastery', () => {
    const categories = ['الحيوانات', 'الطبيعة', 'الرياضة والألعاب'];
    const props = {
      categories, gameWords: categories.map(category => ({ id: category, category })),
      catResults: { 'الطبيعة': { category: 'الطبيعة', correct: 5, wrong: 0, total: 5, historical: true } },
    };
    const historical = render(props);
    expect(island(historical, 'الطبيعة')).toContain('data-unlocked="true"');
    expect(island(historical, 'الرياضة والألعاب')).toContain('data-unlocked="true"');
    expect(island(historical, 'الطبيعة')).not.toContain('إجابات صحيحة');
    expect(island(historical, 'الطبيعة')).not.toContain('3 من 3 نجوم');
    const current = render({ ...props, catResults: { 'الطبيعة': { correct: 24, wrong: 0, total: 24 } } });
    expect(island(current, 'الطبيعة')).toContain('24 إجابات صحيحة');
    expect(island(current, 'الطبيعة')).toContain('3 من 3 نجوم');
  });

  it('keeps the prior sports score as access while displaying mastery only for the 24-word bank', () => {
    const category = 'الرياضة والألعاب', categories = [category, 'الملابس والزينة'];
    const words = Array.from({ length: 24 }, (_, id) => ({ id, category }));
    const previous = { category, correct: 21, wrong: 0, total: 21, played_at: '2026-12-09T00:00:00Z' };
    const props = { categories, gameWords: words };
    const historical = render({ ...props, catResults: normalizeLcCategoryResults([previous], words) });
    expect(island(historical, category)).toContain('24 كلمة');
    expect(island(historical, category)).not.toContain('إجابات صحيحة');
    expect(island(historical, 'الملابس والزينة')).toContain('data-unlocked="true"');
    const current = render({ ...props, catResults: normalizeLcCategoryResults([previous, { category, correct: 24, wrong: 0, total: 24, played_at: '2026-12-10T00:00:00Z' }], words) });
    expect(island(current, category)).toContain('24 إجابات صحيحة');
    expect(island(current, category)).toContain('3 من 3 نجوم');
  });

  it('keeps every canonical and custom world, its order and its own scene', () => {
    const html = render({ categories: worlds, gameWords, totalPoints: 1353 });
    expect(html.match(/data-lc-world-island=/g)).toHaveLength(worlds.length);
    expect(html.match(/data-scene-thumb=/g)).toHaveLength(worlds.length);
    for (let index = 1; index < worlds.length; index += 1) {
      expect(html.indexOf(`data-lc-world-island="${worlds[index]}"`)).toBeGreaterThan(html.indexOf(`data-lc-world-island="${worlds[index - 1]}"`));
    }
    expect(html).toContain('رصيدك 1,353 نجمة');
    expect(html).not.toContain('data-lc-play-all');
    expect(html).not.toContain('العب الكل');
    expect(html).not.toContain('مراحل');
    expect(html).not.toContain('data-scene=');
  });

  it('shows the review badge only above Sports without renaming or disabling its card', () => {
    const html = render({ categories: worlds, gameWords, isTeacher: true });
    expect(worlds.slice(0, 5)).toEqual(['الحيوانات', 'الطبيعة', 'المهن', 'الرياضة والألعاب', 'الملابس والزينة']);
    expect(html.match(/data-lc-world-review=/g)).toHaveLength(1);
    expect(island(html, 'الرياضة والألعاب')).toContain('الرياضة والألعاب، للمراجعة، 1 كلمة');
    expect(island(html, 'الرياضة والألعاب')).toContain('data-unlocked="true"');
    expect(island(html, 'الرياضة والألعاب')).not.toContain('disabled=""');
    expect(island(html, 'المهن')).not.toContain('للمراجعة');
    expect(island(html, 'عالم الفضاء')).not.toContain('للمراجعة');
    const sportsCard = html.match(/<button[^>]*data-lc-world-island="الرياضة والألعاب"[\s\S]*?<\/button>/)?.[0];
    expect(sportsCard).toMatch(/data-lc-world-review="">للمراجعة<\/span><span/);
  });

  it('keeps the review indication on locked Sports and on its saved display alias', () => {
    const locked = render({ categories: worlds, gameWords });
    expect(island(locked, 'الرياضة والألعاب')).toContain('للمراجعة');
    expect(island(locked, 'الرياضة والألعاب')).toContain('aria-disabled="true"');
    const alias = 'الرّياضة والألعاب';
    const aliased = render({ categories: [alias], gameWords: [{ id: 'old-sport', category: alias }], isTeacher: true });
    expect(aliased.match(/data-lc-world-review=/g)).toHaveLength(1);
    expect(island(aliased, alias)).toContain(`${alias}، للمراجعة، 1 كلمة`);
  });

  it('keeps previously opened Sports and Colors reachable after Jobs moves third', () => {
    const categories = LC_CATEGORY_ORDER.slice(0, 6);
    const nature = render({ categories, gameWords, catResults: { الطبيعة: { correct: 24, total: 24 } } });
    expect(island(nature, 'المهن')).toContain('data-unlocked="true"');
    expect(island(nature, 'الرياضة والألعاب')).toContain('data-unlocked="true"');
    const jobs = render({ categories, gameWords, catResults: { المهن: { correct: 24, total: 24 } } });
    expect(island(jobs, 'الألوان')).toContain('data-unlocked="true"');
    expect(island(jobs, 'المهن')).toContain('24 إجابات صحيحة');
  });

  it('preserves student locks, saved-result access and the teacher bypass', () => {
    const categories = worlds.slice(0, 3);
    const initial = render({ categories, gameWords });
    expect(island(initial, categories[0])).toContain('data-unlocked="true"');
    expect(island(initial, categories[1])).toContain('aria-disabled="true"');
    const progressed = render({ categories, gameWords, catResults: { [categories[0]]: { correct: 8, wrong: 2, total: 10 } } });
    expect(island(progressed, categories[1])).toContain('data-unlocked="true"');
    expect(island(progressed, categories[2])).toContain('data-unlocked="false"');
    const teacher = render({ categories, gameWords, isTeacher: true });
    expect(teacher.match(/data-unlocked="true"/g)).toHaveLength(3);
    expect(teacher).not.toContain('aria-disabled="true"');
  });

  it('uses actual per-world counts and saved mastery rather than decorative progress', () => {
    const categories = worlds.slice(0, 2);
    const words = [categories[0], categories[0], categories[0], categories[1]].map((category, id) => ({ id, category }));
    const html = render({ categories, gameWords: words, catResults: { [categories[0]]: { correct: 8, wrong: 2, total: 10 } } });
    expect(island(html, categories[0])).toContain('3 كلمات');
    expect(island(html, categories[1])).toContain('1 كلمة');
    expect(html).toContain('aria-label="3 من 3 نجوم"');
    expect(html).toContain('aria-label="لم تبدأ هذا العالم بعد"');
    expect(html).toContain('aria-label="8 إجابات صحيحة"');
    expect(html).toContain('aria-label="2 إجابات تحتاج إلى تدريب"');
  });

  it('retains teacher artwork and optional duel text with Western display digits', () => {
    const props = { categories: worlds.slice(0, 1), gameWords, catMeta: { [worlds[0]]: { image_url: '/teacher-cow.webp' } } };
    expect(render(props)).not.toContain('data-lc-duel-entry');
    const html = render({ ...props, duelSettings: { enabled: true, title: 'تحدي صديق', subtitle: 'العب مع ٢ من الأصدقاء' } });
    expect(html).toContain('src="/teacher-cow.webp"');
    expect(html).toContain('data-lc-duel-entry=""');
    expect(html).toContain('aria-label="تحدي صديق، العب مع 2 من الأصدقاء"');
    expect(html).not.toContain('٢');
  });

  it('offers teacher setup and no play-all action when there are no words', () => {
    const html = render({ isTeacher: true });
    expect(html).toContain('لنجهّز عوالم الكلمات!');
    expect(html).toContain('إضافة كلمات');
    expect(html).not.toContain('data-lc-world-island');
    expect(html).not.toContain('data-lc-play-all');
  });
});
