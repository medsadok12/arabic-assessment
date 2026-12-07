// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { htmlToText } from './html-text';
import { readAlongWords } from './story-read-along';
import { prepareBalancedStoryLayout, scrollBalancedActiveWord } from './story-balanced-layout';
import StoryReadAlong, { wrapReadAlongWords } from '../components/StoryReadAlong';

const text = '<p>أَنا أَعيشُ <strong>مَعَ عا</strong>ئِلَتي.</p><p>أُحِبُّ أُسْرَتي.</p>';
const source = 'https://example.supabase.co/story-original.webp';

function element(html) {
  const root = document.createElement('div');
  root.innerHTML = html;
  return root;
}
afterEach(() => {
  document.body.replaceChildren();
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

describe('balanced display of existing story pages', () => {
  for (const layout of ['img-top', 'img-bottom', 'img-left', 'img-right']) {
    it(`keeps text, formatting, picture URL and alignment indices for ${layout}`, () => {
      const image = `<img src="${source}" alt="العائلة" style="max-height:46%;object-fit:cover">`;
      const html = `<div data-sp-layout="${layout}" data-sp-img="${source}" style="height:100%;display:grid;grid-template-columns:1fr 1fr;overflow:hidden">${layout === 'img-bottom' || layout === 'img-left' ? text + image : image + text}</div>`;
      const root = element(html);
      const originalText = root.textContent;
      const picture = root.querySelector('img');
      const sourceWords = readAlongWords(htmlToText(html)).map(word => word.text);
      expect(wrapReadAlongWords(root, html)).toBe(true);
      const result = prepareBalancedStoryLayout(root);
      expect(result.kind).toBe('mixed');
      expect(root.textContent).toBe(originalText);
      expect([...root.querySelectorAll('[data-story-word]')].map(word => word.textContent)).toEqual(sourceWords);
      expect([...root.querySelectorAll('[data-story-word]')].map(word => word.dataset.storyWord)).toEqual(sourceWords.map((_, i) => String(i)));
      expect(root.querySelector('.story-page-illustrations img')).toBe(picture);
      expect(picture.getAttribute('src')).toBe(source);
      expect(picture.getAttribute('alt')).toBe('العائلة');
      const family = root.querySelector('[data-story-word="3"]');
      expect(family.textContent).toBe('عائِلَتي.');
      expect(family.querySelector('strong').textContent).toBe('عا');
      const originalWrapper = root.querySelector('[data-sp-layout]');
      expect(originalWrapper.style.height).toBe('');
      expect(originalWrapper.style.overflow).toBe('');
      expect(originalWrapper.style.display).toBe('');
      expect(root.querySelector('.story-page-frame').dataset.storyLayoutReady).toBe('true');
    });
  }

  it('retains all legacy pictures and moves only their media above the original ordered text', () => {
    const root = element('<p>أَوَّلًا.<img src="/one.png"></p><figure><img src="/two.png"><figcaption>ثانِيًا.</figcaption></figure><p>ثالِثًا.</p>');
    const before = root.textContent;
    prepareBalancedStoryLayout(root);
    expect(root.textContent).toBe(before);
    expect([...root.querySelectorAll('.story-page-illustrations img')].map(img => img.getAttribute('src'))).toEqual(['/one.png', '/two.png']);
    expect(root.querySelector('figcaption').textContent).toBe('ثانِيًا.');
    expect(root.querySelector('.story-page-reading').contains(root.querySelector('figcaption'))).toBe(true);
    expect(root.querySelector('.story-page-illustrations').style.getPropertyValue('--story-picture-columns')).toBe('2');
  });

  it('adds a phone-landscape comma break outside timed words without changing text or indices', () => {
    const html = '<p>خَرَجَ سَامِي إِلَى <strong>الْحَدِيقَةِ،</strong> وَمَعَهُ كُرَتُهُ الْحَمْرَاءُ.</p>';
    const root = element(html), before = root.textContent;
    const originalWords = readAlongWords(htmlToText(html)).map(word => word.text);
    expect(wrapReadAlongWords(root, html)).toBe(true);
    // Vocabulary buttons can follow a comma too; retain their identity and text.
    const nextWord = root.querySelector('[data-story-word="4"]');
    nextWord.innerHTML = `<button type="button">${nextWord.textContent}</button>`;
    const vocabularyButton = nextWord.firstElementChild;
    prepareBalancedStoryLayout(root);
    const br = root.querySelector('.story-phone-landscape-break');
    expect(root.querySelectorAll('.story-phone-landscape-break')).toHaveLength(1);
    expect(br.tagName).toBe('BR');
    expect(br.getAttribute('aria-hidden')).toBe('true');
    expect(br.previousElementSibling.dataset.storyWord).toBe('3');
    expect(br.closest('.story-read-word')).toBe(null);
    expect(root.textContent).toBe(before);
    expect([...root.querySelectorAll('[data-story-word]')].map(word => word.textContent)).toEqual(originalWords);
    expect([...root.querySelectorAll('[data-story-word]')].map(word => word.dataset.storyWord)).toEqual(originalWords.map((_, index) => String(index)));
    expect(nextWord.firstElementChild).toBe(vocabularyButton);
    expect(root.querySelector('strong').textContent).toBe('الْحَدِيقَةِ،');
  });

  it('adds the same display hint in silent markup and preserves authored line/paragraph breaks', () => {
    const root = element('<p>خَرَجَ سَامِي إِلَى <strong>الْحَدِيقَةِ،</strong> وَمَعَهُ كُرَتُهُ.</p><p>قَالَ سَامِي،<br>نَعَمْ.</p><p>ثُمَّ،</p><p>عَادَ.</p>');
    const before = root.textContent;
    prepareBalancedStoryLayout(root);
    expect(root.textContent).toBe(before);
    expect(root.querySelectorAll('.story-phone-landscape-break')).toHaveLength(1);
    expect(root.querySelectorAll('br:not(.story-phone-landscape-break)')).toHaveLength(1);
    expect(root.querySelector('strong').textContent).toBe('الْحَدِيقَةِ،');
    expect(root.querySelector('strong > .story-phone-landscape-break')).not.toBe(null);
  });

  it('preserves responsive picture sources and image links instead of breaking their original behavior', () => {
    const root = element('<a href="/full-picture"><picture><source srcset="/large.webp" media="(min-width:600px)"><img src="/small.webp" srcset="/retina.webp 2x" alt="حَديقَةٌ"></picture></a><p>حَديقَةٌ جَميلَةٌ.</p>');
    const originalPicture = root.querySelector('picture');
    const originalLink = root.querySelector('a');
    prepareBalancedStoryLayout(root);
    expect(root.querySelector('.story-page-illustrations > a')).toBe(originalLink);
    expect(originalPicture.parentElement).toBe(originalLink);
    expect(root.querySelector('source').getAttribute('srcset')).toBe('/large.webp');
    expect(root.querySelector('img').getAttribute('srcset')).toBe('/retina.webp 2x');
  });

  it('overrides legacy important image cropping and positioning on hoisted linked pictures', () => {
    const root = element('<a href="/full" style="position:absolute!important;inset:0;transform:scale(2)"><picture style="height:90px!important"><img src="/full.webp" style="object-fit:cover!important;object-position:top!important;height:40px!important;clip-path:circle(30%)"></picture></a><p>نَصٌّ.</p>');
    prepareBalancedStoryLayout(root);
    const picture = root.querySelector('.story-page-illustrations');
    expect(picture.querySelector('a').style.position).toBe('');
    expect(picture.querySelector('a').style.transform).toBe('');
    expect(picture.querySelector('picture').style.height).toBe('');
    expect(picture.querySelector('img').style.objectFit).toBe('');
    expect(picture.querySelector('img').style.clipPath).toBe('');
    expect(picture.querySelector('a').getAttribute('href')).toBe('/full');
  });

  it('does not reveal a picture deliberately hidden in the original page', () => {
    const root = element('<div style="display:none"><img src="/disabled.webp"></div><p>نَصٌّ.</p>');
    expect(prepareBalancedStoryLayout(root).kind).toBe('text-only');
    expect(root.querySelector('.story-page-illustrations')).toBe(null);
    expect(root.querySelector('img').getAttribute('src')).toBe('/disabled.webp');
    expect(root.querySelector('img').parentElement.style.display).toBe('none');
  });

  it('hides empty former image paragraphs while retaining authored line breaks and captions', () => {
    const root = element('<p> <img src="/one.webp"> </p><p><br></p><p>نَصٌّ.</p>');
    const before = root.textContent;
    prepareBalancedStoryLayout(root);
    expect(root.textContent).toBe(before);
    const paragraphs = root.querySelectorAll('.story-page-reading p');
    expect(paragraphs[0].dataset.storyEmptyImageWrapper).toBe('true');
    expect(paragraphs[1].hasAttribute('data-story-empty-image-wrapper')).toBe(false);
    expect(paragraphs[1].querySelector('br')).not.toBe(null);
  });

  it('turns the editor background into a full illustration while preserving original text and colors', () => {
    const root = element(`<div data-sp-layout="img-bg" data-sp-img="${source}" style="position:relative;overflow:hidden;padding:20px;min-height:160px"><div style="position:absolute;background-image:url('${source}');opacity:.4"></div><div class="sp-text" style="position:relative;color:rgb(140, 0, 0)">${text}</div></div>`);
    const before = root.textContent;
    prepareBalancedStoryLayout(root);
    expect(root.textContent).toBe(before);
    expect(root.querySelectorAll('.story-page-illustrations img')).toHaveLength(1);
    expect(root.querySelector('img').getAttribute('src')).toBe(source);
    expect(root.querySelector('.sp-text').style.color).toBe('rgb(140, 0, 0)');
    expect(root.querySelector('[style*="background-image"]')).toBe(null);
  });

  for (const bad of ['javascript:alert(1)', 'data:text/html,hello', 'data:image/svg+xml;base64,PHN2Zz4=', 'file:///private/story.png', 'https://[invalid']) {
    it(`does not promote an unsafe background reference to an image (${bad.split(':')[0]})`, () => {
      const root = element(`<div data-sp-layout="img-bg"><p>نَصٌّ.</p></div>`);
      root.firstChild.setAttribute('data-sp-img', bad);
      prepareBalancedStoryLayout(root);
      expect(root.querySelector('img')).toBe(null);
      expect(root.querySelector('.story-page-reading').textContent).toBe('نَصٌّ.');
    });
  }

  it('allows original relative and raster data image references in the background layout', () => {
    for (const reference of ['/story/picture.webp', 'data:image/png;base64,aA==']) {
      const root = element('<div data-sp-layout="img-bg"><p>نَصٌّ.</p></div>');
      root.firstChild.setAttribute('data-sp-img', reference);
      prepareBalancedStoryLayout(root);
      expect(root.querySelector('img').getAttribute('src')).toBe(reference);
    }
  });

  it('gives image-only and text-only pages all available content space without a fake empty region', () => {
    const image = element(`<div data-sp-layout="img-only"><img src="${source}"></div>`);
    expect(prepareBalancedStoryLayout(image).kind).toBe('image-only');
    expect(image.querySelector('.story-page-reading').hidden).toBe(true);
    const paragraph = element(text);
    expect(prepareBalancedStoryLayout(paragraph).kind).toBe('text-only');
    expect(paragraph.querySelector('.story-page-illustrations')).toBe(null);
    expect(paragraph.querySelector('.story-page-reading').hidden).toBe(false);
  });

  it('keeps original non-image media, lists, tables, line breaks and every long-paragraph word', () => {
    const longText = 'أُحِبُّ قِراءَةَ الْقِصَصِ. '.repeat(100);
    const root = element(`<p>${longText}</p><ul><li>أَوَّلًا<br>ثانِيًا.</li></ul><video src="/original.mp4" controls></video><audio src="/original.mp3"></audio><table><tbody><tr><td>كَلِمَةٌ</td></tr></tbody></table>`);
    const before = root.textContent;
    prepareBalancedStoryLayout(root);
    expect(root.textContent).toBe(before);
    expect(root.querySelector('.story-page-reading video').getAttribute('src')).toBe('/original.mp4');
    expect(root.querySelector('.story-page-reading audio').getAttribute('src')).toBe('/original.mp3');
    expect(root.querySelector('table td').textContent).toBe('كَلِمَةٌ');
    expect(root.querySelectorAll('br')).toHaveLength(1);
    expect(root.querySelector('.story-page-reading').getAttribute('tabindex')).toBe('0');
  });
});

function scrollingPane() {
  const root = element('<div class="story-page-reading"><span data-story-word="0">قِراءَةٌ.</span></div>');
  document.body.append(root);
  const reading = root.firstElementChild, word = reading.firstElementChild;
  root.getClientRects = () => [{ width: 300, height: 400 }];
  Object.defineProperties(reading, { scrollHeight: { value: 900 }, clientHeight: { value: 200 } });
  reading.getBoundingClientRect = () => ({ top: 100, bottom: 300, height: 200 });
  word.getBoundingClientRect = () => ({ top: 330, bottom: 380, height: 50, width: 100 });
  return { root, reading, word };
}

describe('following spoken words inside long text', () => {
  it('scrolls the text pane alone when the spoken word leaves its visible bounds', () => {
    const { root, reading, word } = scrollingPane();
    expect(scrollBalancedActiveWord(root, word)).toBe(true);
    expect(reading.scrollTop).toBe(100);
    expect(document.documentElement.scrollTop).toBe(0);
  });
  it('does not scroll for a visible word, a hidden page, or detached markup', () => {
    const { root, reading, word } = scrollingPane();
    word.getBoundingClientRect = () => ({ top: 150, bottom: 200, height: 50, width: 100 });
    expect(scrollBalancedActiveWord(root, word)).toBe(false);
    word.getBoundingClientRect = () => ({ top: 330, bottom: 380, height: 50, width: 100 });
    root.hidden = true;
    expect(scrollBalancedActiveWord(root, word)).toBe(false);
    root.hidden = false; root.getClientRects = () => [];
    expect(scrollBalancedActiveWord(root, word)).toBe(false);
    root.remove();
    expect(scrollBalancedActiveWord(root, word)).toBe(false);
    expect(reading.scrollTop).toBe(0);
  });
});

describe('balanced read-along integration', () => {
  it('retains the active marked word and original media in the normalized client DOM', async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const host = document.createElement('div'); document.body.append(host);
    const react = createRoot(host);
    const html = `<div data-sp-layout="img-top"><img src="${source}" style="object-fit:cover;max-height:46%">${text}</div>`;
    await act(async () => react.render(React.createElement(StoryReadAlong, { html, balanced: true, enabled: true, activeWord: 3 })));
    expect(host.querySelector('.story-page-illustrations img').getAttribute('src')).toBe(source);
    expect(host.querySelector('.story-page-reading .story-read-current').textContent).toBe('عائِلَتي.');
    expect(host.querySelectorAll('.story-read-current')).toHaveLength(1);
    expect(host.querySelector('[data-story-layout-ready]').dataset.storyContentKind).toBe('mixed');
    await act(async () => react.render(React.createElement(StoryReadAlong, { html, balanced: true, enabled: true, activeWord: 4 })));
    expect(host.querySelector('.story-read-current').textContent).toBe('أُحِبُّ');
    act(() => react.unmount());
  });
});
